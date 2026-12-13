#!/usr/bin/env node
// Regenerates the device images in public/landing/img/devices/ from the drawings in
// design/devices.html (its ?export mode), so the sheet and the assets never drift.
// Usage: npm run export:devices   (needs Google Chrome; set CHROME=/path/to/chrome to override)
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const page = join(root, 'design/devices.html');
const outDir = join(root, 'public/landing/img/devices');
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const headless = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check'];

const dom = execFileSync(chrome, [...headless, '--dump-dom', `${pathToFileURL(page).href}?export`], {
  encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'],
});
const svgs = [...dom.matchAll(/<svg\b[^>]*\bdata-asset="([^"]+)"[^>]*>[\s\S]*?<\/svg>/g)];
if (svgs.length === 0) throw new Error(`No SVGs found in ${page}?export. Did the page fail to render?`);

mkdirSync(outDir, { recursive: true });
for (const [markup, name] of svgs) {
  const svg = markup.replace(/\sdata-asset="[^"]*"/, '');
  const openTag = svg.slice(0, svg.indexOf('>'));
  const w = Math.ceil(Number(openTag.match(/\swidth="([\d.]+)"/)[1]));
  const h = Math.ceil(Number(openTag.match(/\sheight="([\d.]+)"/)[1]));
  const svgFile = join(outDir, `${name}.svg`), pngFile = join(outDir, `${name}.png`);
  writeFileSync(svgFile, `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`);
  // 2x PNG with a transparent background
  execFileSync(chrome, [...headless, '--default-background-color=00000000', '--force-device-scale-factor=2',
    `--window-size=${w},${h}`, `--screenshot=${pngFile}`, pathToFileURL(svgFile).href], { stdio: 'ignore' });
  console.log(`${name}: ${w * 2}×${h * 2} px`);
}
