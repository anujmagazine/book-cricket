/**
 * Tournament: 4 teams play a league and the top two meet in the final.
 * 8 teams play two groups of four, the top two of each group go to the
 * semi finals, then a final. The user plays their own games; all others are
 * simulated flip by flip with the same rules.
 */
import { makeBook, type PageSide, type Rng, type RuleSet } from './flip';
import { createMatch, nrrOvers, simulate, type Format, type Match } from './match';
import { TEAMS, teamById } from './teams';

export type Stage = 'league' | 'semi' | 'final';

export interface TeamScore { runs: number; wickets: number; balls: number; nrrOvers: number }
export interface FixtureResult { winner: string | null; text: string; scores: Record<string, TeamScore> }
export interface Fixture { id: string; stage: Stage; group: string; round: number; teams: [string, string]; label: string; result?: FixtureResult }

export interface Tournament {
  id: string;
  size: 4 | 8;
  userTeam: string;
  format: Format; side: PageSide; rules: RuleSet;
  groups: Record<string, string[]>;
  fixtures: Fixture[];
  champion?: string;
  userFinish?: string;
  createdAt: number;
}

export interface TableRow { team: string; p: number; w: number; l: number; t: number; pts: number; nrr: number; rf: number; of: number; ra: number; ob: number }

const PAIRS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];

function shuffle<T>(a: T[], rng: Rng): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export function createTournament(size: 4 | 8, userTeam: string, format: Format, side: PageSide, rules: RuleSet, rng: Rng): Tournament {
  const others = shuffle(TEAMS.map((t) => t.id).filter((id) => id !== userTeam), rng).slice(0, size - 1);
  const all = shuffle([userTeam, ...others], rng);
  const groups: Record<string, string[]> = size === 4 ? { A: all } : { A: all.slice(0, 4), B: all.slice(4) };
  const fixtures: Fixture[] = [];
  let n = 1;
  for (const [g, teams] of Object.entries(groups)) {
    PAIRS.forEach((round, r) => round.forEach(([i, j]) => {
      fixtures.push({ id: `L${g}${r}${i}${j}`, stage: 'league', group: g, round: r + 1, teams: [teams[i], teams[j]], label: `Match ${n++}` });
    }));
  }
  fixtures.sort((a, b) => a.round - b.round || a.group.localeCompare(b.group));
  return { id: Math.random().toString(36).slice(2, 9), size, userTeam, format, side, rules, groups, fixtures, createdAt: Date.now() };
}

export function resultFromMatch(m: Match): FixtureResult {
  const scores: Record<string, TeamScore> = {};
  for (const inn of m.innings) {
    scores[m.teams[inn.team]] = { runs: inn.runs, wickets: inn.wickets, balls: inn.legalBalls, nrrOvers: nrrOvers(m, inn) };
  }
  const r = m.result!;
  return { winner: r.winner === null ? null : m.teams[r.winner], text: r.text, scores };
}

export function recordResult(t: Tournament, fixtureId: string, m: Match) {
  const f = t.fixtures.find((x) => x.id === fixtureId);
  if (f && m.result) f.result = resultFromMatch(m);
}

export function standings(t: Tournament, group: string): TableRow[] {
  const rows = new Map<string, TableRow>();
  for (const id of t.groups[group]) rows.set(id, { team: id, p: 0, w: 0, l: 0, t: 0, pts: 0, nrr: 0, rf: 0, of: 0, ra: 0, ob: 0 });
  for (const f of t.fixtures) {
    if (f.stage !== 'league' || f.group !== group || !f.result) continue;
    const [a, b] = f.teams;
    for (const [me, them] of [[a, b], [b, a]]) {
      const r = rows.get(me)!;
      const mine = f.result.scores[me], theirs = f.result.scores[them];
      r.p++;
      if (f.result.winner === null) { r.t++; r.pts += 1; }
      else if (f.result.winner === me) { r.w++; r.pts += 2; }
      else r.l++;
      if (mine) { r.rf += mine.runs; r.of += mine.nrrOvers; }
      if (theirs) { r.ra += theirs.runs; r.ob += theirs.nrrOvers; }
    }
  }
  for (const r of rows.values()) r.nrr = (r.of ? r.rf / r.of : 0) - (r.ob ? r.ra / r.ob : 0);
  return [...rows.values()].sort((x, y) => y.pts - x.pts || y.nrr - x.nrr || x.team.localeCompare(y.team));
}

export function isUserFixture(t: Tournament, f: Fixture): boolean {
  return f.teams.includes(t.userTeam);
}

