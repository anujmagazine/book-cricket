/**
 * Procedural textbook pages. Body text is drawn as grey "word" bars in an SVG
 * background (cached per page); headings, page numbers and margin scribbles
 * are real text on top. Everything is invented: no real book content.
 */
import { seeded, type Rng } from '../game/flip';
import { svgUrl } from './svgbits';

export const PAGE_W = 186;
export const PAGE_H = 258;

export type Subject = 'Science' | 'History' | 'Geography';

const TITLES: Record<Subject, string[]> = {
  Science: ['Plants and Their Parts', 'Simple Machines at Home', 'Magnets Around Us', 'Heat and Temperature', 'How Sound Travels', 'Layers of the Soil', 'The Water Cycle', 'Our Body’s Framework', 'Acids in the Kitchen', 'Mirrors and Images', 'Forces in Daily Life', 'Living and Non-living', 'Watching the Weather', 'Small Electric Circuits', 'Seeds and Sprouting', 'Air We Breathe'],
  History: ['The First Villages', 'Kingdoms of the Plains', 'Traders and Travellers', 'Forts and Palaces', 'Temples and Their Builders', 'Life in Old Towns', 'Coins and Inscriptions', 'Rivers and Early Towns', 'Rulers and Their Courts', 'Crafts of the Past', 'Roads, Rest Houses and Inns', 'Farmers Through the Ages'],
  Geography: ['Maps and Directions', 'Our Earth in Space', 'Rivers of the Plains', 'The Monsoon Winds', 'Hills and Plateaus', 'Forests and Wildlife', 'Coasts and Islands', 'Soils and Crops', 'Weather and Seasons', 'Deserts of the World', 'Lines on the Globe', 'Villages and Cities'],
};
const SUBHEADS = ['Let us find out', 'Do you know?', 'Activity', 'Think and answer', 'Let us recall', 'Look around you', 'Something to do', 'Key words', 'A closer look', 'What we have learnt'];
const SCRIBBLES = ['imp!!', 'V. IMP', 'ask Sir', 'Q. 3', 'exam?', 'learn', '6!!', 'see p. 42', 'doubt', 'test on Mon', '★', 'tick'];

export interface BookInfo { pages: number; subject: Subject; seed: number; chapters: { start: number; num: number; title: string }[] }

export function makeBookInfo(pages: number, rng: Rng): BookInfo {
  const subjects: Subject[] = ['Science', 'History', 'Geography'];
  const subject = subjects[Math.floor(rng() * 3)];
  const seed = Math.floor(rng() * 1e9);
  const titles = TITLES[subject].slice();
  const chapters: BookInfo['chapters'] = [];
  let p = 7, num = 1;
  while (p < pages - 6) {
    const title = titles.splice(Math.floor(rng() * titles.length), 1)[0] ?? `Revision ${num}`;
    chapters.push({ start: p, num, title });
    p += 14 + Math.floor(rng() * 14);
    if (p % 2 === 0) p += 1; // chapters start on a right-hand (odd) page
    num++;
  }
  return { pages, subject, seed, chapters };
}

function chapterAt(book: BookInfo, page: number) {
  let ch = book.chapters[0];
  for (const c of book.chapters) if (c.start <= page) ch = c;
  return ch;
}

interface Block { kind: 'para' | 'fig' | 'box' | 'sub' | 'chap'; y: number; h: number; lines?: number; text?: string; fig?: number }

function layout(book: BookInfo, page: number, r: Rng) {
  const ch = chapterAt(book, page);
  const blocks: Block[] = [];
  let y = 26;
  if (ch.start === page) {
    blocks.push({ kind: 'chap', y, h: 44, text: ch.title });
    y += 48;
  }
  let sec = 1 + Math.floor((page - ch.start) / 3);
  while (y < 226) {
    const room = 232 - y;
    const roll = r();
    if (roll < 0.17 && room > 40) { blocks.push({ kind: 'sub', y, h: 12, text: r() < 0.6 ? `${ch.num}.${sec++}  ${SUBHEADS[Math.floor(r() * SUBHEADS.length)]}` : SUBHEADS[Math.floor(r() * SUBHEADS.length)] }); y += 14; continue; }
    if (roll < 0.38 && room > 92 && !blocks.some((b) => b.kind === 'fig')) { blocks.push({ kind: 'fig', y, h: 78, fig: Math.floor(r() * 5), text: `Fig. ${ch.num}.${1 + Math.floor(r() * 6)}` }); y += 84; continue; }
    if (roll < 0.45 && room > 50) { blocks.push({ kind: 'box', y, h: 40, lines: 4 }); y += 46; continue; }
    const lines = Math.min(3 + Math.floor(r() * 7), Math.floor((room - 2) / 6.2));
    if (lines < 2) break;
    blocks.push({ kind: 'para', y, h: lines * 6.2, lines });
    y += lines * 6.2 + 5;
  }
  return { ch, blocks };
}

