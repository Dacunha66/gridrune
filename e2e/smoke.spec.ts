// Rauchtest: Start, Menü, Karten, Shop, Hell/Dunkel und ein echtes Duell – ohne JavaScript-Fehler.
// Supabase wird komplett gesperrt: das Spiel läuft dann mit den eingebauten Karten (wie offline), und der Test
// schreibt nie etwas in die echte Datenbank (auch keine Fehlermeldungen).
import { expect, test } from '@playwright/test';
import { blockSupabase, openPlay, playOneCard, startAsGuest, tab, watchErrors } from './helpers';

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = watchErrors(page);
  await blockSupabase(page);
});

test.afterEach(() => {
  expect(errors, 'JavaScript-Fehler im Spiel').toEqual([]);
});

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
  await openPlay(page, 'Einfaches Spiel');
  await page.locator('.level-btn').first().click();
  await playOneCard(page);
});
