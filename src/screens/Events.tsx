// Puzzle-Events for players: the running events, the archive of past ones, the puzzle with its pieces and tasks, and
// the unlock animation. Fragments are given by the server ("events" function) – this screen only shows them.
import { CSSProperties, useEffect, useState } from 'react';
import { Header } from './Header';
import { Card } from '../components/Card';
import { GameIcon } from '../components/GameIcon';
import { Burst } from '../components/Effects';
import { RARITY_LABEL, Rarity, getCard, isCardId } from '../game/cards';
import { imageUrl } from '../game/catalog';
import { CloudSave } from '../game/cloudSave';
import { EventView, NewCard, StageView, collectStage, fetchEvents } from '../game/puzzleApi';
import { EditionDef, PERIOD_LABEL, PHASE_LABEL, findEdition, timeLeftText } from '../game/puzzles';
import { editionImage } from '../game/editionArt';
import { cardWaiting, markSeen, noteEvents, unseenPieces } from '../game/eventSeen';
import { RARITY_COLORS } from '../components/rarityColors';

/** Picture of an event's reward (edition picture, else the card picture). */
export function rewardPicture(ev: Pick<EventView, 'reward' | 'image'>): string | undefined {
  if (ev.image && imageUrl(ev.image.id)) return imageUrl(ev.image.id);
  if (!ev.reward) return undefined;
  const e: EditionDef | null = findEdition(ev.reward.editionId) ?? { id: ev.reward.editionId, cardId: ev.reward.cardId, name: ev.reward.name, image: ev.reward.image, frame: ev.reward.frame };
  return editionImage(e) ?? (isCardId(ev.reward.cardId) ? getCard(ev.reward.cardId).image : undefined);
}

export function rewardRarity(ev: Pick<EventView, 'reward'>): Rarity {
  return ev.reward && isCardId(ev.reward.cardId) ? getCard(ev.reward.cardId).rarity : 'rare';
}

// ---------- Stages: rare → epic → legendary → mythic (each stage is its own card puzzle) ----------

export function stagesOf(ev: EventView): StageView[] {
  return ev.stages?.length ? ev.stages : [{ index: 0, offset: 0, pieces: ev.pieces, cols: ev.cols, rows: ev.rows, done: !!ev.completedAt, reward: ev.reward }];
}
/** The stage being collected (or the last one when everything is complete). */
export function activeStage(ev: EventView): StageView {
  const list = stagesOf(ev);
  return list.find((st) => !st.done) ?? list[list.length - 1];
}
/** Pieces of one stage, numbered from 0 within the stage. */
export function stageHave(st: StageView, have: readonly number[]): number[] {
  return have.filter((i) => i >= st.offset && i < st.offset + st.pieces).map((i) => i - st.offset);
}
/** The event shown with one stage's card (for the board, the tile and the unlock). */
export function stageEvent(ev: EventView, st: StageView): EventView {
  return { ...ev, reward: st.reward, image: st.index === 0 ? ev.image : null, pieces: st.pieces, cols: st.cols, rows: st.rows, have: stageHave(st, ev.have), gained: stageHave(st, ev.gained), completedAt: st.done ? ev.completedAt ?? 'done' : null };
}

