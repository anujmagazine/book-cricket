import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import '@fontsource/crimson-pro/latin-400.css';
import '@fontsource/crimson-pro/latin-600.css';
import '@fontsource/crimson-pro/latin-400-italic.css';
import './styles.css';

import { setSoundEnabled, unlockAudio } from './audio';
import { fixturesScreen, tournamentSetupScreen } from './fixtures';
import { createMatch, simulate, type Match } from './game/match';
import { cryptoRng } from './game/flip';
import { advance, nextUserFixture, recordResult } from './game/tournament';
import { homeScreen } from './home';
import { SIMPLE_MODE } from './config';
import { simpleGame, simpleHome } from './simple';
import { playScreen, type NewMatchSetup } from './play';
import { currentRoute, go, setRenderer, type Route } from './router';
import { howtoScreen, indexScreen, recordsScreen, resultScreen, settingsScreen, setupScreen } from './screens';
import { store } from './store';
import { SHARED_DEFS, deskSvg, grainSvg, paperSvg, svgUrl } from './ui/svgbits';

const root = document.documentElement;
root.style.setProperty('--desk', svgUrl(deskSvg()));
root.style.setProperty('--grain', svgUrl(grainSvg));
root.style.setProperty('--paper', svgUrl(paperSvg));
document.body.insertAdjacentHTML('afterbegin', SHARED_DEFS);

const settings = store.settings();
setSoundEnabled(settings.sound);
root.classList.toggle('reduce-motion', settings.reduceMotion);

// First tap anywhere unlocks Web Audio (required on Android Chrome).
window.addEventListener('pointerdown', () => { if (store.settings().sound) unlockAudio(); }, { capture: true });

const app = document.getElementById('app')!;
let cleanup: (() => void) | null = null;

function render(r: Route) {
  cleanup?.(); cleanup = null;
  app.innerHTML = '';
  app.className = `route-${r.name}`;
  window.scrollTo(0, 0);
  if (SIMPLE_MODE) {
    // Only the focused game is reachable; every other screen goes to the front page.
    if (r.name === 'game') { app.className = 'route-game'; cleanup = simpleGame(app); }
    else if (r.name !== 'home') { go({ name: 'home' }, true); return; }
    else { app.className = 'route-home'; simpleHome(app); }
    const h1 = app.querySelector('h1');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    return;
  }
  switch (r.name) {
    case 'home': homeScreen(app); break;
    case 'index': indexScreen(app); break;
    case 'setup': setupScreen(app, r.mode); break;
    case 'settings': settingsScreen(app); break;
    case 'records': recordsScreen(app); break;
    case 'howto': howtoScreen(app); break;
    case 'tsetup': tournamentSetupScreen(app); break;
    case 'fixtures': fixturesScreen(app); break;
    case 'result': resultScreen(app); break;
    case 'play': {
      const current: Match | null = store.current();
      if (r.setup) cleanup = playScreen(app, { setup: r.setup as NewMatchSetup });
      else if (current && !current.result) cleanup = playScreen(app, { resume: current });
      else go({ name: 'home' }, true);
      break;
    }
  }
  const h = app.querySelector('h1');
  if (h && r.name !== 'play') { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
}

setRenderer(render);
const start = currentRoute();
history.replaceState(start, '', `#${start.name}`);
render(start);

// Offline: register the service worker in production builds only.
// Inside the Android app the files are already on the phone, so no service worker is needed.
const isNativeApp = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
if (import.meta.env.PROD && !isNativeApp && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}

// Test hook (used by the Playwright screenshot pass).
(window as unknown as { __bc: unknown }).__bc = {
  go, store,
  /** Plays the user's next tournament game computer-vs-computer (screenshots and tests only). */
  simUserFixture() {
    const t = store.tournament();
    const fx = t && nextUserFixture(t);
    if (!t || !fx) return false;
    const m = createMatch({ mode: 'tournament', settings: { format: t.format, side: t.side, rules: t.rules, pages: 240 }, teams: fx.teams, controllers: ['cpu', 'cpu'], battingFirst: 0 });
    simulate(m, cryptoRng);
    recordResult(t, fx.id, m);
    advance(t, cryptoRng);
    store.saveTournament(t);
    return true;
  },
};
