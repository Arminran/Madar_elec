#!/usr/bin/env node
'use strict';

/**
 * Builds a signed, installable Android APK without Gradle:
 *   aapt2 (resources + assets) → javac → d8 → add classes.dex → zipalign → apksigner
 *
 * Requirements (already present in .toolchain for this workspace):
 *   .toolchain/jdk17
 *   .toolchain/android-sdk/build-tools/35.0.0
 *   .toolchain/android-sdk/platforms/android-35/android.jar
 *
 * Run `node scripts/prepare-web.js` and `node scripts/generate-icons.js` first
 * (the `npm run build:android` script does this automatically via build:all).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const AdmZip = require('adm-zip');

const ROOT = path.resolve(__dirname, '..');
const TOOLCHAIN = path.join(ROOT, '.toolchain');
const JDK = path.join(TOOLCHAIN, 'jdk17');
const SDK = path.join(TOOLCHAIN, 'android-sdk');
const BUILD_TOOLS = path.join(SDK, 'build-tools', '35.0.0');
const ANDROID_JAR = path.join(SDK, 'platforms', 'android-35', 'android.jar');
const JAVA = path.join(JDK, 'bin', 'java.exe');
const JAVAC = path.join(JDK, 'bin', 'javac.exe');
const KEYTOOL = path.join(JDK, 'bin', 'keytool.exe');
const AAPT2 = path.join(BUILD_TOOLS, 'aapt2.exe');
const ZIPALIGN = path.join(BUILD_TOOLS, 'zipalign.exe');
const D8_JAR = path.join(BUILD_TOOLS, 'lib', 'd8.jar');
const APKSIGNER_JAR = path.join(BUILD_TOOLS, 'lib', 'apksigner.jar');

const APP_DIR = path.join(ROOT, 'android', 'app', 'src', 'main');
const MANIFEST = path.join(APP_DIR, 'AndroidManifest.xml');
const RES_DIR = path.join(APP_DIR, 'res');
const JAVA_DIR = path.join(APP_DIR, 'java');
const ASSETS_DIR = path.join(APP_DIR, 'assets');
const WWW_DIR = path.join(ASSETS_DIR, 'www');
const WEB_DIR = path.join(ROOT, 'web');
const KEYS_DIR = path.join(ROOT, 'android', 'keystore');
const KEYSTORE = path.join(KEYS_DIR, 'madar-release.keystore');
const KEY_ALIAS = 'madar';
const KEY_PASS = 'madarElec2026';

const WORK = path.join(ROOT, '.cache', 'android-build');
const DIST = path.join(ROOT, 'dist', 'android');
const VERSION = require(path.join(ROOT, 'desktop', 'package.json')).version;
const VERSION_CODE = 2;
const MIN_SDK = 24;
const TARGET_SDK = 34;
const OUT_APK = path.join(DIST, `Madar-Elec-Android-${VERSION}.apk`);

function run(exe, args, label, opts = {}) {
  const started = Date.now();
  const res = spawnSync(exe, args, {
    cwd: opts.cwd || ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true
  });
  if (res.status !== 0) {
    console.error(`\n[android] FAILED: ${label}`);
    if (res.stdout) console.error(res.stdout.slice(-4000));
    if (res.stderr) console.error(res.stderr.slice(-4000));
    if (res.error) console.error(res.error);
    process.exit(1);
  }
  const out = `${res.stdout || ''}${res.stderr || ''}`.trim();
  if (out && opts.quiet !== true) {
    const lines = out.split(/\r?\n/).filter(Boolean);
    console.log(`[android] ${label} (${Date.now() - started} ms)` + (lines.length ? `\n  ${lines.slice(-6).join('\n  ')}` : ''));
  } else {
    console.log(`[android] ${label} (${Date.now() - started} ms)`);
  }
  return out;
}

function ensureTools() {
  const missing = [JAVA, JAVAC, KEYTOOL, AAPT2, ZIPALIGN, D8_JAR, APKSIGNER_JAR, ANDROID_JAR].filter((p) => !fs.existsSync(p));
  if (missing.length) {
    console.error('[android] Missing Android toolchain files:\n  ' + missing.join('\n  '));
    console.error('Run scripts/setup-android-toolchain.ps1 (downloads JDK 17 + build-tools 35 + platform 35 into .toolchain).');
    process.exit(1);
  }
}

function ensureKeystore() {
  fs.mkdirSync(KEYS_DIR, { recursive: true });
  if (fs.existsSync(KEYSTORE)) return;
  console.log('[android] creating release keystore (self-signed, for this educational app)');
  run(KEYTOOL, [
    '-genkeypair', '-keystore', KEYSTORE, '-storepass', KEY_PASS, '-alias', KEY_ALIAS,
    '-keypass', KEY_PASS, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
    '-dname', 'CN=Madar Elec, OU=Electrical Engineering, O=KNTU, L=Tehran, C=IR'
  ], 'keytool generate key', { quiet: true });
}

/**
 * aapt2 on Windows writes asset entry names with backslashes (assets\www\index.html).
 * Android's AssetManager looks assets up with forward slashes, so rename the
 * ZIP entry names in-place. "\" and "/" are both one byte, so offsets,
 * compressed data, CRCs and alignment stay untouched.
 */
