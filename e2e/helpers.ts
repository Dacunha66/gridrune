// Shared steps for the browser tests (e2e/*.spec.ts).
import { expect, Page } from '@playwright/test';
import towerFloors from '../supabase/content/turm-t001-t010.json' with { type: 'json' };

/** Collects JavaScript errors of the page; the tests check the list at the end. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

/** No Supabase at all: the game runs with its built-in content and never writes to the real database. */
export async function blockSupabase(page: Page) {
  await page.route(/supabase\.co/, (route) => route.abort());
  await page.routeWebSocket(/supabase\.co/, (ws) => ws.close()); // live connections (chat, online duels) too
}

/** Opens the game as a guest and closes the tutorial offer. */
export async function startAsGuest(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Als Gast spielen' }).click();
  // A new guest is offered the tutorial (waitFor really waits; isVisible would not).
  const skip = page.getByRole('button', { name: 'Überspringen' });
  await skip.waitFor({ timeout: 5_000 }).then(() => skip.click(), () => {});
  await expect(page.locator('.menu-play')).toBeVisible();
}

export const tab = (page: Page, name: string) => page.locator('.menu-tabs').getByText(name, { exact: true }).click();

/** Opens a game mode from the „Spielen“ menu. */
export async function openPlay(page: Page, entry: string) {
  await page.locator('.menu-play').first().click();
  await page.getByText(entry).first().click();
}

/**
 * In a running duel: coin toss (if shown), then one own card onto the board, then the computer answers.
 * Works for every mode: follows tutorial hints (given card and field) and a computer that starts.
 */
export async function playOneCard(page: Page) {
  const toss = page.getByRole('button', { name: /Münze werfen/ });
  if (await toss.waitFor({ timeout: 6_000 }).then(() => true, () => false)) {
    await toss.click();
    await expect(page.getByText(/Du gewinnst den Münzwurf|Der Gegner gewinnt den Münzwurf/)).toBeVisible({ timeout: 15_000 });
    const begin = page.getByRole('button', { name: 'Ich beginne' });
    if (await begin.count()) await begin.click();
  }
  await expect(page.locator('.hand .hand-slot').first()).toBeVisible();
  const mine = page.locator('.board .card.owner-player');
  // Banner „Du beginnst!“, the computer's move, drawing …: the game takes a move only when it is really the player's
  // turn – so: choose a card and tap a field until an own card lies on the board.
  await expect(async () => {
    const before = await mine.count();
    const guidedCard = page.locator('.hand .hand-slot.guide-pick');
    const card = (await guidedCard.count())
      ? guidedCard.getByRole('button').first()
      : page.locator('.hand').getByRole('button', { name: /oben \d+, rechts \d+/ }).last();
    await card.tap();
    const guidedCell = page.locator('.cell.guide-target');
    await ((await guidedCell.count()) ? guidedCell.first() : page.getByRole('gridcell', { name: /frei/ }).first()).tap();
    await expect.poll(() => mine.count(), { timeout: 2_000 }).toBeGreaterThan(before);
  }).toPass({ timeout: 25_000 });
  // The computer has played too: at least two cards on the board.
  await expect.poll(() => page.locator('.board .card').count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
}

const REF = 'bhnqniqgxmkshicdkrmm';
const UID = '11111111-2222-4333-8444-555555555555';

/**
 * A signed-in player without a real server: a made-up session and every Supabase request answered here (the tower
 * floors from supabase/content/turm-t001-t010.json). Nothing reaches the real database.
 */
export async function mockAccount(page: Page, opts: { towerCleared?: number; events?: () => unknown[]; onCollect?: (stage: number) => unknown } = {}) {
  const exp = Math.floor(Date.now() / 1000) + 7 * 86400;
  const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'test@example.invalid', user_metadata: { display_name: 'Testspieler' }, app_metadata: {}, created_at: new Date().toISOString() };
  const session = { access_token: 'mock-token', token_type: 'bearer', expires_in: 604800, expires_at: exp, refresh_token: 'mock', user };
  await page.addInitScript(([key, value]) => { localStorage.setItem(key, value); localStorage.setItem('gridrune/tutorial', 'skipped'); }, [`sb-${REF}-auth-token`, JSON.stringify(session)]);
  const floors = Object.entries(towerFloors as Record<string, unknown>).map(([id, data]) => ({ collection: 'tower_floors', id, data }));
  const fn = (name: string, action: string): unknown => {
    if (name === 'game' && action === 'tower-status') return { ok: true, cleared: opts.towerCleared ?? 0, rewarded: [] };
    if (name === 'inbox') return { items: [] };
    if (name === 'raid') return { raid: null };
    if (name === 'events' && action === 'collect-stage') return opts.onCollect?.(0) ?? { error: 'mock' };
    if (name === 'events') return { events: opts.events?.() ?? [], newCards: [] };
    if (name === 'save-sync') return { version: 2 };
    return { error: 'mock' };
  };
  await page.routeWebSocket(/supabase\.co/, (ws) => ws.close()); // no live connection to the real server
  await page.route(/supabase\.co/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (path.startsWith('/functions/v1/')) {
      let action = '';
      try { action = String((req.postDataJSON() as { action?: string } | null)?.action ?? ''); } catch { /* no body */ }
      return json(fn(path.split('/')[3], action));
    }
    if (path.startsWith('/auth/v1/')) return json(path.endsWith('/user') ? user : {});
    if (path.startsWith('/rest/v1/content_docs')) return json(url.searchParams.get('collection') === 'eq.tower_floors' ? floors : []);
    if (path.startsWith('/rest/v1/profiles')) return json(single ? { display_name: 'Testspieler' } : [{ id: UID, display_name: 'Testspieler' }]);
    if (path.startsWith('/rest/v1/player_saves')) { const row = { save: { coins: 500 }, campaign: {}, version: 1 }; return json(single ? row : [row]); }
    if (path.startsWith('/storage/')) return route.abort();
    return json(single ? null : []); // every other read or write is answered here
  });
}
