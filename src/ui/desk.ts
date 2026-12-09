/**
 * The play screen: a fixed-size "stage" of desk objects, scaled to fit the
 * screen. Portrait (phones) is 400x820, landscape (desktop) is 1000x640.
 */
import { BookView, type Label } from './book';
import { Scorebook } from './scorebook';
import { PROPS, sevenSeg, sevenSegWidth } from './svgbits';

export interface TVData { team: string; vs: string; score: string; overs: string; rightLabel: string; rightValue: string }

const LAYOUTS = { portrait: { w: 400, h: 820, sb: [204, 252] }, landscape: { w: 1000, h: 640, sb: [300, 440] } } as const;
type LayoutName = keyof typeof LAYOUTS;

export class Desk {
  readonly root: HTMLElement;
  readonly stage: HTMLElement;
  readonly book: BookView;
  readonly scorebook = new Scorebook();
  private tv: HTMLElement;
  private comm: HTMLElement;
  readonly flipBtn: HTMLButtonElement;
  readonly indexBtn: HTMLButtonElement;
  readonly soundBtn: HTMLButtonElement;
  readonly ffBtn: HTMLButtonElement;
  private overlay: HTMLElement;
  private layout: LayoutName | null = null;
  private lastTV = '';
  onFlip: (() => void) | null = null;
  onScorebook: (() => void) | null = null;
  onLayout: (() => void) | null = null;
  private onResize = () => this.fit();

