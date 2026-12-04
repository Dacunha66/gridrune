// Rauchtest: Start, Menü, Karten, Shop, Hell/Dunkel und ein echtes Duell – ohne JavaScript-Fehler.
// Supabase wird komplett gesperrt: das Spiel läuft dann mit den eingebauten Karten (wie offline), und der Test
// schreibt nie etwas in die echte Datenbank (auch keine Fehlermeldungen).
import { expect, Page, test } from '@playwright/test';

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.route(/supabase\.co/, (route) => route.abort());
});

test.afterEach(() => {
  expect(errors, 'JavaScript-Fehler im Spiel').toEqual([]);
});

/** Opens the game as a guest and closes the tutorial offer. */
async function startAsGuest(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Als Gast spielen' }).click();
  // A new guest is offered the tutorial (waitFor really waits; isVisible would not).
  const skip = page.getByRole('button', { name: 'Überspringen' });
  await skip.waitFor({ timeout: 5_000 }).then(() => skip.click(), () => {});
  await expect(page.locator('.menu-play')).toBeVisible();
}

const tab = (page: Page, name: string) => page.locator('.menu-tabs').getByText(name, { exact: true }).click();

test('Start als Gast: Startbild, Willkommen, Hauptmenü', async ({ page }) => {
  await startAsGuest(page);
  await expect(page.getByText('Einfaches Spiel · Kampagne · Rangliste')).toBeVisible();
});

test('Karten: Sammlung zeigt Karten, Deck lässt sich öffnen', async ({ page }) => {
  await startAsGuest(page);
  await tab(page, 'Karten');
  await page.getByText('Sammlung').first().click();
  await expect(page.locator('.card').first()).toBeVisible();
  expect(await page.locator('.card').count()).toBeGreaterThan(10);
  await page.getByRole('button', { name: /Zurück/ }).first().click();
  await tab(page, 'Karten');
  await page.getByText('Deck bearbeiten').first().click();
  await expect(page.getByText(/20\/20/).first()).toBeVisible();
});

test('Shop: alle vier Bereiche', async ({ page }) => {
  await startAsGuest(page);
  await tab(page, 'Shop');
  for (const name of ['Booster', 'Münzen', 'Skins', 'Angebote']) {
    await page.getByRole('tab', { name }).click();
    await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
  }
  await expect(page.getByText('Lädt …')).toHaveCount(0);
});

test('Darstellung: Hell und Dunkel unter „Mehr“, Automatisch folgt dem Handy', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await startAsGuest(page);
  const isLight = () => page.evaluate(() => document.documentElement.classList.contains('theme-light'));
  expect(await isLight()).toBe(true); // Automatisch, Handy hell
  await tab(page, 'Mehr');
  await page.getByRole('radio', { name: 'Dunkel' }).click();
  expect(await isLight()).toBe(false);
  await page.getByRole('radio', { name: 'Hell' }).click();
  expect(await isLight()).toBe(true);
  await page.getByRole('radio', { name: 'Automatisch' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(isLight).toBe(false);
});

test('Duell: Einfaches Spiel starten, Münzwurf, eine Karte legen, Gegner antwortet', async ({ page }) => {
  await startAsGuest(page);
  await page.locator('.menu-play').first().click();
  await page.getByText('Einfaches Spiel').first().click();
  await page.locator('.level-btn').first().click();
  await page.getByRole('button', { name: /Münze werfen/ }).click();
  // Gewinnt der Spieler den Münzwurf, wählt er „Ich beginne“; sonst lässt ihn der Computer beginnen.
  await expect(page.getByText(/Du gewinnst den Münzwurf|Der Gegner gewinnt den Münzwurf/)).toBeVisible({ timeout: 15_000 });
  const begin = page.getByRole('button', { name: 'Ich beginne' });
  if (await begin.count()) await begin.click();
  const free = page.getByRole('gridcell', { name: /frei/ });
  await expect(page.locator('.hand .hand-slot').first()).toBeVisible();
  // Banner „Du beginnst!“, drawing a card …: the game takes the move only when it is really the player's turn.
  // So: choose the top card of the fan and tap a free field until the card lies there.
  await expect(async () => {
    const before = await free.count();
    expect(before).toBeGreaterThanOrEqual(15);
    await page.locator('.hand').getByRole('button', { name: /oben \d+, rechts \d+/ }).last().tap();
    await free.first().tap();
    await expect.poll(() => free.count(), { timeout: 2_000 }).toBeLessThan(before);
  }).toPass({ timeout: 20_000 });
  // The computer answers: at least two fields taken (own card + its card).
  await expect.poll(() => free.count(), { timeout: 20_000 }).toBeLessThanOrEqual(14);
  await expect(page.locator('.board .card').first()).toBeVisible();
});
