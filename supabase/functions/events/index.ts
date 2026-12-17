// Puzzle-Events: the player's events with their pieces and task progress. Counters are raised only by the other server
// functions after a checked result (quest_add → puzzle_add); here fragments earned are given automatically (puzzle_claim:
// claim rows, pieces and – for a complete puzzle – the save with the reward in one step, never twice).
// "overview": every visible event (running, ended, archived) – earned fragments are given on the way.
// "admin-stats": numbers of one event for the admin.
// "forge-fragment": Runenschmiede – one missing fragment of the stage being collected, for essence (limited per stage).
// Every further stage starts its tasks again (puzzle_set_base: the counters when the stage began).
// "collect-stage": the card of a completed stage goes into the Postfach once (puzzle_stage_reward) – only when the
// player puts the last piece in place in the game, never on its own. "sentStages" in the overview tells the game which
// stage cards were already sent.
import { createClient } from 'jsr:@supabase/supabase-js@2';
// The game's rules, bundled by scripts/build-engine.mjs (public/server/engine-<hash>.js), loaded from this exact commit.
import { forgeFragmentServer, loadContent, puzzleClaimServer, puzzleStageBase, puzzleStageRewards, puzzleView, visiblePuzzles } from 'https://cdn.jsdelivr.net/gh/Dacunha66/gridrune@95c52b34859cd0cd960b3032da2cfcb6a7d670a3/public/server/engine-319f9cd80a87.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Game content (cards, arenas, runes, …) is kept for CONTENT_SECONDS: a warm function skips the biggest query of a
 * request. Admin changes reach the server functions at the latest after that time. */
const CONTENT_SECONDS = 30;
// deno-lint-ignore no-explicit-any
let contentCache: { at: number; data: any[] } | null = null;
// deno-lint-ignore no-explicit-any
async function contentDocs(db: ReturnType<typeof createClient>): Promise<{ data: any[] | null; error: unknown }> {
  if (contentCache && Date.now() - contentCache.at < CONTENT_SECONDS * 1000) return { data: contentCache.data, error: null };
  const { data, error } = await db.from('content_docs').select('collection, id, data');
  if (!error && data) contentCache = { at: Date.now(), data };
  return { data, error };
}

