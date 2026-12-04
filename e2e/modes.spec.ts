// Spielmodi: Kampagne, Rangliste und Turm der Prüfungen – jeweils bis ins echte Duell bzw. bis zur Etage.
// Kampagne und Rangliste als Gast ohne Supabase; der Turm braucht ein Konto: dafür wird eine Anmeldung samt
// Server-Antworten im Test nachgebildet (Etagen aus supabase/content/turm-t001-t010.json) – nie die echte Datenbank.
import { expect, test } from '@playwright/test';
import { blockSupabase, mockAccount, openPlay, playOneCard, startAsGuest, watchErrors } from './helpers';

let errors: string[] = [];

test.beforeEach(({ page }) => {
  errors = watchErrors(page);
});

test.afterEach(() => {
  expect(errors, 'JavaScript-Fehler im Spiel').toEqual([]);
});

test('Kampagne: Welt öffnen, erste Mission, Briefing, Duell mit gelegter Karte', async ({ page }) => {
  await blockSupabase(page);
  await startAsGuest(page);
  await openPlay(page, 'Kampagne');
  await expect(page.getByRole('heading', { name: 'Kampagne' })).toBeVisible();
  await page.getByRole('button', { name: /^Flüsterwald/ }).click();
  await expect(page.getByRole('heading', { name: 'Flüsterwald' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^2\. .*gesperrt/ })).toBeDisabled();
  await page.getByRole('button', { name: /^1\. .*verfügbar/ }).click();
  await expect(page.getByRole('heading', { name: 'Sterne-Ziele' })).toBeVisible();
  await page.getByRole('button', { name: 'Duell starten' }).click();
  await playOneCard(page);
  await page.getByRole('button', { name: /Duell abbrechen/ }).click();
  await page.getByRole('button', { name: 'Aufgeben?' }).click();
  // Giving up leads back to the mission briefing, ready for another try.
  await expect(page.getByRole('heading', { name: 'Erstes Duell' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Duell starten' })).toBeVisible();
});

test('Rangliste: Liga-Deck, Match starten, Duell mit Fels, Karte legen', async ({ page }) => {
  await blockSupabase(page);
  await startAsGuest(page);
  await openPlay(page, 'Rangliste');
  await expect(page.getByRole('heading', { name: 'Ligen' })).toBeVisible();
  await page.getByRole('button', { name: 'Spielen' }).click();
  await expect(page.getByRole('heading', { name: 'Dein Deck' })).toBeVisible();
  await expect(page.getByText('20/20').first()).toBeVisible();
  await page.getByRole('button', { name: /Match starten/i }).click();
  await expect(page.getByRole('heading', { name: /^Match / })).toBeVisible();
  await page.getByRole('button', { name: /Match starten/i }).click();
  // Ranked duels always have a rock: 15 playable fields.
  await expect(page.getByRole('gridcell', { name: /Fels/ })).toHaveCount(1, { timeout: 15_000 });
  await playOneCard(page);
});

test('Turm als Gast: Hinweis „Nur mit Konto“', async ({ page }) => {
  await blockSupabase(page);
  await startAsGuest(page);
  await openPlay(page, 'Turm der Prüfungen');
  await expect(page.getByRole('heading', { name: 'Nur mit Konto' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible();
});

test('Turm mit Konto: Etagenliste, Fortschritt, Etage öffnen, Kampf startbar', async ({ page }) => {
  await mockAccount(page, { towerCleared: 2 });
  await page.goto('/');
  await expect(page.locator('.menu-play')).toBeVisible({ timeout: 20_000 });
  await openPlay(page, 'Turm der Prüfungen');
  // Floors 1–2 done, 3 is the current one, 4 locked.
  await expect(page.getByRole('button', { name: /^Etage 1: .*geschafft/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Etage 3: .*aktuelle Etage/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Etage 4: .*gesperrt/ })).toBeVisible();
  await page.getByRole('button', { name: /^Etage 3: / }).click();
  await expect(page.getByRole('button', { name: /KAMPF STARTEN/i })).toBeEnabled();
  await page.getByRole('button', { name: /Zurück/ }).first().click();
  await page.getByRole('button', { name: /^Etage 4: / }).click();
  await expect(page.getByRole('button', { name: /Gesperrt/ })).toBeDisabled();
});
