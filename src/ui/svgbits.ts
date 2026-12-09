/** Procedural SVG pieces: desk wood, paper grain, desk props, 7-segment digits. */
import { seeded } from '../game/flip';

export const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** The scratched wooden desk, used as a fixed background. */
export function deskSvg(seed = 11): string {
  const r = seeded(seed);
  let scratches = '';
  for (let k = 0; k < 140; k++) {
    const x = r() * 800, y = r() * 1200, len = 10 + r() * 90, a = (r() - 0.5) * 0.9 + (r() < 0.2 ? 1.2 : 0);
    const light = r() < 0.7;
    scratches += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(Math.cos(a) * len / 2).toFixed(1)} ${(Math.sin(a) * len / 2 + (r() - 0.5) * 3).toFixed(1)} ${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len).toFixed(1)}" stroke="${light ? '#f0d2a4' : '#2a160a'}" stroke-width="${(0.4 + r() * 0.8).toFixed(2)}" opacity="${(0.15 + r() * 0.3).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice" width="800" height="1200">
<defs>
<filter id="w" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.005 0.09" numOctaves="4" seed="4" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .1  0 0 0 0 .04  2.8 0 0 0 -1.15" result="g"/>
<feTurbulence type="fractalNoise" baseFrequency="0.0016 0.028" numOctaves="2" seed="11" result="n2"/>
<feColorMatrix in="n2" type="matrix" values="0 0 0 0 .93  0 0 0 0 .74  0 0 0 0 .5  1.5 0 0 0 -.62" result="hl"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="hl"/><feMergeNode in="g"/></feMerge>
</filter>
<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="2" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="20"/></filter>
</defs>
<rect width="800" height="1200" fill="#9c6a40" filter="url(#w)"/>
<path d="M0 410H800M0 820H800" stroke="#3b220f" stroke-width="3" opacity=".75"/>
<path d="M0 413H800M0 823H800" stroke="#d6a676" stroke-width="1" opacity=".4"/>
${scratches}
<g filter="url(#b)" opacity=".6"><circle cx="70" cy="560" r="17" fill="#1d2c78"/><circle cx="96" cy="574" r="4" fill="#1d2c78"/><ellipse cx="730" cy="900" rx="20" ry="11" fill="#1b2660"/><circle cx="706" cy="924" r="3" fill="#1b2660"/><circle cx="640" cy="180" r="9" fill="#1b2660"/></g>
</svg>`;
}

/** Fine photocopy grain tile. */
export const grainSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="3" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 .25  0 0 0 0 .2  0 0 0 0 .14  1.5 0 0 0 -.6"/></filter><rect width="220" height="220" filter="url(#g)"/></svg>`;

/** Notebook paper fibre tile. */
export const paperSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 .4  0 0 0 0 .3  0 0 0 0 .15  .9 0 0 0 -.4"/></filter><rect width="180" height="180" filter="url(#p)"/></svg>`;

/** Brown wrapping-paper crumple tile. */
export const crumpleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260"><filter id="c" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="21" stitchTiles="stitch" result="n"/><feDiffuseLighting in="n" lighting-color="#fff" surfaceScale="2.4"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting></filter><rect width="260" height="260" filter="url(#c)"/></svg>`;

export const PROPS = {
  geo: `<svg viewBox="-4 -4 172 80" width="172" height="80" aria-hidden="true"><rect width="164" height="72" rx="5" fill="#8fc1d6" fill-opacity=".5" stroke="#3e6f85" stroke-width="1.2"/><rect x="5" y="5" width="154" height="11" fill="#f4f0e3" stroke="#8a8370" stroke-width=".5"/><path d="M10 16v-4M18 16v-6M26 16v-4M34 16v-6M42 16v-4M50 16v-6M58 16v-4M66 16v-6M74 16v-4M82 16v-6M90 16v-4M98 16v-6M106 16v-4M114 16v-6M122 16v-4M130 16v-6M138 16v-4M146 16v-6M154 16v-4" stroke="#444" stroke-width=".5"/><path d="M14 66 A28 28 0 0 1 70 66 Z" fill="#f2efe4" fill-opacity=".7" stroke="#6d6b62" stroke-width=".7"/><path d="M42 66 L42 40 M42 66 L22 46 M42 66 L62 46" stroke="#8a877c" stroke-width=".35"/><path d="M78 66 L78 24 L118 66Z" fill="#f2efe4" fill-opacity=".55" stroke="#6d6b62" stroke-width=".7"/><path d="M126 24 L148 66 M126 24 L138 64" stroke="#9aa1a6" stroke-width="2.2" stroke-linecap="round"/><circle cx="126" cy="24" r="3.2" fill="#c7cbce" stroke="#6b7074" stroke-width=".6"/><rect x="140" y="20" width="14" height="10" rx="1.5" fill="#c0392b" opacity=".85"/><path d="M8 8 L150 64" stroke="#fff" stroke-width="2" opacity=".25"/></svg>`,
  pen: `<svg viewBox="-8 -10 180 20" width="180" height="20" aria-hidden="true"><rect x="0" y="-4.5" width="150" height="9" rx="2" fill="#e9f0f2" fill-opacity=".6" stroke="#8fa2ab" stroke-width=".6"/><rect x="12" y="-1.1" width="118" height="2.2" fill="#2346b5" opacity=".85"/><path d="M150 -4.5 L164 -1 L164 1 L150 4.5Z" fill="#d9dfe1" stroke="#8fa2ab" stroke-width=".5"/><path d="M164 -.8 L168 0 L164 .8Z" fill="#555"/><rect x="-6" y="-5.5" width="38" height="11" rx="2.5" fill="#1f43ad"/><rect x="2" y="-8" width="28" height="3" rx="1" fill="#1a3a96"/><rect x="2" y="-3" width="148" height="1.2" fill="#fff" opacity=".45"/></svg>`,
  pencil: `<svg viewBox="-3 -1 84 11" width="84" height="11" aria-hidden="true"><path d="M0 0 l-2 2 1 2 -1 2 2 3 L60 9 V0Z" fill="#8b1c1c"/><rect x="0" y="3" width="60" height="3" fill="#1d1a18"/><path d="M0 0 l-2 2 1 2 -1 2 2 3" fill="none" stroke="#e1c18f" stroke-width="1.2"/><path d="M60 0 L78 4.5 L60 9Z" fill="#e4c08b"/><path d="M73 3.3 L78 4.5 L73 5.7Z" fill="#3a3734"/></svg>`,
  eraser: `<svg viewBox="0 0 36 20" width="36" height="20" aria-hidden="true"><rect width="36" height="20" rx="3" fill="#f3eee3"/><rect x="20" width="16" height="20" rx="3" fill="#6f8fbf"/><rect x="20" width="4" height="20" fill="#6f8fbf"/><path d="M3 4 q4 2 8 0 M5 14 q5 -2 9 1" stroke="#9b958a" stroke-width=".8" fill="none" opacity=".6"/></svg>`,
  heart: `<svg viewBox="0 -6 60 60" width="60" height="60" aria-hidden="true"><g fill="none" stroke-linecap="round"><g stroke="#2e1708" stroke-width="1.7" opacity=".85"><path d="M14 8 C14 0 26 -2 26 7 C26 -2 38 0 38 8 C38 17 26 23 26 29 C26 23 14 17 14 8Z"/><path d="M4 26 L48 4 M44 3 L49 4 L46 8"/></g><path transform="translate(.9 .9)" stroke="#e3b583" stroke-width=".7" opacity=".7" d="M14 8 C14 0 26 -2 26 7 C26 -2 38 0 38 8 C38 17 26 23 26 29 C26 23 14 17 14 8Z"/></g><text x="17" y="15" font-family="Kalam" font-size="7.5" fill="#2e1708" opacity=".85">R + S</text><text x="4" y="48" font-family="Kalam" font-size="9" fill="#2e1708" opacity=".6">VII-B '96</text></svg>`,
};

const SEG: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };

/** 7-segment digits as SVG markup, with faint unlit segments like a real LED panel. */
export function sevenSeg(text: string, x: number, y: number, h: number, on = '#ffd21a', off = 'rgba(255,214,40,.08)'): string {
  const w = h * 0.52, t = h * 0.13, gap = h * 0.22, L = h / 2 - 1.5 * t, i = 0.45;
  let cx = x, out = '';
  const rect = (rx: number, ry: number, rw: number, rh: number, fill: string) =>
    `<rect x="${(rx + i).toFixed(2)}" y="${(ry + i).toFixed(2)}" width="${(rw - 2 * i).toFixed(2)}" height="${(rh - 2 * i).toFixed(2)}" fill="${fill}"/>`;
  for (const ch of text) {
    if (ch === '.') { out += rect(cx - gap * 0.35, y + h - t, t + 2 * i, t + 2 * i, on); cx += t + gap * 0.25; continue; }
    if (ch === '/') { out += `<line x1="${cx}" y1="${y + h}" x2="${cx + w * 0.55}" y2="${y}" stroke="${on}" stroke-width="${t * 0.85}"/>`; cx += w * 0.55 + gap; continue; }
    if (ch === ' ') { cx += w * 0.6; continue; }
    const lit = SEG[ch] ?? '';
    const R: Record<string, number[]> = {
      a: [cx + t, y, w - 2 * t, t], d: [cx + t, y + h - t, w - 2 * t, t], g: [cx + t, y + h / 2 - t / 2, w - 2 * t, t],
      b: [cx + w - t, y + t, t, L], c: [cx + w - t, y + h / 2 + t / 2, t, L], e: [cx, y + h / 2 + t / 2, t, L], f: [cx, y + t, t, L],
    };
    for (const s in R) out += rect(R[s][0], R[s][1], R[s][2], R[s][3], lit.includes(s) ? on : off);
    cx += w + gap;
  }
  const skew = ((y + h / 2) * 0.12).toFixed(2);
  return `<g transform="translate(${skew} 0) skewX(-6.8)">${out}</g>`;
}

export function sevenSegWidth(text: string, h: number): number {
  const w = h * 0.52, t = h * 0.13, gap = h * 0.22;
  let cx = 0;
  for (const ch of text) cx += ch === '.' ? t + gap * 0.25 - gap * 0 : ch === '/' ? w * 0.55 + gap : ch === ' ' ? w * 0.6 : w + gap;
  return cx - gap;
}

/** Shared SVG filters (hand-drawn wobble, ink bleed), injected once into the page. */
export const SHARED_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<filter id="wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter>
<pattern id="tvscan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1.1" fill="#000" opacity=".38"/></pattern>
<filter id="inkbleed"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="1" seed="5" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="0.8"/></filter>
</defs></svg>`;
