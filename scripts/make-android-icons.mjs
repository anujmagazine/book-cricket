// Draws the Android launcher icons and launch screens from public/icons/icon.svg.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const RES = 'android/app/src/main/res';
const BG = '#8a5a32';
const svg = readFileSync('public/icons/icon.svg', 'utf8');
const square = svg.replace('rx="96"', 'rx="0"');
const browser = await chromium.launch();
const page = await browser.newPage();

async function draw(w, h, inner, file, { scale = 1, bg = BG, round = false } = {}) {
  await page.setViewportSize({ width: w, height: h });
  const s = Math.min(w, h) * scale;
  await page.setContent(`<html><body style="margin:0">
    <div style="width:${w}px;height:${h}px;background:${bg};display:flex;align-items:center;justify-content:center">
      <div style="width:${s}px;height:${s}px;${round ? 'border-radius:50%;overflow:hidden;' : ''}">${inner}</div>
    </div><style>svg{display:block;width:100%;height:100%}</style></body></html>`);
  writeFileSync(file, await page.screenshot({ omitBackground: bg === 'transparent', clip: { x: 0, y: 0, width: w, height: h } }));
}

const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(dens)) {
  const dir = `${RES}/mipmap-${d}`;
  await draw(48 * k, 48 * k, svg, `${dir}/ic_launcher.png`, { bg: 'transparent' });
  await draw(48 * k, 48 * k, square, `${dir}/ic_launcher_round.png`, { bg: 'transparent', round: true });
  // adaptive foreground: the launcher crops to the middle 66%, so draw the art at 64% on the desk colour
  await draw(108 * k, 108 * k, square, `${dir}/ic_launcher_foreground.png`, { scale: 0.64 });
}

// launch screens: the icon centred on the desk colour, at each existing splash size
const sizeOf = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
for (const dir of readdirSync(RES).filter((d) => d.startsWith('drawable'))) {
  const f = `${RES}/${dir}/splash.png`;
  if (!existsSync(f)) continue;
  const [w, h] = sizeOf(f);
  await draw(w, h, svg, f, { scale: 0.32, bg: '#6b4426' });
}
await browser.close();
console.log('android icons written');
