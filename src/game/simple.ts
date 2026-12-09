import { flipSpread, randInt, type Rng, type Spread } from './flip';

/** What one flip means in the simple game. */
export type SimpleResult = { kind: 'runs'; runs: number } | { kind: 'out' } | { kind: 'again' };

export interface SimpleFlip { spread: Spread; page: number; digit: number; result: SimpleResult }

/** 1–6 = that many runs, 0 = OUT, 7/8/9 = no score, flip again. */
export function simpleOutcome(digit: number): SimpleResult {
  if (digit === 0) return { kind: 'out' };
  if (digit >= 1 && digit <= 6) return { kind: 'runs', runs: digit };
  return { kind: 'again' };
}

/** Open the book at a random spread; either page is equally likely to be the one you read. */
export function simpleFlip(pages: number, rng: Rng): SimpleFlip {
  const spread = flipSpread(pages, rng);
  const page = randInt(rng, 0, 1) === 0 ? spread.left : spread.right;
  const digit = page % 10;
  return { spread, page, digit, result: simpleOutcome(digit) };
}

export interface Innings { flips: SimpleFlip[]; runs: number; out: boolean }

export const newInnings = (): Innings => ({ flips: [], runs: 0, out: false });

/** Add a flip to an innings. When chasing, the innings also ends once the target is passed. */
export function addFlip(inn: Innings, f: SimpleFlip): Innings {
  const runs = inn.runs + (f.result.kind === 'runs' ? f.result.runs : 0);
  return { flips: [...inn.flips, f], runs, out: inn.out || f.result.kind === 'out' };
}

export function chaseOver(inn: Innings, toBeat: number): boolean {
  return inn.out || inn.runs > toBeat;
}

export function resultText(you: number, computer: number): { headline: string; youWon: boolean | null } {
  if (you > computer) return { headline: `You win by ${you - computer} run${you - computer === 1 ? '' : 's'}!`, youWon: true };
  if (computer > you) return { headline: 'The computer wins this time.', youWon: false };
  return { headline: "It's a tie!", youWon: null };
}

/** The milestone (50, 100, 150 ...) crossed by going from before to after runs, if any. */
export function milestone(before: number, after: number): number | null {
  const m = Math.floor(after / 50) * 50;
  return m >= 50 && m > before ? m : null;
}