/** The card picture as a puzzle: collected pieces show the picture, missing ones are dark with a rune. */
export function PuzzleBoard({ picture, cols, rows, pieces, have, fresh = [], newOnes = [], onPlace, big = false, assemble = false }: {
  picture?: string; cols: number; rows: number; pieces: number; have: readonly number[]; fresh?: readonly number[]; big?: boolean; assemble?: boolean;
  /** Pieces won but not put in place yet: they glow; with `onPlace` a tap puts them in. */
  newOnes?: readonly number[]; onPlace?: (piece: number) => void;
}) {
  const own = new Set(have);
  const waiting = new Set(newOnes);
  return (
    <div className={`puzzle-board ${big ? 'big' : ''} ${assemble ? 'assemble' : ''}`} style={{ '--cols': cols, '--rows': rows } as CSSProperties}
      role="img" aria-label={`Puzzle: ${have.length} von ${pieces} Teilen gesammelt`}>
      {Array.from({ length: cols * rows }, (_, i) => {
        const inPuzzle = i < pieces;
        const isNew = inPuzzle && waiting.has(i);
        const shown = !inPuzzle || (own.has(i) && !isNew);
        const x = i % cols;
        const y = Math.floor(i / cols);
        const style = {
          backgroundImage: picture ? `url(${picture})` : undefined,
          backgroundSize: `${cols * 100}% ${rows * 100}%`,
          backgroundPosition: `${cols > 1 ? (x / (cols - 1)) * 100 : 0}% ${rows > 1 ? (y / (rows - 1)) * 100 : 0}%`,
          '--i': i, '--dx': x - (cols - 1) / 2, '--dy': y - (rows - 1) / 2,
        } as CSSProperties;
        if (isNew && onPlace) {
          return (
            <button key={i} type="button" className="puzzle-piece off new" style={style} onClick={() => onPlace(i)} aria-label="Neues Puzzleteil einsetzen">
              <span className="puzzle-lock puzzle-new-mark" aria-hidden="true">✦</span>
            </button>
          );
        }
        return (
          <span key={i} className={`puzzle-piece ${shown ? 'on' : 'off'} ${isNew ? 'new' : ''} ${fresh.includes(i) ? 'fresh' : ''}`} style={style}>
            {!shown && <span className={`puzzle-lock ${isNew ? 'puzzle-new-mark' : ''}`} aria-hidden="true">{isNew ? '✦' : 'ᚱ'}</span>}
          </span>
        );
      })}
    </div>
  );
}

