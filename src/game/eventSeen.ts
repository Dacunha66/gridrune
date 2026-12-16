// Puzzle-Events: which fragments the player has already looked at (per account and event, on this device).
// The server gives earned fragments as soon as the events are looked up – often in the background on the start
// screen. So the game remembers the pieces the player has seen: the others count as "new" (blue badge on the start
// screen) until the player taps them on the puzzle and they are put in place.
import type { EventView } from './puzzleApi';

const KEY = 'gridrune/event-seen';
type Store = Record<string, number[]>;

function read(): Store {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Store) : {};
  } catch {
    return {};
  }
}
function write(s: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: pieces simply count as seen next time */
  }
}
const slot = (owner: string, eventId: string) => `${owner}:${eventId}`;

/**
 * After the events were looked up: an event seen for the first time on this device counts as seen except the pieces
 * given with this answer (no flood of "new" pieces for a player who collected them earlier).
 */
export function noteEvents(owner: string, events: readonly Pick<EventView, 'id' | 'have' | 'gained'>[]): void {
  const s = read();
  let changed = false;
  for (const e of events) {
    const k = slot(owner, e.id);
    if (Array.isArray(s[k])) continue;
    const fresh = new Set(e.gained);
    s[k] = e.have.filter((i) => !fresh.has(i));
    changed = true;
  }
  if (changed) write(s);
}

/** Pieces the player owns but has not put in place yet. */
export function unseenPieces(owner: string, ev: Pick<EventView, 'id' | 'have'>): number[] {
  const seen = read()[slot(owner, ev.id)];
  if (!Array.isArray(seen)) return [];
  const own = new Set(seen);
  return ev.have.filter((i) => !own.has(i));
}

/** The player put these pieces in place. */
export function markSeen(owner: string, eventId: string, pieces: readonly number[]): void {
  const s = read();
  const k = slot(owner, eventId);
  s[k] = [...new Set([...(Array.isArray(s[k]) ? s[k] : []), ...pieces])];
  write(s);
}
