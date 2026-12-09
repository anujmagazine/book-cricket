/** Original, fictional neighbourhood and school teams. No real players or teams. */
export interface Team { id: string; name: string; code: string; players: string[] }

const NICKNAMES = [
  'Pappu', 'Chintu', 'Golu', 'Bunty', 'Pinky', 'Sonu', 'Monu', 'Tinku', 'Raju', 'Babloo', 'Guddu',
  'Chhotu', 'Lucky', 'Munna', 'Tillu', 'Dabbu', 'Bittu', 'Rinku', 'Sweety', 'Happy', 'Bholu', 'Kaku',
  'Nikki', 'Appu', 'Ammu', 'Kuttan', 'Ponnu', 'Unni', 'Sanju', 'Kittu', 'Jimmy', 'Laddoo', 'Pintu',
  'Mintu', 'Chikki', 'Babu', 'Vicky', 'Dimpy', 'Bobby', 'Shanu', 'Gogo', 'Titu', 'Neelu', 'Dolly',
  'Bablu', 'Chiku', 'Motu', 'Pammi', 'Rocky', 'Tutu', 'Bhola', 'Raja', 'Moni', 'Gattu', 'Sunny',
  'Bubbly', 'Jojo', 'Kanchu', 'Lalli', 'Minni', 'Nannu', 'Ojas', 'Puttu', 'Rintu', 'Shonu', 'Tunnu',
];
const INITIALS = 'ABCDGHJKMNPRSTV';

const TEAM_DEFS: [string, string, string][] = [
  ['gali4', 'Gali No. 4 XI', 'GALI 4'],
  ['bbb', 'Back Bench Blasters', 'BBB'],
  ['ttt', 'Tiffin Time Titans', 'TIFFIN'],
  ['recess', 'Recess Rockets', 'RECESS'],
  ['chalk', 'Chalk Dust Chargers', 'CHALK'],
  ['monitor', "Monitor's Mavericks", 'MONITOR'],
  ['lastp', 'Last Period Lions', 'LAST PD'],
  ['hostel', 'Hostel Road Heroes', 'HOSTEL'],
];

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function playersFor(id: string, index: number): string[] {
  const out: string[] = [];
  let h = hash(id);
  for (let k = 0; k < 11; k++) {
    const nick = NICKNAMES[(index * 11 + k * 7 + (h % 5)) % NICKNAMES.length];
    h = Math.imul(h ^ (k + 1), 2654435761) >>> 0;
    const name = `${nick} ${INITIALS[h % INITIALS.length]}.`;
    out.push(out.includes(name) ? `${nick} ${INITIALS[(h + 3) % INITIALS.length]}.` : name);
  }
  return out;
}

export const TEAMS: Team[] = TEAM_DEFS.map(([id, name, code], i) => ({ id, name, code, players: playersFor(id, i) }));

export function teamById(id: string): Team {
  return TEAMS.find((t) => t.id === id) ?? TEAMS[0];
}
