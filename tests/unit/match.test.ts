import { describe, expect, it } from 'vitest';
import { outcomeForPage, seeded, type FlipResult } from '../../src/game/flip';
import { applyFlip, createMatch, currentInnings, simulate, type Format } from '../../src/game/match';
import { advance, createTournament, nextUserFixture, recordResult, standings } from '../../src/game/tournament';

const f = (page: number, rules: 'classic' | 'gully' = 'classic'): FlipResult => ({
  spread: page % 2 ? { left: page - 1, right: page } : { left: page, right: page + 1 },
  page, digit: page % 10, outcome: outcomeForPage(page, rules),
});

function newMatch(format: Format) {
  return createMatch({
    mode: 'cpu', settings: { format, side: 'fair', rules: 'classic', pages: 240 },
    teams: ['bbb', 'ttt'], controllers: ['human', 'cpu'], battingFirst: 0,
  });
}

describe('match engine', () => {
  it('scores runs, rotates strike on odd runs and at the end of an over', () => {
    const m = newMatch({ kind: 'overs', overs: 2 });
    const inn = currentInnings(m);
    applyFlip(m, f(131)); // 1 run
    expect(inn.runs).toBe(1);
    expect(inn.striker).toBe(1);
    applyFlip(m, f(144)); // 4
    applyFlip(m, f(146)); // 6
    applyFlip(m, f(152)); applyFlip(m, f(152)); applyFlip(m, f(152));
    expect(inn.legalBalls).toBe(6);
    expect(inn.runs).toBe(1 + 4 + 6 + 6);
    expect(inn.sixes).toBe(1);
    expect(inn.striker).toBe(0); // swapped at over end
  });

  it('no ball adds one extra and does not count as a ball', () => {
    const m = newMatch({ kind: 'overs', overs: 2 });
    const ev = applyFlip(m, f(138));
    expect(ev.type).toBe('noball');
    const inn = currentInnings(m);
    expect(inn.legalBalls).toBe(0);
    expect(inn.runs).toBe(1);
    applyFlip(m, f(142));
    expect(inn.balls[0].noballs).toEqual([138]);
  });

  it('wickets-only (1 wicket, classic) ends the innings at the first OUT', () => {
    const m = newMatch({ kind: 'wickets', wickets: 1 });
    applyFlip(m, f(144));
    const ev = applyFlip(m, f(150));
    expect(ev.type).toBe('out');
    expect(ev.inningsOver).toBe(true);
    expect(m.innings.length).toBe(2);
  });

  it('second innings stops when the target is passed and names the winner', () => {
    const m = newMatch({ kind: 'wickets', wickets: 1 });
    applyFlip(m, f(144)); applyFlip(m, f(150)); // 4 all out
    applyFlip(m, f(142)); // 2
    const ev = applyFlip(m, f(146)); // 6 -> 8
    expect(ev.matchOver).toBe(true);
    expect(m.result?.text).toContain('Tiffin Time Titans won by 1 wicket');
  });

  it('a full simulated match always finishes with a sensible result', () => {
    for (const side of ['right', 'left', 'fair'] as const) {
      for (let s = 0; s < 40; s++) {
        const m = createMatch({
          mode: 'cpu', settings: { format: { kind: 'overs', overs: 5 }, side, rules: 'classic', pages: 240 },
          teams: ['bbb', 'ttt'], controllers: ['cpu', 'cpu'], battingFirst: 1,
        });
        simulate(m, seeded(s + 100));
        expect(m.result).toBeDefined();
        expect(m.innings[0].legalBalls).toBeLessThanOrEqual(30);
      }
    }
  });

  it('wickets-only with right page still ends (Gully 7 = OUT)', () => {
    const m = createMatch({
      mode: 'cpu', settings: { format: { kind: 'wickets', wickets: 3 }, side: 'right', rules: 'classic', pages: 240 },
      teams: ['bbb', 'ttt'], controllers: ['cpu', 'cpu'], battingFirst: 0,
    });
    simulate(m, seeded(77));
    expect(m.result).toBeDefined();
  });
});

describe('tournament', () => {
  for (const size of [4, 8] as const) {
    it(`${size} teams: user plays, others simulate, a champion is crowned`, () => {
      const rng = seeded(size * 13);
      const t = createTournament(size, 'bbb', { kind: 'overs', overs: 2 }, 'fair', 'classic', rng);
      advance(t, rng);
      let guard = 0;
      while (!t.champion && guard++ < 20) {
        const fx = nextUserFixture(t);
        if (!fx) { advance(t, rng); continue; }
        const m = createMatch({
          mode: 'tournament', settings: { format: t.format, side: t.side, rules: t.rules, pages: 240 },
          teams: fx.teams, controllers: ['cpu', 'cpu'], battingFirst: 0, fixtureId: fx.id,
        });
        simulate(m, rng);
        recordResult(t, fx.id, m);
        advance(t, rng);
      }
      expect(t.champion).toBeDefined();
      expect(t.userFinish).toBeDefined();
      const groups = Object.keys(t.groups);
      for (const g of groups) {
        const rows = standings(t, g);
        expect(rows).toHaveLength(4);
        expect(rows.reduce((s, r) => s + r.p, 0)).toBe(12);
      }
      const ko = t.fixtures.filter((x) => x.stage !== 'league');
      expect(ko.length).toBe(size === 4 ? 1 : 3);
    });
  }
});
