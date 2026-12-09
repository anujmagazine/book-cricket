import { expect, test, type Page } from '@playwright/test';
import { SIMPLE_MODE } from '../../src/config';

// These cover the full version (toss, teams, scorebook, tournaments), which is switched off while SIMPLE_MODE is on.
test.skip(SIMPLE_MODE, 'Full version is switched off (SIMPLE_MODE in src/config.ts)');

const shot = (page: Page, name: string, project: string) => page.screenshot({ path: `shots/${project}-${name}.png` });

async function freshStart(page: Page) {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bc.settings', JSON.stringify({ name: 'Bunty', sound: false })); });
  await page.goto('/#index');
  await expect(page.getByRole('heading', { name: 'INDEX' })).toBeVisible();
}

/** From the index page: start vs computer, do the toss, get to our batting turn. */
async function toOurBatting(page: Page) {
  await page.getByRole('button', { name: /Play vs Computer/ }).click();
  await page.getByRole('button', { name: /To the toss/ }).click();
  await page.getByRole('button', { name: 'Heads (even)' }).click();
  const bat = page.getByRole('button', { name: 'Bat first' });
  const ok = page.getByRole('button', { name: 'OK, let us play' });
  await expect(bat.or(ok)).toBeVisible({ timeout: 15000 });
  if (await bat.isVisible()) { await bat.click(); return; }
  const cpuBats = await page.locator('.note-body').innerText().then((t) => /chose to bat/.test(t));
  await ok.click();
  if (!cpuBats) return;
  // computer bats first: hurry its innings, then start our chase
  await page.getByRole('button', { name: /Hurry up/ }).click();
  await page.getByRole('button', { name: 'Start the chase' }).click({ timeout: 20000 });
}

async function flipAndWait(page: Page) {
  const flip = page.locator('.btn-flip');
  await expect(flip).toBeEnabled({ timeout: 20000 });
  await flip.click();
  await expect(flip).toBeEnabled({ timeout: 20000 }).catch(() => {});
}

test('front page explains the game and Play now starts a match', async ({ page }, info) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Book Cricket' })).toBeVisible();
  await expect(page.getByText('Its last digit is your score.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Play now/ })).toBeInViewport();
  await shot(page, '00-front-page', info.project.name);
  await page.getByRole('button', { name: /Play now/ }).click();
  await expect(page.getByRole('button', { name: 'Heads (even)' })).toBeVisible();
});

test('desk view, mid-flip riffle and the scorebook after an over', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await freshStart(page);
  await shot(page, '01-index', info.project.name);
  await toOurBatting(page);
  await page.waitForTimeout(800);
  await shot(page, '02-desk', info.project.name);

  // mid-flip: start a flip, then freeze every animation part-way through the riffle
  await page.locator('.btn-flip').click();
  await page.waitForFunction(() => {
    const leaves = [...document.querySelectorAll('.leaf')];
    if (leaves.length < 4) return false;
    const a = leaves[Math.floor(leaves.length / 2)].getAnimations()[0];
    const tm = a?.effect?.getComputedTiming();
    return !!tm && (tm.progress ?? 0) > 0.3;
  }, null, { timeout: 15000, polling: 'raf' });
  await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
  await shot(page, '03-flip-mid', info.project.name);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));

  // keep flipping until an over is complete (or the innings ends)
  for (let i = 0; i < 20; i++) {
    const done = await page.evaluate(() => {
      const m = JSON.parse(localStorage.getItem('bc.current') || 'null');
      if (!m) return true;
      const inn = m.innings[m.innings.length - 1];
      return inn.legalBalls >= 6 || m.innings.length > 1 && m.innings[1].legalBalls >= 6;
    });
    if (done) break;
    await flipAndWait(page);
  }
  await page.waitForTimeout(2500);
  await shot(page, '04-scorebook-over', info.project.name);
  await page.locator('.scorebook').screenshot({ path: `shots/${info.project.name}-05-scorebook-closeup.png` });

  // the full scorecard opens from the scorebook
  await page.locator('.scorebook').click();
  await expect(page.getByRole('heading', { name: 'Full Scorecard' })).toBeVisible();
  await shot(page, '06-scorecard', info.project.name);
  await page.getByRole('button', { name: 'Close' }).click();

  // everything shown is also available as text for screen readers
  await expect(page.locator('#live')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test('swipe up on the book flips it', async ({ page }) => {
  await freshStart(page);
  await toOurBatting(page);
  const box = (await page.locator('.book-slot').boundingBox())!;
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('bc.current')!).innings.at(-1).legalBalls + JSON.parse(localStorage.getItem('bc.current')!).innings.at(-1).extras);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.3, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => page.evaluate(() => { const i = JSON.parse(localStorage.getItem('bc.current')!).innings.at(-1); return i.legalBalls + i.extras; }), { timeout: 15000 }).toBeGreaterThan(before);
});

