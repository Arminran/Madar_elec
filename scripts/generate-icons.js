#!/usr/bin/env node
'use strict';

/**
 * Renders the app icon (SVG → PNG / ICO) for Windows, Android and the web bundle.
 * Run after changing assets/app/icon.svg or icon-foreground.svg.
 */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const APP_ASSETS = path.join(ROOT, 'assets', 'app');
const ANDROID_RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const DESKTOP_BUILD = path.join(ROOT, 'desktop', 'build');
const TMP = path.join(ROOT, '.cache', 'icons');

const LEGACY_DENSITIES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const FOREGROUND_DENSITIES = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

async function render(svgPath, size, outPath) {
  await fs.promises.mkdir(path.dirname(outPath), { recursive: true });
  await sharp(svgPath, { density: Math.max(96, Math.ceil((size / 1024) * 384 * 4)) })
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function main() {
  const iconSvg = path.join(APP_ASSETS, 'icon.svg');
  const fgSvg = path.join(APP_ASSETS, 'icon-foreground.svg');
  await fs.promises.mkdir(TMP, { recursive: true });
  await fs.promises.mkdir(APP_ASSETS, { recursive: true });
  await fs.promises.mkdir(DESKTOP_BUILD, { recursive: true });

  // Web / PWA style icons.
  for (const s of [512, 256, 192, 128, 64]) {
    await render(iconSvg, s, path.join(APP_ASSETS, `icon-${s}.png`));
  }

  // Desktop build resources.
  await render(iconSvg, 512, path.join(DESKTOP_BUILD, 'icon.png'));

  // Multi-resolution Windows .ico.
  const icoSizes = [256, 128, 64, 48, 32, 24, 16];
  const icoPngs = [];
  for (const s of icoSizes) {
    const p = path.join(TMP, `ico-${s}.png`);
    await render(iconSvg, s, p);
    icoPngs.push(p);
  }
  const pngToIco = (await import('png-to-ico')).default;
  const icoBuf = await pngToIco(icoPngs);
  await fs.promises.writeFile(path.join(DESKTOP_BUILD, 'icon.ico'), icoBuf);

  // Android legacy + adaptive foreground icons.
  for (const [density, size] of Object.entries(LEGACY_DENSITIES)) {
    await render(iconSvg, size, path.join(ANDROID_RES, `mipmap-${density}`, 'ic_launcher.png'));
    await render(iconSvg, size, path.join(ANDROID_RES, `mipmap-${density}`, 'ic_launcher_round.png'));
  }
  for (const [density, size] of Object.entries(FOREGROUND_DENSITIES)) {
    await render(fgSvg, size, path.join(ANDROID_RES, `mipmap-${density}`, 'ic_launcher_foreground.png'));
  }

  console.log('[icons] generated web PNGs, Windows ICO and Android mipmaps');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