  constructor(label: Label) {
    this.root = document.createElement('div');
    this.root.className = 'play';
    this.root.innerHTML = `
      <div class="stage">
        <div class="tv" role="img"></div>
        <div class="prop p-geo">${PROPS.geo}</div>
        <div class="prop p-pen">${PROPS.pen}</div>
        <div class="prop p-heart">${PROPS.heart}</div>
        <div class="sb-slot"></div>
        <div class="book-slot"></div>
        <div class="prop p-eraser">${PROPS.eraser}</div>
        <div class="chit commentary" aria-hidden="true"><small class="c-sub"></small><p class="c-line"></p></div>
        <button class="chit small btn-index" type="button"><span>← Index</span></button>
        <button class="chit btn-flip" type="button"><span class="f-main">Flip the book</span><small class="f-sub">or swipe up on it ↑</small></button>
        <button class="chit small btn-sound" type="button" aria-pressed="true"><span>Sound on</span></button>
        <button class="chit small btn-ff" type="button" hidden><span>Hurry up »</span></button>
        <div class="prop p-pencil">${PROPS.pencil}</div>
        <div class="overlay" hidden></div>
      </div>`;
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector(s) as T;
    this.stage = q('.stage');
    this.tv = q('.tv'); this.comm = q('.commentary'); this.overlay = q('.overlay');
    this.flipBtn = q('.btn-flip'); this.indexBtn = q('.btn-index'); this.soundBtn = q('.btn-sound'); this.ffBtn = q('.btn-ff');
    this.book = new BookView(label);
    q('.book-slot').appendChild(this.book.el);
    q('.sb-slot').appendChild(this.scorebook.el);

    this.flipBtn.addEventListener('click', () => this.onFlip?.());
    this.scorebook.el.addEventListener('click', () => this.onScorebook?.());
    this.scorebook.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.onScorebook?.(); } });
    this.bindSwipe(q('.book-slot'));
  }

  mount(parent: HTMLElement) {
    parent.appendChild(this.root);
    this.fit();
    window.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
  }

  destroy() {
    window.removeEventListener('resize', this.onResize);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    this.root.remove();
  }

  fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const name: LayoutName = vw / vh > 1.1 ? 'landscape' : 'portrait';
    const L = LAYOUTS[name];
    const s = Math.min(vw / L.w, vh / L.h);
    this.stage.style.width = `${L.w}px`; this.stage.style.height = `${L.h}px`;
    this.stage.style.transform = `translate(${((vw - L.w * s) / 2).toFixed(1)}px, ${((vh - L.h * s) / 2).toFixed(1)}px) scale(${s.toFixed(4)})`;
    if (name !== this.layout) {
      this.layout = name;
      this.stage.classList.toggle('portrait', name === 'portrait');
      this.stage.classList.toggle('landscape', name === 'landscape');
      this.scorebook.size(L.sb[0], L.sb[1]);
      this.onLayout?.();
    }
  }

  /** Swipe up on the book (or tap it) to flip. */
  private bindSwipe(target: HTMLElement) {
    let y0 = 0, t0 = 0, x0 = 0, id = -1;
    target.addEventListener('pointerdown', (e) => { id = e.pointerId; y0 = e.clientY; x0 = e.clientX; t0 = performance.now(); });
    target.addEventListener('pointerup', (e) => {
      if (e.pointerId !== id) return;
      id = -1;
      const dy = e.clientY - y0, dx = e.clientX - x0, dt = performance.now() - t0;
      const swipeUp = dy < -35 && Math.abs(dx) < Math.abs(dy) && dt < 800;
      const tap = Math.abs(dy) < 8 && Math.abs(dx) < 8 && dt < 400;
      if (swipeUp || tap) this.onFlip?.();
    });
    target.addEventListener('pointercancel', () => { id = -1; });
  }

  setTV(d: TVData) {
    const key = JSON.stringify(d);
    if (key === this.lastTV) return;
    this.lastTV = key;
    const scoreSvg = sevenSeg(d.score, 162, 11, 36);
    const oversSvg = sevenSeg(d.overs, 290, 27, 20);
    // Run rates like 11.0 are wider than the slot, so shrink the digits to fit rather than clip.
    const rvH = Math.min(20, 20 * 34 / Math.max(1, sevenSegWidth(d.rightValue, 20)));
    const rv = /^[0-9./ -]+$/.test(d.rightValue) ? sevenSeg(d.rightValue, 342, 27 + (20 - rvH) / 2, rvH) : `<text x="344" y="44" class="tv-t" font-size="11" fill="#ffd21a">${d.rightValue}</text>`;
    this.tv.innerHTML = `<svg viewBox="0 0 384 60" width="100%" height="100%" aria-hidden="true">
      <rect width="384" height="60" rx="4" fill="#0b1652" stroke="#05091f" stroke-width="2"/>
      <rect x="3" y="3" width="378" height="54" rx="3" fill="none" stroke="#2c3d8f" stroke-width=".8"/>
      <text x="13" y="26" class="tv-t" font-size="${d.team.length > 12 ? 11 : 13.5}" fill="#f1efe2">${d.team}</text>
      <text x="13" y="45" class="tv-t" font-size="9" fill="#9fb0ef">${d.vs}</text>
      <g class="tv-digits">${scoreSvg}${oversSvg}${rv}</g>
      <text x="290" y="21" class="tv-t" font-size="7.5" fill="#9fb0ef">OVERS</text>
      <text x="342" y="21" class="tv-t" font-size="7.5" fill="#9fb0ef">${d.rightLabel}</text>
      <rect width="384" height="60" rx="4" fill="url(#tvscan)"/>
      <path d="M6 6 Q192 -2 378 6 L378 18 Q192 12 6 18Z" fill="#fff" opacity=".05"/>
    </svg>`;
    this.tv.setAttribute('aria-label', `Scoreboard: ${d.team} ${d.score}, overs ${d.overs}, ${d.rightLabel} ${d.rightValue}`);
    const g = this.tv.querySelector('.tv-digits') as SVGGElement | null;
    g?.animate([{ opacity: 0.35 }, { opacity: 1 }, { opacity: 0.8 }, { opacity: 1 }], { duration: 260 });
  }

  /** Commentary is handwritten onto the chit under the book. */
  say(line: string, sub = '') {
    const p = this.comm.querySelector('.c-line') as HTMLElement;
    (this.comm.querySelector('.c-sub') as HTMLElement).textContent = sub;
    p.textContent = line;
    p.animate([{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0 -20% 0)' }], { duration: Math.min(900, 120 + line.length * 18), easing: 'linear' });
  }

  setFlip(main: string, sub: string, enabled: boolean) {
    (this.flipBtn.querySelector('.f-main') as HTMLElement).textContent = main;
    (this.flipBtn.querySelector('.f-sub') as HTMLElement).textContent = sub;
    this.flipBtn.disabled = !enabled;
    this.flipBtn.classList.toggle('waiting', !enabled);
  }

  /** A chit stuck on the desk with a question and paper-label buttons. */
  choose<T extends string>(html: string, buttons: { label: string; value: T; primary?: boolean }[]): Promise<T> {
    return new Promise((resolve) => {
      this.overlay.hidden = false;
      this.overlay.innerHTML = `<div class="note" role="dialog" aria-modal="false"><div class="note-body">${html}</div><div class="note-btns">${buttons
        .map((b, i) => `<button type="button" class="chit ${b.primary ? '' : 'small'}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
      const note = this.overlay.querySelector('.note') as HTMLElement;
      note.animate([{ transform: 'translateY(30px) rotate(-4deg)', opacity: 0 }, { transform: 'translateY(0) rotate(-1deg)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1.1)' });
      this.overlay.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => btn.addEventListener('click', () => {
        this.overlay.hidden = true; this.overlay.innerHTML = '';
        resolve(buttons[Number(btn.dataset.i)].value);
      }, { once: true }));
      (this.overlay.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
    });
  }

  /** A short note that disappears by itself (e.g. the class teacher). */
  flash(html: string, ms = 2600, cls = '') {
    const n = document.createElement('div');
    n.className = `flash ${cls}`;
    n.innerHTML = html;
    n.setAttribute('role', 'status');
    this.stage.appendChild(n);
    n.animate([{ opacity: 0, transform: 'scale(.9) rotate(-6deg)' }, { opacity: 1, transform: 'scale(1) rotate(-3deg)' }], { duration: 220, easing: 'ease-out' });
    setTimeout(() => { n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished.then(() => n.remove()); }, ms);
  }

  overlayOpen() { return !this.overlay.hidden; }
}
