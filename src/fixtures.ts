/** Tournament setup page and the chart-paper "Fixtures" poster. */
import { cryptoRng } from './game/flip';
import { TEAMS, teamById } from './game/teams';
import { advance, createTournament, nextUserFixture, standings, type Fixture, type Tournament } from './game/tournament';
import type { NewMatchSetup } from './play';
import { esc, go } from './router';
import { bindCyclers, cycler, formatText } from './screens';
import { store } from './store';
import { pencilScratch, unlockAudio } from './audio';

export function tournamentSetupScreen(app: HTMLElement) {
  const s = store.settings();
  let size: 4 | 8 = s.tournamentSize;
  let team = s.team;
  let fmt = s.format.kind === 'overs' ? `o${s.format.overs}` : `w${s.format.wickets}`;
  const opt = (name: string, label: string, opts: [string, string][], sel: string) =>
    `<div class="opt-row" role="radiogroup" aria-label="${label}" data-name="${name}"><span class="opt-label">${label}</span>${opts.map(([v, t]) => `<button type="button" role="radio" class="opt" data-v="${v}" aria-checked="${v === sel}">${esc(t)}</button>`).join('')}</div>`;
  app.innerHTML = `<main class="nb-screen"><article class="notebook"><div class="holes" aria-hidden="true"></div>
    <h1 class="nb-title">Inter-Class Cup</h1>
    <p class="nb-sub">Enter your team in the tournament.</p>
    ${cycler('Your team', 'team', TEAMS.map((t) => ({ value: t.id, text: t.name })), team)}
    ${opt('size', 'Teams', [['4', '4 teams (league + final)'], ['8', '8 teams (2 groups, semis, final)']], String(size))}
    ${opt('fmt', 'Each match', [['o2', '2 overs'], ['o5', '5 overs'], ['o10', '10 overs'], ['w1', 'Till out'], ['w3', '3 wickets']], fmt)}
    <div class="nb-actions"><button type="button" class="chit big" id="draw">Draw the fixtures →</button><button type="button" class="chit small" id="back">← Index</button></div>
  </article></main>`;
  app.querySelectorAll<HTMLElement>('.opt-row').forEach((row) => row.querySelectorAll<HTMLButtonElement>('.opt').forEach((b) => b.addEventListener('click', () => {
    row.querySelectorAll('.opt').forEach((x) => x.setAttribute('aria-checked', 'false'));
    b.setAttribute('aria-checked', 'true'); pencilScratch();
    const v = b.dataset.v!;
    if (row.dataset.name === 'team') team = v;
    if (row.dataset.name === 'size') size = Number(v) as 4 | 8;
    if (row.dataset.name === 'fmt') fmt = v;
  })));
  bindCyclers(app, (_n, v) => { team = v; });
  (app.querySelector('#back') as HTMLElement).addEventListener('click', () => go({ name: 'index' }));
  (app.querySelector('#draw') as HTMLElement).addEventListener('click', () => {
    unlockAudio();
    const st = store.settings(); st.team = team; st.tournamentSize = size; store.saveSettings(st);
    const format = fmt[0] === 'o' ? { kind: 'overs' as const, overs: Number(fmt.slice(1)) as 2 | 5 | 10 } : { kind: 'wickets' as const, wickets: Number(fmt.slice(1)) as 1 | 3 | 10 };
    const t = createTournament(size, team, format, st.side, st.rules, cryptoRng);
    store.saveTournament(t);
    go({ name: 'fixtures' }, true);
  });
}

const PEN = ['#1f7a3a', '#c0281e', '#2346b5', '#7b2d8b', '#d2691e'];
const code = (id: string) => esc(teamById(id).code);
const name = (id: string) => esc(teamById(id).name);

function titleLetters(text: string) {
  return [...text].map((c, i) => c === ' ' ? ' ' : `<span style="color:${PEN[i % PEN.length]}">${esc(c)}</span>`).join('');
}

function fixtureRow(t: Tournament, f: Fixture, next?: Fixture) {
  const mine = f.teams.includes(t.userTeam);
  const res = f.result ? `<span class="fx-res">${esc(f.result.winner ? f.result.text.replace(teamById(f.result.winner).name, teamById(f.result.winner).code) : f.result.text)}</span>` : (next === f ? '<span class="fx-next">← YOUR MATCH</span>' : '<span class="fx-tbd">to play</span>');
  const sc = (id: string) => (f.result?.scores[id] ? ` <small>${f.result.scores[id].runs}/${f.result.scores[id].wickets}</small>` : '');
  return `<li class="${mine ? 'mine' : ''} ${f.result ? 'done' : ''}"><span class="fx-l">${esc(f.label)}</span><span class="fx-t">${code(f.teams[0])}${sc(f.teams[0])} <i>v</i> ${code(f.teams[1])}${sc(f.teams[1])}</span>${res}</li>`;
}

