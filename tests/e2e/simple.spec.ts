import { expect, test, type Page } from '@playwright/test';
import { SIMPLE_MODE } from '../../src/config';

test.skip(!SIMPLE_MODE, 'Simple game is switched off');

const shot = (page: Page, name: string, project: string) => page.screenshot({ path: `shots/${project}-simple-${name}.png` });

async function fresh(page: Page) {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bc.settings', JSON.stringify({ sound: false })); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Book Cricket' })).toBeVisible();
}

test('a whole game: front page, your innings, computer innings, result', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await fresh(page);
  await expect(page.getByText('last digit of the page number')).toBeVisible();
  await expect(page.getByRole('button', { name: /Play/ })).toBeInViewport();
  await shot(page, '1-front', info.project.name);

  await page.getByRole('button', { name: /Play/ }).click();
  const flip = page.getByRole('button', { name: 'Flip', exact: true });
  await expect(flip).toBeVisible();
  await expect(page.locator('#sc-you')).toHaveClass(/active/);
  await shot(page, '2-start', info.project.name);

  // no made-up names anywhere on the game screen
  await expect(page.locator('main')).not.toContainText(/Blasters|Titans|Chhotu|Sweety|Rockets/);

  // mid-flip frame
  await flip.click();
  await page.waitForFunction(() => {
    const leaves = [...document.querySelectorAll('.leaf')];
    const a = leaves[1]?.getAnimations()[0];
    return !!a && (a.effect?.getComputedTiming().progress ?? 0) > 0.35;
  }, null, { polling: 'raf', timeout: 5000 }).catch(() => {});
  await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
  await shot(page, '3-mid-flip', info.project.name);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));

  // flip until out; check each flip shows the page and a meaning
  let shotTaken = false;
  for (let i = 0; i < 300; i++) {
    if (await page.getByRole('button', { name: /Computer's turn/ }).isVisible()) break;
    if ((await flip.count()) > 0 && await flip.isEnabled()) {
      await flip.click();
      await expect(page.locator('#read')).toContainText('Page', { timeout: 5000 });
      if (!shotTaken && (await page.locator('#strip .sg-b').count()) >= 3) {
        await page.waitForTimeout(400);
        await shot(page, '4-after-flips', info.project.name);
        shotTaken = true;
      }
    }
    await page.waitForTimeout(120);
  }
  await expect(page.locator('#status')).toContainText("You're out!");
  const yourRuns = Number(await page.locator('#n-you').innerText());
  await expect(page.locator('.sg-next')).toContainText(`needs ${yourRuns + 1}`);
  await shot(page, '5-you-out', info.project.name);

  // the computer bats by itself; let it flip a few times, then check the result
  await page.getByRole('button', { name: /Computer's turn/ }).click();
  await expect(page.locator('#sc-cpu')).toHaveClass(/active/);
  await page.waitForTimeout(2600);
  await shot(page, '6-computer-batting', info.project.name);
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible({ timeout: 120_000 });
  const cpuRuns = Number(await page.locator('#n-cpu').innerText());
  const headline = await page.locator('.sg-final').innerText();
  if (yourRuns > cpuRuns) expect(headline).toBe(`You win by ${yourRuns - cpuRuns} run${yourRuns - cpuRuns === 1 ? '' : 's'}!`);
  else if (cpuRuns > yourRuns) { expect(headline).toContain('computer wins'); expect(cpuRuns).toBeLessThanOrEqual(yourRuns + 6); }
  else expect(headline).toContain('tie');
  await page.waitForTimeout(400);
  await shot(page, '7-result', info.project.name);

  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('#n-you')).toHaveText('0');
  expect(errors).toEqual([]);
});

test('skip to result finishes the computer innings at once', async ({ page }) => {
  test.setTimeout(240_000);
  await fresh(page);
  await page.getByRole('button', { name: /Play/ }).click();
  const flip = page.getByRole('button', { name: 'Flip', exact: true });
  for (const until = Date.now() + 200_000; Date.now() < until && !(await page.getByRole('button', { name: /Computer's turn/ }).isVisible());) {
    if ((await flip.count()) > 0 && await flip.isEnabled()) await flip.click();
    await page.waitForTimeout(100);
  }
  await page.getByRole('button', { name: /Computer's turn/ }).click();
  await page.getByRole('button', { name: 'Skip to result' }).click();
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible({ timeout: 10_000 });
});

test('tapping the book flips it; old screens send you to the front page', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: /Play/ }).click();
  await page.locator('#bookarea').click();
  await expect(page.locator('#read')).toContainText('Page', { timeout: 5000 });
  await page.goto('/#tsetup');
  await expect(page.getByRole('heading', { name: 'Book Cricket' })).toBeVisible();
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /Play/ }).click();
  await page.getByRole('button', { name: 'Flip', exact: true }).click();
  await expect(page.locator('#read')).toContainText('Page', { timeout: 5000 });
});

// The whole game must fit on one screen: no scrolling to find Flip, Computer's turn or Play again.
for (const [w, h] of [[1547, 830], [1280, 720], [1366, 650], [1024, 600], [360, 640], [412, 915]]) {
  test(`buttons stay on screen at ${w}x${h}`, async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop', 'window sizes are set explicitly');
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500 });
    const page = await ctx.newPage();
    await fresh(page);
    await page.getByRole('button', { name: /Play/ }).click();
    const flip = page.getByRole('button', { name: 'Flip', exact: true });
    await expect(flip).toBeInViewport({ ratio: 1 });
    const next = page.getByRole('button', { name: /Computer's turn/ });
    for (const until = Date.now() + 200_000; Date.now() < until && !(await next.isVisible());) {
      if ((await flip.count()) > 0 && await flip.isEnabled()) { await expect(flip).toBeInViewport({ ratio: 1 }); await flip.click(); }
      await page.waitForTimeout(100);
    }
    await expect(next).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `shots/fit-${w}x${h}-out.png` });
    await next.click();
    await page.getByRole('button', { name: 'Skip to result' }).click();
    const again = page.getByRole('button', { name: 'Play again' });
    await expect(again).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);
    await page.screenshot({ path: `shots/fit-${w}x${h}-result.png` });
    await ctx.close();
  });
}

test('a fifty gets the stadium treatment, and so does getting out', async ({ page }, info) => {
  test.setTimeout(120_000);
  await fresh(page);
  await page.evaluate(() => { (window as unknown as { __bcDigits: number[] }).__bcDigits = [6, 6, 6, 6, 6, 6, 6, 6, 6, 0]; });
  await page.getByRole('button', { name: /Play/ }).click();
  const flip = page.getByRole('button', { name: 'Flip', exact: true });
  for (let i = 0; i < 9; i++) { await expect(flip).toBeEnabled({ timeout: 10_000 }); await flip.click(); await expect(page.locator('#n-you')).toHaveText(String((i + 1) * 6)); }
  const card = page.locator('.sg-cele-card');
  await expect(card).toContainText('FIFTY!');
  await expect(card).toContainText("You've reached 50");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/${info.project.name}-simple-8-fifty.png` });
  await card.click();
  await expect(card).toBeHidden();
  await expect(flip).toBeEnabled();
  await flip.click();
  await expect(card).toContainText('OUT!');
  await expect(card).toContainText('You scored 54');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/${info.project.name}-simple-9-out.png` });
  await expect(page.getByRole('button', { name: /Computer's turn/ })).toBeInViewport({ timeout: 5000 });
});
