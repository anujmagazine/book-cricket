import { unlockAudio } from './audio';
import { TEAMS } from './game/teams';
import type { NewMatchSetup } from './play';
import { go } from './router';
import { store } from './store';

/**
 * The first page people see: what Book Cricket is, the whole rule in one picture,
 * and a single button that starts a match.
 */
export function homeScreen(app: HTMLElement) {
  const cur = store.current();
  const resume = cur && !cur.result;

  app.innerHTML = `
  <main class="home">
    <header class="h-cover">
      <div class="h-label">
        <h1>Book Cricket</h1>
        <p>The game we played on the last bench, with a school textbook.</p>
      </div>
      <svg class="h-doodle" viewBox="0 0 120 60" aria-hidden="true">
        <g fill="none" stroke="#22409a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <g transform="translate(16 46) rotate(-38)"><path d="M0 -7 H40 Q44 -7 44 0 Q44 7 40 7 H0 Q-3 0 0 -7Z"/><path d="M44 -2.5 H62 V2.5 H44"/></g>
          <circle cx="96" cy="38" r="9"/><path d="M90 32 q6 6 12 12"/>
        </g>
      </svg>
    </header>

    <section class="h-card" aria-labelledby="how">
      <h2 id="how">How to play</h2>
      <ol class="h-steps">
        <li><span class="h-n">1</span><span>Flip the textbook open at any page.</span></li>
        <li><span class="h-n">2</span><span>Look at the page number. <b>Its last digit is your score.</b></span>
          <div class="h-example" aria-label="Example: page 143 means 3 runs">
            <span class="h-page">14<i>3</i></span><span class="h-arrow">→</span><span class="h-runs">3 runs!</span>
          </div>
        </li>
      </ol>
      <div class="h-key" role="table" aria-label="What each last digit means">
        <div class="h-row" role="row"><span class="h-digits" role="cell"><b>1</b><b>2</b><b>3</b><b>4</b><b>5</b><b>6</b></span><span role="cell">that many <b>runs</b></span></div>
        <div class="h-row out" role="row"><span class="h-digits" role="cell"><b>0</b><b>7</b></span><span role="cell"><b>OUT!</b></span></div>
        <div class="h-row nb" role="row"><span class="h-digits" role="cell"><b>8</b><b>9</b></span><span role="cell">no ball, <b>+1 run</b> and flip again</span></div>
      </div>
      <p class="h-goal"><span class="h-n">3</span><span>You and the computer each bat for <b>2 overs</b> (12 flips). Higher score wins.</span></p>
    </section>

    <div class="h-play">
      ${resume ? '<button type="button" class="chit big" data-go="resume">Continue your match →</button>' : ''}
      <button type="button" class="chit big ${resume ? 'h-second' : ''}" data-go="quick">Play now →</button>
      <p class="h-tip">Tap the book (or swipe up on it) to flip.</p>
    </div>

    <nav class="h-more" aria-label="More ways to play">
      <button type="button" class="chit small" data-go="hotseat">2 players, 1 phone</button>
      <button type="button" class="chit small" data-go="tournament">Tournament</button>
      <button type="button" class="chit small" data-go="index">More options</button>
    </nav>
    <p class="h-foot">Works offline · no sign-up · made-up teams</p>
  </main>`;

  app.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
    unlockAudio();
    const g = b.dataset.go!;
    if (g === 'quick') go({ name: 'play', setup: quickSetup() });
    else if (g === 'resume') go({ name: 'play', resume: true });
    else if (g === 'hotseat') go({ name: 'setup', mode: 'hotseat' });
    else if (g === 'tournament') { const t = store.tournament(); go(t && !t.champion ? { name: 'fixtures' } : { name: 'tsetup' }); }
    else go({ name: 'index' });
  }));
}

/** A ready-to-go 2-over match against a random computer team, no forms. */
function quickSetup(): NewMatchSetup {
  const s = store.settings();
  const pool = TEAMS.filter((t) => t.id !== s.team);
  const opp = pool[Math.floor(Math.random() * pool.length)].id;
  return {
    mode: 'cpu', teams: [s.team, opp], controllers: ['human', 'cpu'],
    playerNames: [s.name.trim() || 'You', 'Computer'], format: { kind: 'overs', overs: 2 },
  };
}
