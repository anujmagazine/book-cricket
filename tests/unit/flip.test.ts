import { describe, expect, it } from 'vitest';
import {
  FIRST_SPREAD_LEFT, MAX_PAGES, MIN_PAGES, lastRightPage,
  flip, flipSpread, makeBook, outcomeForDigit, outcomeForPage, resolveRules, seeded, toss,
} from '../../src/game/flip';

describe('book', () => {
  it('has an even page count between 180 and 320', () => {
    const rng = seeded(1);
    for (let i = 0; i < 2000; i++) {
      const p = makeBook(rng);
      expect(p % 2).toBe(0);
      expect(p).toBeGreaterThanOrEqual(MIN_PAGES);
      expect(p).toBeLessThanOrEqual(MAX_PAGES);
    }
  });

  it('lands on a real spread: even left page, odd right page, inside the book', () => {
    const rng = seeded(2);
    for (let i = 0; i < 5000; i++) {
      const pages = makeBook(rng);
      const s = flipSpread(pages, rng);
      expect(s.left % 2).toBe(0);
      expect(s.right).toBe(s.left + 1);
      expect(s.left).toBeGreaterThanOrEqual(FIRST_SPREAD_LEFT);
      expect(s.right).toBeLessThanOrEqual(lastRightPage(pages));
      expect(lastRightPage(pages) % 10).toBe(9);
      expect(lastRightPage(pages)).toBeGreaterThan(pages - 20);
    }
  });
});

describe('rules for each digit', () => {
  it('0 is OUT in both rule sets', () => {
    expect(outcomeForDigit(0, 'classic')).toEqual({ kind: 'out' });
    expect(outcomeForDigit(0, 'gully')).toEqual({ kind: 'out' });
    expect(outcomeForPage(130, 'classic')).toEqual({ kind: 'out' });
  });
  it('1 to 6 score that many runs', () => {
    for (let d = 1; d <= 6; d++) {
      expect(outcomeForDigit(d, 'classic')).toEqual({ kind: 'runs', runs: d });
      expect(outcomeForDigit(d, 'gully')).toEqual({ kind: 'runs', runs: d });
    }
  });
  it('7 is a no ball in Classic and OUT in Gully rules', () => {
    expect(outcomeForDigit(7, 'classic')).toEqual({ kind: 'noball' });
    expect(outcomeForDigit(7, 'gully')).toEqual({ kind: 'out' });
  });
  it('8 and 9 are always no balls (re-flip)', () => {
    for (const r of ['classic', 'gully'] as const) {
      expect(outcomeForDigit(8, r)).toEqual({ kind: 'noball' });
      expect(outcomeForDigit(9, r)).toEqual({ kind: 'noball' });
    }
  });
  it('Right page forces Gully rules so a batter can be out', () => {
    expect(resolveRules('right', 'classic')).toBe('gully');
    expect(resolveRules('left', 'classic')).toBe('classic');
    expect(resolveRules('fair', 'gully')).toBe('gully');
  });
});

describe('page side', () => {
  it('Right page only ever gives odd digits (1, 3, 5, 7, 9)', () => {
    const rng = seeded(3);
    const seen = new Set<number>();
    for (let i = 0; i < 20000; i++) {
      const r = flip(makeBook(rng), 'right', 'classic', rng);
      expect(r.page % 2).toBe(1);
      expect(r.page).toBe(r.spread.right);
      seen.add(r.digit);
    }
    expect([...seen].sort()).toEqual([1, 3, 5, 7, 9]);
  });
  it('Right page outcomes: 1/3/5 runs, 7 out, 9 re-flip, never 2/4/6', () => {
    const rng = seeded(4);
    for (let i = 0; i < 5000; i++) {
      const r = flip(240, 'right', 'classic', rng);
      if (r.outcome.kind === 'runs') expect([1, 3, 5]).toContain(r.outcome.runs);
      if (r.digit === 7) expect(r.outcome.kind).toBe('out');
      if (r.digit === 9) expect(r.outcome.kind).toBe('noball');
    }
  });
  it('Left page only ever gives even digits', () => {
    const rng = seeded(5);
    for (let i = 0; i < 5000; i++) {
      const r = flip(makeBook(rng), 'left', 'classic', rng);
      expect(r.page % 2).toBe(0);
      expect(r.page).toBe(r.spread.left);
    }
  });
});

describe('Fair mode distribution', () => {
  it('every last digit 0-9 comes up about 10% of the time (chi-square)', () => {
    const rng = seeded(42);
    const N = 200000;
    const counts = new Array(10).fill(0);
    for (let i = 0; i < N; i++) counts[flip(makeBook(rng), 'fair', 'classic', rng).digit]++;
    const expected = N / 10;
    const chi2 = counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
    // 9 degrees of freedom: p = 0.001 critical value is 27.88
    expect(chi2).toBeLessThan(27.88);
    for (const c of counts) expect(Math.abs(c / N - 0.1)).toBeLessThan(0.006);
  });
  it('page numbers are uniform across the book', () => {
    const rng = seeded(7);
    const pages = 200;
    const lo = FIRST_SPREAD_LEFT, hi = lastRightPage(pages);
    const counts = new Map<number, number>();
    const N = 190000;
    for (let i = 0; i < N; i++) {
      const p = flip(pages, 'fair', 'classic', rng).page;
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    const k = hi - lo + 1;
    expect(counts.size).toBe(k);
    const expected = N / k;
    const chi2 = [...counts.values()].reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
    // k-1 dof: mean k-1, sd sqrt(2(k-1)). Allow 5 sd.
    expect(chi2).toBeLessThan(k - 1 + 5 * Math.sqrt(2 * (k - 1)));
  });
});

describe('toss', () => {
  it('is roughly 50/50 even with right-page play', () => {
    const rng = seeded(9);
    let heads = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const t = toss(makeBook(rng), rng);
      expect(t.coin).toBe(t.page % 2 === 0 ? 'heads' : 'tails');
      if (t.coin === 'heads') heads++;
    }
    expect(Math.abs(heads / N - 0.5)).toBeLessThan(0.015);
  });
});
