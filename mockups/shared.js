// Tiny helpers for the static mockups: 7-segment digits, desk scratches,
// wavy grain lines, tally marks and fake printed text blocks.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const rng = (seed) => {
    let s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  };
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };

  function sevenSeg(g) {
    const d = g.dataset, x = +d.x, y = +d.y, h = +d.h;
    const on = d.on || '#ffd21a', off = d.off || 'rgba(255,214,40,.07)';
    const w = h * 0.52, t = h * 0.13, gap = h * 0.22, L = h / 2 - 1.5 * t, i = 0.45;
    let cx = x;
    g.setAttribute('transform', `translate(${((y + h / 2) * 0.12).toFixed(2)} 0) skewX(-6.8)`);
    for (const ch of d.text) {
      if (ch === '.') { el('rect', { x: cx - gap * 0.35, y: y + h - t, width: t, height: t, fill: on }, g); cx += t + gap * 0.25; continue; }
      if (ch === '/') { el('line', { x1: cx, y1: y + h, x2: cx + w * 0.55, y2: y, stroke: on, 'stroke-width': t * 0.85 }, g); cx += w * 0.55 + gap; continue; }
      if (ch === ' ') { cx += w * 0.6; continue; }
      const lit = SEG[ch] || '';
      const R = {
        a: [cx + t, y, w - 2 * t, t], d: [cx + t, y + h - t, w - 2 * t, t], g: [cx + t, y + h / 2 - t / 2, w - 2 * t, t],
        b: [cx + w - t, y + t, t, L], c: [cx + w - t, y + h / 2 + t / 2, t, L],
        e: [cx, y + h / 2 + t / 2, t, L], f: [cx, y + t, t, L],
      };
      for (const s in R) {
        const [rx, ry, rw, rh] = R[s];
        el('rect', { x: rx + i, y: ry + i, width: rw - 2 * i, height: rh - 2 * i, fill: lit.includes(s) ? on : off }, g);
      }
      cx += w + gap;
    }
  }

  function scratches(g) {
    const d = g.dataset, r = rng(+d.seed), W = +d.w, H = +d.h, n = +d.n;
    for (let k = 0; k < n; k++) {
      const x = r() * W, y = r() * H, len = 8 + r() * (+d.max || 70), a = (r() - 0.5) * 0.9 + (r() < 0.2 ? 1.2 : 0);
      const light = r() < 0.7;
      el('path', {
        d: `M${x.toFixed(1)} ${y.toFixed(1)} q ${(Math.cos(a) * len / 2).toFixed(1)} ${(Math.sin(a) * len / 2 + (r() - 0.5) * 3).toFixed(1)} ${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len).toFixed(1)}`,
        stroke: light ? (d.light || '#f0d2a4') : (d.dark || '#2a160a'), 'stroke-width': (0.3 + r() * 0.7).toFixed(2),
        opacity: (0.15 + r() * 0.3).toFixed(2), fill: 'none', 'stroke-linecap': 'round',
      }, g);
    }
  }

  function wavy(g) {
    const d = g.dataset, r = rng(+d.seed), W = +d.w, H = +d.h, step = +d.step || 14;
    for (let y = -10; y < H + 10; y += step * (0.6 + r() * 0.8)) {
      let p = `M -10 ${y.toFixed(1)}`; const amp = 1 + r() * 4, f = 0.005 + r() * 0.02, ph = r() * 6;
      for (let x = 0; x <= W + 10; x += 10) p += ` L ${x} ${(y + Math.sin(x * f + ph) * amp + Math.sin(x * 0.07 + ph) * 0.6).toFixed(1)}`;
      el('path', { d: p, fill: 'none', stroke: d.color || '#6b4a2b', 'stroke-width': (0.4 + r() * 0.8).toFixed(2), opacity: (0.25 + r() * 0.35).toFixed(2) }, g);
    }
  }

  function tally(g) {
    const d = g.dataset; let x = +d.x; const y = +d.y, n = +d.n, h = +d.h || 13, c = d.color || '#22409a';
    const r = rng(n * 7 + 3);
    for (let k = 0; k < n; k++) {
      const inGroup = k % 5;
      if (inGroup === 4) {
        el('path', { d: `M${x - 17.5} ${y + h - 2} L ${x + 1.5} ${y + 2}`, stroke: c, 'stroke-width': 1.1, 'stroke-linecap': 'round', fill: 'none' }, g);
        x += 9; continue;
      }
      const j = (r() - 0.5) * 1.4;
      el('path', { d: `M${(x + j).toFixed(1)} ${y} q ${(r() - 0.5).toFixed(1)} ${h / 2} ${(-j * 0.6).toFixed(1)} ${h}`, stroke: c, 'stroke-width': 1.1, 'stroke-linecap': 'round', fill: 'none' }, g);
      x += 4.3;
    }
  }

  // Fake printed paragraphs: grey bars with ragged last lines.
  function textBlock(g) {
    const d = g.dataset, r = rng(+d.seed), x = +d.x, w = +d.w, lh = +d.lh || 6.4, th = +d.th || 2.2;
    let y = +d.y; const lines = +d.lines, c = d.color || '#8e8571';
    for (let k = 0; k < lines; k++) {
      const para = r() < 0.16 || k === lines - 1;
      const indent = k === 0 || g.__prevPara ? 6 : 0;
      const lw = para ? w * (0.3 + r() * 0.5) : w - indent;
      // break the bar into "words"
      let cx = x + indent;
      while (cx < x + indent + lw - 4) {
        const ww = Math.min(4 + r() * 16, x + indent + lw - cx);
        el('rect', { x: cx.toFixed(1), y: y.toFixed(1), width: ww.toFixed(1), height: th, fill: c, opacity: (0.55 + r() * 0.25).toFixed(2) }, g);
        cx += ww + 1.8;
      }
      g.__prevPara = para; y += lh;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-seg]').forEach(sevenSeg);
    document.querySelectorAll('[data-scratches]').forEach(scratches);
    document.querySelectorAll('[data-wavy]').forEach(wavy);
    document.querySelectorAll('[data-tally]').forEach(tally);
    document.querySelectorAll('[data-text-block]').forEach(textBlock);
  });
})();
