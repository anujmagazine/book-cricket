/** The play loop: toss, flips, computer turns, innings break, end of match. */
import * as sfx from './audio';
import { commentary } from './game/commentary';
import { cryptoRng, flip, makeBook, resolveRules, seeded, toss, type PageSide, type RuleSet } from './game/flip';
import {
  applyFlip, battingController, createMatch, currentInnings, needText, oversText, target,
  type BallEvent, type Controller, type Format, type Match, type Mode,
} from './game/match';
import { teamById } from './game/teams';
import { advance, recordResult, FINISH_RANK } from './game/tournament';
import { store } from './store';
import { wait } from './ui/book';
import { Desk } from './ui/desk';
import { makeBookInfo, type BookInfo } from './ui/pages';
import { announce, esc, go } from './router';

export interface NewMatchSetup {
  mode: Mode;
  teams: [string, string];
  controllers: [Controller, Controller];
  playerNames: [string, string];
  format: Format;
  side?: PageSide;
  rules?: RuleSet;
  fixtureId?: string;
}

function hashStr(s: string) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function playScreen(app: HTMLElement, opts: { setup?: NewMatchSetup; resume?: Match }): () => void {
  const settings = store.settings();
  const rng = cryptoRng;
  let match: Match | null = opts.resume ?? null;
  const setup = opts.setup;
  const pages = match ? match.settings.pages : makeBook(rng);
  const bookSeed = match?.bookSeed ?? Math.floor(rng() * 1e9);
  const book: BookInfo = makeBookInfo(pages, seeded(bookSeed));
  const playerNames = match?.playerNames ?? setup!.playerNames;
  const teams = match?.teams ?? setup!.teams;
  const controllers = match?.controllers ?? setup!.controllers;
  const side = match?.settings.side ?? setup?.side ?? settings.side;
  const rules = resolveRules(side, match?.settings.rules ?? setup?.rules ?? settings.rules);
  let alive = true, busy = false, cpuRunning = false, hurry = false;

  const labelFor = (team: 0 | 1) => {
    const name = controllers[team] === 'human' ? playerNames[team] : (controllers.indexOf('human') >= 0 ? playerNames[controllers.indexOf('human')] : playerNames[0]);
    return { name, cls: 'VII - B', subject: book.subject === 'Science' ? 'Gen. Science' : book.subject, roll: String((hashStr(name || 'x') % 44) + 1) };
  };
  const desk = new Desk(labelFor(0));
  desk.book.setBook(book);
  desk.mount(app);
  setSoundButton();

  desk.indexBtn.addEventListener('click', () => go({ name: 'index' }));
  desk.soundBtn.addEventListener('click', () => {
    const s = store.settings(); s.sound = !s.sound; store.saveSettings(s);
    sfx.setSoundEnabled(s.sound); if (s.sound) sfx.unlockAudio();
    setSoundButton();
  });
  desk.ffBtn.addEventListener('click', () => { hurry = true; desk.ffBtn.hidden = true; });
  desk.onFlip = () => { void humanFlip(); };
  desk.onScorebook = () => { if (match && !desk.overlayOpen()) void desk.choose(scorecardHTML(match), [{ label: 'Close', value: 'x', primary: true }]); };
  desk.onLayout = () => { if (match) desk.scorebook.render(match, false); };

  function setSoundButton() {
    const on = store.settings().sound;
    desk.soundBtn.setAttribute('aria-pressed', String(on));
    (desk.soundBtn.querySelector('span') as HTMLElement).textContent = on ? 'Sound on' : 'Sound off';
  }

  function updateTV() {
    if (!match) {
      desk.setTV({ team: teamById(teams[0]).code, vs: `v ${teamById(teams[1]).name.toUpperCase()}`, score: '0/0', overs: '0.0', rightLabel: 'TOSS', rightValue: '-' });
      return;
    }
    const inn = currentInnings(match);
    const bat = teamById(match.teams[inn.team]), bowl = teamById(match.teams[1 - inn.team]);
    const t = target(match);
    const rr = inn.legalBalls ? (inn.runs / (inn.legalBalls / 6)).toFixed(1) : '0.0';
    desk.setTV({
      team: bat.code, vs: `v ${bowl.name.toUpperCase()}`, score: `${inn.runs}/${inn.wickets}`, overs: oversText(inn.legalBalls),
      rightLabel: t ? 'NEED' : 'RR', rightValue: t ? String(Math.max(0, t - inn.runs)) : rr,
    });
  }

  function refreshButton() {
    if (!match) return;
    if (match.result) { desk.setFlip('Match over', 'see the report', false); desk.ffBtn.hidden = true; return; }
    const ctl = battingController(match);
    const inn = currentInnings(match);
    desk.book.setLabel(labelFor(inn.team));
    if (ctl === 'cpu') { desk.setFlip('Computer is flipping…', 'wait for your turn', false); return; }
    desk.ffBtn.hidden = true;
    const who = match.mode === 'hotseat' ? `${playerNames[inn.team] || 'Player ' + (inn.team + 1)}, ` : '';
    desk.setFlip('Flip the book', `${who}or swipe up on it ↑`, true);
  }

  function refresh(animate: boolean) {
    updateTV();
    if (match) desk.scorebook.render(match, animate);
    refreshButton();
    if (match && !match.result && battingController(match) === 'cpu') void cpuLoop();
  }

  function react(ev: BallEvent, inn: number) {
    const m = match!;
    const innings = m.innings[inn];
    const kind = ev.type === 'noball' ? 'noball' : ev.type === 'out' ? 'out' : ev.runs;
    const batter = ev.type === 'noball' ? innings.batters[innings.striker].name : ev.batter;
    const line = commentary(kind, batter, ev.flip.page);
    const sub = ev.type === 'noball' ? `no ball · page ${ev.flip.page}` : `ball ${oversText(innings.legalBalls)} · page ${ev.flip.page}`;
    desk.say(line, sub);
    const vib = store.settings().vibrate && 'vibrate' in navigator;
    if (ev.type === 'out') { sfx.deskKnock(); sfx.crowd('groan'); if (vib) navigator.vibrate(90); desk.stage.classList.add('shake'); setTimeout(() => desk.stage.classList.remove('shake'), 420); }
    if (ev.type === 'runs' && ev.runs === 6) { sfx.crowd('cheer'); if (vib) navigator.vibrate([30, 50, 30]); }
    if (ev.type !== 'noball' && ev.samePage) {
      setTimeout(() => {
        sfx.deskKnock();
        desk.flash(`<svg viewBox="0 0 60 22" width="60" height="22" aria-hidden="true"><circle cx="15" cy="11" r="9" fill="none" stroke="#b3261e" stroke-width="2"/><circle cx="45" cy="11" r="9" fill="none" stroke="#b3261e" stroke-width="2"/><path d="M24 10 q6 -5 12 0 M6 9 L1 5 M54 9 l5 -4" stroke="#b3261e" stroke-width="2" fill="none"/></svg><b>Class Teacher is watching!</b><span>Same page twice? Who is playing book cricket in my class?</span>`, 3200, 'teacher');
      }, 700);
    }
    const t = target(m);
    announce(`${line} ${teamById(m.teams[innings.team]).name} ${innings.runs} for ${innings.wickets} after ${oversText(innings.legalBalls)} overs.${t && !m.result && inn === 1 ? ' ' + needText(m) + '.' : ''}`);
  }

  async function playBall(animate = true) {
    if (!match || match.result) return;
    busy = true;
    const inn = match.innings.length - 1;
    const fr = flip(pages, side, rules, rng);
    if (animate) {
      if (battingController(match) === 'human') desk.setFlip('Flipping…', '', false);
      await desk.book.flipTo(fr.spread);
      if (!alive) return;
      desk.book.highlight(fr.page);
    }
    const ev = applyFlip(match, fr);
    store.saveCurrent(match);
    if (animate) {
      react(ev, inn);
      desk.scorebook.render(match, true, inn);
      updateInningsTV(inn);
    }
    busy = false;
    if (ev.matchOver) { await finishMatch(animate); return; }
    if (ev.inningsOver) { await inningsBreak(); return; }
    if (animate) refreshButton();
  }

  /** TV after a ball: keep showing the finished innings until the break. */
  function updateInningsTV(inn: number) {
    if (!match) return;
    if (inn === match.innings.length - 1) { updateTV(); return; }
    const i = match.innings[inn];
    desk.setTV({ team: teamById(match.teams[i.team]).code, vs: `v ${teamById(match.teams[1 - i.team]).name.toUpperCase()}`, score: `${i.runs}/${i.wickets}`, overs: oversText(i.legalBalls), rightLabel: 'INNS', rightValue: 'END' });
  }

  async function humanFlip() {
    sfx.unlockAudio();
    if (!alive || busy || !match || match.result || desk.overlayOpen() || desk.book.busy) return;
    if (battingController(match) !== 'human') return;
    await playBall(true);
  }

  async function cpuLoop() {
    if (cpuRunning) return;
    cpuRunning = true;
    try {
      while (alive && match && !match.result && battingController(match) === 'cpu') {
        if (desk.overlayOpen()) { await wait(250); continue; }
        if (hurry) { await hurryInnings(); break; }
        desk.setFlip('Computer is flipping…', 'wait for your turn', false);
        desk.ffBtn.hidden = false;
        await wait(1500);
        if (!alive || !match || match.result) break;
        if (hurry) continue;
        await playBall(true);
      }
    } finally { cpuRunning = false; }
  }

  /** "Hurry up": play the rest of the computer's innings without animation. */
  async function hurryInnings() {
    if (!match) return;
    hurry = false;
    const inn = match.innings.length - 1;
    let last: BallEvent | null = null;
    while (!match.result && match.innings.length - 1 === inn) last = applyFlip(match, flip(pages, side, rules, rng));
    store.saveCurrent(match);
    desk.scorebook.render(match, true, inn);
    updateInningsTV(inn);
    if (last) desk.say(`The computer finished its innings in a hurry.`, 'fast forward');
    if (match.result) await finishMatch(true);
    else await inningsBreak();
  }

  async function inningsBreak() {
    if (!match) return;
    await wait(1300);
    if (!alive) return;
    const a = match.innings[0];
    const nextTeam = match.innings[1].team;
    const chaser = teamById(match.teams[nextTeam]);
    const pass = match.mode === 'hotseat' ? `<p class="pass">Pass the book to <b>${esc(playerNames[nextTeam] || 'Player ' + (nextTeam + 1))}</b>.</p>` : '';
    const btn = controllers[nextTeam] === 'cpu' ? 'Bowl to them' : 'Start the chase';
    sfx.pencilScratch();
    await desk.choose(
      `<h3>Innings break</h3><p>${esc(teamById(match.teams[a.team]).name)} made <b>${a.runs}/${a.wickets}</b> in ${oversText(a.legalBalls)} overs.</p><p>${esc(chaser.name)} need <b class="red">${a.runs + 1}</b> to win.</p>${pass}`,
      [{ label: btn, value: 'go', primary: true }],
    );
    await desk.book.close();
    desk.say(`New innings. ${chaser.name} to bat.`, 'second innings');
    refresh(true);
  }

  async function finishMatch(animate: boolean) {
    const m = match!;
    recordHistory(m);
    store.saveCurrent(null);
    try { localStorage.setItem('bc.last', JSON.stringify(m)); } catch { /* ignore */ }
    refreshButton();
    if (animate) await wait(1200);
    if (!alive) return;
    sfx.schoolBell();
    await desk.choose(`<h3>♪ Bell! ♪</h3><p>${esc(m.result!.text)}</p>`, [{ label: 'See the match report', value: 'r', primary: true }]);
    go({ name: 'result' });
  }

  // ---- start -------------------------------------------------------------
  if (match) {
    desk.say(`Welcome back. ${teamById(currentInnings(match).team === 0 ? match.teams[0] : match.teams[1]).name} are batting.`, 'match resumed');
    refresh(false);
  } else {
    updateTV();
    void doToss();
  }

  async function doToss() {
    const s = setup!;
    desk.setFlip('Toss time', 'call first', false);
    desk.say('Toss time! Even page is heads, odd page is tails.', 'the toss');
    const callerName = s.playerNames[0] || 'Player 1';
    const call = await desk.choose<'heads' | 'tails'>(`<h3>The Toss</h3><p>${esc(callerName)}, call it.</p><p class="small">The page your thumb lands on decides. Even page = heads, odd page = tails.</p>`, [
      { label: 'Heads (even)', value: 'heads', primary: true }, { label: 'Tails (odd)', value: 'tails', primary: true },
    ]);
    sfx.unlockAudio();
    if (!alive) return;
    const t = toss(pages, rng);
    await desk.book.flipTo(t.spread);
    if (!alive) return;
    desk.book.highlight(t.page);
    sfx.softDing();
    const winner: 0 | 1 = t.coin === call ? 0 : 1;
    const wName = controllers[winner] === 'cpu' ? 'Computer' : (s.playerNames[winner] || `Player ${winner + 1}`);
    const head = `<h3>Page ${t.page}</h3><p>${t.page % 2 === 0 ? 'Even' : 'Odd'}, so it is <b>${t.coin.toUpperCase()}</b>.</p>`;
    let choice: 'bat' | 'bowl';
    if (controllers[winner] === 'cpu') {
      choice = rng() < 0.5 ? 'bat' : 'bowl';
      await desk.choose(`${head}<p>The computer won the toss and chose to <b>${choice}</b> first.</p>`, [{ label: 'OK, let us play', value: 'ok', primary: true }]);
    } else {
      choice = await desk.choose<'bat' | 'bowl'>(`${head}<p><b>${esc(wName)}</b> won the toss! Bat or bowl?</p>`, [
        { label: 'Bat first', value: 'bat', primary: true }, { label: 'Bowl first', value: 'bowl', primary: true },
      ]);
    }
    if (!alive) return;
    const battingFirst = (choice === 'bat' ? winner : 1 - winner) as 0 | 1;
    match = createMatch({
      mode: s.mode, settings: { format: s.format, side, rules, pages }, teams: s.teams, controllers: s.controllers,
      playerNames: s.playerNames, battingFirst, fixtureId: s.fixtureId,
      tossText: `${teamById(s.teams[winner]).name} won the toss (page ${t.page}) and chose to ${choice}.`,
    });
    match.bookSeed = bookSeed;
    store.saveCurrent(match);
    history.replaceState({ name: 'play', resume: true }, '', '#play');
    const firstMatch = store.history().length === 0 && s.mode === 'cpu';
    if (firstMatch && s.controllers[battingFirst] === 'human') desk.say('Your turn to bat! Tap the book. The last digit of the page is your score.', 'how to play');
    else if (firstMatch) desk.say('The computer bats first. Watch its flips, then you chase its score.', 'how to play');
    else desk.say(`${teamById(s.teams[battingFirst]).name} will bat first.`, 'after the toss');
    await desk.book.close();
    refresh(true);
  }

  return () => { alive = false; desk.destroy(); };
}