/** "Karte freigeschaltet!": the pieces come together, the card appears with a glow in its rarity's colour. */
export function UnlockReveal({ ev, reducedMotion, onCard, onInbox, onClose }: {
  ev: Pick<EventView, 'reward' | 'image' | 'cols' | 'rows' | 'pieces'>; reducedMotion: boolean; onCard: () => void;
  /** The card waits in the Postfach (players); without it (admin test) "Karte ansehen". */
  onInbox?: () => void; onClose: () => void;
}) {
  const [stage, setStage] = useState<'pieces' | 'card'>(reducedMotion ? 'card' : 'pieces');
  useEffect(() => {
    if (stage !== 'pieces') return;
    const t = setTimeout(() => setStage('card'), 1700);
    return () => clearTimeout(t);
  }, [stage]);
  const rarity = rewardRarity(ev);
  const all = Array.from({ length: ev.pieces }, (_, i) => i);
  return (
    <div className={`unlock-overlay rarity-${rarity}`} role="dialog" aria-modal="true" aria-label="Karte freigeschaltet">
      <div className="unlock-stage">
        {stage === 'pieces' ? (
          <PuzzleBoard picture={rewardPicture({ ...ev, image: null })} cols={ev.cols} rows={ev.rows} pieces={ev.pieces} have={all} big assemble />
        ) : (
          <>
            <div className="unlock-rays" aria-hidden="true" />
            {!reducedMotion && <Burst x="50%" y="38%" colors={RARITY_COLORS[rarity]} count={34} spread={170} />}
            {ev.reward && <div className="unlock-card"><Card id={ev.reward.cardId} size="lg" edition={ev.reward.editionId} /></div>}
            <p className="unlock-title">Karte freigeschaltet!</p>
            {ev.reward && <p className="unlock-name">{isCardId(ev.reward.cardId) ? getCard(ev.reward.cardId).name : ''} – {ev.reward.name}</p>}
            <div className="unlock-actions">
              {onInbox
                ? <><p className="unlock-inbox"><GameIcon name="mail" /> Die Karte liegt in deinem Postfach – hol sie dort ab.</p>
                  <button type="button" className="btn btn-primary" onClick={onInbox}><GameIcon name="mail" /> Zum Postfach</button></>
                : <button type="button" className="btn btn-primary" onClick={onCard}>Karte ansehen</button>}
              <button type="button" className="btn" onClick={onClose}>Zurück zum Event</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function EventTile({ ev: full, owner, onOpen }: { ev: EventView; owner?: string; onOpen: () => void }) {
  const stages = stagesOf(full);
  const unseen = owner ? unseenPieces(owner, full) : [];
  const st = unseen.length ? stages.find((x) => unseen.some((i) => i >= x.offset && i < x.offset + x.pieces)) ?? activeStage(full) : activeStage(full);
  const ev = stageEvent(full, st);
  const rarity = rewardRarity(ev);
  const done = stages.every((x) => x.done);
  const pct = Math.round((ev.have.length / ev.pieces) * 100);
  return (
    <article className={`event-tile rarity-edge-${rarity} ${done ? 'done' : ''}`}>
      <button type="button" className="event-tile-art" onClick={onOpen} aria-label={`${ev.name} öffnen`}>
        <PuzzleBoard picture={rewardPicture(ev)} cols={ev.cols} rows={ev.rows} pieces={ev.pieces} have={ev.have} newOnes={stageHave(st, unseen)} />
        {unseen.length > 0 && <b className="new-badge" aria-label={`${unseen.length} neue Puzzleteile`}>{unseen.length}</b>}
      </button>
      <div className="event-tile-body">
        <h3>{ev.name}</h3>
        <p className="event-meta">
          <span className={`rarity-text rarity-${rarity}`}>{RARITY_LABEL[rarity]}</span> · Besondere Edition
        </p>
        <p className="event-meta">{ev.phase === 'active' ? <><GameIcon name="hourglass" /> noch {timeLeftText(ev.run.endsAt)}</> : PHASE_LABEL[ev.phase]}</p>
        <div className="event-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
        <p className="event-count">{done ? '✓ Alle Karten freigeschaltet' : `${stages.length > 1 ? `Stufe ${st.index + 1}/${stages.length} · ` : ''}${ev.have.length} / ${ev.pieces} Fragmente`}</p>
        {unseen.length > 0 && <p className="event-new-hint">✦ {unseen.length === 1 ? 'Ein neues Teil' : `${unseen.length} neue Teile`} – einsetzen!</p>}
        <button type="button" className="btn btn-primary btn-small" onClick={onOpen}>{unseen.length > 0 ? 'Teile einsetzen' : 'Puzzle ansehen'}</button>
      </div>
    </article>
  );
}

export function EventDetail({ ev: full, owner, reducedMotion, onBack, onCard, onInbox, onCollected, test = false }: {
  ev: EventView; reducedMotion: boolean; onBack: () => void; onCard: (cardId: string, editionId: string) => void; onCollection?: () => void; onInbox?: () => void; test?: boolean;
  /** Account whose seen pieces are remembered on this device (without it: the pieces given with this answer are new). */
  owner?: string;
  /** A stage's card was collected (went into the Postfach). */
  onCollected?: (stage: number) => void;
}) {
  const stages = stagesOf(full);
  // Pieces won but not put in place yet: the player taps them in; a stage's unlock follows its last piece.
  const [unseen, setUnseen] = useState<number[]>(() => (owner ? unseenPieces(owner, full) : [...full.gained]));
  const [placed, setPlaced] = useState<number[]>([]);
  const [reveals, setReveals] = useState<number[]>([]);
  const stageOf = (piece: number) => stages.find((x) => piece >= x.offset && piece < x.offset + x.pieces);
  const firstNew = unseen.length ? stageOf(Math.min(...unseen)) : undefined;
  const [pick, setPick] = useState((firstNew ?? activeStage(full)).index);
  const st = stages[pick] ?? activeStage(full);
  const ev = stageEvent(full, st);
  const stageNew = stageHave(st, unseen);
  // Complete stages whose card is not in the Postfach yet: it is sent when their last piece is put in place.
  const [waiting, setWaiting] = useState<number[]>(() => cardWaiting(full).map((x) => x.index));
  const [collect, setCollect] = useState<{ stage: number; busy: boolean; error: string } | null>(null);
  const fetchCard = async (stage: number) => {
    setCollect({ stage, busy: true, error: '' });
    const r = await collectStage(full.id, stage);
    if (!r.ok) return setCollect({ stage, busy: false, error: r.reason });
    setCollect(null);
    setWaiting((w) => w.filter((x) => x !== stage));
    onCollected?.(stage);
    setReveals((r2) => [...r2, stage]);
  };
  const place = (pieces: number[]) => {
    if (!pieces.length) return;
    const left = unseen.filter((i) => !pieces.includes(i));
    setUnseen(left);
    setPlaced((p) => [...p, ...pieces]);
    if (owner && !test) markSeen(owner, full.id, pieces);
    // The last new piece of a completed stage: only now the card is collected and comes together.
    const finished = stages.filter((x) => x.done && pieces.some((i) => stageOf(i) === x) && stageHave(x, left).length === 0).map((x) => x.index);
    const delay = reducedMotion ? 0 : 950;
    for (const index of finished) {
      if (waiting.includes(index) && !test) setTimeout(() => void fetchCard(index), delay);
      // Older answers without "sentStages" and the admin's test: only the animation.
      else if (!full.sentStages || test) setTimeout(() => setReveals((r) => [...r, index]), delay);
    }
  };
  const cardOpen = waiting.includes(st.index);
  const done = st.done && !cardOpen;
  const allDone = stages.every((x) => x.done && !waiting.includes(x.index));
  const locked = !done && st.index > activeStage(full).index;
  const rarity = rewardRarity(ev);
  const cardName = ev.reward && isCardId(ev.reward.cardId) ? getCard(ev.reward.cardId).name : '';
  const revealStage = reveals.length ? stages[reveals[0]] : null;
  const closeReveal = () => setReveals(reveals.slice(1));
  return (
    <main className="screen events">
      <Header title={full.name} onBack={onBack} right={<span className="pill">{test ? 'TEST' : PHASE_LABEL[full.phase]}</span>} />
      {revealStage?.reward && (
        <UnlockReveal key={revealStage.index} ev={stageEvent(full, revealStage)} reducedMotion={reducedMotion}
          onCard={() => { setReveals([]); onCard(revealStage.reward!.cardId, revealStage.reward!.editionId); }}
          onInbox={onInbox && !test ? () => { setReveals([]); onInbox(); } : undefined} onClose={closeReveal} />
      )}
      <div className="scroll event-detail">
        {stages.length > 1 && (
          <div className="stage-track" role="tablist" aria-label="Stufen">
            {stages.map((x) => {
              const r = x.reward && isCardId(x.reward.cardId) ? getCard(x.reward.cardId).rarity : 'rare';
              const future = !x.done && x.index > activeStage(full).index;
              return (
                <button key={x.index} type="button" role="tab" aria-selected={pick === x.index} className={`stage-chip rarity-edge-${r} ${pick === x.index ? 'active' : ''} ${x.done ? 'done' : ''} ${future ? 'future' : ''}`}
                  onClick={() => setPick(x.index)} aria-label={`Stufe ${x.index + 1}: ${RARITY_LABEL[r]}${x.done ? ', freigeschaltet' : future ? ', noch gesperrt' : ''}`}>
                  {x.reward && <span className="stage-card"><Card id={x.reward.cardId} size="xs" edition={x.reward.editionId} /></span>}
                  {stageHave(x, unseen).length > 0 && <b className="new-badge" aria-label="neue Teile">{stageHave(x, unseen).length}</b>}
                  <span className={`stage-label rarity-text rarity-${r}`}>{x.done ? '✓ ' : future ? '🔒 ' : ''}{RARITY_LABEL[r]}</span>
                </button>
              );
            })}
          </div>
        )}
        {stageNew.length > 0 && (
          <div className="event-new-banner" role="status">
            <b>✦ {stageNew.length === 1 ? 'Du hast ein neues Puzzleteil!' : `Du hast ${stageNew.length} neue Puzzleteile!`}</b>
            <span>{cardOpen ? 'Tippe auf die leuchtenden Felder – mit dem letzten Teil bekommst du die Karte.' : 'Tippe auf die leuchtenden Felder, um sie einzusetzen.'}</span>
            {stageNew.length > 1 && <button type="button" className="btn btn-small" onClick={() => place(stageNew.map((i) => i + st.offset))}>Alle einsetzen</button>}
          </div>
        )}
        {collect && (
          <div className="event-new-banner" role="status">
            {collect.busy ? <b>Karte wird abgeholt …</b> : <>
              <b>Die Karte konnte nicht abgeholt werden.</b>
              <span>{collect.error}</span>
              <button type="button" className="btn btn-small btn-primary" onClick={() => void fetchCard(collect.stage)}>Erneut versuchen</button>
            </>}
          </div>
        )}
        {!collect && cardOpen && stageNew.length === 0 && (
          <div className="event-new-banner" role="status">
            <b>Puzzle komplett!</b>
            <button type="button" className="btn btn-small btn-primary" onClick={() => void fetchCard(st.index)}>Karte abholen</button>
          </div>
        )}
        <PuzzleBoard picture={rewardPicture(ev)} cols={ev.cols} rows={ev.rows} pieces={ev.pieces} have={ev.have} fresh={reducedMotion ? [] : stageHave(st, placed)}
          newOnes={stageNew} onPlace={(i) => place([i + st.offset])} big />
        <div className="event-progress">
          <b>{stages.length > 1 ? `Stufe ${st.index + 1}: ` : ''}{ev.have.length} / {ev.pieces} Fragmente</b>
          <div className="event-bar" aria-hidden="true"><i style={{ width: `${Math.round((ev.have.length / ev.pieces) * 100)}%` }} /></div>
          <span className="muted small">{allDone ? '✓ Alle Karten freigeschaltet' : done ? '✓ Diese Karte ist freigeschaltet' : cardOpen ? 'Alle Teile da – setze das letzte ein, dann gehört dir die Karte.' : locked ? `Vorschau – wird frei, sobald Stufe ${st.index} geschafft ist` : full.phase === 'active' ? `Event endet in ${timeLeftText(full.run.endsAt)}` : 'Event beendet – dein Fortschritt bleibt, wenn es wiederkommt.'}</span>
        </div>

        <section className="event-reward">
          <h2 className="section-title">{stages.length > 1 ? `Belohnung Stufe ${st.index + 1}` : 'Belohnung'}</h2>
          {ev.reward && (
            <div className="event-reward-row">
              <span className={locked ? 'stage-preview' : ''}><Card id={ev.reward.cardId} size="sm" edition={ev.reward.editionId} locked={false} /></span>
              <div>
                <b>{cardName} – {ev.reward.name}</b>
                <p className="small"><span className={`rarity-text rarity-${rarity}`}>{RARITY_LABEL[rarity]}</span> · Besondere Edition</p>
                <p className="muted small">Eigene Illustration – gleiche Werte, Klasse und Fähigkeit wie {cardName}. Kein spielerischer Vorteil.</p>
                {done && <button type="button" className="btn btn-small" onClick={() => onCard(ev.reward!.cardId, ev.reward!.editionId)}>Karte ansehen</button>}
              </div>
            </div>
          )}
          {stages.length > 1 && !allDone && <p className="muted small">Jede geschaffte Stufe schaltet die nächste, seltenere Karte frei. Überzählige Fragmente gehen direkt in die nächste Stufe.</p>}
        </section>

        {ev.description && <p className="event-text">{ev.description}</p>}

        <section>
          <h2 className="section-title">Aufgaben</h2>
          <ul className="event-tasks">
            {ev.tasks.map((t) => (
              <li key={t.id} className={`event-task ${t.claimed ? 'claimed' : t.done ? 'done' : ''}`}>
                <span className="event-task-text">
                  <b>{t.title}</b>
                  <small>{PERIOD_LABEL[t.period]}{(t.steps ?? 1) > 1 ? ` · Stufe ${t.step}/${t.steps}` : ''}{t.description ? ` · ${t.description}` : ''}</small>
                  <span className="event-bar" aria-hidden="true"><i style={{ width: `${Math.round((t.value / t.target) * 100)}%` }} /></span>
                </span>
                <span className="event-task-side">
                  <span className="event-task-count">{t.value}/{t.target}</span>
                  <span className="event-task-reward">{t.claimed ? '✓' : `+${t.fragments}`} <GameIcon name="cards" /></span>
                </span>
              </li>
            ))}
          </ul>
          <p className="muted small">Gezählt werden nur Duelle, die der Server geprüft hat. Fragmente kommen automatisch – jedes Teil nur einmal.</p>
        </section>
      </div>
    </main>
  );
}

export function Events({ owner, reducedMotion, onAdopt, onBack, onCard, onCollection, onInbox, onNewCards }: {
  /** The signed-in account (pieces it has seen are remembered on this device). */
  owner: string;
  reducedMotion: boolean; onAdopt: (c: CloudSave) => void; onBack: () => void; onCard: (cardId: string, editionId: string) => void; onCollection: () => void;
  onInbox: () => void;
  /** Cards just sent to the Postfach that this screen does not show itself (the App shows them). */
  onNewCards?: (cards: NewCard[]) => void;
}) {
  const [data, setData] = useState<EventView[] | null | 'offline'>(null);
  const [tab, setTab] = useState<'active' | 'archive'>('active');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetchEvents().then((r) => {
      if (!alive) return;
      if (r === 'offline') return setData('offline');
      if (r.cloud) onAdopt(r.cloud);
      noteEvents(owner, r.events);
      setData(r.events);
      // New pieces waiting (or a puzzle just completed): open that event so they can be put in place.
      const fresh = r.events.find((e) => e.phase === 'active' && unseenPieces(owner, e).length > 0)
        ?? r.events.find((e) => unseenPieces(owner, e).length > 0)
        ?? r.events.find((e) => stagesOf(e).some((st) => st.done && stageHave(st, e.gained).length > 0));
      if (fresh) setOpen(fresh.id);
      // Cards sent now without a stage completed on this visit (e.g. completed earlier): shown by the App.
      const shown = new Set(r.events.flatMap((e) => stagesOf(e).filter((st) => st.done && stageHave(st, e.gained).length > 0).map((st) => `${e.id}:${st.index}`)));
      const other = r.newCards.filter((c) => !shown.has(`${c.puzzleId}:${c.stage}`));
      if (other.length) onNewCards?.(other);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ev = Array.isArray(data) ? data.find((e) => e.id === open) : null;
  const collected = (id: string, stage: number) => setData((d) => (Array.isArray(d)
    ? d.map((e) => (e.id === id ? { ...e, sentStages: [...(e.sentStages ?? []), stage] } : e)) : d));
  if (ev) return <EventDetail key={ev.id} ev={ev} owner={owner} onCollected={(stage) => collected(ev.id, stage)} reducedMotion={reducedMotion} onBack={() => setOpen(null)} onCard={onCard} onCollection={onCollection} onInbox={onInbox} />;
  const list = Array.isArray(data) ? data.filter((e) => (tab === 'active' ? e.phase === 'active' : e.phase !== 'active')) : [];
  return (
    <main className="screen events">
      <Header title="Events" onBack={onBack} />
      <div className="segmented shop-tabs events-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'active'} className={`seg ${tab === 'active' ? 'active' : ''}`} onClick={() => setTab('active')}><GameIcon name="hourglass" /> Aktuell</button>
        <button type="button" role="tab" aria-selected={tab === 'archive'} className={`seg ${tab === 'archive' ? 'active' : ''}`} onClick={() => setTab('archive')}><GameIcon name="book" /> Archiv</button>
      </div>
      <div className="scroll">
        {data === null && <p className="muted center">Events werden geladen …</p>}
        {data === 'offline' && <p className="shop-note">Keine Verbindung – Events brauchen kurz Internet.</p>}
        {Array.isArray(data) && list.length === 0 && (
          <p className="shop-note">{tab === 'active' ? 'Gerade läuft kein Event. Schau bald wieder vorbei!' : 'Noch keine vergangenen Events.'}</p>
        )}
        <div className="event-list">{list.map((e) => <EventTile key={e.id} ev={e} owner={owner} onOpen={() => setOpen(e.id)} />)}</div>
      </div>
    </main>
  );
}

/** Cards of completed stages that just went into the Postfach (one after another): the card, and where it is. */
export function NewCardNotice({ cards, reducedMotion, onInbox, onClose }: { cards: NewCard[]; reducedMotion: boolean; onInbox: () => void; onClose: () => void }) {
  const [i, setI] = useState(0);
  const c = cards[i];
  if (!c) return null;
  const rarity = isCardId(c.cardId) ? getCard(c.cardId).rarity : 'rare';
  const last = i >= cards.length - 1;
  return (
    <div className={`unlock-overlay rarity-${rarity}`} role="dialog" aria-modal="true" aria-label="Puzzle-Karte fertig">
      <div className="unlock-stage" key={i}>
        <div className="unlock-rays" aria-hidden="true" />
        {!reducedMotion && <Burst x="50%" y="38%" colors={RARITY_COLORS[rarity]} count={34} spread={170} />}
        <div className="unlock-card"><Card id={c.cardId} size="lg" edition={c.editionId} /></div>
        <p className="unlock-title">Puzzle-Karte fertig!</p>
        <p className="unlock-name">{c.puzzleName} · Stufe {c.stage + 1}: {isCardId(c.cardId) ? getCard(c.cardId).name : ''} – {c.editionName}</p>
        <div className="unlock-actions">
          <p className="unlock-inbox"><GameIcon name="mail" /> Die Karte liegt in deinem Postfach – hol sie dort ab.</p>
          <button type="button" className="btn btn-primary" onClick={onInbox}><GameIcon name="mail" /> Zum Postfach</button>
          <button type="button" className="btn" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? 'Später' : 'Nächste Karte'}</button>
        </div>
      </div>
    </div>
  );
}
