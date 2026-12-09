/**
 * The textbook on the desk: brown-paper cover with a name label, and a 3D
 * page riffle built from CSS transforms driven by the Web Animations API.
 */
import type { Spread } from '../game/flip';
import * as sfx from '../audio';
import { fillPage, PAGE_H, PAGE_W, type BookInfo } from './pages';
import { svgUrl, crumpleSvg } from './svgbits';

export interface Label { name: string; cls: string; subject: string; roll: string }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function coverSvg(l: Label): string {
  const name = l.name.trim() ? esc(l.name.trim()).slice(0, 18) : '';
  return `<svg viewBox="0 0 ${PAGE_W} ${PAGE_H}" width="100%" height="100%" aria-hidden="true">
  <rect width="${PAGE_W}" height="${PAGE_H}" fill="#b3834f"/>
  <rect width="11" height="${PAGE_H}" fill="#7a5229" opacity=".35"/>
  <path d="M11 0V${PAGE_H}" stroke="#5e3d1d" stroke-width=".8" opacity=".6"/>
  <path d="M30 232 L92 200 M116 30 L176 92 M44 156 l32 -9" stroke="#7d5530" stroke-width=".6" opacity=".35"/>
  <rect x="148" y="-8" width="18" height="38" fill="#f2e7b4" opacity=".45" transform="rotate(38 157 11)"/>
  <g transform="translate(34 26) rotate(-1.6)">
    <rect width="122" height="86" fill="#fbf8ee"/>
    <rect x="3" y="3" width="116" height="80" fill="none" stroke="#2e57a6" stroke-width="1.1"/>
    <rect x="5.5" y="5.5" width="111" height="75" fill="none" stroke="#2e57a6" stroke-width=".45"/>
    <g font-family="Crimson Pro, Georgia, serif" font-size="6" fill="#2e57a6" letter-spacing=".5">
      <text x="10" y="24">NAME</text><text x="10" y="42">CLASS</text><text x="10" y="59">SUBJECT</text><text x="10" y="75">ROLL No.</text>
    </g>
    <path d="M40 26H112M40 44H112M45 61H112M45 77H112" stroke="#2e57a6" stroke-width=".45" stroke-dasharray="1 1.5"/>
    <g font-family="Kalam, cursive" fill="#22409a" filter="url(#inkbleed)">
      <text x="42" y="23" font-size="${name.length > 12 ? 9.5 : 12}" class="cover-name">${name}</text>
      ${name ? '' : '<text x="44" y="23" font-size="8" fill="#8a877c">(write your name)</text>'}
      <text x="42" y="41" font-size="12">${esc(l.cls)}</text>
      <text x="48" y="58" font-size="11">${esc(l.subject)}</text>
      <text x="48" y="75" font-size="12">${esc(l.roll)}</text>
    </g>
  </g>
  <g fill="none" stroke="#22409a" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity=".85" filter="url(#inkbleed)">
    <path d="M28 146 l3 7 8 .8 -6 4.6 2.2 7.6 -7 -4.6 -7 4.6 2.2 -7.6 -6 -4.6 8 -.8z"/>
    <path d="M160 138 l2.4 4.6 5.4 .8 -4 3 1.5 5.3 -4.8 -3 -4.8 3 1.5 -5.3 -4 -3 5.4 -.8z"/>
    <path d="M148 204 l2 4 4.2 .5 -3 2.6 1 4.2 -4 -2.4 -4 2.4 1 -4.2 -3 -2.6 4.2 -.5z"/>
    <g transform="translate(44 220) rotate(-52)"><path d="M0 -5 H27 Q30 -5 30 0 Q30 5 27 5 H0 Q-2.4 0 0 -5Z"/><path d="M30 -1.8 H43 V1.8 H30 M33 -1.8 V1.8 M36 -1.8 V1.8 M39 -1.8 V1.8"/><path d="M5 -1.6 H24"/></g>
    <circle cx="82" cy="214" r="4"/><path d="M79 211 q3 3 6 6"/>
  </g>
  <text x="56" y="178" font-family="Kalam, cursive" font-size="21" fill="#22409a" opacity=".82" transform="rotate(-4 90 170)" filter="url(#inkbleed)">${esc(l.subject.toUpperCase())}</text>
  <text x="110" y="234" font-family="Kalam, cursive" font-size="9" fill="#22409a" opacity=".7">6 6 6 !!</text>
</svg>`;
}

