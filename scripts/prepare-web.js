#!/usr/bin/env node
'use strict';

/**
 * Builds the shared web bundle from the original single-file HTML app.
 * The original file is never modified. The output is a self-contained
 * web/index.html (same logic + UI) with the new landing page and the
 * small native download bridge added on top.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '1a2bb81ae86de275c451.html');
const OUT = path.join(ROOT, 'web');
const LANDING = path.join(ROOT, 'landing');

function mustReplace(html, needle, replacement, label) {
  if (!html.includes(needle)) throw new Error(`prepare-web: anchor not found (${label})`);
  return html.replace(needle, replacement);
}

function main() {
  let html = fs.readFileSync(SRC, 'utf8');
  const css = fs.readFileSync(path.join(LANDING, 'landing.css'), 'utf8');
  const markup = fs.readFileSync(path.join(LANDING, 'landing.html'), 'utf8');
  const controller = fs.readFileSync(path.join(LANDING, 'landing.js'), 'utf8');

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'assets', 'brand'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'assets', 'app'), { recursive: true });

  // Brand assets used by the landing page and window / launcher icons.
  fs.copyFileSync(
    path.join(ROOT, 'assets', 'brand', 'kntu-official-logo.png'),
    path.join(OUT, 'assets', 'brand', 'kntu-official-logo.png')
  );
  for (const icon of ['icon-256.png', 'icon-512.png']) {
    const from = path.join(ROOT, 'assets', 'app', icon);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(OUT, 'assets', 'app', icon));
  }

  // Document title and icon / theme colour.
  html = mustReplace(
    html,
    /<title>[^<]*<\/title>/.exec(html)[0],
    '<title>مدار | درس مدار های الکتریکی</title><meta name="theme-color" content="#102e3b"><link rel="icon" type="image/png" href="assets/app/icon-256.png">',
    'title'
  );

  // Landing styles live in the document head; body is opened explicitly so
  // the landing overlay is visible from the very first paint.
  const headInjection =
    `<style id="lp-landing-css">\n${css}\n</style>` +
    `<body class="lp-open"><header inert aria-hidden="true">`;
  html = mustReplace(
    html,
    '<header><div><svg width="40"',
    headInjection + '<div><svg width="40"',
    'header'
  );
  html = mustReplace(
    html,
    '<main><dialog id="review5"',
    '<main inert aria-hidden="true"><dialog id="review5"',
    'main'
  );

  // Native-friendly download helper. Electron keeps the normal anchor
  // download (handled by the main process save dialog); the Android shell
  // injects window.MadarNative.saveBase64.
  const oldDownload = "function download(blob,ext,filename='circuit'){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}";
  const newDownload = `function download(blob,ext,filename='circuit'){
 const fullName=filename+'.'+ext;
 if(window.MadarNative&&typeof window.MadarNative.saveBase64==='function'&&typeof FileReader!=='undefined'){
  const reader=new FileReader();
  reader.onload=()=>{try{const data=String(reader.result);const b64=data.slice(data.indexOf(',')+1);window.MadarNative.saveBase64(fullName,blob.type||'application/octet-stream',b64)}catch(err){if(window.MadarNative.notify)window.MadarNative.notify('ذخیرهٔ فایل ناموفق بود.')}};
  reader.onerror=()=>{if(window.MadarNative.notify)window.MadarNative.notify('خواندن فایل برای ذخیره ناموفق بود.')};
  reader.readAsDataURL(blob);
  return;
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fullName;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}`;
  html = mustReplace(html, oldDownload, newDownload, 'download helper');

  // Landing markup + controller go after every original script so the app
  // initialises first while remaining completely covered and inert.
  const tail = markup + '\n<script>\n' + controller + '\n</script>\n';
  const closing = '</body></html>';
  const idx = html.lastIndexOf(closing);
  if (idx < 0) throw new Error('prepare-web: closing body/html not found');
  html = html.slice(0, idx) + tail + html.slice(idx);

  fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

  const scans = (html.match(/data:image\/jpeg/g) || []).length;
  console.log(`[prepare-web] web/index.html written (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MB, ${scans} embedded scans)`);
}

main();
