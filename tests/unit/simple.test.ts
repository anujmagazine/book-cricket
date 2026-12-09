import { describe, expect, it } from 'vitest';
import { makeBook, seeded } from '../../src/game/flip';
import { addFlip, chaseOver, milestone, newInnings, resultText, simpleFlip, simpleOutcome } from '../../src/game/simple';

describe('simple game rules', () => {
  it('maps digits: 0 out, 1-6 runs, 7-9 flip again', () => {
    expect(simpleOutcome(0)).toEqual({ kind: 'out' });
    for (let d = 1; d <= 6; d++) expect(simpleOutcome(d)).toEqual({ kind: 'runs', runs: d });
    for (const d of [7, 8, 9]) expect(simpleOutcome(d)).toEqual({ kind: 'again' });
  });

  it('every digit 0-9 comes up, roughly equally', () => {
    const rng = seeded(7);
    const pages = makeBook(rng);
    const n = 100_000;
    const counts = Array(10).fill(0);
    for (let i = 0; i < n; i++) {
      const f = simpleFlip(pages, rng);
      expect(f.page === f.spread.left || f.page === f.spread.right).toBe(true);
      expect(f.digit).toBe(f.page % 10);
      counts[f.digit]++;
    }
    const chi = counts.reduce((s, c) => s + (c - n / 10) ** 2 / (n / 10), 0);
    expect(chi).toBeLessThan(27.88);
  });

  it('an innings adds runs and ends on OUT', () => {
    const sp = { left: 20, right: 21 };
    let inn = newInnings();
    inn = addFlip(inn, { spread: sp, page: 23, digit: 3, result: { kind: 'runs', runs: 3 } });
    inn = addFlip(inn, { spread: sp, page: 28, digit: 8, result: { kind: 'again' } });
    expect(inn).toMatchObject({ runs: 3, out: false });
    inn = addFlip(inn, { spread: sp, page: 30, digit: 0, result: { kind: 'out' } });
    expect(inn).toMatchObject({ runs: 3, out: true });
  });

  it('a chase stops once the target is passed', () => {
    const inn = { flips: [], runs: 11, out: false };
    expect(chaseOver(inn, 10)).toBe(true);
    expect(chaseOver({ ...inn, runs: 10 }, 10)).toBe(false);
  });

  it('every simulated game finishes', () => {
    const rng = seeded(99);
    for (let g = 0; g < 500; g++) {
      const pages = makeBook(rng);
      let you = newInnings();
      while (!you.out) you = addFlip(you, simpleFlip(pages, rng));
      let cpu = newInnings();
      while (!chaseOver(cpu, you.runs)) cpu = addFlip(cpu, simpleFlip(pages, rng));
      expect(resultText(you.runs, cpu.runs).headline.length).toBeGreaterThan(0);
    }
  });

  it('describes the result', () => {
    expect(resultText(20, 14).headline).toBe('You win by 6 runs!');
    expect(resultText(5, 4).headline).toBe('You win by 1 run!');
    expect(resultText(5, 9).youWon).toBe(false);
    expect(resultText(7, 7).youWon).toBe(null);
  });

  it('spots 50s and 100s as they are crossed', () => {
    expect(milestone(47, 50)).toBe(50);
    expect(milestone(46, 52)).toBe(50);
    expect(milestone(50, 53)).toBe(null);
    expect(milestone(98, 101)).toBe(100);
    expect(milestone(149, 150)).toBe(150);
    expect(milestone(10, 15)).toBe(null);
  });
});