function bars(r: Rng, x: number, y: number, w: number, lines: number, indent = true): string {
  let s = '';
  for (let k = 0; k < lines; k++) {
    const last = k === lines - 1;
    const ind = k === 0 && indent ? 7 : 0;
    const lw = last ? w * (0.25 + r() * 0.55) : w - ind;
    let cx = x + ind;
    while (cx < x + ind + lw - 3) {
      const ww = Math.min(3 + r() * 15, x + ind + lw - cx);
      s += `<rect x="${cx.toFixed(1)}" y="${(y + k * 6.2).toFixed(1)}" width="${ww.toFixed(1)}" height="2.1" opacity="${(0.55 + r() * 0.3).toFixed(2)}"/>`;
      cx += ww + 1.7;
    }
  }
  return s;
}

function figure(kind: number, x: number, y: number, w: number, r: Rng): string {
  const h = 62;
  const box = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#5b5242" stroke-width=".5"/>`;
  const cx = x + w / 2, cy = y + h / 2;
  const g = (inner: string) => `${box}<g fill="none" stroke="#3f382c" stroke-width=".9">${inner}</g>`;
  switch (kind) {
    case 0: // light source, object, shadow
      return g(`<path d="M${x + 16} ${cy + 8} l5 -10 5 10z" fill="#3f382c"/><path d="M${x + 26} ${cy} L${x + 70} ${cy - 18} M${x + 26} ${cy} L${x + 70} ${cy + 18}" stroke-dasharray="3 2"/><rect x="${x + 70}" y="${cy - 14}" width="5" height="28" fill="#3f382c"/><path d="M${x + 75} ${cy - 16} L${x + w - 12} ${cy - 26} L${x + w - 12} ${cy + 26} L${x + 75} ${cy + 16}Z" fill="#3f382c" fill-opacity=".25" stroke="none"/><path d="M${x + w - 12} ${y + 6} V${y + h - 6}"/>`);
    case 1: // simple circuit
      return g(`<rect x="${x + 22}" y="${y + 12}" width="${w - 44}" height="${h - 24}"/><path d="M${cx - 6} ${y + 6} v12 M${cx + 2} ${y + 9} v6" stroke-width="1.6"/><circle cx="${cx}" cy="${y + h - 12}" r="6" fill="#efe6cc"/><path d="M${cx - 4} ${y + h - 16} l8 8 M${cx + 4} ${y + h - 16} l-8 8"/><path d="M${x + 22} ${cy} l-6 -6" stroke-width="1.2"/>`);
    case 2: { // map with a river and towns
      let towns = '';
      for (let i = 0; i < 4; i++) towns += `<circle cx="${x + 20 + r() * (w - 40)}" cy="${y + 12 + r() * (h - 24)}" r="1.8" fill="#3f382c"/>`;
      return g(`<path d="M${x + 6} ${y + h - 14} Q${x + 40} ${y + 10} ${cx} ${cy} T${x + w - 6} ${y + 14}" stroke-width="1.6"/><path d="M${x + 8} ${y + 8} h12 M${x + 14} ${y + 2} v12"/><text x="${x + 11}" y="${y + 6}" font-size="5" fill="#3f382c" stroke="none" font-family="serif">N</text>${towns}`);
    }
    case 3: // plant with labels
      return g(`<path d="M${cx} ${y + h - 8} V${y + 14}"/><path d="M${cx} ${y + 34} q-18 -6 -22 -18 q14 0 22 14 M${cx} ${y + 26} q16 -8 20 -18 q-14 2 -20 14"/><path d="M${cx} ${y + h - 8} l-8 6 M${cx} ${y + h - 8} l6 7 M${cx} ${y + h - 8} l1 8"/><path d="M${cx + 24} ${y + 14} h22 M${cx - 26} ${y + 20} h-24 M${cx + 8} ${y + h - 6} h30" stroke-width=".5"/>`);
    default: { // bar chart
      let s = `<path d="M${x + 14} ${y + 6} V${y + h - 8} H${x + w - 8}"/>`;
      for (let i = 0; i < 6; i++) { const bh = 8 + r() * (h - 22); s += `<rect x="${x + 22 + i * ((w - 36) / 6)}" y="${y + h - 8 - bh}" width="${(w - 36) / 6 - 5}" height="${bh}" fill="#3f382c" fill-opacity=".35"/>`; }
      return g(s);
    }
  }
}

