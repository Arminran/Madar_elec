#!/usr/bin/env node
'use strict';

/**
 * Builds the Windows installer (NSIS) and unpacked app with electron-builder.
 * Output: dist/windows/Madar-Elec-Setup-<version>.exe + dist/windows/win-unpacked
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DESKTOP = path.join(ROOT, 'desktop');
const WEB = path.join(ROOT, 'web');
const DESKTOP_WEB = path.join(DESKTOP, 'web');
const BUILDER_CLI = path.join(ROOT, 'node_modules', 'electron-builder', 'out', 'cli', 'cli.js');

function runNode(script, label) {
  console.log(`\n[win] ${label}`);
  const res = spawnSync(process.execPath, [script], { cwd: ROOT, stdio: 'inherit', windowsHide: true });
  if (res.status !== 0) process.exit(res.status || 1);
}

function main() {
  runNode(path.join(ROOT, 'scripts', 'generate-icons.js'), 'generate icons');
  runNode(path.join(ROOT, 'scripts', 'prepare-web.js'), 'prepare shared web bundle');

  // electron-builder packs files from the desktop/ project directory only.
  fs.rmSync(DESKTOP_WEB, { recursive: true, force: true });
  fs.cpSync(WEB, DESKTOP_WEB, { recursive: true });

  if (!fs.existsSync(BUILDER_CLI)) {
    console.error('[win] electron-builder is missing. Run `npm install` first.');
    process.exit(1);
  }
  if (!fs.existsSync(path.join(DESKTOP, 'build', 'icon.ico'))) {
    console.error('[win] desktop/build/icon.ico is missing. Run `node scripts/generate-icons.js` first.');
    process.exit(1);
  }

  // electron-builder may create this stub lockfile when probing dependencies;
  // it confuses the next run's Electron version detection, so start clean.
  fs.rmSync(path.join(DESKTOP, 'package-lock.json'), { force: true });

  console.log('\n[win] running electron-builder (NSIS x64)');
  const res = spawnSync(
    process.execPath,
    [BUILDER_CLI, '--win', 'nsis', '--x64', '--projectDir', DESKTOP],
    {
      cwd: ROOT,
      stdio: 'inherit',
      windowsHide: true,
      env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' }
    }
  );
  if (res.status !== 0) process.exit(res.status || 1);

  const outDir = path.join(ROOT, 'dist', 'windows');
  const installer = fs.readdirSync(outDir).find((f) => /^Madar-Elec-Setup-.*\.exe$/.test(f));
  if (!installer) {
    console.error('[win] installer was not produced');
    process.exit(1);
  }
  const size = fs.statSync(path.join(outDir, installer)).size;
  console.log(`\n[win] installer built: ${path.join(outDir, installer)} (${(size / 1024 / 1024).toFixed(1)} MB)`);
  console.log(`[win] unpacked app: ${path.join(outDir, 'win-unpacked', 'MadarElec.exe')}`);
}

main();
