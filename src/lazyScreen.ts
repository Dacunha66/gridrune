// Screens that are not needed for the first picture (menu) are loaded on demand, so the game starts faster.
// After the start every screen is fetched quietly in the background (preloadScreens), so opening one later is
// instant and the service worker keeps them for offline use.
//
// After a new release the old program parts are gone from the server. A tab that was opened before the release
// then cannot load a screen – in that case the page is reloaded once (the new version), never in a loop.
import { ComponentType, LazyExoticComponent, lazy } from 'react';

const RELOAD_KEY = 'gridrune/chunk-reload';
const loaders: Array<() => Promise<unknown>> = [];

function reloadOnce(error: unknown): never {
  let last = 0;
  try { last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0; } catch { /* storage blocked */ }
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (typeof location !== 'undefined' && online && Date.now() - last > 60_000) {
    try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); } catch { /* storage blocked */ }
    location.reload();
  }
  throw error;
}

/** One loader per program part, shared by all screens in it (one download; a failed one is tried again next time). */
export function screenModule<M>(load: () => Promise<M>): () => Promise<M> {
  let p: Promise<M> | null = null;
  const get = () => (p ??= load().catch((e) => { p = null; throw e; }));
  loaders.push(get);
  return get;
}

/** A screen from a program part that is loaded on demand. */
export function lazyScreen<M, P>(get: () => Promise<M>, pick: (m: M) => ComponentType<P>): LazyExoticComponent<ComponentType<P>> {
  return lazy(() => get().then((m) => ({ default: pick(m) }), reloadOnce));
}

/** After the start picture (3 s, see main.tsx) the browser has loaded the content; then every screen is fetched quietly. */
const PRELOAD_AFTER_MS = 3500;

/** Fetches every screen in the background once the game has started (quietly: no reload, errors ignored). */
export function preloadScreens(): void {
  const run = () => { for (const l of loaders) l().catch(() => {}); };
  const w = typeof window !== 'undefined' ? (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }) : null;
  if (!w) return;
  const wait = Math.max(0, PRELOAD_AFTER_MS - performance.now());
  setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 3000 }) : run()), wait);
}
