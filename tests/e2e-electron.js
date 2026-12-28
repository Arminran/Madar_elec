#!/usr/bin/env node
'use strict';

/**
 * E2E checks for the packaged Windows app (Electron).
 * Run after `npm run build:win`: node tests/e2e-electron.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { _electron: electron } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const EXE = path.join(ROOT, 'dist', 'windows', 'win-unpacked', 'MadarElec.exe');

if (!fs.existsSync(EXE)) {
  console.error('Packaged app not found: ' + EXE + '\nRun `npm run build:win` first.');
  process.exit(1);
}

let passed = 0;
async function step(name, fn) {
  const started = Date.now();
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name} (${Date.now() - started} ms)`);
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${String((err && err.stack) || err).split('\n').slice(0, 5).join('\n    ')}`);
    throw err;
  }
}

async function launch(profileDir) {
  const app = await electron.launch({
    executablePath: EXE,
    args: [],
    env: { ...process.env, MADAR_USER_DATA_DIR: profileDir }
  });
  const win = await app.firstWindow({ timeout: 60000 });
  const errors = [];
  win.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  win.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await win.waitForFunction(() => !!document.getElementById('lpHomeBtn'), null, { timeout: 30000 });
  win._errors = errors;
  return { app, win };
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'madar-electron-profile-'));
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'madar-electron-out-'));
  console.log('\nPackaged Windows app (Electron):');

  let { app, win } = await launch(profile);

  try {
    await step('packaged window loads landing with required content', async () => {
      const data = await win.evaluate(() => {
        const landing = document.getElementById('landing');
        const text = landing.innerText;
        const logo = landing.querySelector('.lp-uni-logo');
        return {
          title: document.title,
          h1: landing.querySelector('h1').innerText,
          text,
          logoOk: logo.complete && logo.naturalWidth > 0,
          visible: !landing.hidden,
          size: { w: innerWidth, h: innerHeight }
        };
      });
      assert.strictEqual(data.title, 'مدار | درس مدار های الکتریکی');
      assert.strictEqual(data.h1, 'درس مدار های الکتریکی');
      assert.ok(data.text.includes('امیر ارشان حقی پور'));
      assert.ok(data.text.includes('آرمین رنجبران'));
      assert.ok(data.text.includes('دکتر سیفی پور'));
      assert.ok(data.text.includes('مهندسی کامپیوتر'));
      assert.ok(!data.text.includes('مهندسی برق'));
      assert.ok(data.text.includes('دانشگاه خواجه نصیرالدین طوسی'));
      assert.strictEqual(data.logoOk, true);
      assert.strictEqual(data.visible, true);
      assert.ok(data.size.w >= 1000 && data.size.h >= 650, 'unexpected window size');
    });

    await step('app info, menu labels and single-window setup are correct', async () => {
      const info = await app.evaluate(({ app, Menu, BrowserWindow }) => ({
        name: app.getName(),
        version: app.getVersion(),
        packaged: app.isPackaged,
        windows: BrowserWindow.getAllWindows().length,
        menu: Menu.getApplicationMenu().items.map((i) => i.label)
      }));
      assert.strictEqual(info.name, 'MadarElec');
      assert.strictEqual(info.version, '1.0.1');
      assert.strictEqual(info.packaged, true);
      assert.strictEqual(info.windows, 1);
      assert.deepStrictEqual(info.menu, ['پرونده', 'نمایش', 'راهنما']);
    });

    await step('enter lesson, mark progress, and return home with back hook', async () => {
      await win.click('[data-lp-primary]');
      await win.waitForFunction(() => document.getElementById('landing').hidden);
      const state = await win.evaluate(() => ({
        lesson: !document.getElementById('lesson').hidden,
        prose: document.getElementById('prose').innerText.length,
        percent: document.getElementById('percent').innerText
      }));
      assert.strictEqual(state.lesson, true);
      assert.ok(state.prose > 500);
      await win.click('#done');
      await win.waitForTimeout(300);
      const after = await win.locator('#percent').innerText();
      assert.notStrictEqual(after, state.percent);
      assert.strictEqual(await win.evaluate(() => window.madarBack()), 'handled');
      assert.strictEqual(await win.evaluate(() => !document.getElementById('landing').hidden), true);
    });

    await step('saved progress survives closing and relaunching the app', async () => {
      const before = await win.locator('#percent').innerText();
      await app.close();
      ({ app, win } = await launch(profile));
      const state = await win.evaluate(() => ({
        landingVisible: !document.getElementById('landing').hidden,
        percent: document.getElementById('percent').innerText
      }));
      assert.strictEqual(state.landingVisible, true);
      assert.strictEqual(state.percent, before, 'progress did not persist across restarts');
    });

    await step('SVG export opens save dialog, writes file and cancel keeps app healthy', async () => {
      await win.click('.lp-btn-ghost');
      await win.waitForFunction(() => !document.getElementById('lab').hidden);
      const svgPath = path.join(outDir, 'exported-circuit.svg');
      await app.evaluate(({ dialog }, outPath) => {
        globalThis.__saveOptions = null;
        dialog.showSaveDialog = async (_owner, options) => {
          globalThis.__saveOptions = options;
          return { canceled: false, filePath: outPath };
        };
      }, svgPath);
      await win.click('#svg');
      const deadline = Date.now() + 10000;
      while (!fs.existsSync(svgPath) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 150));
      assert.ok(fs.existsSync(svgPath), 'SVG file was not written');
      const text = fs.readFileSync(svgPath, 'utf8');
      assert.ok(text.includes('<svg') && text.length > 800, 'SVG payload invalid');
      const opts = await app.evaluate(() => globalThis.__saveOptions);
      assert.strictEqual(opts.title, 'ذخیرهٔ فایل');
      assert.ok(opts.defaultPath.endsWith('circuit.svg'), 'default filename wrong: ' + opts.defaultPath);
      assert.ok(opts.filters.some((f) => f.extensions.includes('svg')), 'SVG filter missing');

      await app.evaluate(({ dialog }) => {
        dialog.showSaveDialog = async () => ({ canceled: true });
      });
      await win.click('#svg');
      await win.waitForTimeout(500);
      assert.ok((await win.locator('#counter').innerText()).includes('از'), 'app became unresponsive after cancelling save');
    });

    await step('PNG export saves a valid image through the same dialog', async () => {
      const pngPath = path.join(outDir, 'exported-circuit.png');
      await app.evaluate(({ dialog }, outPath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: outPath });
      }, pngPath);
      await win.click('#png');
      const deadline = Date.now() + 20000;
      while (!fs.existsSync(pngPath) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200));
      assert.ok(fs.existsSync(pngPath), 'PNG file was not written');
      const buf = fs.readFileSync(pngPath);
      assert.deepStrictEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      assert.ok(buf.length > 15000, 'PNG too small');
    });

    await step('no JavaScript errors inside packaged app', async () => {
      assert.deepStrictEqual(win._errors, []);
    });
  } finally {
    await app.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
    fs.rmSync(outDir, { recursive: true, force: true });
  }

  console.log(`\nAll ${passed} Windows app checks passed.`);
})().catch(() => process.exit(1));