function normalizeZipEntrySlashes(apkPath) {
  const buf = fs.readFileSync(apkPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('normalizeZipEntrySlashes: EOCD not found');
  const totalEntries = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  let renamed = 0;

  for (let n = 0; n < totalEntries; n++) {
    if (buf.readUInt32LE(offset) !== 0x02014b50) throw new Error('normalizeZipEntrySlashes: bad central header');
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOffset = buf.readUInt32LE(offset + 42);
    const cName = offset + 46;

    let hasBackslash = false;
    for (let i = 0; i < nameLen; i++) if (buf[cName + i] === 0x5c) { hasBackslash = true; break; }
    if (hasBackslash) {
      if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('normalizeZipEntrySlashes: bad local header');
      const localNameLen = buf.readUInt16LE(localOffset + 26);
      const lName = localOffset + 30;
      for (let i = 0; i < nameLen; i++) if (buf[cName + i] === 0x5c) buf[cName + i] = 0x2f;
      for (let i = 0; i < localNameLen; i++) if (buf[lName + i] === 0x5c) buf[lName + i] = 0x2f;
      renamed++;
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }

  fs.writeFileSync(apkPath, buf);
  return renamed;
}

function listFiles(dir, predicate) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listFiles(full, predicate));
    else if (predicate(full)) result.push(full);
  }
  return result;
}

