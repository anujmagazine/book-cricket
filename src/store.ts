/** localStorage persistence. Every read is guarded: storage can be missing or full. */
import type { PageSide, RuleSet } from './game/flip';
import type { Format, Match } from './game/match';
import type { Tournament } from './game/tournament';

export interface Settings {
  name: string;
  team: string;
  side: PageSide;
  rules: RuleSet;
  format: Format;
  sound: boolean;
  vibrate: boolean;
  reduceMotion: boolean;
  tournamentSize: 4 | 8;
}

export interface HistoryEntry {
  date: number;
  mode: Match['mode'];
  teams: [string, string];
  scores: [string, string];
  result: string;
  youWon: boolean | null;
  yourRuns: number | null;
  sixes: number;
  topScore: { name: string; runs: number } | null;
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  team: 'bbb',
  side: 'right',
  rules: 'gully',
  format: { kind: 'overs', overs: 2 },
  sound: true,
  vibrate: true,
  reduceMotion: false,
  tournamentSize: 4,
};

const K = { settings: 'bc.settings', history: 'bc.history', current: 'bc.current', tournament: 'bc.tournament', bestFinish: 'bc.bestFinish' };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function write(key: string, value: unknown) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage full or blocked: the game still works, it just won't remember */ }
}

export const store = {
  settings(): Settings { return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K.settings, {}) }; },
  saveSettings(s: Settings) { write(K.settings, s); },
  history(): HistoryEntry[] { return read<HistoryEntry[]>(K.history, []); },
  addHistory(e: HistoryEntry) { const h = store.history(); h.unshift(e); write(K.history, h.slice(0, 200)); },
  current(): Match | null { return read<Match | null>(K.current, null); },
  saveCurrent(m: Match | null) { write(K.current, m); },
  tournament(): Tournament | null { return read<Tournament | null>(K.tournament, null); },
  saveTournament(t: Tournament | null) { write(K.tournament, t); },
  bestFinish(): { finish: string; team: string; date: number } | null { return read(K.bestFinish, null); },
  saveBestFinish(v: { finish: string; team: string; date: number }) { write(K.bestFinish, v); },
};