function recordHistory(m: Match) {
  const humanIdx = m.mode === 'hotseat' ? -1 : m.controllers.indexOf('human');
  const scoreOf = (team: number) => { const i = m.innings.find((x) => x.team === team); return i ? `${i.runs}/${i.wickets} (${oversText(i.legalBalls)})` : '-'; };
  let top: { name: string; runs: number } | null = null;
  for (const inn of m.innings) for (const b of inn.batters) if (!top || b.runs > top.runs) top = { name: `${b.name} (${teamById(m.teams[inn.team]).code})`, runs: b.runs };
  store.addHistory({
    date: Date.now(), mode: m.mode, teams: m.teams, scores: [scoreOf(0), scoreOf(1)], result: m.result!.text,
    youWon: humanIdx < 0 ? null : m.result!.winner === null ? null : m.result!.winner === humanIdx,
    yourRuns: humanIdx < 0 ? null : (m.innings.find((x) => x.team === humanIdx)?.runs ?? null),
    sixes: m.innings.reduce((s, i) => s + i.sixes, 0),
    topScore: top,
  });
  if (m.mode === 'tournament' && m.fixtureId) {
    const t = store.tournament();
    if (t) {
      recordResult(t, m.fixtureId, m);
      advance(t, cryptoRng);
      store.saveTournament(t);
      if (t.userFinish) {
        const best = store.bestFinish();
        if (!best || (FINISH_RANK[t.userFinish] ?? 0) > (FINISH_RANK[best.finish] ?? 0) || (t.champion && t.userFinish !== best.finish && FINISH_RANK[t.userFinish] >= FINISH_RANK[best.finish])) {
          store.saveBestFinish({ finish: t.userFinish, team: t.userTeam, date: Date.now() });
        }
      }
    }
  }
}

export function scorecardHTML(m: Match): string {
  let html = '<h3>Full Scorecard</h3>';
  for (const inn of m.innings) {
    const team = teamById(m.teams[inn.team]);
    html += `<h4>${esc(team.name)} — ${inn.runs}/${inn.wickets} (${oversText(inn.legalBalls)} ov)</h4><table class="card"><tbody>`;
    const batted = Math.max(inn.striker, inn.nonStriker, inn.nextIn - 1) + 1;
    for (let i = 0; i < Math.min(batted, 11); i++) {
      const b = inn.batters[i];
      if (!b.out && b.balls === 0 && i !== inn.striker && i !== inn.nonStriker) continue;
      html += `<tr><td class="${b.out ? 'struck' : ''}">${esc(b.name)}</td><td>${b.out ? `out (p. ${b.outPage})` : 'not out'}</td><td class="num">${b.runs}</td><td class="num small">(${b.balls})</td></tr>`;
    }
    html += `</tbody></table><p class="small">Extras (no balls): ${inn.extras} · 4s: ${inn.fours} · 6s: ${inn.sixes}</p>`;
  }
  if (m.tossText) html += `<p class="small">${esc(m.tossText)}</p>`;
  return html;
}