function seed(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = await db.auth.getUser(token);
  const uid = who?.user?.id;
  if (!uid) return json({ error: 'not_signed_in' }, 401);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const [{ data: rows, error: e1 }, { data: adminRow }] = await Promise.all([
    contentDocs(db),
    db.from('admins').select('user_id').eq('user_id', uid).maybeSingle(),
  ]);
  if (e1) return json({ error: 'database' }, 500);
  const isAdmin = !!adminRow;
  // Players never see drafts – also admins play with what is published (drafts are tested in the admin's test mode).
  loadContent(rows ?? [], false);

  async function state(puzzleId: string, runId: string) {
    const [{ data: prog }, { data: counters }, { data: claims }] = await Promise.all([
      db.from('puzzle_progress').select('pieces, completed_at, stage_base').eq('player_id', uid).eq('puzzle_id', puzzleId).maybeSingle(),
      db.from('puzzle_counters').select('day, week, daily, weekly, total').eq('player_id', uid).eq('puzzle_id', puzzleId).eq('run_id', runId).maybeSingle(),
      db.from('puzzle_claims').select('key').eq('player_id', uid).eq('puzzle_id', puzzleId).like('key', `${runId}:%`),
    ]);
    return {
      have: ((prog?.pieces ?? []) as number[]).map(Number),
      completedAt: (prog?.completed_at ?? null) as string | null,
      stageBase: (prog?.stage_base ?? null) as unknown,
      counters: (counters ?? null) as Row | null,
      claimed: (claims ?? []).map((c: Row) => c.key as string),
    };
  }

  /** A further stage begins: its tasks count from now on (stored once per stage). */
  async function ensureBase(puzzleId: string, st: Awaited<ReturnType<typeof state>>) {
    const base = puzzleStageBase(puzzleId, st.have, st.counters as never, st.stageBase);
    if (!base) return st;
    await db.rpc('puzzle_set_base', { p_player: uid, p_puzzle: puzzleId, p_base: base });
    return { ...st, stageBase: base };
  }

  /** Stages (0-based) whose card was already sent to the Postfach (claim key "stage:<n>", n from 1). */
  async function sentStages(puzzleId: string): Promise<number[]> {
    const { data } = await db.from('puzzle_claims').select('key').eq('player_id', uid).eq('puzzle_id', puzzleId).like('key', 'stage:%');
    return (data ?? []).map((c: Row) => Number(String(c.key).slice(6)) - 1).filter((n: number) => Number.isInteger(n) && n >= 0);
  }

  if (body.action === 'collect-stage') {
    const p = visiblePuzzles(new Date()).find((x) => x.id === body.puzzleId);
    if (!p) return json({ ok: false, reason: 'Dieses Event gibt es nicht.' }, 422);
    const st = await state(p.id, p.run.id);
    const r = puzzleStageRewards(p.id, st.have).find((x) => x.stage === body.stage);
    if (!r) return json({ ok: false, reason: 'Diese Stufe ist noch nicht vollständig.' }, 422);
    const { data: ok, error } = await db.rpc('puzzle_stage_reward', { p_player: uid, p_puzzle: p.id, p_key: r.key, p_title: r.title, p_message: r.message, p_reward: r.reward });
    if (error) return json({ error: 'database' }, 500);
    return json({ ok: true, sent: ok === true, card: { puzzleId: p.id, puzzleName: p.name, stage: r.stage, cardId: r.cardId, editionId: r.reward.editionId, editionName: r.editionName } });
  }

  if (body.action === 'overview') {
    const now = new Date();
    const events = [];
    let cloud: Row | null = null;
    const gained: Record<string, number[]> = {};
    const newCards: Row[] = [];
    for (const p of visiblePuzzles(now)) {
      let st = await ensureBase(p.id, await state(p.id, p.run.id));
      // Earned fragments are given right away (retried when pieces or the save changed in between).
      for (let attempt = 0; attempt < 4; attempt++) {
        const { data: saveRow } = await db.from('player_saves').select('save, campaign, version').eq('player_id', uid).maybeSingle();
        if (!saveRow) break;
        const c = puzzleClaimServer(saveRow.save, p.id, st.have, st.counters as never, st.claimed, seed(), now, st.stageBase);
        if (!c) break;
        const { data: res, error } = await db.rpc('puzzle_claim', {
          p_player: uid, p_puzzle: p.id, p_keys: c.keys, p_pieces: c.pieces, p_total: c.total, p_save: c.save, p_version: saveRow.version,
        });
        if (error) return json({ error: 'database' }, 500);
        if (res === 'paid') {
          gained[p.id] = [...(gained[p.id] ?? []), ...c.pieces];
          if (c.save) cloud = { save: c.save, campaign: saveRow.campaign, version: saveRow.version + 1 };
        }
        // A stage may have been completed: the next one starts its tasks from here.
        st = await ensureBase(p.id, await state(p.id, p.run.id));
        if (res === 'paid') continue; // more tasks may be done
      }
      events.push({ ...puzzleView(p, st.have, st.completedAt, st.counters as never, st.claimed, now, st.stageBase), gained: gained[p.id] ?? [], sentStages: await sentStages(p.id) });
    }
    return json({ events, newCards, ...(cloud ?? {}) });
  }

  if (body.action === 'forge-fragment') {
    const p = visiblePuzzles(new Date()).find((x) => x.id === body.puzzleId);
    if (!p) return json({ ok: false, reason: 'Dieses Event gibt es nicht.' }, 422);
    // Paid together with the piece in one step (puzzle_claim: claim key, piece, save with the essence taken); retried
    // when pieces or the save changed in between.
    for (let attempt = 0; attempt < 4; attempt++) {
      const st = await state(p.id, p.run.id);
      const { data: saveRow } = await db.from('player_saves').select('save, campaign, version').eq('player_id', uid).maybeSingle();
      if (!saveRow) return json({ error: 'no_save' }, 409);
      const r = forgeFragmentServer(saveRow.save, p.id, st.have, st.claimed, seed());
      if (!r.ok) return json({ ok: false, reason: r.error, save: saveRow.save, campaign: saveRow.campaign, version: saveRow.version }, 422);
      const { data: res, error } = await db.rpc('puzzle_claim', {
        p_player: uid, p_puzzle: p.id, p_keys: [r.key], p_pieces: [r.piece], p_total: r.total, p_save: r.save, p_version: saveRow.version,
      });
      if (error) return json({ error: 'database' }, 500);
      if (res === 'paid') {
        const after = await ensureBase(p.id, await state(p.id, p.run.id));
        return json({
          ok: true, piece: r.piece,
          event: { ...puzzleView(p, after.have, after.completedAt, after.counters as never, after.claimed, new Date(), after.stageBase), gained: [r.piece], sentStages: await sentStages(p.id) },
          newCards: [], save: r.save, campaign: saveRow.campaign, version: saveRow.version + 1,
        });
      }
      if (res === 'already') {
        const now = await db.from('player_saves').select('save, campaign, version').eq('player_id', uid).single();
        return json({ ok: false, reason: 'Schon geschmiedet.', ...(now.data ?? {}) }, 422);
      }
    }
    return json({ error: 'busy' }, 503);
  }

  if (body.action === 'admin-stats') {
    if (!isAdmin) return json({ error: 'forbidden' }, 403);
    const id = typeof body.puzzleId === 'string' ? body.puzzleId : '';
    const runId = typeof body.runId === 'string' ? body.runId : 'r1';
    const [{ data: prog }, { data: counters }, { data: claims }] = await Promise.all([
      db.from('puzzle_progress').select('player_id, pieces, completed_at').eq('puzzle_id', id).limit(10000),
      db.from('puzzle_counters').select('player_id').eq('puzzle_id', id).eq('run_id', runId).limit(10000),
      db.from('puzzle_claims').select('player_id, key').eq('puzzle_id', id).like('key', `${runId}:%`).limit(50000),
    ]);
    const players = new Set([...(prog ?? []).map((r: Row) => r.player_id), ...(counters ?? []).map((r: Row) => r.player_id)]);
    const pieces = (prog ?? []).map((r: Row) => (r.pieces ?? []).length as number);
    const byTask: Record<string, number> = {};
    for (const c of claims ?? []) {
      const task = String(c.key).includes(':forge:') ? 'Schmiede' : String(c.key).split(':').pop()!;
      byTask[task] = (byTask[task] ?? 0) + 1;
    }
    return json({
      participants: players.size,
      averagePieces: players.size ? Math.round((pieces.reduce((a: number, b: number) => a + b, 0) / players.size) * 10) / 10 : 0,
      completed: (prog ?? []).filter((r: Row) => r.completed_at).length,
      claimsByTask: byTask,
    });
  }
  return json({ error: 'bad_request' }, 400);
});