test('reduced motion swaps the riffle for a fade', async ({ browser }, info) => {
  const ctx = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await freshStart(page);
  await toOurBatting(page);
  let sawLeaves = false;
  page.on('console', () => {});
  await page.exposeFunction('__leaf', () => { sawLeaves = true; });
  await page.evaluate(() => new MutationObserver(() => { if (document.querySelector('.leaf')) (window as any).__leaf(); }).observe(document.body, { subtree: true, childList: true }));
  await page.locator('.btn-flip').click();
  await expect(page.locator('.ring svg')).toBeVisible({ timeout: 10000 });
  expect(sawLeaves).toBe(false);
  await ctx.close();
});

test('tournament fixtures poster', async ({ page }, info) => {
  await freshStart(page);
  await page.getByRole('button', { name: /Tournament/ }).click();
  await page.getByRole('radio', { name: /8 teams/ }).click();
  await page.getByRole('button', { name: /Draw the fixtures/ }).click();
  await expect(page.locator('.poster')).toBeVisible();
  await page.evaluate(() => { const bc = (window as any).__bc; bc.simUserFixture(); bc.simUserFixture(); });
  await page.reload();
  await expect(page.locator('.pz-table').first()).toBeVisible();
  await shot(page, '07-tournament', info.project.name);
  await page.locator('.poster').screenshot({ path: `shots/${info.project.name}-08-tournament-full.png` });
});

test('settings, records and match report pages', async ({ page }, info) => {
  await freshStart(page);
  await page.getByRole('button', { name: /Settings and Rules/ }).click();
  await expect(page.getByRole('radio', { name: /Classic/ })).toBeDisabled();
  await page.getByRole('radio', { name: 'Left page' }).click();
  await expect(page.getByRole('radio', { name: /Classic/ })).toBeEnabled();
  await page.getByRole('radio', { name: 'Right page' }).click();
  await shot(page, '09-settings', info.project.name);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'INDEX' })).toBeVisible();
  await page.getByRole('button', { name: /Records/ }).click();
  await shot(page, '10-records', info.project.name);
});

test('a whole 2-over match ends with the bell and a report', async ({ page }, info) => {
  test.setTimeout(300_000);
  await freshStart(page);
  await toOurBatting(page);
  const until = Date.now() + 240_000;
  while (Date.now() < until) {
    if (await page.getByRole('button', { name: 'See the match report' }).isVisible()) break;
    if (await page.getByRole('button', { name: 'Bowl to them' }).isVisible()) { await page.getByRole('button', { name: 'Bowl to them' }).click(); await page.getByRole('button', { name: /Hurry up/ }).click(); continue; }
    if (await page.getByRole('button', { name: 'Start the chase' }).isVisible()) { await page.getByRole('button', { name: 'Start the chase' }).click(); continue; }
    const flip = page.locator('.btn-flip');
    if (await flip.isEnabled()) await flip.click();
    await page.waitForTimeout(400);
  }
  await page.getByRole('button', { name: 'See the match report' }).click({ timeout: 30000 });
  await expect(page.getByRole('heading', { name: 'Match Report' })).toBeVisible();
  await page.waitForTimeout(1600);
  await shot(page, '11-report', info.project.name);
  await page.getByRole('button', { name: /Index/ }).click();
  await page.getByRole('button', { name: /Records/ }).click();
  await expect(page.getByText('Matches played:')).toContainText('1');
});

test('works fully offline after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Book Cricket' })).toBeVisible();
  await page.getByRole('button', { name: /Play now/ }).click();
  await expect(page.getByRole('button', { name: 'Heads (even)' })).toBeVisible();
  const fontsOk = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px Kalam'); });
  expect(fontsOk).toBe(true);
});
