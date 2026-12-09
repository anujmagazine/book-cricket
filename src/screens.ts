/** Notebook-page screens: index, setup, settings, records, how to play, match report. */
import { teacherRemark } from './game/commentary';
import { oversText, type Format, type Match } from './game/match';
import { TEAMS, teamById } from './game/teams';
import type { NewMatchSetup } from './play';
import { esc, go } from './router';
import { store, type Settings } from './store';
import { setSoundEnabled, unlockAudio, pencilScratch } from './audio';

const notebook = (title: string, body: string, cls = '') => `
<main class="nb-screen ${cls}">
  <article class="notebook">
    <div class="holes" aria-hidden="true"></div>
    <h1 class="nb-title">${title}</h1>
    ${body}
  </article>
</main>`;

function radios<T extends string | number>(label: string, name: string, options: { value: T; text: string; disabled?: boolean }[], selected: T): string {
  return `<div class="opt-row" role="radiogroup" aria-label="${esc(label)}" data-name="${name}"><span class="opt-label">${esc(label)}</span>${options
    .map((o) => `<button type="button" role="radio" class="opt" data-v="${esc(String(o.value))}" aria-checked="${o.value === selected}" ${o.disabled ? 'disabled' : ''}>${esc(o.text)}</button>`).join('')}</div>`;
}

/** Compact picker: ‹ circled choice ›. Used for long lists like teams. */
function cycler(label: string, name: string, options: { value: string; text: string }[], selected: string): string {
  const i = Math.max(0, options.findIndex((o) => o.value === selected));
  return `<div class="cyc" data-name="${name}" data-opts='${esc(JSON.stringify(options))}' data-i="${i}"><span class="opt-label">${esc(label)}</span>
    <button type="button" class="cyc-b" data-d="-1" aria-label="Previous ${esc(label)}">‹</button><span class="cyc-v" aria-live="polite">${esc(options[i].text)}</span><button type="button" class="cyc-b" data-d="1" aria-label="Next ${esc(label)}">›</button></div>`;
}

function bindCyclers(root: HTMLElement, onChange: (name: string, value: string) => void) {
  root.querySelectorAll<HTMLElement>('.cyc').forEach((c) => {
    const opts = JSON.parse(c.dataset.opts!) as { value: string; text: string }[];
    c.querySelectorAll<HTMLButtonElement>('.cyc-b').forEach((b) => b.addEventListener('click', () => {
      const i = (Number(c.dataset.i) + Number(b.dataset.d) + opts.length) % opts.length;
      c.dataset.i = String(i);
      (c.querySelector('.cyc-v') as HTMLElement).textContent = opts[i].text;
      pencilScratch();
      onChange(c.dataset.name!, opts[i].value);
    }));
  });
}

function bindRadios(root: HTMLElement, onChange: (name: string, value: string) => void) {
  root.querySelectorAll<HTMLElement>('.opt-row').forEach((row) => {
    row.querySelectorAll<HTMLButtonElement>('.opt').forEach((b) => b.addEventListener('click', () => {
      row.querySelectorAll('.opt').forEach((x) => x.setAttribute('aria-checked', 'false'));
      b.setAttribute('aria-checked', 'true');
      pencilScratch();
      onChange(row.dataset.name!, b.dataset.v!);
    }));
  });
}

const formatValue = (f: Format) => (f.kind === 'overs' ? `o${f.overs}` : `w${f.wickets}`);
const parseFormat = (v: string): Format => (v[0] === 'o' ? { kind: 'overs', overs: Number(v.slice(1)) as 2 | 5 | 10 } : { kind: 'wickets', wickets: Number(v.slice(1)) as 1 | 3 | 10 });
const FORMAT_OPTS = [
  { value: 'o2', text: '2 overs' }, { value: 'o5', text: '5 overs' }, { value: 'o10', text: '10 overs' },
  { value: 'w1', text: 'Till out (1 wkt)' }, { value: 'w3', text: '3 wickets' }, { value: 'w10', text: 'All out (10 wkts)' },
];
export const formatText = (f: Format) => (f.kind === 'overs' ? `${f.overs} overs a side` : f.wickets === 1 ? 'till you are out' : `${f.wickets} wickets a side`);
const sideText = (s: Settings['side']) => (s === 'right' ? 'Right page' : s === 'left' ? 'Left page' : 'Fair mode');
const rulesText = (s: Settings) => (s.side === 'right' || s.rules === 'gully' ? 'Gully rules (7 = out)' : 'Classic rules (7, 8, 9 = no ball)');