export function fixturesScreen(app: HTMLElement) {
  const t = store.tournament();
  if (!t) { go({ name: 'tsetup' }, true); return; }
  const next = nextUserFixture(t);
  const groups = Object.keys(t.groups);
  const ko = t.fixtures.filter((f) => f.stage !== 'league');
  const semis = ko.filter((f) => f.stage === 'semi');
  const final = ko.find((f) => f.stage === 'final');
  const sideT = t.side === 'right' ? 'right page' : t.side === 'left' ? 'left page' : 'fair mode';

  const table = (g: string) => {
    const rows = standings(t, g);
    return `<table class="pz-table" aria-label="${groups.length > 1 ? 'Group ' + g : 'Points table'}"><thead><tr><th>${groups.length > 1 ? 'Group ' + g : 'Team'}</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr></thead><tbody>${rows
      .map((r, i) => `<tr class="${r.team === t.userTeam ? 'mine' : ''} ${i < 2 ? 'q' : ''}"><td>${name(r.team)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.l}</td><td>${r.t}</td><td><b>${r.pts}</b></td><td>${r.p ? (r.nrr >= 0 ? '+' : '') + r.nrr.toFixed(2) : '-'}</td></tr>`).join('')}</tbody></table>`;
  };
  const slot = (f: Fixture | undefined, label: string) => {
    if (!f) return `<div class="kb"><span class="kb-l">${label}</span><span class="kb-t">?</span><span class="kb-t">?</span></div>`;
    const w = f.result?.winner;
    return `<div class="kb ${f.teams.includes(t.userTeam) ? 'mine' : ''}"><span class="kb-l">${label}</span>${f.teams.map((id) => `<span class="kb-t ${w === id ? 'win' : w ? 'lose' : ''}">${code(id)}${f.result?.scores[id] ? ` <small>${f.result.scores[id].runs}/${f.result.scores[id].wickets}</small>` : ''}</span>`).join('')}</div>`;
  };

  const champion = t.champion ? `<div class="pz-champ"><span>★ CHAMPIONS ★</span><b>${name(t.champion)}</b>${t.champion === t.userTeam ? '<em>That is YOU! Well played.</em>' : `<em>Your team: ${esc(t.userFinish ?? '')}</em>`}</div>` : '';
  const out = !t.champion && t.userFinish ? `<p class="pz-note">Your team is out (${esc(t.userFinish)}). The rest of the cup is played out below.</p>` : '';

  app.innerHTML = `<main class="poster-screen"><article class="poster">
    <i class="pin p1"></i><i class="pin p2"></i><i class="pin p3"></i><i class="pin p4"></i>
    <h1 class="pz-title">${titleLetters('INTER-CLASS')}<br>${titleLetters('BOOK CRICKET CUP')}</h1>
    <p class="pz-sub">${esc(formatText(t.format))} · ${esc(sideT)} · ${t.size} teams</p>
    ${champion}${out}
    <section class="pz-sec"><h2 style="color:${PEN[0]}">Points Table</h2>${groups.map(table).join('')}</section>
    ${ko.length || t.size === 8 ? `<section class="pz-sec"><h2 style="color:${PEN[1]}">Knock-outs</h2><div class="bracket ${t.size === 4 ? 'small' : ''}">
      ${t.size === 8 ? `<div class="kcol">${slot(semis[0], 'Semi Final 1')}${slot(semis[1], 'Semi Final 2')}</div><div class="karrow" aria-hidden="true">➜</div>` : ''}
      <div class="kcol">${slot(final, 'FINAL')}</div></div></section>` : ''}
    <section class="pz-sec"><h2 style="color:${PEN[2]}">Fixtures</h2><ol class="fx-list">${t.fixtures.map((f) => fixtureRow(t, f, next)).join('')}</ol></section>
    <div class="pz-actions">
      ${next && !t.userFinish ? `<button type="button" class="chit big" id="play">Play: ${code(next.teams[0])} v ${code(next.teams[1])} →</button>` : ''}
      ${t.champion ? '<button type="button" class="chit big" id="new">New tournament →</button>' : ''}
      ${!t.champion && t.userFinish ? '<button type="button" class="chit big" id="finish">Play out the rest →</button>' : ''}
      <button type="button" class="chit small" id="back">← Index</button>
      ${!t.champion ? '<button type="button" class="chit small danger" id="abandon">Abandon cup</button>' : ''}
    </div>
  </article></main>`;

  (app.querySelector('#back') as HTMLElement).addEventListener('click', () => go({ name: 'index' }));
  app.querySelector('#new')?.addEventListener('click', () => { store.saveTournament(null); go({ name: 'tsetup' }, true); });
  app.querySelector('#finish')?.addEventListener('click', () => {
    advance(t, cryptoRng); store.saveTournament(t); fixturesScreen(app);
  });
  const ab = app.querySelector('#abandon') as HTMLButtonElement | null;
  ab?.addEventListener('click', () => {
    if (ab.dataset.sure) { store.saveTournament(null); go({ name: 'index' }, true); }
    else { ab.dataset.sure = '1'; ab.textContent = 'Sure? Tap again'; }
  });
  app.querySelector('#play')?.addEventListener('click', () => {
    unlockAudio();
    const fx = next!;
    const other = fx.teams[0] === t.userTeam ? fx.teams[1] : fx.teams[0];
    const s = store.settings();
    const setup: NewMatchSetup = { mode: 'tournament', teams: [t.userTeam, other], controllers: ['human', 'cpu'], playerNames: [s.name.trim() || 'You', 'Computer'], format: t.format, side: t.side, rules: t.rules, fixtureId: fx.id };
    go({ name: 'play', setup });
  });
}
