/**
 * Tiny history-based router so Android's back button moves between
 * notebook pages instead of closing the app.
 */
export type Route =
  | { name: 'home' }
  | { name: 'game' }
  | { name: 'index' }
  | { name: 'setup'; mode: 'cpu' | 'hotseat' }
  | { name: 'play'; setup?: unknown; resume?: boolean }
  | { name: 'settings' }
  | { name: 'records' }
  | { name: 'howto' }
  | { name: 'tsetup' }
  | { name: 'fixtures' }
  | { name: 'result' };

type Renderer = (r: Route) => void;
let renderer: Renderer = () => {};

export function setRenderer(r: Renderer) { renderer = r; }

export function go(r: Route, replace = false) {
  const url = `#${r.name}`;
  if (replace) history.replaceState(r, '', url); else history.pushState(r, '', url);
  renderer(r);
}

export function currentRoute(): Route {
  const st = history.state as Route | null;
  if (st && typeof st === 'object' && 'name' in st) return st;
  const name = location.hash.slice(1);
  if (['index', 'settings', 'records', 'howto', 'tsetup', 'fixtures', 'result'].includes(name)) return { name } as Route;
  return { name: 'home' };
}

window.addEventListener('popstate', () => renderer(currentRoute()));

export function announce(text: string) {
  const live = document.getElementById('live');
  if (!live) return;
  live.textContent = '';
  setTimeout(() => { live.textContent = text; }, 30);
}

export const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