// ---------------------------------------------------------------- index
export function indexScreen(app: HTMLElement) {
  const s = store.settings();
  const cur = store.current();
  const t = store.tournament();
  const hist = store.history();
  const best = store.bestFinish();
  const won = hist.some((h) => h.youWon);
  const rows: { go: string; text: string; page: number; sign?: string; hot?: boolean }[] = [];
  if (cur && !cur.result) {
    const inn = cur.innings[cur.innings.length - 1];
    rows.push({ go: 'resume', text: `Continue: ${teamById(cur.teams[inn.team]).code} ${inn.runs}/${inn.wickets} (${oversText(inn.legalBalls)})`, page: 0, hot: true });
  }
  rows.push({ go: 'cpu', text: 'Play vs Computer', page: 1, sign: won ? '✓' : '' });
  rows.push({ go: 'hotseat', text: 'Two Players (one desk)', page: 9 });
  rows.push({ go: 'tournament', text: t && !t.champion ? 'Tournament (continue)' : 'Tournament', page: 17, sign: best?.finish === 'Champions' ? '★' : '' });
  rows.push({ go: 'records', text: 'Records', page: 25 });
  rows.push({ go: 'settings', text: 'Settings and Rules', page: 33 });
  rows.push({ go: 'howto', text: 'How to Play', page: 41 });

  app.innerHTML = notebook('INDEX', `
    <div class="nb-name"><label for="nm">Name:</label><input id="nm" maxlength="18" autocomplete="off" spellcheck="false" placeholder="write your name" value="${esc(s.name)}"></div>
    <p class="nb-sub">Book Cricket · Class VII-B · Last Bench</p>
    <div class="ix-head" aria-hidden="true"><span>S.No.</span><span>Contents</span><span>Page</span><span>Sign.</span></div>
    <nav class="ix-list" aria-label="Index">${rows.map((r, i) => `
      <button type="button" class="ix-row ${r.hot ? 'hot' : ''}" data-go="${r.go}"><span class="sno">${i + 1}.</span><span class="ct">${esc(r.text)}</span><span class="pg">${r.page || '—'}</span><span class="sg">${r.sign ?? ''}</span></button>`).join('')}
    </nav>
    <p class="nb-foot">${esc(sideText(s.side))} · ${esc(rulesText(s))}</p>
    <div class="nb-actions"><button type="button" class="chit small" id="home">← Front page</button></div>`, 'index-screen');
  (app.querySelector('#home') as HTMLElement).addEventListener('click', () => go({ name: 'home' }));

  const nm = app.querySelector('#nm') as HTMLInputElement;
  nm.addEventListener('input', () => { const st = store.settings(); st.name = nm.value; store.saveSettings(st); });
  app.querySelectorAll<HTMLButtonElement>('.ix-row').forEach((b) => b.addEventListener('click', () => {
    unlockAudio();
    const g = b.dataset.go!;
    if (g === 'resume') go({ name: 'play', resume: true });
    else if (g === 'cpu' || g === 'hotseat') go({ name: 'setup', mode: g });
    else if (g === 'tournament') go(store.tournament() && !store.tournament()!.champion ? { name: 'fixtures' } : { name: 'tsetup' });
    else go({ name: g as 'records' | 'settings' | 'howto' });
  }));
}

// ---------------------------------------------------------------- match setup
export { cycler, bindCyclers };

