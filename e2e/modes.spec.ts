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

test('Event: neues Puzzleteil – Zahl auf der Startseite, im Event antippen und einsetzen', async ({ page }) => {
  // The server gives a piece with the first lookup (in the background on the start screen); later answers no longer say "gained".
  let calls = 0;
  const day = 86400_000;
  await mockAccount(page, {
    events: () => {
      calls++;
      return [{
        id: 'pz99', name: 'Testevent', description: '', image: null, pieces: 4, cols: 2, rows: 2, phase: 'active',
        run: { id: 'r1', startsAt: new Date(Date.now() - day).toISOString(), endsAt: new Date(Date.now() + 5 * day).toISOString() },
        reward: { type: 'edition', editionId: 'ed01', cardId: 'c01', name: 'Testedition', image: null, frame: 'none' },
        have: [0, 1, 2], completedAt: null, tasks: [], gained: calls === 1 ? [2] : [],
      }];
    },
  });
  await page.goto('/');
  const card = page.locator('.menu-event');
  await expect(card.getByLabel('1 neue Puzzleteile')).toBeVisible({ timeout: 20_000 });
  await expect(card).toContainText('Neues Puzzleteil');
  await card.click();
  await expect(page.getByText('Du hast ein neues Puzzleteil!')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.puzzle-board.big .puzzle-piece.on')).toHaveCount(2);
  await page.getByRole('button', { name: 'Neues Puzzleteil einsetzen' }).click();
  await expect(page.getByText('Du hast ein neues Puzzleteil!')).toHaveCount(0);
  await expect(page.locator('.puzzle-board.big .puzzle-piece.on')).toHaveCount(3);
  // Back on the start screen the number is gone (also after the next lookup).
  await page.getByRole('button', { name: /Zurück/ }).first().click();
  await page.getByRole('button', { name: /Zurück/ }).first().click();
  await expect(page.locator('.menu-play')).toBeVisible();
  await expect(page.locator('.menu-event')).toContainText('3 / 4 Fragmente');
  await expect(page.locator('.menu-event .new-badge')).toHaveCount(0);
});

test('Event: Karte erst nach dem letzten eingesetzten Teil (nicht automatisch)', async ({ page }) => {
  let calls = 0;
  let collected = 0;
  const day = 86400_000;
  await mockAccount(page, {
    events: () => {
      calls++;
      return [{
        id: 'pz98', name: 'Fertigevent', description: '', image: null, pieces: 4, cols: 2, rows: 2, phase: 'active',
        run: { id: 'r1', startsAt: new Date(Date.now() - day).toISOString(), endsAt: new Date(Date.now() + 5 * day).toISOString() },
        reward: { type: 'edition', editionId: 'ed01', cardId: 'c01', name: 'Testedition', image: null, frame: 'none' },
        stages: [{ index: 0, offset: 0, pieces: 4, cols: 2, rows: 2, done: true, reward: { type: 'edition', editionId: 'ed01', cardId: 'c01', name: 'Testedition', image: null, frame: 'none' } }],
        have: [0, 1, 2, 3], completedAt: new Date().toISOString(), tasks: [], gained: calls === 1 ? [3] : [], sentStages: collected ? [0] : [],
      }];
    },
    onCollect: () => {
      collected++;
      return { ok: true, sent: true, card: { puzzleId: 'pz98', puzzleName: 'Fertigevent', stage: 0, cardId: 'c01', editionId: 'ed01', editionName: 'Testedition' } };
    },
  });
  await page.goto('/');
  // No card on its own: no "Puzzle-Karte fertig" notice, only the number on the event.
  await expect(page.locator('.menu-event').getByLabel('1 neue Puzzleteile')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Puzzle-Karte fertig!')).toHaveCount(0);
  await page.locator('.menu-event').click();
  await expect(page.getByText(/mit dem letzten Teil bekommst du die Karte/)).toBeVisible({ timeout: 15_000 });
  expect(collected).toBe(0);
  await page.getByRole('button', { name: 'Neues Puzzleteil einsetzen' }).click();
  await expect(page.getByText('Karte freigeschaltet!')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: /Zum Postfach/ })).toBeVisible();
  expect(collected).toBe(1);
});
