/** Match state machine. Plain JSON state so it can be saved after every ball. */
import { flip, type FlipResult, type PageSide, type Rng, type RuleSet, type Spread } from './flip';
import { teamById } from './teams';

export type Format = { kind: 'overs'; overs: 2 | 5 | 10 } | { kind: 'wickets'; wickets: 1 | 3 | 10 };
export type Controller = 'human' | 'cpu';
export type Mode = 'cpu' | 'hotseat' | 'tournament';

export interface MatchSettings { format: Format; side: PageSide; rules: RuleSet; pages: number }

export interface Batter { name: string; runs: number; balls: number; fours: number; sixes: number; out: boolean; outPage?: number }

export interface BallRecord {
  n: number;          // legal ball number in the innings, 1-based
  page: number;
  spread: Spread;
  out: boolean;
  runs: number;       // runs off the bat
  noballs: number[];  // pages that were no-balls before this legal ball
  batter: number;
}

export interface Innings {
  team: 0 | 1;
  runs: number; wickets: number; legalBalls: number; extras: number;
  balls: BallRecord[];
  batters: Batter[];
  striker: number; nonStriker: number; nextIn: number;
  fours: number; sixes: number;
  pendingNoballs: number[];
  done: boolean;
}

export interface Result { winner: 0 | 1 | null; text: string; margin: string }

export interface Match {
  id: string;
  mode: Mode;
  settings: MatchSettings;
  teams: [string, string];
  controllers: [Controller, Controller];
  playerNames: [string, string];
  battingFirst: 0 | 1;
  innings: Innings[];
  result?: Result;
  lastPage?: number;
  tossText?: string;
  fixtureId?: string;
  bookSeed?: number;
  createdAt: number;
}

export type BallEvent =
  | { type: 'noball'; flip: FlipResult; inningsOver: boolean; matchOver: boolean }
  | { type: 'runs'; flip: FlipResult; runs: number; batter: string; inningsOver: boolean; matchOver: boolean; overComplete: boolean; samePage: boolean }
  | { type: 'out'; flip: FlipResult; batter: string; inningsOver: boolean; matchOver: boolean; overComplete: boolean; samePage: boolean };

export function wicketLimit(f: Format): number {
  return f.kind === 'overs' ? 10 : f.wickets;
}
export function ballLimit(f: Format): number {
  return f.kind === 'overs' ? f.overs * 6 : Infinity;
}