export function setupScreen(app: HTMLElement, mode: 'cpu' | 'hotseat') {
  const s = store.settings();
  let format = s.format;
  let team1 = s.team;
  let team2 = mode === 'cpu' ? 'random' : TEAMS.find((t) => t.id !== s.team)!.id;
  const teamOpts = (exclude?: string) => TEAMS.filter((t) => t.id !== exclude).map((t) => ({ value: t.id, text: t.name }));
  const draw = () => {
    app.innerHTML = notebook(mode === 'cpu' ? 'Match vs Computer' : 'Two Players, One Desk', `
      <p class="nb-sub">Fill in the details. Circle one.</p>
      ${mode === 'hotseat' ? `<div class="nb-name"><label for="p1">Player 1:</label><input id="p1" maxlength="14" placeholder="name" value="${esc(s.name)}"></div>` : `<p class="nb-line">Name: <b>${esc(s.name || 'You')}</b></p>`}
      ${cycler(mode === 'cpu' ? 'Your team' : 'Player 1 team', 'team1', teamOpts(), team1)}
      ${mode === 'hotseat' ? `<div class="nb-name"><label for="p2">Player 2:</label><input id="p2" maxlength="14" placeholder="name" value=""></div>` : ''}
      ${cycler(mode === 'cpu' ? 'Opponent' : 'Player 2 team', 'team2', [...(mode === 'cpu' ? [{ value: 'random', text: 'Anyone (random)' }] : []), ...teamOpts(team1)], team2)}
      ${radios('Match', 'format', FORMAT_OPTS, formatValue(format))}
      <p class="nb-foot">${esc(sideText(s.side))} · ${esc(rulesText(s))} · <a href="#settings" class="inlink">change</a></p>
      <div class="nb-actions"><button type="button" class="chit big" id="start">To the toss →</button><button type="button" class="chit small" id="back">← Index</button></div>`);
    const onPick = (name: string, v: string) => {
      if (name === 'team1') { team1 = v; if (team2 === team1) team2 = mode === 'cpu' ? 'random' : TEAMS.find((t) => t.id !== team1)!.id; const st = store.settings(); st.team = v; store.saveSettings(st); draw(); }
      if (name === 'team2') team2 = v;
      if (name === 'format') { format = parseFormat(v); const st = store.settings(); st.format = format; store.saveSettings(st); }
    };
    bindRadios(app, onPick);
    bindCyclers(app, onPick);
    (app.querySelector('.inlink') as HTMLElement).addEventListener('click', (e) => { e.preventDefault(); go({ name: 'settings' }); });
    (app.querySelector('#back') as HTMLElement).addEventListener('click', () => go({ name: 'index' }));
    (app.querySelector('#start') as HTMLElement).addEventListener('click', () => {
      unlockAudio();
      let opp = team2;
      if (opp === 'random') { const pool = TEAMS.filter((t) => t.id !== team1); opp = pool[Math.floor(Math.random() * pool.length)].id; }
      const p1 = mode === 'hotseat' ? ((app.querySelector('#p1') as HTMLInputElement).value.trim() || 'Player 1') : (s.name.trim() || 'You');
      const p2 = mode === 'hotseat' ? ((app.querySelector('#p2') as HTMLInputElement).value.trim() || 'Player 2') : 'Computer';
      if (mode === 'hotseat') { const st = store.settings(); st.name = p1; store.saveSettings(st); }
      const setup: NewMatchSetup = { mode, teams: [team1, opp], controllers: ['human', mode === 'cpu' ? 'cpu' : 'human'], playerNames: [p1, p2], format };
      go({ name: 'play', setup });
    });
  };
  draw();
}

// ---------------------------------------------------------------- settings
export function settingsScreen(app: HTMLElement) {
  const draw = () => {
    const s = store.settings();
    const right = s.side === 'right';
    const vib = 'vibrate' in navigator;
    app.innerHTML = notebook('Settings and Rules', `
      <div class="nb-name"><label for="nm">Name:</label><input id="nm" maxlength="18" placeholder="write your name" value="${esc(s.name)}"></div>
      ${radios('Page that counts', 'side', [{ value: 'right', text: 'Right page' }, { value: 'left', text: 'Left page' }, { value: 'fair', text: 'Fair mode' }], s.side)}
      <p class="explain">${right
        ? 'Right-hand pages are always odd, so only 1, 3, 5, 7 or 9 can come up. That is how the real game quietly worked.'
        : s.side === 'left' ? 'Left-hand pages are always even: 2, 4 and 6 score, 0 is out, 8 is a no ball.'
          : 'Either page of the spread, picked fairly, so every last digit 0 to 9 is equally likely.'}</p>
      ${radios('Rules', 'rules', [{ value: 'classic', text: 'Classic (7, 8, 9 = no ball)', disabled: right }, { value: 'gully', text: 'Gully (7 = OUT)' }], right ? 'gully' : s.rules)}
      <p class="explain">${right ? '<span class="red">Right page needs Gully rules. With Classic rules a 0 never comes up, so nobody could ever get out.</span>' : 'Last digit 1 to 6 scores that many runs. 0 is OUT.'} A no ball gives 1 extra run and you flip again.</p>
      ${radios('Sound', 'sound', [{ value: 'on', text: 'On' }, { value: 'off', text: 'Off' }], s.sound ? 'on' : 'off')}
      ${vib ? radios('Phone buzz on wicket', 'vibrate', [{ value: 'on', text: 'On' }, { value: 'off', text: 'Off' }], s.vibrate ? 'on' : 'off') : ''}
      ${radios('Page flip', 'motion', [{ value: 'full', text: 'Full riffle' }, { value: 'reduced', text: 'Short fade' }], s.reduceMotion ? 'reduced' : 'full')}
      <p class="explain">If your phone is set to reduce motion, the short fade is always used.</p>
      <div class="nb-actions"><button type="button" class="chit small" id="back">← Index</button><button type="button" class="chit small danger" id="clear">Clear records</button></div>`);
    const nm = app.querySelector('#nm') as HTMLInputElement;
    nm.addEventListener('input', () => { const st = store.settings(); st.name = nm.value; store.saveSettings(st); });
    bindRadios(app, (name, v) => {
      const st = store.settings();
      if (name === 'side') st.side = v as Settings['side'];
      if (name === 'rules') st.rules = v as Settings['rules'];
      if (name === 'sound') { st.sound = v === 'on'; setSoundEnabled(st.sound); if (st.sound) unlockAudio(); }
      if (name === 'vibrate') { st.vibrate = v === 'on'; if (st.vibrate) navigator.vibrate?.(40); }
      if (name === 'motion') { st.reduceMotion = v === 'reduced'; document.documentElement.classList.toggle('reduce-motion', st.reduceMotion); }
      store.saveSettings(st);
      if (name === 'side' || name === 'rules') draw();
    });
    (app.querySelector('#back') as HTMLElement).addEventListener('click', () => go({ name: 'index' }));
    const clear = app.querySelector('#clear') as HTMLButtonElement;
    clear.addEventListener('click', () => {
      if (clear.dataset.sure) {
        for (const k of ['bc.history', 'bc.bestFinish', 'bc.tournament', 'bc.current', 'bc.last']) try { localStorage.removeItem(k); } catch { /* ignore */ }
        clear.textContent = 'Cleared'; clear.disabled = true;
      } else { clear.dataset.sure = '1'; clear.textContent = 'Sure? Tap again'; }
    });
  };
  draw();
}

