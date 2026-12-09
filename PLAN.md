# Book Cricket: build plan

## Stack
- Vite + plain TypeScript + CSS. No framework, no game engine.
- Desk scene drawn in inline SVG with SVG filters for wood grain, paper fibre, ink blots and grain, so it scales cleanly from phone to desktop with no bitmap assets.
- Bundled fonts in `public/fonts/`, never loaded from a CDN:
  - **Kalam** (OFL, designed in India) for handwriting
  - **Crimson Pro** or a similar OFL serif for the textbook
  - the 7-segment scoreboard digits are drawn as SVG segments, so they need no font
- Sound is synthesised with the Web Audio API (filtered noise for paper, short sine and noise envelopes for the thud, knock and bell). No audio files.
- PWA through a hand-written service worker (precaches the build output) and a manifest. There is no runtime network use at all.
- Tests with Vitest for the pure flip module. Playwright for the screenshot pass.

## Modules
| Module | Job |
|---|---|
| `flip.ts` (pure) | random spread, page choice (right / left / fair), digit to outcome (runs / OUT / re-flip) for Classic and Gully rules, toss |
| `match.ts` | innings state machine: overs or wickets-only, targets, results, computer turn |
| `tournament.ts` | 4 or 8 teams, round robin, points table and NRR, semis and final |
| `store.ts` | localStorage: settings, name, history, tournament, records |
| `desk/*.ts` | SVG desk, book cover, page generator, riffle animation, scorebook ink writer |
| `audio.ts` | synthesised sounds with a mute toggle |
| `commentary.ts` | 8 to 10 lines per outcome, no back-to-back repeats |

## Order (as you asked)
1. Mockups (this step), then you pick one
2. Core loop and rules, with tests
3. Visuals and the 3D riffle
4. Sound
5. Tournament
6. PWA and offline
7. Playwright screenshots, self-review and fixes
8. README

## Rule issues to decide before building
1. **Right page plus Classic rules means nobody can ever get out.** A right page is always odd (1, 3, 5, 7, 9), so a 0 never comes up. In wickets-only mode the innings would never end.
   **Suggested fix:** keep "Right page" as the default, and have the app turn on Gully rules automatically when Right page is chosen (7 = OUT), with a one-line note saying why. Left page (even) works with Classic as it is: 0 is OUT, 8 is a re-flip.
2. **The toss can't use the counted page.** On the right page the result would always be tails. **Suggested fix:** the toss reads whichever page your thumb lands on, picked uniformly from the whole spread, whatever the page setting.

## Build-time downloads (none at runtime)
Building the app needs `npm install` to fetch Vite, TypeScript, Vitest, Playwright plus its Chromium, and the two OFL font packages (`@fontsource/kalam` and a serif). Once built, the app makes no network calls.
