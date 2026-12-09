# Book Cricket

**Play it now:** https://anujmagazine.github.io/book-cricket/

## How the game works (current version)

You against the computer. Flip the book; the **last digit of the page number** is your score:

| Last digit | Result |
| --- | --- |
| 1 to 6 | That many runs |
| 0 | OUT, your turn ends |
| 7, 8, 9 | No score, flip again |

Keep flipping until you're out. Then the computer bats, and stops as soon as it passes
your score. Higher score wins.

The fuller version (toss, overs, teams, ink scorebook, tournaments, settings) is still in
the code but switched off. To bring it back, set `SIMPLE_MODE = false` in
`src/config.ts`. Everything below "Rules and options" describes that fuller version.

The last-bench game from 90s Indian classrooms, played with a textbook instead of a bat.
Flip the book open, read the page number, and the last digit is your score.

Everything runs on the device. The app makes no network requests: fonts, sounds,
textures and the book are bundled or generated in the browser. All teams and players
are made up.

## Run it

Needs Node 18 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Opens on http://localhost:5173. The dev server also listens on your local network, so a
phone on the same Wi-Fi can open the "Network" address Vite prints.

### Production build

```powershell
npm run build
```

```powershell
npm run preview
```

`npm run build` type-checks, then writes a static site to `dist/`, including `sw.js`,
the offline service worker. Its precache list is generated from the build output, so
it never goes stale.

### Tests

```powershell
npm test
```

Unit tests for the flip rules, scoring and tournaments. They include chi-square checks
that each page and digit comes up fairly.

```powershell
npm run e2e
```

Playwright runs on an emulated Pixel 7 (Android Chrome) and a desktop window. It plays
whole matches, checks swipe-to-flip, reduced motion, the tournament poster and offline
mode, and saves screenshots to `shots/`.

The app icon is drawn in `public/icons/icon.svg`. After editing it, run
`npm run icons` to regenerate the PNGs.

## Put it on your phone

**Option A, from the website (easiest):** open https://anujmagazine.github.io/book-cricket/
in Chrome on Android, tap **⋮ > Add to Home screen** (or **Install app**). It then opens
like an app and works with no internet.

**Option B, the APK:** `Book-Cricket.apk` (built from `android/`). Copy it to the phone
(USB, Google Drive, WhatsApp to yourself), tap it, and allow "Install unknown apps" for
whichever app you opened it from. The app has no internet permission at all.

To rebuild the APK after changing the game:

```powershell
npm run build; npx cap sync android; cd android; .\gradlew assembleRelease
```

The signed file lands in `android/app/build/outputs/apk/release/`. Signing uses
`android/book-cricket-release.jks` and `android/keystore.properties`, which stay on this
PC and are not in git. Back them up: future updates must be signed with the same key.

## Publishing

Every push to `main` runs the tests, builds the site and publishes it to GitHub Pages
(`.github/workflows/pages.yml`).

## Rules and options

Each flip opens the book at a random spread. You read one page, and its last digit
decides the ball:

| Last digit | Result |
| --- | --- |
| 1 to 6 | That many runs |
| 0 | OUT |
| 7, 8, 9 | No ball: 1 extra run, flip again |

In **Settings and Rules**:

- **Which page counts**
  - **Right page** (default, how most of us played): right-hand pages are always odd,
    so only 1, 3, 5, 7 and 9 can come up. There is no 0, so nobody would ever be out.
    That is why this option always uses Gully rules, where 7 is out.
  - **Left page:** only even digits: 0, 2, 4, 6 and 8. More wickets, no odd runs.
  - **Fair mode:** either page is equally likely, so every digit 0 to 9 has the same
    chance.
- **Gully rules:** 7 is also OUT, and 8 and 9 are still no balls. This cannot be turned
  off when the right page counts.
- **Match length:** 2, 5 or 10 overs (10 wickets), or wickets-only (1, 3 or 10 wickets,
  unlimited balls).
- **Sound, vibration** (wickets and sixes) and **reduce motion** (a simple fade instead
  of the page riffle). Reduce motion also follows the phone's own accessibility setting.

**Other details:**

- **Book:** each match uses a new book of 180 to 320 pages. Spreads start a few pages
  in and stop a few pages before the end, the way a real book falls open.
- **Toss:** always reads a random page, left or right. Even is heads.
- **Same page twice in a row:** the Class Teacher notices.

## Modes

- **Vs Computer:** the computer flips by the same rules, after a short pause.
- **Two Players:** two people share one phone. The app says when to pass the book.
- **Tournament:**
  - With 4 teams: a league, then a final between the top two.
  - With 8 teams: two groups, semi-finals, then a final.
  - The points table: 2 points for a win, 1 for a tie, net run rate as tiebreaker.
  - Other teams' matches are simulated. "Play out the rest" finishes the cup for you.

Settings, records, the current match and the tournament are saved in the browser
(localStorage). Leaving mid-match and coming back offers **Continue match**.

## Project layout

```
src/game/      flip.ts (rules, pure and tested), match.ts, tournament.ts, teams.ts, commentary.ts
src/ui/        book.ts (3D riffle), scorebook.ts (ink writing), desk.ts, pages.ts, svgbits.ts
src/           play.ts (match flow), screens.ts, fixtures.ts, audio.ts (Web Audio), store.ts, router.ts
tests/unit     Vitest
tests/e2e      Playwright
```