// ---------------------------------------------------------------- records
export function recordsScreen(app: HTMLElement) {
  const h = store.history();
  const best = store.bestFinish();
  const played = h.length;
  const won = h.filter((x) => x.youWon === true).length;
  const lost = h.filter((x) => x.youWon === false).length;
  let high: { runs: number; text: string } | null = null;
  for (const e of h) e.scores.forEach((sc, i) => {
    const runs = parseInt(sc, 10);
    if (!Number.isNaN(runs) && (!high || runs > high.runs)) high = { runs, text: `${sc.split(' ')[0]} — ${teamById(e.teams[i]).name} v ${teamById(e.teams[1 - i]).name}` };
  });
  const sixes = h.reduce((m, e) => Math.max(m, e.sixes), 0);
  const bat = h.reduce<{ name: string; runs: number } | null>((m, e) => (e.topScore && (!m || e.topScore.runs > m.runs) ? e.topScore : m), null);
  const d = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const hi = high as { runs: number; text: string } | null;
  app.innerHTML = notebook('Records', `
    <ol class="rec-list">
      <li>Matches played: <b>${played}</b></li>
      <li>Won <b>${won}</b> · Lost <b>${lost}</b> · Others <b>${played - won - lost}</b> <span class="small">(ties and two-player games)</span></li>
      <li>Highest score: <b>${hi ? esc(hi.text) : '—'}</b></li>
      <li>Most sixes in a match: <b>${sixes || '—'}</b>${sixes === 0 && played ? ' <span class="small">(right page never shows a 6!)</span>' : ''}</li>
      <li>Best batting: <b>${bat ? `${esc(bat.name)} ${bat.runs}` : '—'}</b></li>
      <li>Best tournament result: <b>${best ? `${esc(best.finish)} (${esc(teamById(best.team).name)})` : '—'}</b>${best?.finish === 'Champions' ? ' <span class="stamp">Very Good</span>' : ''}</li>
    </ol>
    <h2 class="nb-h2">Last matches</h2>
    ${h.length ? `<ul class="rec-recent">${h.slice(0, 10).map((e) => `<li><span class="small">${d(e.date)}</span> ${esc(teamById(e.teams[0]).code)} ${esc(e.scores[0])} v ${esc(teamById(e.teams[1]).code)} ${esc(e.scores[1])} — <i>${esc(e.result)}</i></li>`).join('')}</ul>` : '<p class="explain">No matches yet. Open the book!</p>'}
    <div class="nb-actions"><button type="button" class="chit small" id="back">← Index</button></div>`);
  (app.querySelector('#back') as HTMLElement).addEventListener('click', () => go({ name: 'index' }));
}