function main() {
  ensureTools();
  // Keep the launcher icons, shared web bundle and APK in sync with the sources.
  const iconScript = path.join(__dirname, 'generate-icons.js');
  const webScript = path.join(__dirname, 'prepare-web.js');
  for (const [script, label] of [[iconScript, 'generate icons'], [webScript, 'prepare shared web bundle']]) {
    const res = spawnSync(process.execPath, [script], { cwd: ROOT, stdio: 'inherit', windowsHide: true });
    if (res.status !== 0) process.exit(res.status || 1);
  }
  ensureKeystore();

  // 1. Fresh working dirs; copy the shared web bundle into assets/www.
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.rmSync(ASSETS_DIR, { recursive: true, force: true });
  for (const dir of ['compiled', 'gen', 'classes', 'dex']) fs.mkdirSync(path.join(WORK, dir), { recursive: true });
  fs.mkdirSync(path.dirname(WWW_DIR), { recursive: true });
  fs.cpSync(WEB_DIR, WWW_DIR, { recursive: true });
  fs.mkdirSync(DIST, { recursive: true });

  const webSize = fs.statSync(path.join(WWW_DIR, 'index.html')).size;
  console.log(`[android] bundled web/index.html (${(webSize / 1024 / 1024).toFixed(2)} MB)`);

  // 2. Compile resources.
  const compiledRes = path.join(WORK, 'compiled', 'res.zip');
  run(AAPT2, ['compile', '--dir', RES_DIR, '-o', compiledRes], 'aapt2 compile resources');

  // 3. Link resources + manifest + assets, and generate R.java.
  const baseApk = path.join(WORK, 'base-unsigned.apk');
  const genDir = path.join(WORK, 'gen');
  run(AAPT2, [
    'link', '-o', baseApk,
    '-I', ANDROID_JAR,
    '--manifest', MANIFEST,
    '-A', ASSETS_DIR,
    '--java', genDir,
    '--min-sdk-version', String(MIN_SDK),
    '--target-sdk-version', String(TARGET_SDK),
    '--version-code', String(VERSION_CODE),
    '--version-name', VERSION,
    '--auto-add-overlay',
    compiledRes
  ], 'aapt2 link APK + assets');

  // aapt2 on Windows separates asset folders with "\"; fix ZIP entry names so
  // file:///android_asset/www/index.html resolves on the device.
  const renamedEntries = normalizeZipEntrySlashes(baseApk);
  console.log(`[android] normalized ${renamedEntries} asset entry paths for Android AssetManager`);

  // 4. Compile Java sources (including generated R.java) to Java 8 bytecode.
  const classesDir = path.join(WORK, 'classes');
  const javaSources = [...listFiles(JAVA_DIR, (f) => f.endsWith('.java')), ...listFiles(genDir, (f) => f.endsWith('.java'))];
  run(JAVAC, [
    '--release', '8', '-encoding', 'UTF-8', '-Xlint:-options',
    '-classpath', ANDROID_JAR, '-d', classesDir, ...javaSources
  ], `javac (${javaSources.length} sources)`);

  // 5. Dex with d8.
  const classFiles = listFiles(classesDir, (f) => f.endsWith('.class'));
  const dexDir = path.join(WORK, 'dex');
  run(JAVA, [
    '-Xmx1g', '-cp', D8_JAR, 'com.android.tools.r8.D8',
    '--release', '--min-api', String(MIN_SDK), '--lib', ANDROID_JAR,
    '--output', dexDir, ...classFiles
  ], `d8 (${classFiles.length} classes)`);

  const dexFile = path.join(dexDir, 'classes.dex');
  if (!fs.existsSync(dexFile)) throw new Error('d8 did not produce classes.dex');
  console.log(`[android] classes.dex ${(fs.statSync(dexFile).size / 1024).toFixed(1)} KB`);

  // 6. Insert classes.dex into the APK.
  const withDex = path.join(WORK, 'with-dex.apk');
  fs.copyFileSync(baseApk, withDex);
  const zip = new AdmZip(withDex);
  zip.deleteFile('classes.dex');
  zip.addFile('classes.dex', fs.readFileSync(dexFile));
  zip.writeZip(withDex);

  // 7. Align then sign (v1 + v2 + v3).
  const alignedApk = path.join(WORK, 'aligned.apk');
  run(ZIPALIGN, ['-f', '-p', '4', withDex, alignedApk], 'zipalign');
  run(JAVA, [
    '-cp', APKSIGNER_JAR, 'com.android.apksigner.ApkSignerTool', 'sign',
    '--ks', KEYSTORE, '--ks-key-alias', KEY_ALIAS,
    '--ks-pass', `pass:${KEY_PASS}`, '--key-pass', `pass:${KEY_PASS}`,
    '--out', OUT_APK, alignedApk
  ], 'apksigner sign');

  // 8. Verify signature and report badging.
  const verify = run(JAVA, [
    '-cp', APKSIGNER_JAR, 'com.android.apksigner.ApkSignerTool', 'verify',
    '--verbose', '--print-certs', OUT_APK
  ], 'apksigner verify');
  const verified = /Verifies/.test(verify) || verify.includes('Verified using v2') || verify.includes('Verified using v3');
  if (!/Verified using v1 scheme \(JAR signing\): true/.test(verify) && !verify.includes('Verifies')) {
    console.warn('[android] warning: signature verification output was not fully recognised');
  }
  console.log(verified ? '[android] signature verified' : '[android] signature verification flags:\n' + verify.slice(0, 600));

  run(AAPT2, ['dump', 'badging', OUT_APK], 'aapt2 dump badging');

  const size = fs.statSync(OUT_APK).size;
  console.log(`\n[android] APK built: ${OUT_APK} (${(size / 1024 / 1024).toFixed(2)} MB)`);
}

main();