export class BookView {
  readonly el: HTMLElement;
  private bk: HTMLElement;
  private cover: HTMLElement;
  private coverFront: HTMLElement;
  private leftSlot: HTMLElement;
  private rightSlot: HTMLElement;
  private leaves: HTMLElement;
  private ring: HTMLElement;
  private edgesL: HTMLElement;
  private edgesR: HTMLElement;
  private book: BookInfo | null = null;
  private label: Label;
  open = false;
  busy = false;

  constructor(label: Label) {
    this.label = label;
    this.el = document.createElement('div');
    this.el.className = 'book-wrap';
    this.el.innerHTML = `<div class="book closed">
      <div class="edges edges-r"></div><div class="edges edges-l"></div>
      <div class="pg pg-right" aria-hidden="true"></div>
      <div class="leaves" aria-hidden="true"></div>
      <div class="cover">
        <div class="face front"></div>
        <div class="face back"><div class="inside"><div class="pg pg-left" aria-hidden="true"></div></div></div>
      </div>
      <div class="ring" aria-hidden="true"></div></div>`;
    this.bk = this.el.querySelector('.book') as HTMLElement;
    const q = (s: string) => this.el.querySelector(s) as HTMLElement;
    this.cover = q('.cover'); this.coverFront = q('.face.front');
    this.leftSlot = q('.pg-left'); this.rightSlot = q('.pg-right');
    this.leaves = q('.leaves'); this.ring = q('.ring');
    this.edgesL = q('.edges-l'); this.edgesR = q('.edges-r');
    this.renderCover();
  }

  setLabel(label: Label) { this.label = label; this.renderCover(); }

  private renderCover() {
    this.coverFront.innerHTML = coverSvg(this.label);
    this.coverFront.style.setProperty('--crumple', svgUrl(crumpleSvg));
  }

  setBook(b: BookInfo) {
    this.book = b;
    if (this.open) this.close(true);
    this.leftSlot.innerHTML = ''; this.rightSlot.innerHTML = '';
  }

  private setEdges(left: number) {
    if (!this.book) return;
    const frac = left / this.book.pages;
    this.edgesL.style.setProperty('--t', `${(1.5 + frac * 6).toFixed(1)}px`);
    this.edgesR.style.setProperty('--t', `${(1.5 + (1 - frac) * 6).toFixed(1)}px`);
  }

  clearHighlight() { this.ring.innerHTML = ''; this.bk.classList.remove('count-left', 'count-right'); }