// ---------------------------------------------------------------- how to play
export function howtoScreen(app: HTMLElement) {
  app.innerHTML = notebook('How to Play', `
    <ol class="rec-list">
      <li>Hold the textbook shut, then flip it open anywhere. Tap <b>Flip the book</b>, or swipe up on the book.</li>
      <li>Look at the page number. Its <b>last digit</b> is the runs: 1 to 6 score that many. <b>0 is OUT.</b></li>
      <li>7, 8 and 9 are a <b>no ball</b>: 1 extra run, and flip again. With <b>Gully rules</b>, 7 is OUT.</li>
      <li>Right-hand pages are always odd, left-hand pages always even. Choose which page counts in Settings.</li>
      <li>The toss: even page is heads, odd page is tails. The winner bats or bowls.</li>
      <li>The computer flips by the same rules. In two-player mode, pass the phone at the innings break.</li>
      <li>Tap the scorebook to see the full scorecard.</li>
    </ol>
    <p class="explain">If you flip to the same page twice in a row, the Class Teacher notices.</p>
    <div class="nb-actions"><button type="button" class="chit small" id="back">← Index</button></div>`);
  (app.querySelector('#back') as HTMLElement).addEventListener('click', () => go({ name: 'index' }));
}

// ---------------------------------------------------------------- result
export function resultScreen(app: HTMLElement) {
  let m: Match | null = null;
  try { m = JSON.parse(localStorage.getItem('bc.last') || 'null'); } catch { m = null; }
  if (!m || !m.result) { go({ name: 'index' }, true); return; }
  const humanIdx = m.mode === 'hotseat' ? -1 : m.controllers.indexOf('human');
  const outcome = m.result.winner === null ? 'tie' : humanIdx < 0 ? 'win' : m.result.winner === humanIdx ? 'win' : 'lose';
  let top = { name: '', runs: -1, balls: 0 };
  for (const inn of m.innings) for (const b of inn.batters) if (b.runs > top.runs) top = { name: `${b.name} (${teamById(m.teams[inn.team]).code})`, runs: b.runs, balls: b.balls };
  const sixes = m.innings.reduce((s, i) => s + i.sixes, 0), fours = m.innings.reduce((s, i) => s + i.fours, 0);
  const date = new Date(m.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  const t = m.mode === 'tournament' ? store.tournament() : null;
  const tLine = t && t.champion ? `<p class="nb-line red">${t.champion === t.userTeam ? 'You are the CHAMPIONS!' : `Tournament over. Champions: ${esc(teamById(t.champion).name)}.`}</p>` : '';
  app.innerHTML = notebook('Match Report', `
    <p class="nb-sub">Date: ${esc(date)}${m.mode === 'tournament' ? ' · Tournament' : ''}</p>
    ${m.innings.map((inn) => `<p class="rep-score"><span>${esc(teamById(m!.teams[inn.team]).name)}</span><b>${inn.runs}/${inn.wickets}</b><span class="small">(${oversText(inn.legalBalls)} ov)</span></p>`).join('')}
    <p class="rep-result">${esc(m.result.text)}</p>
    ${tLine}
    <ol class="rec-list">
      <li>Best batting: <b>${esc(top.name)} ${top.runs}</b> <span class="small">(${top.balls} balls)</span></li>
      <li>Fours: <b>${fours}</b> · Sixes: <b>${sixes}</b></li>
      ${m.tossText ? `<li class="small">${esc(m.tossText)}</li>` : ''}
    </ol>
    <div class="remark" aria-label="Teacher's remark"><span class="rm-label">Teacher's remark:</span> <span class="rm-text">${esc(teacherRemark(outcome))}</span>
      <svg class="sign" viewBox="0 0 90 30" aria-hidden="true"><path d="M4 22 C12 4 18 4 18 18 C18 26 26 6 32 14 C36 20 40 18 44 12 C48 6 50 24 58 16 C64 10 70 14 86 8" fill="none" stroke="#b3261e" stroke-width="1.6" stroke-linecap="round"/></svg><span class="sd">Sd/- Class Teacher</span></div>
    <div class="nb-actions">
      ${m.mode === 'tournament' ? '<button type="button" class="chit big" id="fx">Back to Fixtures →</button>' : `<button type="button" class="chit big" id="again">Play again →</button>`}
      <button type="button" class="chit small" id="back">← Index</button></div>`, 'report');
  const rm = app.querySelector('.rm-text') as HTMLElement;
  rm.animate([{ clipPath: 'inset(-30% 100% -30% 0)' }, { clipPath: 'inset(-30% 0 -30% 0)' }], { duration: 1100, delay: 400, fill: 'backwards', easing: 'linear' });
  setTimeout(pencilScratch, 400);
  (app.querySelector('#back') as HTMLElement).addEventListener('click', () => go({ name: 'index' }));
  app.querySelector('#fx')?.addEventListener('click', () => go({ name: 'fixtures' }));
  app.querySelector('#again')?.addEventListener('click', () => go({ name: 'setup', mode: m!.mode === 'hotseat' ? 'hotseat' : 'cpu' }));
}
