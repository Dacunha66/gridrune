// The game's side of the Puzzle-Events: calls the server function "events" (it gives earned fragments right away),
// loads and saves editions and events for the admin.
import { Db, webBackend } from './cardStore';
import { CloudSave } from './cloudSave';
import { sanitize } from './storage';
import { CampaignProgress, sanitizeProgress } from './campaignProgress';
import type { ImageRef } from './campaign';
import {
  EDITIONS_COLLECTION, EditionDef, EditionFrame, PUZZLES_COLLECTION, PuzzleDef, PuzzlePeriod, PuzzlePhase, PuzzleRun, editionToDoc, parseEdition, parsePuzzle,
  puzzleToDoc,
} from './puzzles';

export interface StageView {
  index: number;
  offset: number;
  pieces: number;
  cols: number;
  rows: number;
  done: boolean;
  reward: EventView['reward'];
}

/** One event as the server shows it to this player. */
export interface EventView {
  id: string;
  name: string;
  description: string;
  image: ImageRef | null;
  pieces: number;
  cols: number;
  rows: number;
  phase: PuzzlePhase;
  run: PuzzleRun;
  reward: { type: 'edition'; editionId: string; cardId: string; name: string; image: ImageRef | null; frame: EditionFrame } | null;
  /** All stages (first = `reward`); absent from older answers = one stage. */
  stages?: StageView[];
  /** Pieces of all stages together. */
  total?: number;
  have: number[];
  completedAt: string | null;
  tasks: {
    id: string; title: string; description: string; period: PuzzlePeriod; fragments: number; value: number; target: number; done: boolean; claimed: boolean;
    /** Staged tasks: the step being worked on and how many there are (absent from older answers = one). */
    step?: number; steps?: number;
  }[];
  /** Pieces given with this request (for the animation). */
  gained: number[];
  /** Stages whose card is already in the Postfach (absent from older answers = every complete stage). */
  sentStages?: number[];
  /** Runenschmiede: fragments that may still be made for the stage being collected (absent from older answers). */
  forge?: { stage: number | null; left: number };
}

async function call(body: Record<string, unknown>): Promise<{ status: number; data: Record<string, unknown> | null } | null> {
  const sb = (await webBackend())?.supabase();
  if (!sb) return null;
  const { data, error } = await sb.functions.invoke('events', { body });
  if (!error) return { status: 200, data: data as Record<string, unknown> };
  const res = (error as { context?: Response }).context;
  if (!res || typeof res.json !== 'function') return null;
  return { status: res.status, data: await res.json().catch(() => null) };
}

/** The events (earned fragments are given on the way); `cloud` = new save when a puzzle was completed. */
/** The card of a completed stage, just sent to the Postfach (shown once with an animation). */
export interface NewCard {
  puzzleId: string;
  puzzleName: string;
  stage: number;
  cardId: string;
  editionId: string;
  editionName: string;
}

export async function fetchEvents(): Promise<{ events: EventView[]; cloud: CloudSave | null; newCards: NewCard[] } | 'offline'> {
  const r = await call({ action: 'overview' });
  if (!r || !r.data || r.status >= 500 || !Array.isArray(r.data.events)) return 'offline';
  const d = r.data;
  const cloud = typeof d.version === 'number' && d.save
    ? { version: d.version, save: sanitize(d.save), campaign: sanitizeProgress(d.campaign as CampaignProgress) }
    : null;
  return { events: d.events as EventView[], cloud, newCards: Array.isArray(d.newCards) ? (d.newCards as NewCard[]) : [] };
}

export interface EventStats {
  participants: number;
  averagePieces: number;
  completed: number;
  claimsByTask: Record<string, number>;
}

export async function fetchEventStats(puzzleId: string, runId: string): Promise<EventStats | null> {
  const r = await call({ action: 'admin-stats', puzzleId, runId });
  return r?.data && typeof r.data.participants === 'number' ? (r.data as unknown as EventStats) : null;
}

// ---------- Admin documents ----------

export async function loadEditions(db: Db | null): Promise<EditionDef[] | null> {
  if (!db) return null;
  try {
    const snap = await db.collection(EDITIONS_COLLECTION).get();
    return snap.docs.flatMap((d) => {
      const x = d.exists ? parseEdition(d.id, d.data()) : null;
      return x ? [x] : [];
    });
  } catch {
    return null;
  }
}

export async function saveEdition(db: Db, e: EditionDef): Promise<void> {
  await db.collection(EDITIONS_COLLECTION).doc(e.id).set(editionToDoc(e));
}

export async function loadPuzzles(db: Db | null): Promise<PuzzleDef[] | null> {
  if (!db) return null;
  try {
    const snap = await db.collection(PUZZLES_COLLECTION).get();
    return snap.docs.flatMap((d) => {
      const x = d.exists ? parsePuzzle(d.id, d.data()) : null;
      return x ? [x] : [];
    });
  } catch {
    return null;
  }
}

export async function savePuzzle(db: Db, p: PuzzleDef): Promise<void> {
  await db.collection(PUZZLES_COLLECTION).doc(p.id).set(puzzleToDoc(p));
}

/** The player put the last piece of a complete stage in place: its card goes into the Postfach now (once). */
export async function collectStage(puzzleId: string, stage: number): Promise<{ ok: true; card: NewCard } | { ok: false; reason: string }> {
  const r = await call({ action: 'collect-stage', puzzleId, stage });
  const d = r?.data;
  if (d?.ok === true && d.card) return { ok: true, card: d.card as NewCard };
  return { ok: false, reason: !d ? 'Keine Verbindung – zum Abholen der Karte brauchst du kurz Internet.' : typeof d.reason === 'string' ? d.reason : 'Das hat nicht geklappt.' };
}

/** Runenschmiede: one missing fragment of an event for essence; returns the updated event. */
export async function forgeFragmentRemote(puzzleId: string): Promise<{ ok: true; event: EventView; cloud: CloudSave } | { ok: false; reason: string; cloud: CloudSave | null }> {
  const r = await call({ action: 'forge-fragment', puzzleId });
  const d = r?.data;
  const cloud = d && typeof d.version === 'number' && d.save
    ? { version: d.version, save: sanitize(d.save), campaign: sanitizeProgress(d.campaign as CampaignProgress) }
    : null;
  if (d?.ok === true && cloud) return { ok: true, event: d.event as EventView, cloud };
  return { ok: false, reason: !d ? 'Keine Verbindung – zum Schmieden brauchst du kurz Internet.' : typeof d.reason === 'string' ? d.reason : 'Das hat nicht geklappt.', cloud };
}
