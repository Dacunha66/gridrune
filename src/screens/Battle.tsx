import { sfx } from '../game/sound';
import { CSSProperties, Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { ClassGlyph, TerrainGlyph } from '../components/GlyphIcons';
import { Coin, coinLargeImg } from '../components/Coin';
import { Card } from '../components/Card';
import { CardFlight, FlightInfo } from '../components/CardFlight';
import { ConfirmButton } from '../components/ConfirmButton';
import { GameIcon } from '../components/GameIcon';
import { Burst } from '../components/Effects';
import {
  BOARD_SIZE, BattleState, boardHoles, boardRows, Breakdown, HandCard, Move, Outcome, Side, Values, applyMove, blickTargets, cardValue, cardsLeft, cellBreakdown, coinToss, cpuChoosesFirst,
  createBattle, isGameOver, other, outcome, rotateValues, score, totalMoves,
} from '../game/battle';
import { Arena, pickArena } from '../game/arenas';
import { CLASS_INFO, CLASS_TERRAIN, EFFECTS, TERRAIN_INFO, Terrain } from '../game/effects';
import { AbilityMedallion } from '../components/cardIcons';
import { activations } from '../game/activations';
import { getCard } from '../game/cards';
import { CardInspect } from '../components/CardInspect';
import { BoardArt } from '../components/DesignArt';
import { isSymbolTipOpen } from '../components/SymbolTips';
import { ACTIVE, layoutVars } from '../game/designs';
import { AiOptions, chooseCpuMove, chooseCpuRune } from '../game/ai';
import { Rng, createRng } from '../game/rng';
import { Pick } from '../game/runner';
import { AdventureTicket, adventureDuel, adventureRngs, simpleCpuDeck } from '../game/verify';
import type { GuideBubble } from '../game/tutorial';
import { Action, RuneDef, RuneUse, TwistDir, applyRune, basicRunes, echoCapturable, findRune, placedCount, runeChoices, runeOpen, runeProblem, runeRules, runeUsable } from '../game/runes';
import { RuneBadge } from '../components/RuneBadge';
import { CardClass } from '../game/effects';
import { CARD_STYLE_LABEL, cycleCardStyle, useCardStyle, useDevTools } from '../game/cardStyle';

interface Props {
  picks: Pick[];
  unlocked: string[];
  reducedMotion: boolean;
  /** `first` = who actually started (after the coin toss); `record` = start position and every move (campaign goals). */
  onEnd: (outcome: Outcome, score: { player: number; cpu: number }, first: Side, record: DuelRecord) => void;
  onQuit: () => void;
  /** League round: fixed opponent hand, rock cells, given or tossed start. Without it: adventure duel. */
  setup?: BattleSetup;
  /** Equipped runes (null = none). 'random' = a random basic rune for the computer. */
  runes?: { player: string | null; cpu: string | null | 'random' };
  /** Adventure checked by the server: arena, opponent, coin toss and the computer's moves follow from the seed. */
  ticket?: AdventureTicket;
  /** Online duel: the server's duel state (from this player's side), own actions go to the server. */
  online?: OnlineLink;
  /** Computer strength in the simple game (without setup). */
  ai?: AiOptions;
  /** Continue a fight where it stopped (raid after reloading): position, the start after the toss, moves so far. */
  resume?: { begin: BattleState; state: BattleState; moves: Action[]; ai: Rng; handOrigin: number[] };
  /** Called after every action with the fight so far (raid: kept on the device to continue after reloading). */
  onProgress?: (record: DuelRecord) => void;
  /** Tutorial: speech bubbles for the position; a bubble with a hand card and field allows only that move. */
  guide?: { bubble: (state: BattleState, seen: ReadonlySet<string>) => GuideBubble | null; onSkip: () => void };
}

export interface OnlineLink {
  state: BattleState;
  /** When the current move must be made (ISO time); a random card is played after that. */
  deadline: string | null;
  opponentName: string;
  /** Avatars shown next to the scores (online duels). */
  myAvatar?: string | null;
  opponentAvatar?: string | null;
  /** `before` = the duel just before this action (the server checks it is still current). */
  onAction: (action: Action, before: BattleState) => void;
}

export interface BattleSetup {
  cpuHand: HandCard[];
  /** null = coin toss with choice (round 1 and deciders). */
  first: Side | null;
  rocks: number[];
  /** Arena of this round (the same for both players). */
  arena: Arena;
  /** Shown above the board, e.g. "Runde 2 · Stand 1:0". */
  label: string;
  tossRng: Rng;
  /** Random source of the computer's moves (campaign missions checked by the server: from the ticket's seed). */
  rng?: Rng;
  finishLabel: string;
  /** Computer strength (campaign); default = the classic opponent. */
  ai?: AiOptions;
  /** Marker on discovery cards in the hand (default "Neutral"). */
  badgeText?: string;
  /** Runes of both sides for this duel. */
  runes?: { player: string | null; cpu: string | null };
  /** Nachziehen: the shuffle's random source (checked games: from the seed, so the server deals the same). */
  deal?: () => Rng;
  /** Keep both decks in the given order (tutorial: the server replays exactly this duel). */
  fixedOrder?: boolean;
}

/** A finished duel that can be replayed exactly: start position (after the toss) and all moves. */
export interface DuelRecord {
  start: BattleState;
  moves: Action[];
}

/** True while the card gets a terrain bonus – its element or a terrain effect (soft green glow on the card). */
function terrainBonus(cardId: string, info: Breakdown): boolean {
  const effect = getCard(cardId).effect;
  const terrainEffect = effect && EFFECTS[effect].terrain ? EFFECTS[effect].name : null;
  return info.parts.some((p) => p.kind === 'element' || (p.kind === 'aura' && p.source === terrainEffect));
}

/** Full effect text under the large preview (the card itself shows at most three lines). */
function previewText(cardId: string) {
  const def = getCard(cardId);
  const effect = def.effect ? EFFECTS[def.effect] : null;
  const cls = def.cls ? CLASS_INFO[def.cls].label : '';
  return effect ? <><b>{effect.name}:</b> {effect.text}</> : `${cls}${cls ? ' · ' : ''}kein Spezialeffekt`;
}

/** Centre of a board cell in % of the board (the board padding is small enough to ignore). */
function cellCenterOn(cell: number, rows: number): { x: number; y: number } {
  return { x: ((cell % BOARD_SIZE) + 0.5) * (100 / BOARD_SIZE), y: (Math.floor(cell / BOARD_SIZE) + 0.5) * (100 / rows) };
}

export function Battle({ picks, unlocked, reducedMotion, onEnd, onQuit, setup, runes, ticket, online, ai, resume, onProgress, guide }: Props) {
  // Computer strength: league/campaign setups bring their own; a checked adventure uses the ticket's level.
  const aiOptions: AiOptions | undefined = setup?.ai ?? (ticket ? { level: ticket.level ?? 'medium' } : ai);
  // Checked adventures use the seed's random sources (the server replays them); otherwise a fresh random source.
  const [seeded] = useState(() => {
    if (!ticket) return null;
    const rngs = adventureRngs(ticket.seed);
    return { rngs, ...adventureDuel(ticket, picks, rngs) };
  });
  const rng = useMemo(() => resume?.ai ?? seeded?.rngs.ai ?? setup?.rng ?? createRng(), [resume, seeded, setup]);
  // Adventure duels take a random active arena; league rounds bring their own.
  const arena = useMemo(() => seeded?.arena ?? setup?.arena ?? pickArena(rng), [seeded, setup, rng]);
  // Board picture and grid layout chosen in the board designer (only looks – the 16 cells stay the same).
  const [boardDesign] = useState(() => ACTIVE.board);
  const [initial] = useState<BattleState>(() => {
    if (online) return online.state;
    if (resume) return resume.state;
    if (seeded) return seeded.start;
    const r = setup?.runes ?? runes;
    const basic = basicRunes().map((x) => x.id);
    const cpuRune = r?.cpu === 'random' ? basic[Math.floor(rng() * basic.length)] : r?.cpu ?? null;
    return createBattle(
      picks.map((p) => ({ cardId: p.cardId, mod: p.mod })), setup?.cpuHand ?? simpleCpuDeck(rng, aiOptions?.level ?? 'medium', picks.map((p) => p.cardId)), setup?.first ?? 'player', setup?.rocks ?? [], arena.cells,
      { player: r?.player ?? null, cpu: cpuRune }, setup?.fixedOrder ? undefined : setup?.deal?.() ?? createRng(),
    );
  });
  const [state, setState] = useState<BattleState>(initial);
  // A placed card on its way to the board (shown large, then flown to its field); the new state applies when it lands.
  const [flight, setFlight] = useState<(FlightInfo & { next: BattleState; hand: number | null }) | null>(null);
  /** The move whose card arrived by flight (it lands softly instead of dropping from above). */
  const flownMove = useRef(-1);
  // Online: the server's state replaces the local one whenever it is ahead or different (opponent's move, time-out).
  const onlineKey = online ? `${online.state.moveCount}:${online.state.log.length}` : '';
  useEffect(() => {
    if (!online) return;
    if (`${state.moveCount}:${state.log.length}` === onlineKey) return;
    // The own move is still flying: the server's answer is the same state.
    if (flight) return;
    commit(online.state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlineKey, flight]);
  // Online: seconds left for the current move.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!online?.deadline) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [online?.deadline]);
  const secondsLeft = online?.deadline ? Math.max(0, Math.ceil((new Date(online.deadline).getTime() - now) / 1000)) : null;
  const record = useRef<DuelRecord>(resume ? { start: resume.begin, moves: [...resume.moves] } : { start: initial, moves: [] });
  /** Hand card shown large while it is held. */
  const [preview, setPreview] = useState<{ id: string; mod: number } | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** True after a long press, so the click that follows does not select the card. */
  const pressedLong = useRef(false);
  const longPress = (show: () => void) => {
    const end = () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
      pressTimer.current = null;
      setPreview(null);
    };
    return {
      onPointerDown: () => {
        pressedLong.current = false;
        if (pressTimer.current) clearTimeout(pressTimer.current);
        pressTimer.current = setTimeout(() => {
          pressedLong.current = true;
          // Holding a symbol shows its explanation instead of the large card.
          if (!isSymbolTipOpen()) show();
        }, 420);
      },
      onPointerUp: end,
      onPointerLeave: end,
      onPointerCancel: end,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    };
  };
  /** Board card whose details are open. */
  const [inspect, setInspect] = useState<number | null>(null);
  /** "Schwächender Blick" waiting for its target: chosen cell and possible targets. */
  const [targeting, setTargeting] = useState<{ cell: number; targets: number[] } | null>(null);
  /** Wirbelwind: card shown on the field, waiting for the orientation and the confirmation. */
  const [placing, setPlacing] = useState<{ hand: number; cell: number; rot: number; target?: number } | null>(null);
  /** Rune activation in progress: chosen cards, class (Fluch) and direction (Verdrehung). */
  const [runeMode, setRuneMode] = useState<{ cells: number[]; cls?: CardClass; dir?: TwistDir; capture?: number[] } | null>(null);
  /** Rune details sheet (own or the opponent's). */
  const [runeSheet, setRuneSheet] = useState<Side | null>(null);
  const [showLog, setShowLog] = useState(false);
  const terrainsUsed = useMemo(() => [...new Set(arena.cells)].filter((t): t is Exclude<Terrain, 'normal'> => t !== 'normal'), [arena]);
  const [phase, setPhase] = useState<'toss' | 'play'>(setup?.first || resume ? 'play' : 'toss');
  const [selected, setSelected] = useState<number | null>(null);
  const [banner, setBanner] = useState<string | null>(setup?.first ? (setup.first === 'player' ? 'Du beginnst!' : 'Der Gegner beginnt!') : null);
  /** Captured cells still showing their old colour until the flip animation starts. */
  const [pendingFlips, setPendingFlips] = useState<number[]>([]);
  const [showClashes, setShowClashes] = useState(false);
  const ended = useRef(false);
  const starter = useRef<Side>(resume?.begin.turn ?? setup?.first ?? 'player');
  const over = isGameOver(state);
  const sc = score(state);
  const discoveryIndexes = useMemo(() => new Set(picks.flatMap((p, i) => (p.kind === 'discovery' ? [i] : []))), [picks]);
  // Map current hand positions back to the original pick (to keep the "NEU" marker) – by card, since with
  // Nachziehen the hand is shuffled and fills up from the pile.
  const handOrigin = useMemo(() => {
    const used = new Set<number>();
    return state.hands.player.map((c, k) => {
      const i = picks.findIndex((p, j) => !used.has(j) && p.cardId === c.cardId && p.mod === c.mod);
      if (i < 0) return 100 + k;
      used.add(i);
      return i;
    });
  }, [state.hands.player, picks]);
  // Report the fight so far after every action (and after the coin toss).
  useEffect(() => {
    if (phase === 'play') onProgress?.(record.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, phase]);
  const animating = pendingFlips.length > 0 || !!flight;
  const fxTime = reducedMotion ? 0 : 1;
  // Tutorial: the current speech bubble (info bubbles wait for "Weiter"; the computer waits meanwhile).
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const bubble = guide && phase === 'play' && !animating ? guide.bubble(state, seen) : null;
  const guideBlocks = !!bubble?.info;
  // Admin test of the card designs: switch the look mid-duel (nothing in the game changes).
  const devTools = useDevTools();
  const cardStyle = useCardStyle();
  const [styleToast, setStyleToast] = useState<string | null>(null);
  useEffect(() => {
    if (!styleToast) return;
    const t = setTimeout(() => setStyleToast(null), 1400);
    return () => clearTimeout(t);
  }, [styleToast]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 1300);
    return () => clearTimeout(t);
  }, [banner]);

  // Quiet sounds: a card laid down, a rune used, cards taken (after the comparison).
  const soundRef = useRef({ moves: state.moveCount, runes: `${!!state.runes.player?.used}${!!state.runes.cpu?.used}` });
  useEffect(() => {
    const prev = soundRef.current;
    const runes = `${!!state.runes.player?.used}${!!state.runes.cpu?.used}`;
    soundRef.current = { moves: state.moveCount, runes };
    if (state.moveCount <= prev.moves) return;
    sfx(runes !== prev.runes ? 'rune' : 'place');
    if (state.lastFlips.length > 0) {
      const t = setTimeout(() => sfx('flip'), reducedMotion ? 60 : 420);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [state, reducedMotion]);

  // After every action: show the comparisons, then flip captured cards – a Kettenübernahme wave by wave.
  useEffect(() => {
    if (state.lastOrigin === null && state.lastEvents.length === 0) return;
    const chainCells = new Set(state.lastChain.map((c) => c.cell));
    setPendingFlips(state.lastFlips);
    setShowClashes(state.lastClashes.length > 0 || state.lastEvents.length > 0);
    const timers = [setTimeout(() => setPendingFlips((p) => p.filter((c) => chainCells.has(c))), 550 * fxTime)];
    const levels = [...new Set([...state.lastChain, ...(state.lastChainClashes ?? [])].map((c) => c.level))];
    for (const level of levels) {
      const cells = new Set(state.lastChain.filter((c) => c.level === level).map((c) => c.cell));
      timers.push(setTimeout(() => setPendingFlips((p) => p.filter((c) => !cells.has(c))), (550 + 380 * level) * fxTime));
    }
    if (state.lastRune) {
      const def = findRune(state.lastRune.id);
      if (def) setBanner(`${state.lastRune.side === 'player' ? 'Deine' : 'Gegner:'} ${def.glyph} ${def.name}`);
    }
    timers.push(setTimeout(() => setShowClashes(false), (1300 + 380 * levels.length) * fxTime + 300));
    return () => timers.forEach(clearTimeout);
  }, [state, fxTime]);

  /**
   * Applies a new state; a newly placed card first flies there: from the hand (own card) or from the opponent's side,
   * shown large for a moment. Without motion (or without a placement) the state applies at once.
   */
  function commit(next: BattleState, hand: number | null = null) {
    const cell = next.lastPlaced;
    const placedCard = cell !== null ? next.board[cell] : null;
    const toEl = cell !== null ? document.querySelectorAll<HTMLElement>('.board > .cell')[cell] : undefined;
    if (reducedMotion || cell === null || !placedCard || next.moveCount <= state.moveCount || !toEl) {
      setState(next);
      return;
    }
    const fromEl = hand !== null ? document.querySelectorAll<HTMLElement>('.hand .hand-slot')[hand] : null;
    const info = cellBreakdown(next.board, next.terrain, cell);
    setFlight({
      cardId: placedCard.cardId, mod: placedCard.mod, owner: placedCard.placedBy, values: [...info.values], base: [...info.base], rot: info.rot,
      from: fromEl?.getBoundingClientRect() ?? null, to: toEl.getBoundingClientRect(), next, hand,
    });
  }
  const land = useCallback(() => {
    setFlight((f) => {
      if (f) {
        flownMove.current = f.next.moveCount;
        setState(f.next);
      }
      return null;
    });
  }, []);

  // Computer turn.
  useEffect(() => {
    if (online || phase !== 'play' || over || state.turn !== 'cpu' || guideBlocks || flight) return;
    const delay = reducedMotion ? 450 : state.lastClashes.length > 0 || state.lastEvents.length > 0 ? 1250 : 800;
    const t = setTimeout(() => {
      // The computer may use its rune first (still its turn afterwards), then it places a card.
      const use = chooseCpuRune(state, rng, aiOptions);
      if (use) {
        record.current.moves.push(use);
        setState(applyRune(state, use));
        return;
      }
      const move = chooseCpuMove(state, rng, aiOptions);
      record.current.moves.push(move);
      commit(applyMove(state, move));
    }, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, over, rng, reducedMotion, phase, setup?.ai, guideBlocks, flight]);

  const start = useCallback((first: Side) => {
    starter.current = first;
    record.current = { start: { ...initial, turn: first }, moves: [] };
    setState((s) => ({ ...s, turn: first }));
    setPhase('play');
    setBanner(first === 'player' ? 'Du beginnst!' : 'Der Gegner beginnt!');
  }, [initial]);

  function play(handIndex: number, cell: number, target?: number, rot = 0) {
    const move: Move = { handIndex, cell, ...(target === undefined ? {} : { target }), ...(rot ? { rot } : {}) };
    record.current.moves.push(move);
    commit(applyMove(state, move), handIndex);
    online?.onAction(move, state);
    setSelected(null);
    setTargeting(null);
    setPlacing(null);
  }

  const myRune: RuneDef | null = state.runes.player ? findRune(state.runes.player.id) : null;
  const myRuneRules = myRune ? runeRules(myRune) : null;
  const runeChoice = myRune ? runeChoices(state, 'player', myRune) : null;
  const canUseRune = !!myRune && !state.runes.player!.used && phase === 'play' && !over && state.turn === 'player' && !animating && !placing
    && runeUsable(state, 'player', myRune);
  /** The rune use as chosen so far (complete or not). */
  const runeUse: RuneUse | null = runeMode && myRuneRules
    ? myRuneRules.effect === 'mulligan'
      ? { rune: true }
      : myRuneRules.effect === 'twist' || myRuneRules.effect === 'echo'
      ? { rune: true, cell: runeMode.cells[0], ...(runeMode.dir ? { dir: runeMode.dir } : {}), ...(runeMode.capture?.length ? { capture: runeMode.capture } : {}) }
      : { rune: true, cells: runeMode.cells, ...(runeMode.cls ? { cls: runeMode.cls } : {}) }
    : null;
  const runeReady = !!runeUse && runeProblem(state, runeUse) === null;
  /** Rune der Verdrehung: the board as it would look after the turn (preview on the chosen card). */
  const twistPreviewBoard = runeMode && myRuneRules?.effect === 'twist' && runeMode.dir && runeMode.cells.length === 1 && state.board[runeMode.cells[0]]
    ? state.board.map((c, k) => (k === runeMode.cells[0] && c ? { ...c, rot: (((c.rot ?? 0) + runeMode.dir!) % 4 + 4) % 4 } : c))
    : null;
  /** Nachhall: enemy cards that could be taken – the player picks when there are more than allowed. */
  const echoChoice = runeMode && myRuneRules?.effect === 'echo' && runeMode.cells.length === 1 ? echoCapturable(state, runeMode.cells[0], 'player') : [];
  const echoMustPick = !!myRuneRules && echoChoice.length > myRuneRules.maxTargets;
  const echoing = !!runeMode && myRuneRules?.effect === 'echo';
  /** Cards that can be chosen right now during a rune activation. */
  const runeSelectable = (i: number): boolean => {
    if (echoMustPick && echoChoice.includes(i)) return true;
    if (!runeMode || !myRuneRules || !runeChoice || !runeChoice.cells.includes(i)) return false;
    if (myRuneRules.effect === 'curse') return !!runeMode.cls && getCard(state.board[i]!.cardId).cls === runeMode.cls;
    return true;
  };

  function tapRuneCell(cell: number) {
    if (!runeMode || !myRuneRules) return;
    if (!runeSelectable(cell)) return;
    // Nachhall: after the own card, choose which enemy card is taken (only when more than allowed are possible).
    if (echoMustPick && echoChoice.includes(cell)) {
      const cur = runeMode.capture ?? [];
      const next = cur.includes(cell) ? cur.filter((c) => c !== cell) : myRuneRules.maxTargets === 1 ? [cell] : [...cur, cell].slice(0, myRuneRules.maxTargets);
      setRuneMode({ ...runeMode, capture: next });
      return;
    }
    const single = myRuneRules.effect === 'twist' || myRuneRules.effect === 'echo';
    if (single) setRuneMode({ ...runeMode, cells: runeMode.cells[0] === cell ? [] : [cell], capture: [] });
    else if (runeMode.cells.includes(cell)) setRuneMode({ ...runeMode, cells: runeMode.cells.filter((c) => c !== cell) });
    else if (runeMode.cells.length < myRuneRules.maxTargets) setRuneMode({ ...runeMode, cells: [...runeMode.cells, cell] });
  }

  function confirmRune() {
    if (!runeUse || !runeReady) return;
    record.current.moves.push(runeUse);
    // Online the own deck is face down here too: the server deals the new hand (Rune der Hand).
    if (!(online && myRuneRules?.effect === 'mulligan')) setState(applyRune(state, runeUse));
    online?.onAction(runeUse, state);
    setRuneMode(null);
  }

  function tapCell(cell: number) {
    if (runeMode) {
      tapRuneCell(cell);
      return;
    }
    if (placing) {
      // Tapping another free field moves the preview; tapping elsewhere does nothing (no accidental placement).
      if (!state.board[cell] && !state.rocks.includes(cell) && placing.target === undefined) setPlacing({ ...placing, cell });
      return;
    }
    if (targeting) {
      if (targeting.targets.includes(cell) && selected !== null) {
        if (getCard(state.hands.player[selected].cardId).effect === 'wirbelwind') setPlacing({ hand: selected, cell: targeting.cell, rot: 0, target: cell });
        else play(selected, targeting.cell, cell);
      } else setTargeting(null);
      return;
    }
    if (state.board[cell]) {
      setInspect(cell);
      return;
    }
    if (phase !== 'play' || over || animating || state.turn !== 'player' || selected === null) return;
    if (guideBlocks || (bubble?.cell !== undefined && cell !== bubble.cell)) return;
    // With several enemies next to the cell, "Schwächender Blick" asks for its target first.
    const targets = blickTargets(state.board, cell, state.hands.player[selected], 'player');
    if (targets.length > 1) setTargeting({ cell, targets });
    // Wirbelwind: first show the card on the field and let the player turn it.
    else if (getCard(state.hands.player[selected].cardId).effect === 'wirbelwind') setPlacing({ hand: selected, cell, rot: 0 });
    else play(selected, cell);
  }

  function finish() {
    if (ended.current) return;
    ended.current = true;
    onEnd(outcome(state), sc, starter.current, record.current);
  }

  const result = over && !animating ? outcome(state) : null;
  const resultSound = useRef(false);
  useEffect(() => {
    if (!result || resultSound.current) return;
    resultSound.current = true;
    sfx(result === 'win' ? 'win' : result === 'loss' ? 'lose' : 'draw');
  }, [result]);
  const winner: Side | null = result === 'win' ? 'player' : result === 'loss' ? 'cpu' : null;
  const selectedDef = selected !== null && state.hands.player[selected] ? getCard(state.hands.player[selected].cardId) : null;
  const selectedEffect = selectedDef?.effect ? EFFECTS[selectedDef.effect] : null;
  /** Terrain of the selected card's element, if this arena has it. */
  const selectedElement = selectedDef?.cls && CLASS_TERRAIN[selectedDef.cls] && state.terrain.includes(CLASS_TERRAIN[selectedDef.cls]!) ? CLASS_TERRAIN[selectedDef.cls]! : null;
  const hint = phase === 'toss'
    ? 'Ein Münzwurf entscheidet, wer wählen darf.'
    : runeMode && myRuneRules
      ? runeHint(myRuneRules, runeMode, echoMustPick, echoChoice.length)
      : placing
        ? '↻ Wirbelwind: Ausrichtung wählen, dann „Legen“'
        : over
      ? ''
      : targeting
        ? '👁 Ziel für −1 antippen · anderes Feld = zurück'
        : state.turn === 'cpu'
          ? guideBlocks ? '' : online ? `${online.opponentName} ist am Zug …` : 'Der Gegner überlegt …'
          : selected === null
            ? 'Karte wählen · Feldkarte antippen = Details'
            : selectedEffect
              ? <>{selectedEffect.cls && <ClassGlyph cls={selectedEffect.cls} />} {selectedEffect.name}: {selectedEffect.short}</>
              : selectedElement
                ? <><ClassGlyph cls={selectedDef!.cls!} /> {CLASS_INFO[selectedDef!.cls!].label}: auf <TerrainGlyph terrain={selectedElement} /> {TERRAIN_INFO[selectedElement].label} +1 auf alle Werte</>
                : bubble?.cell !== undefined ? 'Tippe auf das Feld mit „Hier hin“.' : 'Tippe auf ein freies Feld.';
  const rows = boardRows(state.board.length);
  const holes = boardHoles(state.board.length);
  const cellCenter = (cell: number) => cellCenterOn(cell, rows);
  const placedAt = state.lastOrigin !== null ? cellCenter(state.lastOrigin) : null;
  const activated = useMemo(() => activations(state), [state]);
  const enemyRune: RuneDef | null = state.runes.cpu ? findRune(state.runes.cpu.id) : null;
  const placingCard = placing ? state.hands.player[placing.hand] : null;
  const placingValues = placingCard
    ? rotateValues([cardValue(placingCard, 'top'), cardValue(placingCard, 'right'), cardValue(placingCard, 'bottom'), cardValue(placingCard, 'left')] as Values, placing!.rot)
    : null;

  return (
    <main className="screen battle">
      {/* One compact bar: give up, score, move counter, whose turn – leaves the height for board and hand. */}
      <header className="battle-top">
        <ConfirmButton label={<GameIcon name="close" />} ariaLabel="Duell abbrechen (keine Belohnung)" confirmLabel="Aufgeben?" onConfirm={onQuit} skipConfirm={over} />
        <div className="scorebar" aria-live="polite">
          <span key={`p${sc.player}`} className="score blue pop">{online?.myAvatar && <Avatar id={online.myAvatar} size={26} />}Du {sc.player}</span>
          <span className="moves" aria-label={`Zug ${Math.min(state.moveCount + 1, totalMoves(state))} von ${totalMoves(state)}, Gegner hat noch ${cardsLeft(state, 'cpu')} Karten`}>
            Zug {Math.min(state.moveCount + 1, totalMoves(state))}/{totalMoves(state)}
          </span>
          <span key={`c${sc.cpu}`} className="score red pop">{sc.cpu} Gegner{online?.opponentAvatar && <Avatar id={online.opponentAvatar} size={26} label={`Avatar von ${online.opponentName}`} />}</span>
        </div>
        {devTools && (
          <button type="button" className="btn btn-small style-btn" aria-label={`Kartendesign wechseln, jetzt ${CARD_STYLE_LABEL[cardStyle]}`} onClick={() => setStyleToast(CARD_STYLE_LABEL[cycleCardStyle()])}>🎨</button>
        )}
        <div className={`turn-pill ${phase === 'play' ? state.turn : ''}`}>
          {phase === 'toss' ? 'Münzwurf' : over ? 'Ende' : state.turn === 'player' ? 'Dein Zug' : 'Gegner'}
        </div>
      </header>

      {setup && <p className="round-label">{setup.label}</p>}
      {(terrainsUsed.length > 0 || myRune || enemyRune) && (
        <div className="duel-subbar">
          {myRune ? (
            <button type="button" className={`rune-chip mine ${state.runes.player!.used ? 'used' : canUseRune ? 'ready' : ''}`} onClick={() => setRuneSheet('player')}
              aria-label={`Deine Rune: ${myRune.name}, ${state.runes.player!.used ? 'verbraucht' : 'verfügbar'}`}>
              <RuneBadge rune={myRune} used={state.runes.player!.used} />
            </button>
          ) : <span className="rune-chip-space" />}
          <p className="arena-label">
            {terrainsUsed.length > 0 && <>{arena.name}: {terrainsUsed.map((t) => <span key={t} className={`terrain-chip terrain-${t}`}><TerrainGlyph terrain={t} /> {TERRAIN_INFO[t].label}</span>)}</>}
            {state.log.length > 0 && <button type="button" className="log-btn" onClick={() => setShowLog(true)} aria-label="Spielprotokoll"><GameIcon name="scroll" /></button>}
          </p>
          {enemyRune ? (
            <button type="button" className={`rune-chip theirs ${state.runes.cpu!.used ? 'used' : ''}`} onClick={() => setRuneSheet('cpu')}
              aria-label={`Rune des Gegners: ${enemyRune.name}, ${state.runes.cpu!.used ? 'verbraucht' : 'verfügbar'}`}>
              <RuneBadge rune={enemyRune} used={state.runes.cpu!.used} />
            </button>
          ) : <span className="rune-chip-space" />}
        </div>
      )}
      <div className="play-area">
        <div
          className={`board ${rows !== 4 ? `board-rows-${rows} shape-kristall` : ''} ${boardDesign ? 'has-art' : ''} ${boardDesign?.layout.cellBorders ? 'cell-borders' : ''} ${result ? `ended ${result}` : ''}`}
          style={boardDesign ? (layoutVars(boardDesign.layout) as CSSProperties) : undefined}
          role="grid"
          aria-label={rows === 4 ? "Spielfeld 4 mal 4" : "Kristall-Spielfeld mit 16 Feldern"}
        >
          <BoardArt design={boardDesign} />
          {state.board.map((cell, i) => {
            // A corner the Kristall shape does not have: keeps the grid, shows nothing.
            if (holes.includes(i)) return <div key={i} className="cell hole" aria-hidden="true" />;
            if (state.rocks.includes(i)) {
              return <div key={i} role="gridcell" className="cell rock" aria-label="Fels – hier kann niemand legen"><span className="rock-stone" aria-hidden="true" /></div>;
            }
            const pending = pendingFlips.includes(i);
            const owner = cell ? (pending ? other(cell.owner) : cell.owner) : null;
            const flipped = !pending && state.lastFlips.includes(i);
            const placed = state.lastPlaced === i;
            const canDrop = phase === 'play' && !cell && selected !== null && state.turn === 'player' && !over && !animating && !targeting;
            const terrain = state.terrain[i];
            // Rune der Verdrehung: the chosen card already shows its new orientation before it is confirmed.
            const twisting = !!cell && !!twistPreviewBoard && runeMode!.cells[0] === i;
            const info = cell ? cellBreakdown(twisting ? twistPreviewBoard! : state.board, state.terrain, i) : null;
            const isTarget = targeting?.targets.includes(i) || (runeMode && runeSelectable(i));
            const runePicked = runeMode?.cells.includes(i) || runeMode?.capture?.includes(i);
            // Nachhall: after the own card, the enemy cards it can take are marked (to choose, or taken anyway).
            const echoOwnChosen = echoing && runeMode!.cells.length === 1;
            const echoMark = !echoOwnChosen || !echoChoice.includes(i) ? null
              : echoMustPick ? (runeMode!.capture?.includes(i) ? 'chosen' : 'pick') : 'will';
            const ghost = placing && placing.cell === i && placingCard;
            // The selected card would get its element bonus here.
            const elementHere = canDrop && selectedDef?.cls && CLASS_TERRAIN[selectedDef.cls] === terrain;
            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                className={`cell terrain-${terrain} ${canDrop && !placing && !runeMode && (bubble?.cell === undefined || bubble.cell === i) ? 'droppable' : ''} ${elementHere && !placing ? 'element-here' : ''} ${isTarget && !echoMark ? (echoing && !echoOwnChosen ? 'targetable echo-own' : 'targetable') : ''} ${runePicked && !echoMark ? 'rune-picked' : ''} ${echoMark ? `echo-${echoMark}` : ''} ${echoOwnChosen && runeMode!.cells[0] === i ? 'echo-source' : ''} ${targeting?.cell === i || ghost ? 'pending' : ''} ${bubble?.cell === i && bubble.hand !== undefined && !cell ? `guide-target ${selected === bubble.hand ? 'guide-glow' : ''}` : ''}`}
                onClick={() => tapCell(i)}
                disabled={!cell && (over || phase !== 'play')}
                aria-label={cell ? undefined : `Feld ${Math.floor(i / 4) + 1}-${(i % 4) + 1} frei${terrain !== 'normal' ? `, ${TERRAIN_INFO[terrain].label}` : ''}`}
              >
                {echoMark && <span className="echo-badge" aria-hidden="true">{echoMark === 'pick' ? 'Antippen' : '⟲ wird übernommen'}</span>}
                {!cell && terrain !== 'normal' && !ghost && <span className="terrain-icon" aria-hidden="true"><TerrainGlyph terrain={terrain} /></span>}
                {/* Tutorial: the card that belongs here, shown faintly on its field, with "Hier hin". */}
                {!cell && !ghost && bubble?.cell === i && bubble.hand !== undefined && state.hands.player[bubble.hand] && (
                  <>
                    <Card id={state.hands.player[bubble.hand].cardId} mod={state.hands.player[bubble.hand].mod} size="sm" owner="player" className="guide-ghost" />
                    <span className="guide-here" aria-hidden="true">Hier hin</span>
                  </>
                )}
                {ghost && placingValues && (
                  <Card id={placingCard!.cardId} mod={placingCard!.mod} size="sm" owner="player" values={placingValues} base={placingValues} rot={placing!.rot} className="ghost-card" />
                )}
                {cell && owner && (
                  <Card
                    key={`${cell.cardId}-${owner}`}
                    id={cell.cardId}
                    mod={cell.mod}
                    values={info!.values}
                    base={info!.base}
                    rot={info!.rot}
                    shield={info!.barrier}
                    terrainGlow={terrainBonus(cell.cardId, info!)}
                    owner={owner}
                    size="sm"
                    className={[
                      flipped ? 'anim-flip' : placed ? `${flownMove.current === state.moveCount ? 'anim-land' : 'anim-drop'} ${activated.some((a) => a.effect === getCard(cell.cardId).effect) ? 'anim-drop-fx' : ''}` : '',
                      pending ? 'under-attack' : '',
                      twisting ? 'twist-preview' : '',
                      winner && owner === winner ? 'winner-glow' : '',
                    ].join(' ')}
                  />
                )}
                {cell && placed && !flipped && !reducedMotion && <span key={`land-${state.moveCount}`} className={`land-ring ${cell.placedBy}`} aria-hidden="true" />}
              </button>
            );
          })}

          {showClashes && placedAt && state.lastClashes.map((c) => {
            const t = cellCenter(c.cell);
            const x = `${(placedAt.x + t.x) / 2}%`;
            const y = `${(placedAt.y + t.y) / 2}%`;
            return (
              <div key={`${state.moveCount}-${c.cell}`}>
                <div className={`clash ${c.captured ? 'won' : 'held'}`} style={{ left: x, top: y }}>
                  {c.attack} {c.captured ? '>' : c.attack === c.defense ? '=' : '<'} {c.defense}
                </div>
                {c.captured && !reducedMotion && (
                  <Burst x={x} y={y} colors={state.board[c.cell]?.owner === 'player' ? ['#fff', '#9cc3ff', '#ffcc33'] : ['#fff', '#ffb0b0', '#ffcc33']} count={12} spread={34} />
                )}
              </div>
            );
          })}

          {showClashes && state.lastEvents.map((e, k) => {
            const p = cellCenter(e.cell);
            return (
              <Fragment key={`${state.moveCount}-fx-${k}`}>
                <div className={`fx-pop ${e.kind}`} style={{ left: `${p.x}%`, top: `${p.y - 12}%` }}>{e.text}</div>
                {/* Wurzelkraft: a green "+1" right at the value that grew. */}
                {e.dir && (
                  <div className={`fx-side fx-side-${e.dir}`} aria-hidden="true" style={{
                    left: `${p.x + (e.dir === 'right' ? 0.36 : e.dir === 'left' ? -0.36 : 0) * (100 / BOARD_SIZE)}%`,
                    top: `${p.y + (e.dir === 'bottom' ? 0.36 : e.dir === 'top' ? -0.36 : 0) * (100 / rows)}%`,
                  }}>+1</div>
                )}
              </Fragment>
            );
          })}

          {/* Kettenübernahme: every comparison of the chain, wave by wave – the captured card attacks with −1. */}
          {showClashes && (state.lastChainClashes ?? []).map((c, k) => {
            const a = cellCenter(c.from);
            const b = cellCenter(c.cell);
            return (
              <div key={`${state.moveCount}-cc-${k}`} className={`clash chain-clash ${c.captured ? 'won' : 'held'}`}
                style={{ left: `${(a.x + b.x) / 2}%`, top: `${(a.y + b.y) / 2}%`, animationDelay: `${(0.55 + 0.38 * (c.level - 1)) * fxTime}s` }}>
                {c.base}<span className="chain-pen">−1</span> {c.captured ? '>' : c.attack === c.defense ? '=' : '<'} {c.defense}
              </div>
            );
          })}

          {showClashes && state.lastChain.length > 0 && (
            <svg className="chain-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {state.lastChain.map((c, k) => {
                const a = cellCenter(c.from);
                const b = cellCenter(c.cell);
                return <line key={`${state.moveCount}-ch-${k}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ animationDelay: `${(0.55 + 0.38 * (c.level - 1)) * fxTime}s` }} />;
              })}
            </svg>
          )}

          {/* Effect title cards: which effect just worked, with its symbol and name (yours blue, the opponent's red). */}
          {showClashes && activated.length > 0 && (
            <div className="effect-callouts" aria-live="polite">
              {activated.map((a, k) => (
                <div key={`${state.moveCount}-${a.effect}-${a.by}`} className={`effect-callout ${a.by}`} style={{ animationDelay: `${(0.25 + 0.3 * k) * fxTime}s` }}>
                  <AbilityMedallion effect={a.effect} className="effect-callout-icon" />
                  <span className="effect-callout-text">
                    <b>{EFFECTS[a.effect].name}</b>
                    <small>{a.by === 'player' ? 'Dein Effekt' : 'Gegner'} · {a.detail}</small>
                  </span>
                </div>
              ))}
            </div>
          )}

          {phase === 'toss' && <CoinToss reducedMotion={reducedMotion} rng={setup?.tossRng ?? seeded?.rngs.toss ?? rng} onDecide={start} />}
          {bubble && guide && !over && (
            // Over the half of the board that is not needed right now (the field to use stays free).
            <div className={`guide-bubble ${bubble.info ? 'is-info' : ''} ${(bubble.cell ?? state.lastOrigin ?? 12) < 8 ? 'at-bottom' : 'at-top'}`} role="status" aria-live="polite">
              <b className="guide-title">{bubble.title}</b>
              <p>{bubble.text}</p>
              <div className="guide-actions">
                <button type="button" className="link-btn" onClick={guide.onSkip}>Tutorial überspringen</button>
                {bubble.info && <button type="button" className="btn btn-primary btn-small" onClick={() => setSeen((x) => new Set([...x, bubble.key]))}>Weiter</button>}
              </div>
            </div>
          )}
          {banner && <div className="board-banner">{banner}</div>}
          {result && (
            <div className={`board-banner end ${result}`}>
              <p><GameIcon name={result === 'win' ? 'crown' : result === 'draw' ? 'handshake' : 'skull'} /> {result === 'win' ? 'Sieg!' : result === 'draw' ? 'Unentschieden' : 'Niederlage'}</p>
              <button type="button" className="btn btn-primary" onClick={finish}>{setup?.finishLabel ?? 'Weiter zur Belohnung'}</button>
            </div>
          )}
        </div>

        {guide && !over && !bubble && (
          <p className="guide-skip"><button type="button" className="link-btn" onClick={guide.onSkip}>Tutorial überspringen</button></p>
        )}
        <p className="hint" aria-live="polite">
          {secondsLeft !== null && !over && <span className={`turn-timer ${secondsLeft <= 10 ? 'urgent' : ''}`}>{secondsLeft}s</span>} {hint}
        </p>
        {placing && (
          <div className="action-bar" role="group" aria-label="Wirbelwind: Ausrichtung">
            <button type="button" className="btn turn-btn" aria-label="Nach links drehen" onClick={() => setPlacing({ ...placing, rot: (placing.rot + 3) % 4 })}>↺</button>
            <button type="button" className="btn turn-btn" aria-label="Nach rechts drehen" onClick={() => setPlacing({ ...placing, rot: (placing.rot + 1) % 4 })}>↻</button>
            <button type="button" className="btn btn-primary" onClick={() => play(placing.hand, placing.cell, placing.target, placing.rot)}>✓ Legen</button>
            <button type="button" className="btn" onClick={() => { setPlacing(null); setTargeting(null); }}>✕</button>
          </div>
        )}
        {runeMode && myRuneRules && (
          <div className="action-bar" role="group" aria-label="Rune einsetzen">
            {myRuneRules.effect === 'curse' && !runeMode.cls && runeChoice!.classes.map((c) => (
              <button key={c} type="button" className="btn btn-small" onClick={() => setRuneMode({ cells: [], cls: c })}><ClassGlyph cls={c} /> {CLASS_INFO[c].label}</button>
            ))}
            {myRuneRules.effect === 'twist' && runeMode.cells.length === 1 && (
              <>
                <button type="button" className={`btn turn-btn ${runeMode.dir === -1 ? 'active' : ''}`} aria-label="Nach links drehen" onClick={() => setRuneMode({ ...runeMode, dir: -1 })}>↺</button>
                <button type="button" className={`btn turn-btn ${runeMode.dir === 1 ? 'active' : ''}`} aria-label="Nach rechts drehen" onClick={() => setRuneMode({ ...runeMode, dir: 1 })}>↻</button>
                <button type="button" className={`btn turn-btn turn-180 ${runeMode.dir === 2 ? 'active' : ''}`} aria-label="Um 180 Grad drehen" onClick={() => setRuneMode({ ...runeMode, dir: 2 })}>180°</button>
              </>
            )}
            <button type="button" className="btn btn-primary" disabled={!runeReady} onClick={confirmRune}>✓ Einsetzen</button>
            <button type="button" className="btn" onClick={() => setRuneMode(null)}>✕</button>
          </div>
        )}

        {/* Hand: fanned out like a hand of cards – all cards visible at once; tap = select (it rises), hold = large preview. */}
        <div className={`hand fan ${state.piles ? 'has-pile' : ''}`} aria-label="Deine Hand" style={{ '--n': state.hands.player.length } as CSSProperties}>
          {state.hands.player.map(({ cardId: id, mod }, i) => {
            const t = i - (state.hands.player.length - 1) / 2;
            return (
            <div key={handOrigin[i]} className={`hand-slot ${flight?.hand === i ? 'flying' : ''} ${selected === i ? 'sel' : ''} ${bubble?.hand !== undefined ? (bubble.hand === i ? (selected !== i ? 'guide-glow guide-pick' : 'guide-picked') : 'guide-other') : ''} ${state.lastDraw === 'player' && (i === state.hands.player.length - 1 || state.lastRune?.side === 'player') && !reducedMotion ? 'drawn' : ''}`} style={{ '--t': t, '--t2': t * t, zIndex: selected === i ? 30 : i + 1 } as CSSProperties}
              {...longPress(() => setPreview({ id, mod }))}>
              {bubble?.hand === i && selected !== i && <span className="guide-arrow" aria-hidden="true">Diese Karte<b>▼</b></span>}
              <Card
                id={id}
                mod={mod}
                size="sm"
                badge={discoveryIndexes.has(handOrigin[i]) ? 'discovery' : null}
                badgeText={setup ? setup.badgeText ?? 'Neutral' : unlocked.includes(id) ? '★' : 'NEU'}
                selected={selected === i}
                onClick={() => {
                  if (pressedLong.current) return;
                  if (phase !== 'play' || state.turn !== 'player' || over || runeMode) return;
                  if (guideBlocks || (bubble?.hand !== undefined && i !== bubble.hand)) return;
                  setTargeting(null);
                  setPlacing(null);
                  setSelected(selected === i ? null : i);
                }}
              />
            </div>
            );
          })}
          {/* Nachziehen: the face-down pile – only how many cards are still to come. */}
          {state.piles && (
            <div className={`draw-pile ${state.piles.player.length === 0 ? 'empty' : ''}`} aria-label={`Nachziehstapel: noch ${state.piles.player.length} Karten`}>
              <span className="draw-pile-back" aria-hidden="true">ᚱ</span>
              <b>{state.piles.player.length}</b>
            </div>
          )}
        </div>
      </div>
      {flight && <CardFlight key={flight.next.moveCount} flight={flight} onDone={land} />}
      {preview && (
        <div className="card-preview" aria-live="polite">
          <Card id={preview.id} mod={preview.mod} size="lg" detail />
          <p className="preview-text">{previewText(preview.id)}</p>
        </div>
      )}
      {styleToast && <div className="style-toast" role="status">🎨 {styleToast}</div>}
      {runeSheet && (runeSheet === 'player' ? myRune : enemyRune) && (
        <RuneSheet
          rune={(runeSheet === 'player' ? myRune : enemyRune)!}
          mine={runeSheet === 'player'}
          used={!!state.runes[runeSheet]?.used}
          canUse={runeSheet === 'player' && canUseRune}
          reason={runeSheet === 'player' && !canUseRune ? runeBlockedText(state, phase, over, runeChoice, myRune) : ''}
          onUse={() => {
            setRuneSheet(null);
            setSelected(null);
            setTargeting(null);
            setRuneMode({ cells: [] });
          }}
          onClose={() => setRuneSheet(null)}
        />
      )}
      {showLog && (
        <div className="inspect-backdrop" role="dialog" aria-modal="true" aria-label="Spielprotokoll" onClick={() => setShowLog(false)}>
          <div className="inspect log-sheet" onClick={(e) => e.stopPropagation()}>
            <h2><GameIcon name="scroll" /> Spielprotokoll</h2>
            <ol className="duel-log">
              {state.log.map((l, k) => <li key={k} className={l.side}><b>{l.side === 'player' ? 'Du' : 'Gegner'}:</b> {l.kind === 'rune' ? 'ᚱ ' : ''}{l.text}</li>)}
            </ol>
            <button type="button" className="btn btn-primary btn-wide" onClick={() => setShowLog(false)}>Schließen</button>
          </div>
        </div>
      )}
      {inspect !== null && state.board[inspect] && (
        <CardInspect board={state.board} terrain={state.terrain} cell={inspect} onClose={() => setInspect(null)} />
      )}
    </main>
  );
}

function CoinToss({ reducedMotion, rng, onDecide }: { reducedMotion: boolean; rng: () => number; onDecide: (first: Side) => void }) {
  const [stage, setStage] = useState<'ready' | 'spinning' | 'result'>('ready');
  const [winner, setWinner] = useState<Side | null>(null);

  function toss() {
    const w = coinToss(rng);
    setWinner(w);
    setStage('spinning');
    setTimeout(() => setStage('result'), reducedMotion ? 150 : 1700);
  }

  // The computer decides on its own after a short pause.
  useEffect(() => {
    if (stage !== 'result' || winner !== 'cpu') return;
    const t = setTimeout(() => onDecide(cpuChoosesFirst()), reducedMotion ? 900 : 2000);
    return () => clearTimeout(t);
  }, [stage, winner, onDecide, reducedMotion]);

  return (
    <div className="toss" role="dialog" aria-label="Münzwurf">
      <div className={`coin-wrap ${stage === 'spinning' ? 'tossing' : ''}`}>
        <div className={`coin ${stage === 'ready' ? 'idle' : `flip-${winner}`}`}>
          <div className="coin-face front" style={{ backgroundImage: `url(${coinLargeImg})` }}><span>DU</span></div>
          <div className="coin-face back" style={{ backgroundImage: `url(${coinLargeImg})` }}><span>GEGNER</span></div>
        </div>
      </div>
      {stage === 'ready' && (
        <>
          <p className="toss-title">Wer beginnt?</p>
          <button type="button" className="btn btn-primary" onClick={toss}><Coin /> Münze werfen</button>
        </>
      )}
      {stage === 'spinning' && <p className="toss-title">…</p>}
      {stage === 'result' && winner === 'player' && (
        <>
          <p className="toss-title">Du gewinnst den Münzwurf!</p>
          <div className="toss-actions">
            <button type="button" className="btn btn-primary" onClick={() => onDecide('player')}>Ich beginne</button>
            <button type="button" className="btn" onClick={() => onDecide('cpu')}>Gegner beginnt</button>
          </div>
        </>
      )}
      {stage === 'result' && winner === 'cpu' && (
        <p className="toss-title">Der Gegner gewinnt den Münzwurf<br /><small>und lässt dich beginnen.</small></p>
      )}
    </div>
  );
}

function runeHint(r: RuneDef, mode: { cells: number[]; cls?: CardClass; dir?: TwistDir; capture?: number[] }, mustPick = false, echoCount = 0): string {
  switch (r.effect) {
    case 'twist':
      return mode.cells.length === 0 ? 'ᚱ Eigene Karte zum Drehen antippen' : mode.dir ? 'ᚱ ✓ bestätigt die Drehung' : 'ᚱ Richtung: ↺ links, ↻ rechts oder 180°';
    case 'echo':
      if (mode.cells.length === 0) return 'ᚱ Eigene Karte antippen, die erneut angreift (gold markiert)';
      if (mustPick && !(mode.capture?.length)) return r.maxTargets === 1 ? 'ᚱ Mehrere Ziele möglich: rot markierte Gegnerkarte antippen' : `ᚱ Bis zu ${r.maxTargets} rot markierte Gegnerkarten antippen`;
      if (mustPick) return 'ᚱ ✓ übernimmt die gewählte Karte · andere rote Karte antippen zum Wechseln';
      if (echoCount === 0) return 'ᚱ Diese Karte übernimmt nichts – andere eigene Karte antippen';
      return `ᚱ ✓ übernimmt ${echoCount === 1 ? 'die markierte Karte' : `die ${echoCount} markierten Karten`} · keine Kette`;
    case 'empower':
      return `ᚱ Eigene Karten antippen (${mode.cells.length}/${r.maxTargets}), dann ✓`;
    case 'curse':
      return !mode.cls ? 'ᚱ Gegnerische Klasse wählen' : `ᚱ Gegnerkarten antippen (${mode.cells.length}/${r.maxTargets}), dann ✓`;
    case 'mulligan':
      return 'ᚱ ✓ mischt deine Handkarten ins Deck und zieht neu';
  }
}

function runeBlockedText(state: BattleState, phase: string, over: boolean, choice: { cells: number[] } | null, rune: RuneDef | null): string {
  if (state.runes.player?.used) return 'Bereits eingesetzt – in diesem Duell nicht mehr verfügbar.';
  if (over) return 'Das Duell ist vorbei.';
  if (phase !== 'play' || state.turn !== 'player') return 'Einsetzbar in deinem Zug, bevor du eine Karte legst.';
  if (rune && !runeOpen(state, rune)) return `Einsetzbar ab der Spielmitte: ${placedCount(state)}/${runeRules(rune).minPlaced} Karten auf dem Spielfeld.`;
  if (rune && runeRules(rune).effect === 'mulligan') return (state.piles?.player.length ?? 0) === 0 ? 'Dein Deck ist leer – es gibt nichts neu zu ziehen.' : '';
  if (!choice || choice.cells.length === 0) return 'Gerade gibt es kein gültiges Ziel auf dem Spielfeld.';
  return '';
}

function RuneSheet({ rune, mine, used, canUse, reason, onUse, onClose }: {
  rune: RuneDef; mine: boolean; used: boolean; canUse: boolean; reason: string; onUse: () => void; onClose: () => void;
}) {
  return (
    <div className="inspect-backdrop" role="dialog" aria-modal="true" aria-label={rune.name} onClick={onClose}>
      <div className="inspect rune-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rune-sheet-head">
          <RuneBadge rune={rune} used={used} className="big" />
          <div>
            <p className="muted small">{mine ? 'Deine Rune' : 'Rune des Gegners'} · {used ? 'verbraucht' : 'verfügbar'}</p>
            <h2>{rune.name}</h2>
          </div>
        </div>
        <p>{rune.description}</p>
        <p className="muted small">Einmal pro Duell, im eigenen Zug vor dem Legen einer Karte. Der Zug wird dadurch nicht verbraucht.</p>
        {mine && !used && (canUse
          ? <button type="button" className="btn btn-primary btn-wide" onClick={onUse}>ᚱ Aktivieren – Ziel wählen</button>
          : <p className="small">{reason}</p>)}
        <button type="button" className="btn btn-wide" onClick={onClose}>Schließen</button>
      </div>
    </div>
  );
}
