/**
 * The ruled spiral scorebook. Everything is drawn as keyed SVG items; items
 * that are new since the last render are "written" in order: text appears
 * left to right like a pen moving, lines are drawn stroke by stroke.
 */
import { oversText, type Innings, type Match } from '../game/match';
import { teamById } from '../game/teams';
import * as sfx from '../audio';
import { reducedMotion } from './book';

const NS = 'http://www.w3.org/2000/svg';

type Ink = 'ink' | 'red' | 'graphite';
interface Item { key: string; kind: 'text' | 'path'; x?: number; y?: number; text?: string; d?: string; ink: Ink; size?: number; anchor?: 'start' | 'end' | 'middle'; width?: number }

const DATE = (() => { const d = new Date(); return `${d.getDate()}-${d.getMonth() + 1}-96`; })();

export class Scorebook {
  readonly el: HTMLElement;
  private svg: SVGSVGElement;
  private layer: SVGGElement;
  private nodes = new Map<string, SVGElement>();
  private w = 204; private h = 290; private lh = 16; private inningsShown = -1;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'scorebook';
    this.el.setAttribute('role', 'button');
    this.el.setAttribute('tabindex', '0');
    this.el.setAttribute('aria-label', 'Scorebook. Tap to open the full scorecard.');
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('aria-hidden', 'true');
    this.el.appendChild(this.svg);
    this.layer = document.createElementNS(NS, 'g');
    this.layer.setAttribute('filter', 'url(#inkbleed)');
  }

  size(w: number, h: number) {
    this.w = w; this.h = h; this.lh = h > 340 ? 17 : 16;
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    let rules = '';
    for (let y = 36; y < h - 2; y += this.lh) rules += `M0 ${y}H${w}`;
    let rings = '';
    for (let x = 12; x < w - 4; x += 14) rings += `<circle cx="${x}" cy="9" r="2.4" fill="#5a4530"/><path d="M${x} 9c0-9 3-12 3-12" stroke="#a9adb0" stroke-width="1.6" fill="none"/>`;
    this.svg.innerHTML = `<path d="${rules}" stroke="#7aa2d4" stroke-width=".7" opacity=".85"/><path d="M30 18V${h}M33 18V${h}" stroke="#d2554d" stroke-width=".8" opacity=".85"/>${rings}`;
    this.svg.appendChild(this.layer);
    this.layer.innerHTML = '';
    this.nodes.clear();
  }

  /** Redraw from match state. New marks are written with ink animation. */
  render(m: Match, animate = true, innIdx = m.innings.length - 1) {
    if (innIdx !== this.inningsShown) {
      this.layer.innerHTML = ''; this.nodes.clear();
      this.inningsShown = innIdx;
    }
    const items = this.layout(m, m.innings[innIdx], innIdx);
    const wanted = new Set(items.map((i) => i.key));
    for (const [k, node] of this.nodes) if (!wanted.has(k)) { node.remove(); this.nodes.delete(k); }
    let delay = 0;
    let wrote = 0, pencil = false;
    for (const it of items) {
      const existing = this.nodes.get(it.key);
      if (existing) { this.place(existing, it); continue; }
      const node = this.create(it);
      this.layer.appendChild(node);
      this.nodes.set(it.key, node);
      if (animate && !reducedMotion()) {
        delay = this.write(node, it, delay);
        wrote++;
        if (it.ink === 'graphite') pencil = true;
      }
    }
    if (wrote) { if (pencil && wrote === 1) sfx.pencilScratch(); else sfx.penScribble(Math.min(5, 1 + wrote)); }
  }

  private create(it: Item): SVGElement {
    const n = document.createElementNS(NS, it.kind) as SVGElement;
    n.setAttribute('class', `sb-${it.ink}`);
    if (it.kind === 'text') {
      n.textContent = it.text ?? '';
      n.setAttribute('font-size', String(it.size ?? 11.5));
      if (it.anchor) n.setAttribute('text-anchor', it.anchor);
    } else {
      n.setAttribute('fill', 'none');
      n.setAttribute('stroke-width', String(it.width ?? 1.1));
      n.setAttribute('stroke-linecap', 'round');
      n.setAttribute('pathLength', '1');
    }
    this.place(n, it);
    return n;
  }

  private place(n: SVGElement, it: Item) {
    if (it.kind === 'text') { n.setAttribute('x', String(it.x)); n.setAttribute('y', String(it.y)); }
    else n.setAttribute('d', it.d!);
  }

  private write(n: SVGElement, it: Item, delay: number): number {
    if (it.kind === 'text') {
      const dur = 70 + (it.text?.length ?? 1) * 45;
      n.animate([{ clipPath: 'inset(-40% 105% -40% -5%)' }, { clipPath: 'inset(-40% -5% -40% -5%)' }], { duration: dur, delay, easing: 'linear', fill: 'backwards' });
      return delay + dur * 0.8;
    }
    n.style.strokeDasharray = '1';
    n.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 170, delay, easing: 'ease-in-out', fill: 'backwards' });
    return delay + 140;
  }

  private layout(m: Match, inn: Innings, innIdx: number): Item[] {
    const W = this.w, lh = this.lh, items: Item[] = [];
    const k = (s: string) => `${innIdx}:${s}`;
    const lineY = (i: number) => 36 + lh * i - 3.5;
    const totalLines = Math.floor((this.h - 36) / lh);
    const team = teamById(m.teams[inn.team]);
    const big = W > 260;

    items.push({ key: k('hdr'), kind: 'text', x: 37, y: 28, text: `${team.name} — batting`, ink: 'ink', size: big ? 13 : 10.5 });
    items.push({ key: 'date', kind: 'text', x: W - 6, y: lineY(1), text: DATE, ink: 'ink', size: 7.5, anchor: 'end' });
    const f = m.settings.format;
    const fmt = f.kind === 'overs' ? `${f.overs} overs` : `${f.wickets} wkt${f.wickets > 1 ? 's' : ''} only`;
    const side = m.settings.side === 'fair' ? 'fair mode' : `${m.settings.side} page`;
    if (innIdx === 0) items.push({ key: k('info'), kind: 'text', x: 37, y: lineY(1), text: `${fmt} · ${side}`, ink: 'graphite', size: 8.5 });
    else {
      const a = m.innings[0];
      items.push({ key: k('info'), kind: 'text', x: 37, y: lineY(1), text: `${teamById(m.teams[a.team]).code} ${a.runs}/${a.wickets}  ·  Target ${a.runs + 1}`, ink: 'red', size: 9 });
    }

    // overs
    const overs: { n: number; balls: Innings['balls'] }[] = [];
    for (const b of inn.balls) {
      const o = Math.floor((b.n - 1) / 6);
      if (!overs[o]) overs[o] = { n: o + 1, balls: [] };
      overs[o].balls.push(b);
    }
    const tallyPerLine = Math.max(2, Math.floor((W - 44) / 22));
    const tallyLines = Math.max(1, Math.ceil(Math.ceil(inn.legalBalls / 5) / tallyPerLine));
    const reserved = 1 + 2 + tallyLines;           // info, total (2), tally
    const maxOvers = Math.max(2, Math.min(big ? 10 : 5, totalLines - reserved - 3));
    const pendingRow = inn.legalBalls % 6 === 0 && inn.pendingNoballs.length > 0;
    const allRows = overs.filter(Boolean);
    if (pendingRow || allRows.length === 0) allRows.push({ n: allRows.length + 1, balls: [] });
    const rows = allRows.slice(-maxOvers);
    let line = 2;
    const col = big ? 22 : 17;
    rows.forEach((o) => {
      const y = lineY(line);
      items.push({ key: k(`on${o.n}`), kind: 'text', x: 14, y, text: String(o.n), ink: 'ink', size: big ? 13 : 11.5, anchor: 'middle' });
      o.balls.forEach((b, i) => {
        const x = 40 + i * col;
        items.push({ key: k(`b${b.n}`), kind: 'text', x, y, text: b.out ? 'W' : String(b.runs), ink: b.out ? 'red' : 'ink', size: big ? 14 : 12 });
        if (b.noballs.length) items.push({ key: k(`nb${b.n}`), kind: 'text', x: x - 4, y: y - 9, text: b.noballs.length > 1 ? `nb${b.noballs.length}` : 'nb', ink: 'red', size: 5.5 });
      });
      const isCurrent = o === allRows[allRows.length - 1];
      if (isCurrent && inn.pendingNoballs.length) {
        items.push({ key: k(`pnb${inn.legalBalls}-${inn.pendingNoballs.length}`), kind: 'text', x: 36 + o.balls.length * col, y: y - 9, text: inn.pendingNoballs.length > 1 ? `nb${inn.pendingNoballs.length}` : 'nb', ink: 'red', size: 5.5 });
      }
      if (o.balls.length === 6) {
        const runs = o.balls.reduce((s, b) => s + b.runs, 0);
        items.push({ key: k(`ot${o.n}`), kind: 'text', x: W - 8, y, text: String(runs), ink: 'ink', size: big ? 13 : 11.5, anchor: 'end' });
      }
      line++;
    });
    items.push({ key: k('ocol'), kind: 'path', d: `M${W - 34} ${lineY(2) - 10}V${lineY(line - 1) + 4}`, ink: 'ink', width: 0.6 });

    // tally marks for every legal ball
    const ty = 36 + lh * line - lh + 4;
    for (let b = 0; b < inn.legalBalls; b++) {
      const group = Math.floor(b / 5), inGroup = b % 5;
      const row = Math.floor(group / tallyPerLine), gcol = group % tallyPerLine;
      const gx = 40 + gcol * 22, yy = ty + row * lh;
      const d = inGroup === 4
        ? `M${gx - 3} ${yy + 10} L${gx + 15} ${yy + 1}`
        : `M${gx + inGroup * 4.3} ${yy} q${((b * 7) % 3 - 1) * 0.4} 6 ${((b * 5) % 3 - 1) * 0.5} 12`;
      items.push({ key: k(`t${b}`), kind: 'path', d, ink: 'ink', width: 1.05 });
    }
    if (inn.legalBalls > 0) {
      const lastRow = Math.floor((Math.ceil(inn.legalBalls / 5) - 1) / tallyPerLine);
      const lastGroups = Math.ceil(inn.legalBalls / 5) - lastRow * tallyPerLine;
      items.push({ key: k(`tl${inn.legalBalls}`), kind: 'text', x: 44 + lastGroups * 22, y: ty + lastRow * lh + 10, text: `${inn.legalBalls} ball${inn.legalBalls === 1 ? '' : 's'}`, ink: 'graphite', size: 7.5 });
    }
    line += tallyLines;

    // batters
    const batted = Math.max(inn.striker, inn.nonStriker, inn.nextIn - 1) + 1;
    const batLines = Math.max(1, totalLines - line - 2);
    const firstBat = Math.max(0, batted - batLines);
    for (let i = firstBat; i < batted && i < inn.batters.length; i++) {
      const b = inn.batters[i];
      if (!b.out && i !== inn.striker && i !== inn.nonStriker) continue;
      const y = lineY(line);
      items.push({ key: k(`bn${i}`), kind: 'text', x: 37, y, text: b.name, ink: 'ink', size: big ? 13 : 11 });
      const star = !b.out ? '*' : '';
      items.push({ key: k(`br${i}-${b.runs}${star}`), kind: 'text', x: W - 8, y, text: `${b.runs}${star}${b.out ? '' : ''}`, ink: 'ink', size: big ? 13 : 11, anchor: 'end' });
      if (b.out) {
        const wName = b.name.length * (big ? 6.2 : 5.4);
        items.push({ key: k(`bs${i}`), kind: 'path', d: `M35 ${y - 4} q${wName / 2} ${i % 2 ? -2 : 2} ${wName + 4} ${i % 2 ? 1 : -1}`, ink: 'red', width: 1.4 });
      }
      if (i === inn.striker && !b.out) items.push({ key: k(`strike${i}`), kind: 'text', x: 24, y, text: '→', ink: 'graphite', size: 9, anchor: 'middle' });
      line++;
    }

    // running total at the bottom of the page
    const yt = lineY(totalLines - 1);
    items.push({ key: k(`tot${inn.runs}-${inn.wickets}`), kind: 'text', x: 37, y: yt, text: `Total  ${inn.runs}/${inn.wickets}`, ink: 'ink', size: big ? 17 : 14 });
    items.push({ key: k(`tov${inn.legalBalls}`), kind: 'text', x: W - 8, y: yt, text: `(${oversText(inn.legalBalls)} ov)`, ink: 'ink', size: 9.5, anchor: 'end' });
    if (inn.extras) items.push({ key: k(`ex${inn.extras}`), kind: 'text', x: W - 8, y: yt - lh, text: `extras (nb) ${inn.extras}`, ink: 'graphite', size: 7.5, anchor: 'end' });
    items.push({ key: k('tu'), kind: 'path', d: `M36 ${yt + 4} q50 2 ${big ? 130 : 100} -1 M38 ${yt + 7.5} q48 1 ${big ? 124 : 96} 0`, ink: 'ink', width: 0.9 });
    return items;
  }
}
