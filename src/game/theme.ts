// Heller Modus: switches this device to the light look (the board stays dark). Every player can turn it on under
// „Mehr“ → „Heller Modus“; stored on the device only, never in the save. A link ending in ?hell (…?hell=aus) switches
// it too. Default: dark. Only colours change; rules, cards and collections stay the same.
import { useSyncExternalStore } from 'react';

const KEY = 'gridrune/test-theme-light';
const listeners = new Set<() => void>();

function readStored(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

let light = false;

function apply(): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('theme-light', light);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#efe6d3' : '#0b1120');
  }
}

export function isLightTheme(): boolean {
  return light;
}

export function setLightTheme(on: boolean): void {
  light = on;
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* private mode: only this visit */ }
  apply();
  listeners.forEach((l) => l());
}

/** At start (before the first picture): stored choice, or ?hell / ?hell=aus in the address. */
export function initTheme(): void {
  light = readStored();
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('hell')) {
      const v = (q.get('hell') ?? '').toLowerCase();
      setLightTheme(!['aus', '0', 'nein', 'off'].includes(v));
      q.delete('hell');
      const rest = q.toString();
      history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
      return;
    }
  } catch { /* no address (tests) */ }
  apply();
}

/** Is the light look on on this device (for the switch under „Mehr“)? */
export function useLightTheme(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => light, () => false);
}