export function oversText(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function newInnings(m: Pick<Match, 'teams'>, team: 0 | 1): Innings {
  const names = teamById(m.teams[team]).players;
  return {
    team, runs: 0, wickets: 0, legalBalls: 0, extras: 0, balls: [],
    batters: names.map((name) => ({ name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false })),
    striker: 0, nonStriker: 1, nextIn: 2, fours: 0, sixes: 0, pendingNoballs: [], done: false,
  };
}

export function createMatch(opts: {
  mode: Mode; settings: MatchSettings; teams: [string, string]; controllers: [Controller, Controller];
  playerNames?: [string, string]; battingFirst: 0 | 1; tossText?: string; fixtureId?: string;
}): Match {
  const m: Match = {
    id: Math.random().toString(36).slice(2, 10),
    mode: opts.mode, settings: opts.settings, teams: opts.teams, controllers: opts.controllers,
    playerNames: opts.playerNames ?? ['You', 'Computer'], battingFirst: opts.battingFirst,
    innings: [], tossText: opts.tossText, fixtureId: opts.fixtureId, createdAt: Date.now(),
  };
  m.innings.push(newInnings(m, opts.battingFirst));
  return m;
}

export function currentInnings(m: Match): Innings {
  return m.innings[m.innings.length - 1];
}
export function target(m: Match): number | null {
  return m.innings.length === 2 ? m.innings[0].runs + 1 : null;
}
export function battingController(m: Match): Controller {
  return m.controllers[currentInnings(m).team];
}

function inningsShouldEnd(m: Match, inn: Innings): boolean {
  const f = m.settings.format;
  if (inn.wickets >= wicketLimit(f) || inn.nextIn > 11) return true;
  if (inn.legalBalls >= ballLimit(f)) return true;
  const t = target(m);
  return t !== null && inn.runs >= t;
}

function finish(m: Match) {
  const [a, b] = m.innings;
  const teamName = (i: 0 | 1) => teamById(m.teams[i]).name;
  if (a.runs === b.runs) { m.result = { winner: null, text: 'Match tied!', margin: 'tied' }; return; }
  if (b.runs > a.runs) {
    const left = wicketLimit(m.settings.format) - b.wickets;
    const margin = `${left} wicket${left === 1 ? '' : 's'}`;
    m.result = { winner: b.team, text: `${teamName(b.team)} won by ${margin}`, margin };
  } else {
    const diff = a.runs - b.runs;
    const margin = `${diff} run${diff === 1 ? '' : 's'}`;
    m.result = { winner: a.team, text: `${teamName(a.team)} won by ${margin}`, margin };
  }
}

/** Apply one flip of the book. Mutates and returns what happened. */
export function applyFlip(m: Match, fr: FlipResult): BallEvent {
  if (m.result) throw new Error('match already over');
  const inn = currentInnings(m);
  const samePage = m.lastPage === fr.page;
  m.lastPage = fr.page;

  if (fr.outcome.kind === 'noball') {
    inn.runs += 1; inn.extras += 1; inn.pendingNoballs.push(fr.page);
    const ended = inningsShouldEnd(m, inn);
    const { inningsOver, matchOver } = endIfNeeded(m, inn, ended);
    return { type: 'noball', flip: fr, inningsOver, matchOver };
  }

  const b = inn.batters[inn.striker];
  const batterName = b.name;
  inn.legalBalls += 1; b.balls += 1;
  const rec: BallRecord = { n: inn.legalBalls, page: fr.page, spread: fr.spread, out: false, runs: 0, noballs: inn.pendingNoballs, batter: inn.striker };
  inn.pendingNoballs = [];

  if (fr.outcome.kind === 'out') {
    rec.out = true; b.out = true; b.outPage = fr.page; inn.wickets += 1;
    if (inn.wickets < wicketLimit(m.settings.format) && inn.nextIn <= 10) { inn.striker = inn.nextIn; inn.nextIn += 1; }
    else inn.nextIn = Math.max(inn.nextIn, inn.wickets + 2);
  } else {
    const r = fr.outcome.runs;
    rec.runs = r; inn.runs += r; b.runs += r;
    if (r === 4) { b.fours++; inn.fours++; }
    if (r === 6) { b.sixes++; inn.sixes++; }
    if (r % 2 === 1) [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
  }
  inn.balls.push(rec);
  const overComplete = inn.legalBalls % 6 === 0;
  if (overComplete) [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];

  const ended = inningsShouldEnd(m, inn);
  const { inningsOver, matchOver } = endIfNeeded(m, inn, ended);
  return rec.out
    ? { type: 'out', flip: fr, batter: batterName, inningsOver, matchOver, overComplete, samePage }
    : { type: 'runs', flip: fr, runs: rec.runs, batter: batterName, inningsOver, matchOver, overComplete, samePage };
}

function endIfNeeded(m: Match, inn: Innings, ended: boolean) {
  if (!ended) return { inningsOver: false, matchOver: false };
  inn.done = true;
  if (m.innings.length === 1) {
    m.innings.push(newInnings(m, (1 - inn.team) as 0 | 1));
    m.lastPage = undefined;
    return { inningsOver: true, matchOver: false };
  }
  finish(m);
  return { inningsOver: true, matchOver: true };
}

/** Flip-by-flip simulation, used for computer-vs-computer tournament games. */
export function simulate(m: Match, rng: Rng): Match {
  let guard = 0;
  while (!m.result && guard++ < 5000) {
    const s = m.settings;
    applyFlip(m, flip(s.pages, s.side, s.rules, rng));
  }
  return m;
}

/** Overs used for net run rate: all-out sides are charged the full quota in overs matches. */
export function nrrOvers(m: Match, inn: Innings): number {
  const f = m.settings.format;
  if (f.kind === 'overs' && inn.wickets >= wicketLimit(f)) return f.overs;
  return Math.max(inn.legalBalls, 1) / 6;
}

export function needText(m: Match): string | null {
  const t = target(m);
  if (t === null || m.result) return null;
  const inn = currentInnings(m);
  const need = t - inn.runs;
  const left = ballLimit(m.settings.format) - inn.legalBalls;
  return Number.isFinite(left) ? `Need ${need} off ${left} ball${left === 1 ? '' : 's'}` : `Need ${need} to win`;
}