const cache = new Map<string, { bg: string; html: string }>();

/** Returns the inner HTML of a page plus its background (cached). */
export function pageContent(book: BookInfo, page: number): { bg: string; html: string } {
  const key = `${book.seed}:${page}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = seeded(book.seed + page * 7919);
  const right = page % 2 === 1;
  const x = right ? 16 : 12, w = PAGE_W - 28;
  const { ch, blocks } = layout(book, page, r);
  let svg = '', html = '';
  for (const b of blocks) {
    if (b.kind === 'para') svg += `<g fill="#6e665a">${bars(r, x, b.y, w, b.lines!)}</g>`;
    if (b.kind === 'box') svg += `<rect x="${x}" y="${b.y}" width="${w}" height="${b.h}" fill="#e7dcbd" stroke="#6e665a" stroke-width=".5"/><g fill="#6e665a">${bars(r, x + 6, b.y + 7, w - 12, 5, false)}</g>`;
    if (b.kind === 'fig') {
      svg += figure(b.fig!, x + 6, b.y, w - 12, r);
      html += `<div class="pg-cap" style="top:${b.y + 66}px">${b.text}</div>`;
    }
    if (b.kind === 'sub') html += `<div class="pg-sub" style="top:${b.y - 3}px;left:${x}px">${b.text}</div>`;
    if (b.kind === 'chap') {
      html += `<div class="pg-chapno" style="top:${b.y - 2}px">CHAPTER ${ch.num}</div><div class="pg-chap" style="top:${b.y + 9}px">${b.text}</div>`;
      svg += `<path d="M${x + 30} ${b.y + 40} H${x + w - 30}" stroke="#6e665a" stroke-width=".6"/>`;
    }
  }
  // pen underline across a line of text, sometimes
  const paras = blocks.filter((b) => b.kind === 'para');
  if (paras.length && r() < 0.3) {
    const p = paras[Math.floor(r() * paras.length)];
    const ly = p.y + 2.8 + 6.2 * Math.floor(r() * p.lines!);
    svg += `<path d="M${x + 4} ${ly.toFixed(1)} q${w / 2} ${(r() - 0.5) * 2} ${w - 10} ${(r() - 0.5) * 1.5}" stroke="#2c48a8" stroke-width=".8" fill="none" opacity=".75"/>`;
  }
  // age spots
  for (let i = 0; i < 3; i++) if (r() < 0.5) svg += `<circle cx="${(r() * PAGE_W).toFixed(0)}" cy="${(r() * PAGE_H).toFixed(0)}" r="${(0.8 + r() * 2.2).toFixed(1)}" fill="#a77d3c" opacity=".14"/>`;
  // running head
  const head = right ? ch.title.toUpperCase() : `${book.subject.toUpperCase()} · CLASS VII`;
  if (ch.start !== page) html += `<div class="pg-rh ${right ? 'r' : 'l'}">${head}</div>`;
  // margin scribble
  if (r() < 0.32) {
    const txt = SCRIBBLES[Math.floor(r() * SCRIBBLES.length)];
    const top = 40 + r() * 170;
    const rot = (r() - 0.5) * 24;
    html += `<div class="pg-scrib" style="top:${top.toFixed(0)}px;${right ? 'right' : 'left'}:${(2 + r() * 6).toFixed(0)}px;transform:rotate(${rot.toFixed(0)}deg)">${txt}</div>`;
  }
  if (r() < 0.12) html += `<div class="pg-star" style="top:${(60 + r() * 140).toFixed(0)}px;${right ? 'right' : 'left'}:3px">★</div>`;
  html += `<div class="pg-num ${right ? 'r' : 'l'}">${page}</div>`;
  const bg = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE_W} ${PAGE_H}" width="${PAGE_W}" height="${PAGE_H}">${svg}</svg>`);
  const out = { bg, html };
  cache.set(key, out);
  if (cache.size > 400) cache.delete(cache.keys().next().value as string);
  return out;
}

export function fillPage(el: HTMLElement, book: BookInfo, page: number) {
  const c = pageContent(book, page);
  el.innerHTML = `<div class="pg-ink"></div>${c.html}`;
  (el.firstElementChild as HTMLElement).style.backgroundImage = c.bg;
  el.dataset.page = String(page);
  el.classList.toggle('odd', page % 2 === 1);
  el.classList.toggle('even', page % 2 === 0);
}
