#!/usr/bin/env node
'use strict';

/**
 * Renders every social asset from docs/banner/*.html:
 *   - LinkedIn profile cover: 1584×396 (1x) and 3168×792 (2x)
 *   - LinkedIn feed post:      1200×627 (1x) and 2400×1254 (2x)
 *   - GitHub social preview:   1280×640 (1x) and 2560×1280 (2x)
 * Run: npm run banner
 */

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const BANNER_DIR = path.join(ROOT, 'docs', 'banner');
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

const TARGETS = [
  {
    html: 'linkedin-banner.html',
    selector: '#banner',
    width: 1584,
    height: 396,
    variants: [
      { scale: 1, name: 'linkedin-banner-1584x396.png' },
      { scale: 2, name: 'linkedin-banner-3168x792.png' }
    ],
    check: () => {
      const title = document.querySelector('h1.title');
      const range = document.createRange();
      range.selectNodeContents(title);
      const text = range.getBoundingClientRect();
      const box = title.getBoundingClientRect();
      const phone = document.querySelector('.phone').getBoundingClientRect();
      if (text.left < box.left - 1) {
        throw new Error(`cover headline overflows its column (${text.width.toFixed(1)} > ${box.width.toFixed(1)})`);
      }
      if (text.left < phone.right - 1) {
        throw new Error('cover headline collides with the phone mockup');
      }
      const credits = document.querySelector('.credits').getBoundingClientRect();
      if (credits.bottom > 396 - 24) throw new Error('cover credits are too close to the bottom edge');
    }
  },
  {
    html: 'linkedin-post.html',
    selector: '#post',
    width: 1200,
    height: 627,
    variants: [
      { scale: 1, name: 'linkedin-post-1200x627.png' },
      { scale: 2, name: 'linkedin-post-2400x1254.png' }
    ],
    check: () => {
      const box = document.querySelector('.content').getBoundingClientRect();
      for (const sel of ['.title .line1', '.title .line2']) {
        const el = document.querySelector(sel);
        const range = document.createRange();
        range.selectNodeContents(el);
        const r = range.getBoundingClientRect();
        if (r.left < box.left - 1) throw new Error(`post headline line overflows (${sel}: ${r.width.toFixed(1)}px)`);
      }
      const bottomBar = document.querySelector('.bottom').getBoundingClientRect();
      const phone = document.querySelector('.phone').getBoundingClientRect();
      const lastRow = document.querySelector('.actions').getBoundingClientRect();
      if (lastRow.bottom > bottomBar.top - 8) throw new Error('post content collides with the credits bar');
      if (phone.right > box.left - 20) throw new Error('post phone mockup collides with the text column');
      const credits = document.querySelector('.credits').getBoundingClientRect();
      const faculty = document.querySelector('.faculty').getBoundingClientRect();
      if (credits.left < faculty.right + 12) throw new Error('post credits collide with the faculty block');
    }
  },
  {
    html: 'github-social.html',
    selector: '#post',
    width: 1280,
    height: 640,
    variants: [
      { scale: 1, name: 'github-social-1280x640.png' },
      { scale: 2, name: 'github-social-2560x1280.png' }
    ],
    check: () => {
      const box = document.querySelector('.content').getBoundingClientRect();
      for (const sel of ['.title .line1', '.title .line2']) {
        const el = document.querySelector(sel);
        const range = document.createRange();
        range.selectNodeContents(el);
        const r = range.getBoundingClientRect();
        if (r.left < box.left - 1) throw new Error(`GitHub headline line overflows (${sel}: ${r.width.toFixed(1)}px)`);
        if (r.right > 1280 - 40) throw new Error(`GitHub headline line is too close to the right edge (${sel})`);
      }
      const bottomBar = document.querySelector('.bottom').getBoundingClientRect();
      const phone = document.querySelector('.phone').getBoundingClientRect();
      const lastRow = document.querySelector('.actions').getBoundingClientRect();
      if (lastRow.bottom > bottomBar.top - 8) throw new Error('GitHub content collides with the credits bar');
      if (phone.right > box.left - 20) throw new Error('GitHub phone mockup collides with the text column');
      if (phone.bottom > bottomBar.top - 8) throw new Error('GitHub phone mockup collides with the credits bar');
      const credits = document.querySelector('.credits').getBoundingClientRect();
      const faculty = document.querySelector('.faculty').getBoundingClientRect();
      if (credits.left < faculty.right + 12) throw new Error('GitHub credits collide with the faculty block');
      if (faculty.left < 40) throw new Error('GitHub faculty block is too close to the left edge');
    }
  }
];

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    for (const target of TARGETS) {
      for (const { scale, name } of target.variants) {
        const page = await browser.newPage({
          viewport: { width: target.width, height: target.height },
          deviceScaleFactor: scale
        });
        const fileUrl = 'file:///' + path.join(BANNER_DIR, target.html).replace(/\\/g, '/');
        await page.goto(fileUrl, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(650);
        const result = await page.evaluate(({ selector, checkSource, checkName }) => {
          // eslint-disable-next-line no-new-func
          const check = new Function('return (' + checkSource + ')()');
          if (!document.fonts.check('400 84px Lalezar')) throw new Error('Lalezar display font did not load');
          if (!document.fonts.check('600 16px "Readex Pro"')) throw new Error('Readex Pro text font did not load');
          const root = document.querySelector(selector);
          if (!root) throw new Error('Missing root element ' + selector);
          check();
          const rect = root.getBoundingClientRect();
          return { w: Math.round(rect.width), h: Math.round(rect.height), check: checkName };
        }, { selector: target.selector, checkSource: target.check.toString(), checkName: target.html });
        if (result.w !== target.width || result.h !== target.height) {
          throw new Error(`Unexpected canvas size for ${target.html}: ${result.w}×${result.h}`);
        }
        const out = path.join(BANNER_DIR, name);
        await page.locator(target.selector).screenshot({ path: out });
        await page.close();
        const size = fs.statSync(out).size;
        console.log(`[banner] ${name} — ${result.w}×${result.h} @${scale}x — ${(size / 1024).toFixed(0)} KB`);
      }
    }
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
