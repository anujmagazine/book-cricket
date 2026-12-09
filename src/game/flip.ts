/**
 * The random book flip. Pure: every function takes an Rng so it can be tested
 * with a seeded generator. No DOM, no storage.
 *
 * Real books: page 1 is a right-hand page, so right pages are odd and left
 * pages are even. A flip lands on a spread (left = even n, right = n + 1).
 */

export type Rng = () => number; // uniform in [0, 1)
export type PageSide = 'right' | 'left' | 'fair';
export type RuleSet = 'classic' | 'gully';

export type Outcome =
  | { kind: 'runs'; runs: 1 | 2 | 3 | 4 | 5 | 6 }
  | { kind: 'out' }
  | { kind: 'noball' };

export interface Spread { left: number; right: number }

export interface FlipResult {
  spread: Spread;
  page: number;       // the page that counts
  digit: number;      // last digit of that page
  outcome: Outcome;
}

export const MIN_PAGES = 180;
export const MAX_PAGES = 320;
/** Pages a thumb can realistically land on: skip the first few and last few leaves. */
export const FIRST_SPREAD_LEFT = 10;
export const LAST_MARGIN = 6;

export function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A new "textbook": an even page count between 180 and 320. */
export function makeBook(rng: Rng): number {
  return randInt(rng, MIN_PAGES / 2, MAX_PAGES / 2) * 2;
}

/**
 * Last right-hand page a thumb can land on. It always ends in 9, so the
 * reachable pages (10 .. x9) cover whole tens and every last digit is
 * exactly equally likely in Fair mode.
 */
export function lastRightPage(pages: number): number {
  return Math.floor((pages - LAST_MARGIN + 1 - 9) / 10) * 10 + 9;
}

/** Uniform spread inside the book. */
export function flipSpread(pages: number, rng: Rng): Spread {
  const lastLeft = lastRightPage(pages) - 1;
  const count = (lastLeft - FIRST_SPREAD_LEFT) / 2 + 1;
  const left = FIRST_SPREAD_LEFT + 2 * Math.floor(rng() * count);
  return { left, right: left + 1 };
}

export function countedPage(spread: Spread, side: PageSide, rng: Rng): number {
  if (side === 'right') return spread.right;
  if (side === 'left') return spread.left;
  return rng() < 0.5 ? spread.left : spread.right;
}

/**
 * Right page + Classic can never produce a 0 (right pages are odd), so nobody
 * could ever get out. In that combination Gully rules apply (7 = OUT).
 */
export function resolveRules(side: PageSide, rules: RuleSet): RuleSet {
  return side === 'right' ? 'gully' : rules;
}

export function outcomeForDigit(digit: number, rules: RuleSet): Outcome {
  if (digit === 0) return { kind: 'out' };
  if (digit >= 1 && digit <= 6) return { kind: 'runs', runs: digit as 1 | 2 | 3 | 4 | 5 | 6 };
  if (digit === 7 && rules === 'gully') return { kind: 'out' };
  return { kind: 'noball' }; // 7 (classic), 8, 9
}

export function outcomeForPage(page: number, rules: RuleSet): Outcome {
  return outcomeForDigit(page % 10, rules);
}

export function flip(pages: number, side: PageSide, rules: RuleSet, rng: Rng): FlipResult {
  const spread = flipSpread(pages, rng);
  const page = countedPage(spread, side, rng);
  const digit = page % 10;
  return { spread, page, digit, outcome: outcomeForDigit(digit, resolveRules(side, rules)) };
}

export type Coin = 'heads' | 'tails';
export interface TossResult { spread: Spread; page: number; coin: Coin }

/**
 * The toss reads whichever page the thumb lands on (either side of the spread),
 * whatever the page setting, otherwise "right page" would always be tails.
 * Even page = heads, odd page = tails.
 */
export function toss(pages: number, rng: Rng): TossResult {
  const spread = flipSpread(pages, rng);
  const page = countedPage(spread, 'fair', rng);
  return { spread, page, coin: page % 2 === 0 ? 'heads' : 'tails' };
}

/** Seeded generator for tests and reproducible matches (mulberry32). */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cryptographic randomness for real play. */
export const cryptoRng: Rng = () => {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0] / 4294967296;
};
