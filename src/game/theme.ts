// Hell/Dunkel: the light look (the board stays dark) or the dark one. Default „Automatisch“: follows the phone's
// setting (light/dark mode of iOS, Android, the computer) and changes along with it while the game is open.
// Every player can choose under „Mehr“ → „Darstellung“; stored on the device only, never in the save.
// A link can choose too: ?hell (light), ?hell=aus (dark), ?hell=auto. Only colours change; rules, cards and
// collections stay the same.
import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'auto' | 'light' | 'dark';
export const THEME_CHOICES: ThemeChoice[] = ['auto', 'light', 'dark'];
export const THEME_LABEL: Record<ThemeChoice, string> = { auto: 'Automatisch', light: 'Hell', dark: 'Dunkel' };

const KEY = 'gridrune/theme';
/** Before „Automatisch“ there was only an on/off switch for the light look ('1' = on). */
const OLD_KEY = 'gridrune/test-theme-light';
const listeners = new Set<() => void>();

function readStored(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'auto') return v;
    if (localStorage.getItem(OLD_KEY) === '1') return 'light'; // whoever turned the light look on keeps it
  } catch { /* storage blocked */ }
  return 'auto';
}

let choice: ThemeChoice = 'auto';
let systemLight = false;
let watching = false;

const isLight = () => (choice === 'auto' ? systemLight : choice === 'light');

function apply(): void {
  if (typeof document === 'undefined') return;
  const light = isLight();
  document.documentElement.classList.toggle('theme-light', light);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#efe6d3' : '#0b1120');
  listeners.forEach((l) => l());
}

/** The phone's setting, and every later change of it (e.g. iOS switching to light in the morning). */
function watchSystem(): void {
  if (watching || typeof window === 'undefined' || !window.matchMedia) return;
  watching = true;
  try {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    systemLight = mq.matches;
    const onChange = (e: MediaQueryListEvent) => { systemLight = e.matches; if (choice === 'auto') apply(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener?.(onChange); // older Safari
  } catch { /* no media queries: dark */ }
}

export function getThemeChoice(): ThemeChoice {
  return choice;
}

export function isLightTheme(): boolean {
  return isLight();
}

export function setThemeChoice(next: ThemeChoice): void {
  choice = next;
  try {
    localStorage.setItem(KEY, next);
    localStorage.removeItem(OLD_KEY);
  } catch { /* private mode: only this visit */ }
  apply();
}

/** At start (before the first picture): stored choice or „Automatisch“; ?hell / ?hell=aus / ?hell=auto in the address. */
export function initTheme(): void {
  watchSystem();
  choice = readStored();
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('hell')) {
      const v = (q.get('hell') ?? '').toLowerCase();
      q.delete('hell');
      const rest = q.toString();
      history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
      setThemeChoice(v === 'auto' ? 'auto' : ['aus', '0', 'nein', 'off'].includes(v) ? 'dark' : 'light');
      return;
    }
  } catch { /* no address (tests) */ }
  apply();
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The choice under „Mehr“ (re-renders when it changes). */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, () => choice, () => 'auto');
}