/** The next game the user has to play, if any. */
export function nextUserFixture(t: Tournament): Fixture | undefined {
  return t.fixtures.find((f) => !f.result && isUserFixture(t, f));
}

function simFixture(t: Tournament, f: Fixture, rng: Rng) {
  const batFirst: 0 | 1 = rng() < 0.5 ? 0 : 1;
  const m = createMatch({
    mode: 'tournament', settings: { format: t.format, side: t.side, rules: t.rules, pages: makeBook(rng) },
    teams: f.teams, controllers: ['cpu', 'cpu'], battingFirst: batFirst,
  });
  simulate(m, rng);
  f.result = resultFromMatch(m);
}

/**
 * Plays out every computer-vs-computer game that can happen before the
 * user's next game, creates knockout fixtures when a stage completes, and
 * crowns the champion. Returns fixtures simulated in this call.
 */
export function advance(t: Tournament, rng: Rng): Fixture[] {
  const played: Fixture[] = [];
  for (let safety = 0; safety < 10; safety++) {
    const nextUser = nextUserFixture(t);
    const pending = t.fixtures.filter((f) => !f.result && !isUserFixture(t, f));
    const cutoff = nextUser ? stageOrder(nextUser.stage) * 10 + nextUser.round : Infinity;
    const ready = pending.filter((f) => stageOrder(f.stage) * 10 + f.round <= cutoff);
    for (const f of ready) { simFixture(t, f, rng); played.push(f); }
    if (!buildNextStage(t)) break;
  }
  return played;
}

function stageOrder(s: Stage) { return s === 'league' ? 1 : s === 'semi' ? 2 : 3; }

/** Creates the next knockout stage when the current one is complete. Returns true if it changed anything. */
function buildNextStage(t: Tournament): boolean {
  const league = t.fixtures.filter((f) => f.stage === 'league');
  const semis = t.fixtures.filter((f) => f.stage === 'semi');
  const final = t.fixtures.find((f) => f.stage === 'final');
  const winnerOf = (f: Fixture) => f.result!.winner ?? tieBreak(t, f);

  if (final?.result) {
    if (!t.champion) {
      t.champion = winnerOf(final);
      t.userFinish = finishFor(t);
      return true;
    }
    return false;
  }
  if (final) return false;
  if (league.some((f) => !f.result)) return false;

  if (t.size === 4) {
    const s = standings(t, 'A');
    t.fixtures.push({ id: 'F', stage: 'final', group: '-', round: 1, teams: [s[0].team, s[1].team], label: 'FINAL' });
    if (!t.fixtures.find((f) => f.id === 'F')!.teams.includes(t.userTeam)) t.userFinish = finishFor(t);
    return true;
  }
  if (semis.length === 0) {
    const a = standings(t, 'A'), b = standings(t, 'B');
    t.fixtures.push(
      { id: 'S1', stage: 'semi', group: '-', round: 1, teams: [a[0].team, b[1].team], label: 'Semi Final 1' },
      { id: 'S2', stage: 'semi', group: '-', round: 1, teams: [b[0].team, a[1].team], label: 'Semi Final 2' },
    );
    if (!t.fixtures.some((f) => f.stage === 'semi' && f.teams.includes(t.userTeam))) t.userFinish = finishFor(t);
    return true;
  }
  if (semis.some((f) => !f.result)) return false;
  t.fixtures.push({ id: 'F', stage: 'final', group: '-', round: 1, teams: [winnerOf(semis[0]), winnerOf(semis[1])], label: 'FINAL' });
  if (!t.fixtures.find((f) => f.id === 'F')!.teams.includes(t.userTeam)) t.userFinish = finishFor(t);
  return true;
}

/** A tied knockout goes to the side that lost fewer wickets, then the higher league seed. */
function tieBreak(_t: Tournament, f: Fixture): string {
  const [a, b] = f.teams;
  const sa = f.result!.scores[a], sb = f.result!.scores[b];
  if (sa && sb && sa.wickets !== sb.wickets) return sa.wickets < sb.wickets ? a : b;
  return a;
}

export function finishFor(t: Tournament): string {
  const u = t.userTeam;
  if (t.champion === u) return 'Champions';
  const final = t.fixtures.find((f) => f.stage === 'final');
  if (final?.teams.includes(u)) return final.result ? 'Runners-up' : 'Finalists';
  if (t.fixtures.some((f) => f.stage === 'semi' && f.teams.includes(u))) return 'Semi-finalists';
  return 'League stage';
}

export function teamName(id: string) { return teamById(id).name; }

export const FINISH_RANK: Record<string, number> = { Champions: 4, 'Runners-up': 3, Finalists: 3, 'Semi-finalists': 2, 'League stage': 1 };
