import * as sfx from './audio';
import { cryptoRng, makeBook } from './game/flip';
import { addFlip, chaseOver, newInnings, resultText, simpleFlip, type Innings, type SimpleFlip } from './game/simple';
import { announce, go } from './router';
import { store } from './store';
import { BookView, reducedMotion, wait } from './ui/book';
import { makeBookInfo } from './ui/pages';

/* The focused game: You vs Computer, bat until you're out. */

// ------------------------------------------------------------------ front page
export function simpleHome(app: HTMLElement) {
  app.innerHTML = `
  <main class="sg-home">
    <div class="h-cover">
      <div class="h-label"><h1>Book Cricket</h1><p>The game we played on the last bench, with a school textbook.</p></div>
    </div>
    <section class="h-card sg-rules" aria-labelledby="how">
      <h2 id="how">How to play</h2>
      <p class="sg-rule-main">Flip the book. The <b>last digit of the page number</b> is your score.</p>
      <div class="sg-example" aria-label="Example: page 143 scores 3 runs"><span class="sg-page">14<i>3</i></span><span>→</span><b>3 runs</b></div>
      <ul class="sg-key">
        <li><span class="sg-chip">1–6</span> that many runs</li>
        <li class="out"><span class="sg-chip">0</span> OUT, your turn ends</li>
        <li class="again"><span class="sg-chip">7 8 9</span> no score, flip again</li>
      </ul>
      <p class="sg-rule-main">Keep flipping until you're out. Then the computer bats. <b>Higher score wins.</b></p>
    </section>
    <button type="button" class="chit big sg-play" id="play">Play →</button>
  </main>`;
  (app.querySelector('#play') as HTMLElement).addEventListener('click', () => { sfx.unlockAudio(); go({ name: 'game' }); });
}

// ------------------------------------------------------------------ the game
type Phase = 'you' | 'between' | 'cpu' | 'done';

