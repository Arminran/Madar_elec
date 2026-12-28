#!/usr/bin/env node
'use strict';

/**
 * End-to-end checks for the shared web bundle (landing + original app logic)
 * in a real Chromium browser. Run: npm run test:e2e
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const PAGE_URL = 'file:///' + path.join(ROOT, 'web', 'index.html').replace(/\\/g, '/');
const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error('No Chrome/Edge executable found. Set CHROME_PATH.');
  process.exit(1);
}

const results = [];
async function step(name, fn) {
  const started = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`  ✓ ${name} (${Date.now() - started} ms)`);
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, err });
    console.error(`  ✗ ${name}\n    ${String(err && err.stack || err).split('\n').slice(0, 4).join('\n    ')}`);
    throw err;
  }
}

async function openPage(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 1000 },
    acceptDownloads: true,
    isMobile: !!options.isMobile,
    hasTouch: !!options.hasTouch
  });
  if (options.initScript) await context.addInitScript(options.initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(PAGE_URL, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => !!document.getElementById('lpHomeBtn'), null, { timeout: 30000 });
  page._errors = errors;
  page._context = context;
  return page;
}

function tempPath(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'madar-e2e-'));
  return path.join(dir, name);
}

async function desktopSuite(browser) {
  console.log('\nDesktop landing + app (1440×1000)');
  const page = await openPage(browser);

  await step('landing shows required title, credits, professor and KNTU logo', async () => {
    const data = await page.evaluate(() => {
      const landing = document.getElementById('landing');
      const text = landing.innerText;
      const logo = landing.querySelector('.lp-uni-logo');
      return {
        title: document.title,
        h1: landing.querySelector('h1').innerText,
        text,
        logoLoaded: logo.complete && logo.naturalWidth > 0,
        logoAlt: logo.alt,
        logoW: logo.getBoundingClientRect().width,
        visible: !landing.hidden,
        primaryCount: landing.querySelectorAll('[data-lp-primary]').length,
        mainInert: document.querySelector('body > main').inert,
        headerInert: document.querySelector('body > header').inert,
        overflow: document.getElementById('landing').scrollWidth - document.getElementById('landing').clientWidth
      };
    });
    assert.strictEqual(data.title, 'مدار | درس مدار های الکتریکی');
    assert.strictEqual(data.h1, 'درس مدار های الکتریکی');
    assert.ok(data.text.includes('تهیه کنندگان :'), 'credits label missing');
    assert.ok(data.text.includes('امیر ارشان حقی پور'), 'first author missing');
    assert.ok(data.text.includes('آرمین رنجبران'), 'second author missing');
    assert.ok(data.text.includes('استاد :'), 'professor label missing');
    assert.ok(data.text.includes('استاد :'), 'professor label missing');
    assert.ok(data.text.includes('دکتر سیفی پور'), 'professor name missing');
    assert.ok(data.text.includes('مهندسی کامپیوتر'), 'computer engineering faculty missing');
    assert.ok(!data.text.includes('مهندسی برق'), 'old electrical engineering faculty still present');
    assert.ok(data.text.includes('دانشگاه خواجه نصیرالدین طوسی'), 'university caption missing');
    assert.ok(data.logoLoaded && data.logoW >= 150, 'KNTU logo not rendered');
    assert.ok(data.logoAlt.includes('دانشگاه خواجه نصیرالدین طوسی'), 'logo alt text');
    assert.strictEqual(data.visible, true);
    assert.strictEqual(data.primaryCount, 1);
    assert.strictEqual(data.mainInert, true);
    assert.strictEqual(data.headerInert, true);
    assert.ok(data.overflow <= 1, 'landing has horizontal overflow');
  });

  await step('enter study mode: landing hides, inert removed, original lesson renders', async () => {
    await page.click('[data-lp-primary]');
    await page.waitForFunction(() => document.getElementById('landing').hidden);
    const data = await page.evaluate(() => ({
      bodyClass: document.body.className,
      headerInert: document.querySelector('body > header').inert,
      mainInert: document.querySelector('body > main').inert,
      lessonHidden: document.getElementById('lesson').hidden,
      labHidden: document.getElementById('lab').hidden,
      proseLength: document.getElementById('prose').innerText.length,
      subject: document.getElementById('subject').innerText,
      homeBtn: !!document.getElementById('lpHomeBtn'),
      percent: document.getElementById('percent').innerText
    }));
    assert.strictEqual(data.bodyClass, '');
    assert.strictEqual(data.headerInert, false);
    assert.strictEqual(data.mainInert, false);
    assert.strictEqual(data.lessonHidden, false);
    assert.strictEqual(data.labHidden, true);
    assert.ok(data.proseLength > 500, 'lesson content did not render');
    assert.ok(data.subject.length > 2);
    assert.strictEqual(data.homeBtn, true);
    assert.strictEqual(data.percent, '۰٪');
  });

  await step('embedded manuscript scans open in the zoom dialog', async () => {
    await page.click('#original');
    await page.waitForFunction(() => document.getElementById('zoom').open);
    await page.waitForFunction(() => document.getElementById('scan').naturalWidth > 0, null, { timeout: 15000 });
    const data = await page.evaluate(() => ({
      w: document.getElementById('scan').naturalWidth,
      h: document.getElementById('scan').naturalHeight,
      pages: document.getElementById('page').options.length
    }));
    assert.ok(data.w > 500 && data.h > 500, 'scan image failed to decode');
    assert.ok(data.pages >= 40, 'manuscript pages missing');
    // Back hook closes an open dialog first.
    assert.strictEqual(await page.evaluate(() => window.madarBack()), 'handled');
    assert.strictEqual(await page.evaluate(() => document.getElementById('zoom').open), false);
  });

  await step('reading progress is saved and survives reload', async () => {
    const before = await page.locator('#percent').innerText();
    await page.click('#done');
    await page.waitForTimeout(250);
    const after = await page.locator('#percent').innerText();
    assert.notStrictEqual(after, before, 'progress did not change after marking read');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('madar-read-v3') || '[]'));
    assert.ok(saved.length >= 1, 'localStorage progress not written');
    const subjectBefore = await page.locator('#subject').innerText();
    await page.click('#afterLesson');
    await page.waitForTimeout(300);
    const subjectAfter = await page.locator('#subject').innerText();
    assert.notStrictEqual(subjectAfter, subjectBefore, 'next lesson did not open');

    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!document.getElementById('lpHomeBtn'));
    const reloaded = await page.evaluate(() => ({
      landingVisible: !document.getElementById('landing').hidden,
      percent: document.getElementById('percent').innerText,
      subject: document.getElementById('subject').innerText,
      mainInert: document.querySelector('body > main').inert
    }));
    assert.strictEqual(reloaded.landingVisible, true);
    assert.strictEqual(reloaded.percent, after);
    assert.strictEqual(reloaded.subject, subjectAfter);
    assert.strictEqual(reloaded.mainInert, true);
  });

  await step('direct lab entry from landing opens the simulator', async () => {
    await page.click('.lp-btn-ghost');
    await page.waitForFunction(() => !document.getElementById('landing').hidden ? false : !document.getElementById('lab').hidden);
    const data = await page.evaluate(() => ({
      counter: document.getElementById('counter').innerText,
      active: document.getElementById('labBtn').classList.contains('active'),
      lessonHidden: document.getElementById('lesson').hidden
    }));
    assert.strictEqual(data.active, true);
    assert.strictEqual(data.lessonHidden, true);
    assert.ok(data.counter.includes('از'), 'step counter missing');
  });

  await step('simulator solves the voltage-divider sample step by step', async () => {
    await page.selectOption('#sample', '0');
    await page.click('#load');
    await page.waitForTimeout(350);
    const first = await page.evaluate(() => ({
      counter: document.getElementById('counter').innerText,
      detail: document.getElementById('detail').innerText,
      jumpCount: document.getElementById('jump').options.length
    }));
    assert.ok(first.counter.startsWith('۱ از'), 'unexpected first step: ' + first.counter);
    assert.ok(first.jumpCount > 10, 'steps not listed');
    assert.ok(first.detail.length > 30, 'step explanation empty');
    await page.click('#next');
    await page.waitForTimeout(200);
    const second = await page.evaluate(() => document.getElementById('counter').innerText);
    assert.notStrictEqual(second, first.counter, 'next step did not advance');
    await page.click('#end');
    await page.waitForTimeout(250);
    const last = await page.evaluate(() => ({
      counter: document.getElementById('counter').innerText,
      detail: document.getElementById('detail').innerText
    }));
    assert.ok(/از\s/.test(last.counter) && last.counter !== second, 'result step did not open');
    assert.ok(last.detail.length > 50, 'result content empty');
  });

  await step('mesh analysis + Gaussian elimination mode recalculates', async () => {
    // The later UI layer hides #controls behind its own settings panel, so drive
    // the original select/button elements directly (same handlers, same logic).
    await page.evaluate(() => {
      const a = document.getElementById('analysis');
      a.value = 'mesh';
      a.dispatchEvent(new Event('change', { bubbles: true }));
      const m = document.getElementById('method');
      m.value = 'gauss';
      m.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('recalc').click();
    });
    await page.waitForTimeout(500);
    const data = await page.evaluate(() => ({
      counter: document.getElementById('counter').innerText,
      detail: document.getElementById('detail').innerText
    }));
    assert.ok(data.detail.length > 30, 'mesh result missing');
    assert.ok(data.detail.includes('مش') || data.counter.includes('از'), 'mesh mode did not explain steps');
    await page.evaluate(() => {
      const a = document.getElementById('analysis');
      a.value = 'node';
      a.dispatchEvent(new Event('change', { bubbles: true }));
      const m = document.getElementById('method');
      m.value = 'sub';
      m.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('recalc').click();
    });
    await page.waitForTimeout(400);
  });

  await step('exercise generator produces an answerable question', async () => {
    await page.click('#random');
    await page.waitForFunction(() => !!document.getElementById('answer'));
    const q = await page.evaluate(() => ({
      question: document.getElementById('quiz').innerText,
      target: document.getElementById('target').value
    }));
    assert.ok(q.question.length > 5, 'quiz question missing');
    await page.fill('#answer', '123456');
    await page.click('#check');
    await page.waitForTimeout(250);
    const fb = await page.locator('#feedback').innerText();
    assert.ok(fb.length > 0, 'quiz feedback missing');
  });

  await step('SVG, PNG and netlist exports download with valid content', async () => {
    const svgDl = page.waitForEvent('download', { timeout: 15000 });
    await page.click('#svg');
    const svg = await svgDl;
    const svgPath = tempPath(svg.suggestedFilename());
    await svg.saveAs(svgPath);
    const svgText = fs.readFileSync(svgPath, 'utf8');
    assert.strictEqual(svg.suggestedFilename(), 'circuit.svg');
    assert.ok(svgText.includes('<svg') && svgText.length > 800, 'SVG export invalid');

    const pngDl = page.waitForEvent('download', { timeout: 30000 });
    await page.click('#png');
    const png = await pngDl;
    const pngPath = tempPath(png.suggestedFilename());
    await png.saveAs(pngPath);
    const pngBuf = fs.readFileSync(pngPath);
    assert.strictEqual(png.suggestedFilename(), 'circuit.png');
    assert.deepStrictEqual([...pngBuf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'PNG signature invalid');
    assert.ok(pngBuf.length > 15000, 'PNG too small');

    await page.evaluate(() => { document.getElementById('net').closest('details').open = true; });
    await page.click('#readNet');
    await page.waitForTimeout(150);
    const netText = await page.locator('#net').inputValue();
    assert.ok(netText.includes('GND') && netText.includes('OMEGA'), 'readNet did not fill textarea');

    const txtDl = page.waitForEvent('download', { timeout: 15000 });
    await page.click('#saveNet');
    const txt = await txtDl;
    const txtPath = tempPath(txt.suggestedFilename());
    await txt.saveAs(txtPath);
    assert.strictEqual(txt.suggestedFilename(), 'circuit.txt');
    assert.strictEqual(fs.readFileSync(txtPath, 'utf8'), netText, 'netlist download content differs');
  });

  await step('book bank and atlas open, then home + re-enter resets to lesson', async () => {
    await page.click('#bt10');
    await page.waitForFunction(() => !document.getElementById('bk10').hidden);
    let state = await page.evaluate(() => ({
      lessonHidden: document.getElementById('lesson').hidden,
      labHidden: document.getElementById('lab').hidden,
      bankVisible: !document.getElementById('bk10').hidden
    }));
    assert.deepStrictEqual(state, { lessonHidden: true, labHidden: true, bankVisible: true });

    await page.click('#atlasBtn12');
    await page.waitForFunction(() => !document.getElementById('atlas12').hidden);
    state = await page.evaluate(() => ({
      bankHidden: document.getElementById('bk10').hidden,
      atlasVisible: !document.getElementById('atlas12').hidden,
      activeAtlas: document.getElementById('atlasBtn12').classList.contains('active')
    }));
    assert.deepStrictEqual(state, { bankHidden: true, atlasVisible: true, activeAtlas: true });

    await page.click('#lpHomeBtn');
    await page.waitForFunction(() => !document.getElementById('landing').hidden);
    await page.click('[data-lp-primary]');
    await page.waitForFunction(() => document.getElementById('landing').hidden);
    state = await page.evaluate(() => ({
      atlasHidden: document.getElementById('atlas12').hidden,
      bankHidden: document.getElementById('bk10').hidden,
      lessonVisible: !document.getElementById('lesson').hidden,
      labHidden: document.getElementById('lab').hidden
    }));
    assert.deepStrictEqual(state, { atlasHidden: true, bankHidden: true, lessonVisible: true, labHidden: true });
  });

  await step('Android back hook: app → landing → exit', async () => {
    assert.strictEqual(await page.evaluate(() => window.madarBack()), 'handled');
    assert.strictEqual(await page.evaluate(() => !document.getElementById('landing').hidden), true);
    assert.strictEqual(await page.evaluate(() => window.madarBack()), 'exit');
    await page.click('[data-lp-primary]');
    await page.waitForFunction(() => document.getElementById('landing').hidden);
  });

  await step('no JavaScript errors were logged on desktop', async () => {
    assert.deepStrictEqual(page._errors, []);
  });

  await page._context.close();
}

async function androidBridgeSuite(browser) {
  console.log('\nAndroid bridge simulation (window.MadarNative.saveBase64)');
  const page = await openPage(browser, {
    initScript: () => {
      window.__savedFiles = [];
      window.MadarNative = {
        saveBase64(name, mime, b64) { window.__savedFiles.push({ name, mime, b64 }); },
        notify(message) { window.__notices = (window.__notices || []).concat(message); }
      };
    },
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });

  await step('mobile landing has no horizontal overflow and comfortable tap targets', async () => {
    const data = await page.evaluate(() => {
      const landing = document.getElementById('landing');
      const buttons = [...landing.querySelectorAll('.lp-btn')].map((b) => {
        const r = b.getBoundingClientRect();
        return { w: r.width, h: r.height };
      });
      const logo = landing.querySelector('.lp-uni-logo');
      return {
        overflow: landing.scrollWidth - landing.clientWidth,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        buttons,
        logoLoaded: logo.complete && logo.naturalWidth > 0,
        logoW: logo.getBoundingClientRect().width,
        h1Size: parseFloat(getComputedStyle(landing.querySelector('h1')).fontSize)
      };
    });
    assert.ok(data.overflow <= 1, 'landing horizontal overflow on mobile');
    assert.ok(data.docOverflow <= 1, 'document horizontal overflow on mobile');
    for (const b of data.buttons) {
      assert.ok(b.h >= 48, 'tap target too short: ' + b.h);
      assert.ok(b.w >= 200, 'CTA too narrow: ' + b.w);
    }
    assert.ok(data.logoLoaded && data.logoW > 150, 'mobile KNTU logo not rendered');
    assert.ok(data.h1Size >= 34, 'headline too small on mobile');
  });

  await step('Android bridge receives valid SVG, PNG and TXT payloads', async () => {
    await page.click('.lp-btn-ghost');
    await page.waitForFunction(() => !document.getElementById('lab').hidden && document.getElementById('landing').hidden);
    await page.click('#svg');
    await page.waitForFunction(() => window.__savedFiles.length === 1, null, { timeout: 15000 });
    await page.click('#png');
    await page.waitForFunction(() => window.__savedFiles.length === 2, null, { timeout: 30000 });
    await page.evaluate(() => { document.getElementById('net').closest('details').open = true; });
    await page.click('#readNet');
    await page.waitForTimeout(150);
    await page.click('#saveNet');
    await page.waitForFunction(() => window.__savedFiles.length === 3, null, { timeout: 15000 });

    const saved = await page.evaluate(() => window.__savedFiles.map((f) => ({
      name: f.name, mime: f.mime, b64: f.b64, head: atob(f.b64.slice(0, 24)), bytes: atob(f.b64).length
    })));
    const [svg, png, txt] = saved;
    assert.strictEqual(svg.name, 'circuit.svg');
    assert.ok(svg.mime.includes('image/svg+xml'));
    assert.ok(svg.head.includes('<svg'), 'bridged SVG payload invalid');
    assert.strictEqual(png.name, 'circuit.png');
    assert.strictEqual(png.mime, 'image/png');
    assert.ok(png.head.startsWith('\x89PNG'), 'bridged PNG payload invalid');
    assert.ok(png.bytes > 15000);
    assert.strictEqual(txt.name, 'circuit.txt');
    assert.ok(txt.head.includes('GND'), 'bridged TXT payload invalid');
    assert.deepStrictEqual(await page.evaluate(() => window.__notices || []), [], 'unexpected bridge notices');
  });

  await step('mobile lesson opens, header home returns to landing, no errors', async () => {
    await page.click('#lpHomeBtn');
    await page.waitForFunction(() => !document.getElementById('landing').hidden);
    await page.click('[data-lp-primary]');
    await page.waitForFunction(() => document.getElementById('landing').hidden && !document.getElementById('lesson').hidden);
    const data = await page.evaluate(() => {
      const home = document.getElementById('lpHomeBtn').getBoundingClientRect();
      return {
        prose: document.getElementById('prose').innerText.length,
        homeW: home.width, homeH: home.height,
        homeVisible: home.width > 0 && home.height > 0,
        headerOverflow: document.querySelector('body > header > div').scrollWidth - document.querySelector('body > header > div').clientWidth
      };
    });
    assert.ok(data.prose > 500, 'mobile lesson content missing');
    assert.ok(data.homeVisible && data.homeW >= 30 && data.homeH >= 30, 'home button not tappable');
    assert.ok(data.headerOverflow <= 2, 'header overflow on mobile: ' + data.headerOverflow);
    assert.deepStrictEqual(page._errors, []);
  });

  await page._context.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    await desktopSuite(browser);
    await androidBridgeSuite(browser);
  } finally {
    await browser.close();
  }
  const passed = results.filter((r) => r.ok).length;
  console.log(`\nAll ${passed} end-to-end checks passed.`);
})().catch((err) => {
  console.error('\nE2E run failed.');
  process.exit(1);
});