  /** Red pencil ring around the page number that counts. */
  highlight(page: number) {
    const right = page % 2 === 1;
    this.bk.classList.toggle('count-right', right);
    this.bk.classList.toggle('count-left', !right);
    this.ring.className = `ring ${right ? 'r' : 'l'}`;
    this.ring.innerHTML = `<svg viewBox="0 0 44 26" width="44" height="26"><path pathLength="1" d="M6 15 C4 6 22 2 34 6 C44 10 41 22 26 23 C12 24 4 19 9 10" fill="none" stroke="#c0281e" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    const p = this.ring.querySelector('path')!;
    if (!reducedMotion()) {
      p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1';
      p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
      sfx.pencilScratch();
    }
  }

  /** Close the book (cover back over the right-hand pages). */
  async close(instant = false) {
    this.clearHighlight();
    if (!this.open) return;
    this.open = false;
    this.bk.classList.remove('open'); this.bk.classList.add('closed');
    if (instant || reducedMotion()) { this.cover.style.transform = ''; return; }
    const a = this.cover.animate(
      [{ transform: 'perspective(1500px) rotateY(-180deg)' }, { transform: 'perspective(1500px) rotateY(0deg)' }],
      { duration: 340, easing: 'cubic-bezier(.45,.05,.55,.95)' },
    );
    this.cover.style.transform = '';
    await a.finished.catch(() => {});
  }

  /** Show the book already lying open at a spread (no animation). */
  showOpen(spread: Spread) {
    if (!this.book) throw new Error('no book');
    this.clearHighlight();
    fillPage(this.rightSlot, this.book, spread.right);
    fillPage(this.leftSlot, this.book, spread.left);
    this.setEdges(spread.left);
    this.open = true;
    this.bk.classList.add('open'); this.bk.classList.remove('closed');
    this.cover.style.transform = 'perspective(1500px) rotateY(-180deg)';
  }

  /**
   * A quick flip for the simple game: the book stays open and three leaves
   * turn over to the new spread in well under a second.
   */
  async turnTo(spread: Spread): Promise<void> {
    if (!this.book) throw new Error('no book');
    if (!this.open || reducedMotion()) {
      if (this.open) await fade(this.el, 0.2, 90);
      this.showOpen(spread);
      if (this.open) await fade(this.el, 1, 140);
      return;
    }
    this.busy = true;
    this.clearHighlight();
    try {
      fillPage(this.rightSlot, this.book, spread.right);
      this.setEdges(spread.left);
      const odd = (p: number) => Math.max(1, Math.min(this.book!.pages - 1, p)) | 1;
      const fronts = [odd(spread.left - 31), odd(spread.left - 13), spread.left - 1];
      this.leaves.innerHTML = '';
      this.leaves.style.zIndex = '40';
      const leafEls = fronts.map((front, i) => {
        const leaf = document.createElement('div');
        leaf.className = 'leaf';
        leaf.style.zIndex = String(60 - i);
        leaf.innerHTML = `<div class="face lf"><div class="pg"></div><i class="shade"></i></div><div class="face lb"><div class="pg"></div><i class="shade"></i></div>`;
        fillPage(leaf.querySelector('.lf .pg') as HTMLElement, this.book!, front);
        fillPage(leaf.querySelector('.lb .pg') as HTMLElement, this.book!, front + 1);
        this.leaves.appendChild(leaf);
        return leaf;
      });
      sfx.riffle(520, 7);
      const anims: Animation[] = [];
      leafEls.forEach((leaf, i) => {
        const last = i === leafEls.length - 1;
        const dur = last ? 460 : 340;
        const z0 = 60 - i, z1 = 100 + i;
        const kf: Keyframe[] = [
          { transform: 'perspective(1400px) rotateY(0deg)', zIndex: z0, offset: 0, easing: 'cubic-bezier(.4,0,.8,.5)' },
          { transform: 'perspective(1400px) rotateY(-89deg)', zIndex: z0, offset: 0.5 },
          { transform: 'perspective(1400px) rotateY(-91deg)', zIndex: z1, offset: 0.51, easing: 'cubic-bezier(.15,.55,.35,1)' },
        ];
        if (last) kf.push({ transform: 'perspective(1400px) rotateY(-183deg)', zIndex: z1, offset: 0.85, easing: 'ease-in-out' });
        kf.push({ transform: 'perspective(1400px) rotateY(-180deg)', zIndex: z1, offset: 1 });
        const delay = i * 90;
        anims.push(leaf.animate(kf, { duration: dur, delay, fill: 'both' }));
        for (const sh of leaf.querySelectorAll<HTMLElement>('.shade')) {
          sh.animate([{ opacity: 0 }, { opacity: 0.35, offset: 0.5 }, { opacity: 0 }], { duration: dur, delay, fill: 'both' });
        }
      });
      await Promise.all(anims.map((a) => a.finished.catch(() => {})));
      fillPage(this.leftSlot, this.book, spread.left);
      this.leaves.innerHTML = '';
      sfx.thud();
    } finally {
      this.busy = false;
    }
  }

  /**
   * Riffle open to a spread. Many leaves flip past with accelerating then
   * slowing rhythm, the last one overshoots and settles, the book lands.
   */
  async flipTo(spread: Spread): Promise<void> {
    if (!this.book) throw new Error('no book');
    this.busy = true;
    this.clearHighlight();
    try {
      if (reducedMotion()) {
        await fade(this.el, 0, 140);
        fillPage(this.rightSlot, this.book, spread.right);
        fillPage(this.leftSlot, this.book, spread.left);
        this.setEdges(spread.left);
        this.open = true;
        this.bk.classList.add('open'); this.bk.classList.remove('closed');
        this.cover.style.transform = 'perspective(1500px) rotateY(-180deg)';
        await fade(this.el, 1, 200);
        return;
      }
      if (this.open) await this.close();
      await wait(60);
      this.setEdges(spread.left);
      fillPage(this.rightSlot, this.book, spread.right);
      this.leftSlot.innerHTML = '<div class="endpaper"></div>';

      // leaf page numbers, climbing to the target spread
      const target = spread.left - 1; // front (odd) page of the last leaf
      const n = Math.max(4, Math.min(11, Math.floor((spread.left - 2) / 2)));
      const step = Math.max(1, Math.floor((target - 1) / (2 * n)) );
      const fronts: number[] = [];
      for (let i = n - 1; i >= 0; i--) {
        const p = target - 2 * step * i;
        if (p >= 1 && !fronts.includes(p)) fronts.push(p);
      }
      this.leaves.innerHTML = '';
      const leafEls = fronts.map((front, i) => {
        const leaf = document.createElement('div');
        leaf.className = 'leaf';
        leaf.style.zIndex = String(60 - i);
        leaf.innerHTML = `<div class="face lf"><div class="pg"></div><i class="shade"></i></div><div class="face lb"><div class="pg"></div><i class="shade"></i></div>`;
        fillPage(leaf.querySelector('.lf .pg') as HTMLElement, this.book!, front);
        fillPage(leaf.querySelector('.lb .pg') as HTMLElement, this.book!, front + 1);
        this.leaves.appendChild(leaf);
        return leaf;
      });

      this.open = true;
      this.leaves.style.zIndex = '20';
      setTimeout(() => { this.leaves.style.zIndex = '40'; }, 230);
      this.bk.classList.add('open'); this.bk.classList.remove('closed');
      sfx.riffle(1150, leafEls.length * 2 + 6);
      const coverAnim = this.cover.animate(
        [{ transform: 'perspective(1500px) rotateY(0deg)' }, { transform: 'perspective(1500px) rotateY(-180deg)' }],
        { duration: 480, easing: 'cubic-bezier(.3,.05,.3,1)', fill: 'forwards' },
      );
      const anims: Animation[] = [coverAnim];
      let t = 250;
      leafEls.forEach((leaf, i) => {
        const last = i === leafEls.length - 1;
        const x = i / Math.max(1, leafEls.length - 1);
        const dur = last ? 640 : 380 + 120 * x + Math.random() * 60;
        const z0 = 60 - i, z1 = 100 + i;
        const kf: Keyframe[] = [
          { transform: 'perspective(1400px) rotateY(0deg) rotateX(0deg)', zIndex: z0, offset: 0, easing: 'cubic-bezier(.4,0,.8,.5)' },
          { transform: `perspective(1400px) rotateY(-89deg) rotateX(${(Math.random() * 3 - 1.5).toFixed(1)}deg)`, zIndex: z0, offset: 0.5 },
          { transform: 'perspective(1400px) rotateY(-91deg) rotateX(0deg)', zIndex: z1, offset: 0.51, easing: 'cubic-bezier(.15,.55,.35,1)' },
        ];
        if (last) kf.push({ transform: 'perspective(1400px) rotateY(-184deg) rotateX(0deg)', zIndex: z1, offset: 0.86, easing: 'ease-in-out' });
        kf.push({ transform: 'perspective(1400px) rotateY(-180deg) rotateX(0deg)', zIndex: z1, offset: 1 });
        anims.push(leaf.animate(kf, { duration: dur, delay: t, fill: 'both' }));
        for (const sh of leaf.querySelectorAll<HTMLElement>('.shade')) {
          sh.animate([{ opacity: 0 }, { opacity: 0.38, offset: 0.5 }, { opacity: 0 }], { duration: dur, delay: t, fill: 'both' });
        }
        t += 34 + 70 * x * x + Math.random() * 14;
      });
      await Promise.all(anims.map((a) => a.finished.catch(() => {})));
      this.cover.style.transform = 'perspective(1500px) rotateY(-180deg)';
      coverAnim.cancel();
      fillPage(this.leftSlot, this.book, spread.left);
      this.leaves.innerHTML = '';
      sfx.thud();
      await this.el.animate(
        [
          { transform: 'translateY(-3px) scale(1.012) rotate(.25deg)' },
          { transform: 'translateY(1px) scale(.998) rotate(-.15deg)', offset: 0.45 },
          { transform: 'translateY(0) scale(1) rotate(0deg)' },
        ],
        { duration: 240, easing: 'ease-out' },
      ).finished.catch(() => {});
    } finally {
      this.busy = false;
    }
  }
}

export function reducedMotion(): boolean {
  return document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
function fade(el: HTMLElement, to: number, ms: number) {
  const a = el.animate([{ opacity: to ? 0 : 1 }, { opacity: to }], { duration: ms, fill: 'forwards' });
  return a.finished.then(() => { el.style.opacity = String(to); a.cancel(); }).catch(() => {});
}
