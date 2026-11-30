// The card skin's colours as CSS variables (whole app and the shop's skin preview). Its own file, so the app does not
// load the shop screen at start (and the server rules, which use game/skins.ts, stay untouched).
import type { CSSProperties } from 'react';

export function skinStyle(colors: [string, string, string]): CSSProperties {
  return { '--player': colors[0], '--player-dark': colors[1], '--player-light': colors[2] } as CSSProperties;
}