export function simpleGame(app: HTMLElement): () => void {
  let alive = true;
  let phase: Phase = 'you';
  let you: Innings = newInnings();
  let cpu: Innings = newInnings();
  let skip = false;
  let flipping = false;

  const pages = makeBook(cryptoRng);
  const bookInfo = makeBookInfo(pages, cryptoRng);

  app.innerHTML = `
  <main class="sg">
    <div class="sg-top">
      <button type="button" class="chit small" id="home">← Home</button>
      <button type="button" class="chit small" id="snd"></button>
    </div>
    <div class="sg-scores">
      <div class="sg-score" id="sc-you"><span class="who">You</span><span class="num" id="n-you">0</span></div>
      <div class="sg-score" id="sc-cpu"><span class="who">Computer</span><span class="num" id="n-cpu">–</span></div>
    </div>
    <p class="sg-status" id="status" aria-live="polite"></p>
    <div class="sg-bookarea" id="bookarea" role="button" tabindex="-1" aria-label="The book. Tap to flip.">
      <div class="sg-bookscale" id="bookscale"></div>
      <div class="sg-stamp" id="stamp" aria-hidden="true"></div>
    </div>
    <p class="sg-read" id="read" aria-live="polite">&nbsp;</p>
    <div class="sg-strip" id="strip" aria-label="Your flips so far"></div>
    <div class="sg-actions" id="actions"></div>
  </main>`;

  const $ = (id: string) => app.querySelector('#' + id) as HTMLElement;
  const book = new BookView({ name: store.settings().name || 'You', cls: 'VII - B', subject: bookInfo.subject, roll: '9' });
  book.setBook(bookInfo);
  $('bookscale').appendChild(book.el);
  book.showOpen(simpleFlip(pages, cryptoRng).spread);

  // scale the 372 x 258 book to the space available
  const fit = () => {
    const area = $('bookarea');
    const k = Math.min((area.clientWidth - 8) / 372, 2.1);
    $('bookscale').style.transform = `scale(${k})`;
    area.style.height = `${Math.round(258 * k + 6)}px`;
  };
  fit();
  window.addEventListener('resize', fit);

  // sound toggle
  const sndBtn = $('snd');
  const drawSound = () => { const on = store.settings().sound; sndBtn.textContent = on ? 'Sound on' : 'Sound off'; sndBtn.setAttribute('aria-pressed', String(on)); };
  drawSound();
  sndBtn.addEventListener('click', () => { const st = store.settings(); st.sound = !st.sound; store.saveSettings(st); sfx.setSoundEnabled(st.sound); if (st.sound) sfx.unlockAudio(); drawSound(); });
  $('home').addEventListener('click', () => go({ name: 'home' }));

  // tap or swipe up on the book = flip, while it is your turn
  let downY = 0;
  $('bookarea').addEventListener('pointerdown', (e) => { downY = e.clientY; });
  $('bookarea').addEventListener('pointerup', (e) => { if (Math.abs(e.clientY - downY) < 10 || downY - e.clientY > 30) yourFlip(); });

  function drawScores() {
    $('n-you').textContent = String(you.runs);
    $('n-cpu').textContent = phase === 'you' || phase === 'between' ? '–' : String(cpu.runs);
    $('sc-you').classList.toggle('active', phase === 'you');
    $('sc-cpu').classList.toggle('active', phase === 'cpu');
  }

  function setActions(html: string) { $('actions').innerHTML = html; }

  function hideStamp() {
    const st = $('stamp');
    st.getAnimations().forEach((a) => a.cancel());
    st.style.opacity = '0';
  }

  function drawStrip(inn: Innings, who: string) {
    $('strip').setAttribute('aria-label', `${who} flips so far`);
    $('strip').innerHTML = (inn.flips.length ? `<span class="sg-strip-who">${who}:</span>` : '') + inn.flips.map((f) => {
      const r = f.result;
      if (r.kind === 'runs') return `<span class="sg-b r${r.runs}">${r.runs}</span>`;
      if (r.kind === 'out') return '<span class="sg-b out">OUT</span>';
      return '<span class="sg-b again">·</span>';
    }).join('');
  }

  /** Shows what the flip landed on: the page, the circled last digit, and what it means. */
  function showFlip(f: SimpleFlip, who: 'You' | 'Computer') {
    const r = f.result;
    const pageHtml = `Page ${Math.floor(f.page / 10) || ''}<i>${f.digit}</i>`;
    const meaning = r.kind === 'runs' ? `<b>${r.runs} run${r.runs === 1 ? '' : 's'}</b>` : r.kind === 'out' ? '<b class="out">OUT!</b>' : '<b class="again">no score, flip again</b>';
    $('read').innerHTML = `<span class="sg-page">${pageHtml}</span> → ${meaning}`;
    const stamp = $('stamp');
    stamp.className = 'sg-stamp ' + (r.kind === 'runs' ? `r r${r.runs}` : r.kind);
    stamp.textContent = r.kind === 'runs' ? `+${r.runs}` : r.kind === 'out' ? 'OUT!' : 'Again';
    if (!reducedMotion()) stamp.animate([{ transform: 'scale(1.6) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1) rotate(-8deg)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1.3)', fill: 'forwards' });
    else stamp.style.opacity = '1';
    announce(`${who}: page ${f.page}. ${r.kind === 'runs' ? `${r.runs} run${r.runs === 1 ? '' : 's'}` : r.kind === 'out' ? 'Out' : 'No score, flip again'}.`);
    if (r.kind === 'out') { sfx.crowd('groan'); if (store.settings().vibrate) navigator.vibrate?.(180); }
    else if (r.kind === 'runs' && r.runs === 6) { sfx.crowd('cheer'); if (store.settings().vibrate) navigator.vibrate?.([30, 40, 30]); }
  }

  async function doFlip(): Promise<SimpleFlip> {
    hideStamp();
    const f = simpleFlip(pages, cryptoRng);
    await book.turnTo(f.spread);
    if (!alive) return f;
    book.highlight(f.page);
    return f;
  }

  // ---- your innings
  function startYou() {
    phase = 'you';
    drawScores();
    $('status').innerHTML = 'Your turn to bat. <b>Tap Flip</b> (or the book).';
    setActions('<button type="button" class="chit big sg-flip" id="flip">Flip</button>');
    $('flip').addEventListener('click', yourFlip);
  }

  async function yourFlip() {
    if (phase !== 'you' || flipping) return;
    flipping = true;
    sfx.unlockAudio();
    const btn = app.querySelector('#flip') as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
    const f = await doFlip();
    if (!alive) return;
    you = addFlip(you, f);
    showFlip(f, 'You');
    drawScores();
    drawStrip(you, 'You');
    flipping = false;
    if (btn) btn.disabled = false;
    if (you.out) endYou();
  }

  function endYou() {
    phase = 'between';
    drawScores();
    $('status').innerHTML = `You're out! You scored <b>${you.runs}</b>.`;
    setActions(`<p class="sg-next">The computer needs <b>${you.runs + 1}</b> to win.</p><button type="button" class="chit big" id="cpu">Computer's turn →</button>`);
    $('cpu').addEventListener('click', startCpu);
  }

  // ---- computer's innings: it flips by itself
  async function startCpu() {
    phase = 'cpu';
    skip = false;
    drawScores();
    drawStrip(cpu, 'Computer');
    $('read').innerHTML = '&nbsp;';
    hideStamp();
    $('status').innerHTML = `Computer is batting. It needs <b>${you.runs + 1}</b> to win.`;
    setActions('<button type="button" class="chit small" id="skip">Skip to result</button>');
    $('skip').addEventListener('click', () => { skip = true; });
    await wait(700);
    while (alive && !chaseOver(cpu, you.runs)) {
      if (skip) {
        while (!chaseOver(cpu, you.runs)) cpu = addFlip(cpu, simpleFlip(pages, cryptoRng));
        break;
      }
      const f = await doFlip();
      if (!alive) return;
      cpu = addFlip(cpu, f);
      showFlip(f, 'Computer');
      drawScores();
      drawStrip(cpu, 'Computer');
      if (!chaseOver(cpu, you.runs)) await wait(f.result.kind === 'again' ? 650 : 900);
    }
    if (alive) finish();
  }

  // ---- result
  function finish() {
    phase = 'done';
    drawScores();
    drawStrip(cpu, 'Computer');
    const r = resultText(you.runs, cpu.runs);
    $('status').innerHTML = `<span class="sg-final ${r.youWon === true ? 'win' : r.youWon === false ? 'lose' : ''}">${r.headline}</span>`;
    $('read').innerHTML = `You <b>${you.runs}</b> · Computer <b>${cpu.runs}</b>`;
    hideStamp();
    setActions('<button type="button" class="chit big" id="again">Play again</button>');
    $('again').addEventListener('click', () => go({ name: 'game' }, true));
    if (r.youWon) sfx.crowd('cheer'); else if (r.youWon === false) sfx.crowd('groan');
    announce(r.headline);
  }

  startYou();
  return () => { alive = false; window.removeEventListener('resize', fit); };
}
