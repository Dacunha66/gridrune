// Postfach: rewards waiting for the player (raid rewards, gifts from the admin), kept 30 days. "list" shows them –
// and first puts raid rewards still owed from the raids of the last 30 days into the Postfach (also after the next
// boss has taken over), so nobody misses them by not opening the raid page in time.
// "claim" collects some or all (paid into the save with the game's own rules – packs are opened here – and marked
// collected in one step, never twice). Admin: "admin-send" puts a gift into the Postfach of one player or of everyone.
import { createClient } from 'jsr:@supabase/supabase-js@2';
// The game's rules, bundled by scripts/build-engine.mjs (public/server/engine-<hash>.js), loaded from this exact commit.
import { checkGift, inboxClaimServer, loadContent, parseRaid, raidOwedServer } from 'https://cdn.jsdelivr.net/gh/Dacunha66/gridrune@539798f6b27dc7dd1bc9d497261d95d96605f20c/public/server/engine-003a5fa9ef2b.js';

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
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function seed(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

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
  const now = new Date().toISOString();

  /** Open items (not collected, not expired) and the ones collected in the last 30 days. */
  async function list() {
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const { data } = await db.from('inbox_items').select('id, sender, title, message, reward, created_at, expires_at, claimed_at, result')
      .eq('player_id', uid).or(`and(claimed_at.is.null,expires_at.gt.${now}),claimed_at.gt.${since}`).order('created_at', { ascending: false }).limit(100);
    return (data ?? []).map((r: Row) => ({
      id: r.id, sender: r.sender, title: r.title, message: r.message, reward: r.reward, createdAt: r.created_at, expiresAt: r.expires_at, claimedAt: r.claimed_at, result: r.result,
    }));
  }

  /**
   * Raid rewards earned and not given yet (damage goals, community goals) from the raids this player fought in, while
   * the raid ran or ended at most RAID_REWARD_DAYS ago, go into the Postfach (once each – raid_to_inbox writes a claim
   * per reward). There they stay 30 days like every item; a player who comes back later misses them.
   */
  const RAID_REWARD_DAYS = 30;
  async function deliverRaidRewards() {
    const { data: mine } = await db.from('raid_player_stats').select('instance, total_damage, attacks').eq('player_id', uid).gt('attacks', 0);
    if (!mine?.length) return;
    const { data: states } = await db.from('raid_state').select('id, raid_id, status, current_hp, defeated_at').in('id', mine.map((m: Row) => m.instance)).neq('status', 'archived');
    if (!states?.length) return;
    const { data: rows } = await contentDocs(db);
    const t = Date.now();
    for (const st of states) {
      const doc = (rows ?? []).find((r: Row) => r.collection === 'raids' && r.id === st.raid_id);
      const c = doc ? parseRaid(doc.id, doc.data) : null;
      if (!c) continue;
      const endedAt = Math.min(Date.parse(c.endsAt), st.defeated_at ? Date.parse(st.defeated_at) : Infinity);
      if (t - endedAt > RAID_REWARD_DAYS * 86400_000) continue;
      const m = mine.find((x: Row) => x.instance === st.id)!;
      const { data: claims } = await db.from('raid_reward_claims').select('reward_key').eq('instance', st.id).eq('player_id', uid);
      const owed = raidOwedServer(c, { totalDamage: Number(m.total_damage), attacks: m.attacks }, st.current_hp, (claims ?? []).map((x: Row) => x.reward_key));
      if (owed.length) await db.rpc('raid_to_inbox', { p_instance: st.id, p_player: uid, p_items: owed });
    }
  }

  if (body.action === 'list') {
    try {
      await deliverRaidRewards();
    } catch {
      // Delivering raid rewards must never break the Postfach; the next look tries again.
    }
    return json({ ok: true, items: await list() });
  }

  // Deletes one collected message of this player (open gifts stay until collected or expired).
  if (body.action === 'delete') {
    const id = typeof body.id === 'string' && UUID.test(body.id) ? body.id : '';
    if (!id) return json({ error: 'bad_request' }, 400);
    const { error } = await db.from('inbox_items').delete().eq('id', id).eq('player_id', uid).not('claimed_at', 'is', null);
    if (error) return json({ error: 'database' }, 500);
    return json({ ok: true, items: await list() });
  }

  if (body.action === 'claim') {
    const { data: rows, error: e1 } = await contentDocs(db);
    if (e1) return json({ error: 'database' }, 500);
    loadContent(rows ?? [], false);
    const wanted = Array.isArray(body.ids) ? (body.ids as unknown[]).filter((x): x is string => typeof x === 'string' && UUID.test(x)) : null;
    for (let attempt = 0; attempt < 4; attempt++) {
      let q = db.from('inbox_items').select('id, title, reward').eq('player_id', uid).is('claimed_at', null).gt('expires_at', new Date().toISOString());
      if (wanted) q = q.in('id', wanted);
      const [{ data: items }, { data: saveRow }] = await Promise.all([q, db.from('player_saves').select('save, campaign, version').eq('player_id', uid).maybeSingle()]);
      if (!saveRow) return json({ error: 'no_save' }, 409);
      if (!items || items.length === 0) return json({ ok: true, results: {}, items: await list(), save: saveRow.save, campaign: saveRow.campaign, version: saveRow.version });
      const r = inboxClaimServer(saveRow.save, items as never, seed());
      const ids = items.map((i: Row) => i.id);
      const { data: res, error } = await db.rpc('inbox_claim', { p_player: uid, p_ids: ids, p_results: r.results, p_save: r.save, p_version: saveRow.version });
      if (error) return json({ error: 'database' }, 500);
      if (res === 'paid') return json({ ok: true, results: r.results, items: await list(), save: r.save, campaign: saveRow.campaign, version: saveRow.version + 1 });
      // 'already' (collected meanwhile) or 'conflict' (the save changed): look again.
    }
    return json({ error: 'busy' }, 503);
  }

  if (body.action === 'admin-send') {
    const { data: adminRow } = await db.from('admins').select('user_id').eq('user_id', uid).maybeSingle();
    if (!adminRow) return json({ error: 'forbidden' }, 403);
    const { data: rows } = await contentDocs(db);
    loadContent(rows ?? [], true);
    const reward = checkGift(body.reward);
    if (!reward) return json({ ok: false, reason: 'Diese Belohnung gibt es so nicht (Karte oder Pack unbekannt?).' }, 422);
    const title = typeof body.title === 'string' ? body.title.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
    if (!title) return json({ ok: false, reason: 'Bitte einen Betreff eintragen.' }, 422);
    const message = typeof body.message === 'string' ? body.message.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    let players: string[] | null = null;
    if (body.to !== 'all') {
      const name = typeof body.to === 'string' ? body.to.trim() : '';
      const { data: found } = await db.from('profiles').select('id, display_name').ilike('display_name', name.replace(/[%_]/g, ''));
      if (!found || found.length === 0) return json({ ok: false, reason: `Keinen Spieler „${name}“ gefunden.` }, 422);
      players = found.map((f: Row) => f.id);
    }
    const { data: n, error } = await db.rpc('inbox_send', { p_players: players, p_title: title, p_message: message, p_reward: reward });
    if (error) return json({ error: 'database' }, 500);
    return json({ ok: true, sent: Number(n) || 0 });
  }
  return json({ error: 'bad_request' }, 400);
});
