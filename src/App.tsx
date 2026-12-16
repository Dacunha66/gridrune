import { audio, sfx } from './game/sound';
import { isMusicOn, setMusicWanted } from './game/music';
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { lazyScreen, preloadScreens, screenModule } from './lazyScreen';
import { RaidInfo, RaidMe, raidOverview } from './game/raidApi';
import { Outcome } from './game/battle';
import { Reward, applyReward, computeReward } from './game/rewards';
import type { AiLevel } from './game/ai';
import { Pick } from './game/runner';
import { SaveData, loadSave, writeSave } from './game/storage';
import { Menu, MenuTab, MenuTabBar, MenuTop, TabBarItem } from './screens/Menu';
import type { RaidConfig } from './game/raid';
import { getSkin } from './game/skins';
import { skinStyle } from './components/skinStyle';
import { CARDS, getCard, setCardCatalog } from './game/cards';
import { CardRecord, buildCatalog, repairDeck } from './game/catalog';
import { getDb, isAdmin, loadArenas, loadAvatars, loadCampaign, loadCardRecords, loadDesignState, loadDesigns, loadGameSettings, loadRunes, loadShopLooks, loadStoneConfig, loadForgeConfig } from './game/cardStore';
import { freeCoinsAt, setStoneConfig } from './game/stones';
import { unreadChat } from './game/chatSeen';
import { setForgeConfig } from './game/forge';
import { inboxList, openCount } from './game/inboxApi';
import { UpdateNotice } from './components/UpdateNotice';
import { TUTORIAL_REWARD_TEXT, pendingTutorialLog, setPendingTutorialLog, setTutorialState, tutorialState } from './game/tutorial';
import type { LoginView } from './game/loginCalendar';
import { PRIVACY_DOC, parsePrivacy, setPrivacyInfo } from './game/privacy';
import { LADDER_DOC, parseLadderConfig, setLadderConfig } from './game/ladder';
import { NIGHTMARE_DOC, parseNightmare, setNightmareConfig } from './game/nightmare';
import { Header } from './screens/Header';
import { equipEdition, setEditions, setPuzzles } from './game/puzzles';
import { EventView, NewCard, fetchEvents, loadEditions, loadPuzzles } from './game/puzzleApi';
import { setEquippedEditions, setEquippedFrame } from './game/editionArt';
import { Events, NewCardNotice } from './screens/Events';
import { noteEvents, unseenPieces } from './game/eventSeen';
import { setPackLooks } from './game/shop';
import { ACTIVE, Design, DesignState, setActiveDesigns } from './game/designs';
import { PageArt } from './components/DesignArt';
import { setArenas } from './game/arenas';
import { GameSettings, SETTINGS, released, setGameSettings } from './game/settings';
import { GameMode, RUNES, RuneDef, availableRunes, setRunes } from './game/runes';
// The admin area (card management, editors) is loaded only when the admin opens it – players never download it.
const Admin = lazy(() => import('./screens/Admin').then((m) => ({ default: m.Admin })));
import { runeUnlocked } from './game/campaignProgress';
import { setDevTools } from './game/cardStyle';
import { SymbolTips } from './components/SymbolTips';
import { CAMPAIGN, CampaignContent, mergeContent, setCampaign } from './game/campaign';
import { CampaignProgress, loadProgress, writeProgress } from './game/campaignProgress';
import { AccountState, isGuest, watchAccount } from './game/account';
import { AccountPage, CloudGate, NewPassword, Welcome } from './screens/Account';
import { useCloudSync } from './game/useCloudSync';
import { questOverview } from './game/questApi';
import { QuestItem, claimable, questDay, rewardText } from './game/quests';
import { NextStep } from './screens/Menu';
import { nextMission } from './game/campaignProgress';
import {
  claimCampaignRewards, finishAdventureRemote, finishLeagueRemote, finishMissionRemote, finishTowerRemote, loginStatusRemote, tutorialFinishRemote, readPending, startAdventure, writePending,
} from './game/adventureApi';
import { grantedText } from './game/campaignRewards';
import { AdventureLog, AdventureTicket, handPicks } from './game/verify';
import { DEFAULT_AVATAR, setAvatars } from './game/avatars';
import type { DuelRecord } from './screens/Battle';

// Screens that the menu does not need are loaded on demand (faster start) and fetched quietly after the start.
const raidModule = screenModule(() => import('./screens/Raid'));
const Raid = lazyScreen(raidModule, (m) => m.Raid);
const RaidTestFight = lazyScreen(raidModule, (m) => m.RaidTestFight);
const Online = lazyScreen(screenModule(() => import('./screens/Online')), (m) => m.Online);
const DraftPractice = lazyScreen(screenModule(() => import('./screens/Draft')), (m) => m.DraftPractice);
const Collection = lazyScreen(screenModule(() => import('./screens/Collection')), (m) => m.Collection);
const DeckEditor = lazyScreen(screenModule(() => import('./screens/DeckEditor')), (m) => m.DeckEditor);
const Rules = lazyScreen(screenModule(() => import('./screens/Rules')), (m) => m.Rules);
const Runner = lazyScreen(screenModule(() => import('./screens/Runner')), (m) => m.Runner);
const Battle = lazyScreen(screenModule(() => import('./screens/Battle')), (m) => m.Battle);
const Result = lazyScreen(screenModule(() => import('./screens/Result')), (m) => m.Result);
const Shop = lazyScreen(screenModule(() => import('./screens/Shop')), (m) => m.Shop);
const Forge = lazyScreen(screenModule(() => import('./screens/Forge')), (m) => m.Forge);
const Community = lazyScreen(screenModule(() => import('./screens/Community')), (m) => m.Community);
const Privacy = lazyScreen(screenModule(() => import('./screens/Privacy')), (m) => m.Privacy);
const Inbox = lazyScreen(screenModule(() => import('./screens/Inbox')), (m) => m.Inbox);
const tutorialModule = screenModule(() => import('./screens/Tutorial'));
const Tutorial = lazyScreen(tutorialModule, (m) => m.Tutorial);
const TutorialOffer = lazyScreen(tutorialModule, (m) => m.TutorialOffer);
const League = lazyScreen(screenModule(() => import('./screens/League')), (m) => m.League);
const Campaign = lazyScreen(screenModule(() => import('./screens/Campaign')), (m) => m.Campaign);
const Tower = lazyScreen(screenModule(() => import('./screens/Tower')), (m) => m.Tower);
const Quests = lazyScreen(screenModule(() => import('./screens/Quests')), (m) => m.Quests);
const LoginCalendar = lazyScreen(screenModule(() => import('./components/LoginCalendar')), (m) => m.LoginCalendar);
const Avatars = lazyScreen(screenModule(() => import('./screens/Avatars')), (m) => m.Avatars);

export type Screen =
  | { name: 'menu' | 'tutorial' | 'rules' | 'shop' | 'admin' | 'league' | 'account' | 'draft' | 'draftPractice' | 'avatars' | 'events' | 'forge' | 'community' | 'privacy' | 'inbox' }
  /** focus = open this card's details right away. */
  | { name: 'collection'; focus?: string }
  /** Einfaches Spiel gegen Spieler: random = look for a random opponent right away. */
  | { name: 'online'; random?: boolean }
  /** tab = open on this tab (the account page opens the avatars under "Erfolge"). */
  | { name: 'quests'; tab?: 'daily' | 'weekly' | 'achievements' }
  /** back = where "Zurück" leads (e.g. the tower, after "Deck ändern"); default the menu. */
  | { name: 'deck'; back?: Screen; tab?: 'cards' | 'rune' }
  /** Weltboss-Raid; deck = open the deck view right away (back from the deck editor). */
  | { name: 'raid'; deck?: boolean }
  /** Turm der Prüfungen; test = admin test mode (drafts, every floor open, nothing stored); floorId = open this floor. */
  | { name: 'tower'; test?: boolean; floorId?: string }
  /** preview = admin test (drafts visible, nothing saved); missionId = start this mission directly. */
  | { name: 'campaign'; preview?: boolean; missionId?: string }
  /** Admin: raid test fight with the raid as it is in the editor (nothing stored). */
  | { name: 'raidTest'; config: RaidConfig; phase: number }
  | { name: 'runner'; runId: number; deck: string[]; level: AiLevel; ticket?: AdventureTicket }
  | { name: 'battle'; picks: Pick[]; level: AiLevel; ticket?: AdventureTicket; run?: AdventureLog['run']; battleId?: number }
  | { name: 'result'; outcome: Outcome; reward: Reward; level: AiLevel; score: { player: number; cpu: number }; status?: 'checking' | 'paid' | 'pending' | 'rejected' };

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const [saveOk, setSaveOk] = useState(true);
  const reducedMotion = save.settings.reducedMotion || prefersReducedMotion();
  // The card editions the player uses are shown on every own card (collection, deck, own duel cards).
  setEquippedEditions(save.editions.equipped);
  setEquippedFrame(save.forge.frame);

  // Guests save in the browser; a signed-in player's save goes to the account (see useCloudSync below).
  const accountModeRef = useRef(false);
  useEffect(() => {
    if (!accountModeRef.current) setSaveOk(writeSave(save));
  }, [save]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', reducedMotion);
  }, [reducedMotion]);

  // Fetch the screens that load on demand quietly once the game runs (instant later, kept for offline use).
  useEffect(() => { preloadScreens(); }, []);

  // A very soft click on buttons (the board's fields have their own sounds). Nothing when sound is off.
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const b = (e.target as Element | null)?.closest?.('button, [role="tab"], .toggle');
      if (b && !b.closest('.cell') && !(b as HTMLButtonElement).disabled) sfx('tap');
      // Phones and tablets only allow audio after a tap: wake it up here so the menu music can start.
      if (isMusicOn()) audio();
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);

  // Mystic background music only on the start screen and in the menu (never during a duel).
  useEffect(() => {
    setMusicWanted(screen.name === 'menu');
  }, [screen.name]);

  // Accounts (web version only). Signing in or out reloads the page, so admin rights and content start fresh.
  const [account, setAccount] = useState<AccountState | null>(null);
  const [guest, setGuestState] = useState(isGuest);
  useEffect(() => {
    let firstUser: string | null | undefined;
    return watchAccount((s) => {
      const user = s.kind === 'signedIn' || s.kind === 'recovery' ? s.account.id : null;
      if (firstUser === undefined) firstUser = user;
      else if (user !== firstUser && s.kind !== 'recovery') {
        window.location.reload();
        return;
      }
      setAccount(s);
    });
  }, []);

  // Card database: load the managed cards once, apply them outside of runs and duels.
  const [admin, setAdmin] = useState(false);
  const [, setCatalogVersion] = useState(0);
  const pendingRecords = useRef<CardRecord[] | null>(null);
  const screenRef = useRef(screen.name);
  screenRef.current = screen.name;

  // New features (runes, Wirbelwind/Kettenübernahme) are only for whom they are released (admin test or everyone).
  const viewerIsAdmin = useRef(false);
  const lastRecords = useRef<CardRecord[] | null>(null);
  const [features, setFeatures] = useState(SETTINGS.features);
  const applyRecords = useCallback((records: CardRecord[]) => {
    lastRecords.current = records;
    if (screenRef.current === 'runner' || screenRef.current === 'battle' || screenRef.current === 'league' || screenRef.current === 'campaign' || screenRef.current === 'tower' || screenRef.current === 'online' || screenRef.current === 'draft' || screenRef.current === 'draftPractice') {
      pendingRecords.current = records;
      return;
    }
    pendingRecords.current = null;
    const catalog = buildCatalog(records, released(SETTINGS.features.abilities, viewerIsAdmin.current));
    setCardCatalog(catalog.active, catalog.known);
    setSave((s) => {
      const fixed = repairDeck(s.deck, s.unlocked, CARDS);
      return fixed.deck === s.deck && fixed.unlocked === s.unlocked ? s : { ...s, ...fixed };
    });
    setCatalogVersion((v) => v + 1);
  }, []);

  // Campaign content (built-in world plus the admin's saved worlds, missions, opponents) and this device's progress.
  const [campaign, setCampaignState] = useState<CampaignContent>(() => mergeContent({}));
  const applyCampaign = useCallback((content: CampaignContent) => {
    setCampaign(content);
    setCampaignState(content);
  }, []);
  const [campaignProgress, setCampaignProgress] = useState<CampaignProgress>(() => loadProgress());
  useEffect(() => {
    if (!accountModeRef.current) writeProgress(campaignProgress);
  }, [campaignProgress]);
  const cloud = useCloudSync({ account, save, setSave, progress: campaignProgress, setProgress: setCampaignProgress });
  // Erfolge: how many rewards are ready (badge on the menu button), looked up when the menu opens.
  const [questsReady, setQuestsReady] = useState(0);
  // Marks on the bottom bar: free coins ready in the shop, new chat messages under Community.
  const [chatNew, setChatNew] = useState(0);
  const [freeTick, setFreeTick] = useState(0);
  /** The signed-in player's avatar (from the server, with the titles). */
  const [myAvatar, setMyAvatar] = useState<string | null>(null);
  /** Open tab of the main menu (kept while Shop or Erfolge is open). */
  const [menuTab, setMenuTab] = useState<MenuTab>('start');
  const [questDaily, setQuestDaily] = useState<QuestItem | null>(null);
  /** Puzzle-Events for the start screen (the running one with the most to do), looked up when the menu opens. */
  const [eventCard, setEventCard] = useState<EventView | null>(null);
  /** Home screen: the Weltboss-Raid that is running or about to start (null = none). */
  const [raidCard, setRaidCard] = useState<{ raid: RaidInfo; me: RaidMe | null } | null>(null);
  // Tutorial: offered once to new players (no game yet, never finished or skipped); a guest's finished tutorial is sent
  // after signing in (the reward goes into the Postfach).
  const [tutorialOffer, setTutorialOffer] = useState(() => tutorialState() === null);
  useEffect(() => {
    if (screen.name !== 'menu' || !cloud.uid || cloud.phase !== 'ready') return;
    const log = pendingTutorialLog();
    if (!log) return;
    let alive = true;
    tutorialFinishRemote(log).then((r) => {
      if (r === 'offline') return;
      setPendingTutorialLog(null);
      if (alive && r === 'paid') inboxList().then((l) => { if (alive && l) setInboxCount(openCount(l)); });
    });
    return () => {
      alive = false;
    };
  }, [screen.name, cloud.uid, cloud.phase]);
  // Login-Kalender: looked up when the menu opens; opens by itself once a day while today's field waits.
  const [loginCal, setLoginCal] = useState<LoginView | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  useEffect(() => {
    if (screen.name !== 'menu' || !cloud.uid || cloud.phase !== 'ready') return;
    let alive = true;
    loginStatusRemote().then((v) => {
      if (!alive || !v) return;
      setLoginCal(v);
      if (!v.canClaim) return;
      const key = `gridrune/login-shown/${cloud.uid}`;
      try {
        if (localStorage.getItem(key) === questDay()) return;
        localStorage.setItem(key, questDay());
      } catch {
        // Without storage it simply opens every time the menu is shown.
      }
      setLoginOpen(true);
    });
    return () => {
      alive = false;
    };
  }, [screen.name, cloud.uid, cloud.phase]);
  // Puzzle-Events: cards of completed stages just sent to the Postfach (shown once with an animation).
  const [newCards, setNewCards] = useState<NewCard[]>([]);
  // Postfach: how many items wait (number on the envelope), looked up when the menu opens.
  const [inboxCount, setInboxCount] = useState(0);
  useEffect(() => {
    if (screen.name !== 'menu' || !cloud.uid || cloud.phase !== 'ready') return;
    let alive = true;
    inboxList().then((l) => {
      if (alive && l) setInboxCount(openCount(l));
    });
    return () => {
      alive = false;
    };
  }, [screen.name, cloud.uid, cloud.phase]);
  // Community: new chat messages – looked up when a screen with the bottom bar opens and every 45 seconds there.
  useEffect(() => {
    if (!['menu', 'shop', 'quests'].includes(screen.name) || !cloud.uid || cloud.phase !== 'ready') return;
    const uid = cloud.uid;
    let alive = true;
    const look = () => void unreadChat(uid).then((u) => alive && u && setChatNew(u.total));
    look();
    const t = window.setInterval(look, 45_000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [screen.name, cloud.uid, cloud.phase]);
  // Shop: the dot appears by itself when the free coins become ready.
  const freeAt = freeCoinsAt(save);
  const shopReady = freeAt === null;
  useEffect(() => {
    if (!freeAt) return;
    const t = window.setTimeout(() => setFreeTick((n) => n + 1), Math.min(2 ** 31 - 1, Math.max(1000, freeAt.getTime() - Date.now() + 500)));
    return () => window.clearTimeout(t);
  }, [freeAt?.getTime(), freeTick]);
  useEffect(() => {
    if (screen.name !== 'menu' || !cloud.uid || cloud.phase !== 'ready') return;
    let alive = true;
    raidOverview().then((r) => {
      if (!alive || r === 'offline') return;
      const raid = r.raid && ['active', 'upcoming', 'paused'].includes(r.raid.status) ? r.raid : null;
      setRaidCard(raid ? { raid, me: r.me ?? null } : null);
      if (r.inboxed) inboxList().then((l) => { if (alive && l) setInboxCount(openCount(l)); });
    });
    fetchEvents().then((r) => {
      if (!alive || r === 'offline') return;
      if (r.cloud) cloud.adoptServer(r.cloud);
      if (cloud.uid) noteEvents(cloud.uid, r.events);
      const active = r.events.filter((e) => e.phase === 'active');
      const fresh = cloud.uid ? active.find((e) => unseenPieces(cloud.uid!, e).length > 0) : undefined;
      setEventCard(fresh ?? active.find((e) => !e.completedAt) ?? active[0] ?? null);
      // A puzzle card was finished (its fragments came in the background): show it and where it is.
      if (r.newCards.length) {
        setNewCards((c) => [...c, ...r.newCards]);
        inboxList().then((l) => { if (alive && l) setInboxCount(openCount(l)); });
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen.name, cloud.uid, cloud.phase]);
  useEffect(() => {
    if (screen.name !== 'menu' || !cloud.uid || cloud.phase !== 'ready') return;
    let alive = true;
    questOverview().then((r) => {
      if (alive && r !== 'offline') {
        setQuestsReady(claimable(r.board).length);
        setMyAvatar(r.titles.avatar ?? DEFAULT_AVATAR);
        setQuestDaily(r.board.daily.find((i) => !i.done) ?? null);
      }
    });
    return () => {
      alive = false;
    };
  }, [screen.name, cloud.uid, cloud.phase]);

  accountModeRef.current = cloud.accountMode;

  // Published designs (board picture, page background). A running duel keeps the board it started with.
  const [pageDesign, setPageDesign] = useState<Design | null>(null);
  const applyDesigns = useCallback((designs: Design[], state: DesignState) => {
    const byId = new Map(designs.map((d) => [d.id, d]));
    setActiveDesigns(state.board ? byId.get(state.board) ?? null : null, state.page ? byId.get(state.page) ?? null : null);
    setPageDesign(ACTIVE.page);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const db = await getDb();
      const [records, settings, arenas, designs, designState, savedCampaign, savedRunes, shopLooks, savedAvatars, stoneCfg, savedEditions, forgeCfg, savedPuzzles] = await Promise.all([
        loadCardRecords(db), loadGameSettings(db), loadArenas(db), loadDesigns(db), loadDesignState(db), loadCampaign(db), loadRunes(db),
        loadShopLooks(db), loadAvatars(db), loadStoneConfig(db), loadEditions(db), loadForgeConfig(db), loadPuzzles(db),
      ]);
      if (alive && forgeCfg) setForgeConfig(forgeCfg);
      // Datenschutz: the operator's details entered by the admin.
      db?.collection('settings').doc(PRIVACY_DOC).get().then((d) => { if (alive && d.exists) setPrivacyInfo(parsePrivacy(d.data())); }).catch(() => undefined);
      // Albtraum: deck strength, thinking and coins set by the admin (also for games without an account).
      db?.collection('settings').doc(NIGHTMARE_DOC).get().then((d) => { if (alive && d.exists) setNightmareConfig(parseNightmare(d.data())); }).catch(() => undefined);
      db?.collection('settings').doc(LADDER_DOC).get().then((d) => { if (alive && d.exists) setLadderConfig(parseLadderConfig(d.data())); }).catch(() => undefined);
      // Events: the forge offers editions of events that have ended.
      if (alive && savedPuzzles) setPuzzles(savedPuzzles);
      if (alive && stoneCfg) setStoneConfig(stoneCfg);
      if (alive && savedAvatars) setAvatars(savedAvatars);
      if (alive && savedEditions) setEditions(savedEditions);
      if (alive && shopLooks) setPackLooks(shopLooks);
      if (alive && savedCampaign) applyCampaign(mergeContent(savedCampaign));
      if (alive && savedRunes) setRunes(savedRunes);
      if (alive && designs && designState) applyDesigns(designs, designState);
      if (alive && settings) {
        setGameSettings(settings);
        setFeatures(settings.features);
      }
      // Arenas are picked when a duel starts, so they can be applied right away.
      if (alive && arenas) setArenas(arenas);
      if (alive && records && records.length > 0) applyRecords(records);
      const ok = await isAdmin();
      if (alive) {
        setAdmin(ok);
        setDevTools(ok);
        viewerIsAdmin.current = ok;
        // Admins may see features released for testing: rebuild the card catalog with them.
        if (ok && lastRecords.current && lastRecords.current.length > 0) applyRecords(lastRecords.current);
      }
    })();
    return () => {
      alive = false;
    };
  }, [applyRecords, applyDesigns, applyCampaign]);

  // Only cards that are in play right now (the database may have changed since the deck was built).
  // Runes are unlocked in the campaign (missions or stars); admins can also set a rune to "für alle".
  const runesOn = released(features.runes, admin);
  const ownedRunes = [...new Set([...save.runes.owned, ...RUNES.filter((r) => runeUnlocked(r, campaignProgress, campaign)).map((r) => r.id)])];
  /** Rune the player takes into a duel of this mode (null = none or not allowed there). */
  // A player who owns runes always plays with one (the chosen one, else the first owned); without runes, none.
  const ownedActiveRunes = RUNES.filter((r) => r.status === 'active' && (r.unlock.kind === 'start' || ownedRunes.includes(r.id)));
  const equippedRune = !runesOn ? null
    : ownedActiveRunes.some((r) => r.id === save.runes.equipped) ? save.runes.equipped : ownedActiveRunes[0]?.id ?? null;
  const duelRune = (mode: GameMode): string | null => {
    if (!equippedRune) return null;
    return availableRunes(mode, ownedRunes).some((r) => r.id === equippedRune) ? equippedRune : null;
  };
  const runeLockText = (r: RuneDef) => {
    if (r.unlock.kind === 'mission') {
      const missionId = r.unlock.missionId;
      return `Kampagne: Mission „${campaign.missions.find((m) => m.id === missionId)?.name ?? missionId}“ gewinnen`;
    }
    return r.unlock.kind === 'stars' ? `Kampagne: ${r.unlock.n} ★ sammeln` : '';
  };

  // Signed in: the server hands out the run (seed) and checks the result; guests play as before.
  const starting = useRef(false);
  const startRun = async (level: AiLevel) => {
    const deck = repairDeck(save.deck, save.unlocked, CARDS).deck;
    // No run any more: the duel starts right away with the whole deck (5 on the hand, the rest drawn).
    if (!cloud.accountMode) return setScreen({ name: 'battle', picks: handPicks(deck), level, battleId: Date.now() });
    if (cloud.phase !== 'ready' || starting.current) return;
    starting.current = true;
    const r = await startAdventure(deck, duelRune('adventure'), level);
    starting.current = false;
    if (r.kind === 'ticket') return setScreen({ name: 'battle', picks: handPicks(r.ticket.deck), level: r.ticket.level ?? level, ticket: r.ticket, battleId: Date.now() });
    setScreen({ name: 'menu' });
    cloud.notify(r.kind === 'offline'
      ? 'Keine Verbindung – zum Starten eines Spiels mit deinem Konto brauchst du kurz Internet.'
      : `Das Spiel konnte nicht gestartet werden (${r.error === 'deck' ? 'Deck ungültig – bitte im Deck-Editor prüfen' : r.error}).`);
  };
  /** "Spielen" submenu open: stays open while playing, so the game returns there. */
  const [playMenu, setPlayMenu] = useState(false);
  const toMenu = useCallback(() => {
    setScreen({ name: 'menu' });
    const pending = pendingRecords.current;
    if (pending) setTimeout(() => applyRecords(pending), 0);
  }, [applyRecords]);
  /** Puzzle pieces of the start screen's event won but not put in place yet (read on every render: the Events screen marks them). */
  const eventNewPieces = eventCard && cloud.uid ? unseenPieces(cloud.uid, eventCard) : [];
  const eventNew = eventNewPieces.length;
  /** Shared top line of the bottom-bar areas (Shop and Erfolge use it too). */
  const menuTop = (
    <MenuTop coins={save.coins} stones={account?.kind === 'signedIn' ? save.stones : null} account={account?.kind === 'signedIn' ? account.account.name : account?.kind === 'signedOut' ? 'guest' : null}
      avatar={account?.kind === 'signedIn' ? myAvatar : null}
      inbox={cloud.uid ? inboxCount : null} onInbox={() => setScreen({ name: 'inbox' })}
      onAccount={() => (account?.kind === 'signedIn' ? setScreen({ name: 'account' }) : setGuestState(false))} />
  );
  /** The menu's bottom bar under Shop and Erfolge (same tabs as in the menu). */
  const tabBar = (active: TabBarItem) => (
    <MenuTabBar active={active} questsReady={questsReady} shopReady={shopReady} chatNew={chatNew} eventNew={eventNew} showQuests={!!account} onTab={(t) => {
      if (t === 'shop') return setScreen({ name: 'shop' });
      if (t === 'quests') return setScreen({ name: 'quests' });
      if (t === 'community') return setScreen({ name: 'community' });
      setMenuTab(t);
      setPlayMenu(false);
      toMenu();
    }} />
  );

  const finishBattle = async (level: AiLevel, outcome: Outcome, score: { player: number; cpu: number }, ticket?: AdventureTicket, run?: AdventureLog['run'], record?: DuelRecord) => {
    const reward = computeReward(outcome, level);
    if (!ticket || !record || !cloud.uid) {
      setSave((prev) => applyReward(prev, outcome, reward));
      setScreen({ name: 'result', outcome, reward, level, score });
      return;
    }
    // Checked adventure: show the result at once, the server confirms and pays out.
    setScreen({ name: 'result', outcome, reward, level, score, status: 'checking' });
    const log: AdventureLog = { ...(run ? { run } : {}), duel: { first: record.start.turn, moves: record.moves } };
    const r = await finishAdventureRemote(ticket.id, log);
    const update = (patch: Partial<Extract<Screen, { name: 'result' }>>) => setScreen((s) => (s.name === 'result' ? { ...s, ...patch } : s));
    if (r.kind === 'paid') {
      cloud.adoptServer(r.cloud);
      update({ outcome: r.outcome, reward: r.reward, score: { player: r.score.player, cpu: r.score.cpu }, status: 'paid' });
    } else if (r.kind === 'offline') {
      writePending(cloud.uid, [...readPending(cloud.uid), { ticketId: ticket.id, log, at: new Date().toISOString() }]);
      update({ status: 'pending' });
    } else {
      if (r.cloud) cloud.adoptServer(r.cloud);
      update({ status: 'rejected' });
    }
  };

  // Results that could not be sent yet: try again when the account is ready and every minute.
  const claimed = useRef(new Set<string>());
  useEffect(() => {
    if (!cloud.uid || cloud.phase !== 'ready') return;
    const uid = cloud.uid;
    let busy = false;
    const flush = async () => {
      if (busy) return;
      busy = true;
      try {
        for (const p of readPending(uid)) {
          // The text is built after the entry is gone: a problem in the text must not keep the result in the queue.
          let message: (() => string) | null = null;
          if (p.kind === 'league') {
            const r = await finishLeagueRemote(p.ticketId, p.log);
            if (r.kind === 'offline') break;
            if (r.cloud) cloud.adoptServer(r.cloud);
            if (r.kind === 'paid' && r.won) message = () => `Rangliste nachträglich gewertet: ${r.reward.newCard ? `neue Karte „${getCard(r.reward.newCard).name}“` : `🪙 ${r.reward.coins}`}.`;
          } else if (p.kind === 'tower') {
            const r = await finishTowerRemote(p.ticketId, p.log);
            if (r.kind === 'offline') break;
            if (r.cloud) cloud.adoptServer(r.cloud);
            if (r.kind === 'paid' && r.won) message = () => `Turm-Kampf nachträglich gewertet${r.granted.length ? ` – ${grantedText(r.granted)}` : ''}.`;
          } else if (p.kind === 'mission') {
            const r = await finishMissionRemote(p.ticketId, p.log);
            if (r.kind === 'offline') break;
            if (r.cloud) cloud.adoptServer(r.cloud);
            if (r.kind === 'paid') message = () => `Kampagnen-Duell nachträglich gewertet${r.granted.length ? ` – ${grantedText(r.granted)}` : ''}.`;
          } else {
            const r = await finishAdventureRemote(p.ticketId, p.log);
            if (r.kind === 'offline') break;
            if (r.cloud) cloud.adoptServer(r.cloud);
            if (r.kind === 'paid') message = () => `Nachträglich gutgeschrieben: 🪙 ${r.reward.coins}${r.reward.newCard ? ' und eine neue Karte' : ''}.`;
          }
          // Read the list again: a result finished offline while this one was being sent must not be dropped.
          writePending(uid, readPending(uid).filter((x) => x.ticketId !== p.ticketId));
          if (message) {
            try {
              cloud.notify(message());
            } catch {
              cloud.notify('Ein Ergebnis wurde nachträglich gewertet.');
            }
          }
        }
      } finally {
        // Never stay blocked: the next attempt follows in a minute.
        busy = false;
      }
      // Campaign rewards earned before they were paid out (once per account; the server knows what is paid).
      if (!claimed.current.has(uid)) {
        const c = await claimCampaignRewards();
        if (c !== 'offline') claimed.current.add(uid);
        if (c && c !== 'offline') {
          cloud.adoptServer(c.cloud);
          cloud.notify(`Kampagnen-Belohnungen gutgeschrieben: ${grantedText(c.granted)}.`);
        }
      }
    };
    flush();
    const t = setInterval(flush, 60000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.uid, cloud.phase]);

  // Home screen: what the player can do next – first game, the next campaign mission, rewards ready, today's quest.
  // The tutorial offer appears on the start screen for players who have not played yet.
  const showTutorialOffer = tutorialOffer && screen.name === 'menu' && save.stats.wins + save.stats.draws + save.stats.losses === 0
    && account?.kind !== 'recovery' && !(account?.kind === 'signedOut' && !guest) && !(cloud.accountMode && cloud.phase !== 'ready');
  const nextSteps: NextStep[] = [];
  {
    const next = nextMission(CAMPAIGN, campaignProgress);
    const firstTime = save.stats.wins + save.stats.draws + save.stats.losses === 0;
    if (tutorialState() !== 'done') nextSteps.push({ icon: 'book', title: 'Tutorial', sub: `Lerne das Spiel Schritt für Schritt – ${TUTORIAL_REWARD_TEXT}`, onClick: () => setScreen({ name: 'tutorial' }) });
    if (loginCal?.canClaim && cloud.uid) nextSteps.push({ icon: 'gift', title: `Login-Bonus: Tag ${loginCal.index + 1}`, sub: 'Login-Kalender – jetzt abholen', onClick: () => setLoginOpen(true) });
    if (firstTime && tutorialState() === 'done') nextSteps.push({ icon: 'run', title: 'Dein erstes Spiel', sub: 'Einfaches Spiel auf „Leicht“ – lerne die Regeln kennen', onClick: () => void startRun('easy') });
    if (next) nextSteps.push({ icon: 'map', title: next.number === 1 && next.world.order <= 1 ? 'Kampagne beginnen' : 'Kampagne fortsetzen', sub: `${next.world.name} · ${next.mission.name}`, onClick: () => setScreen({ name: 'campaign' }) });
    if (questsReady > 0) nextSteps.push({ icon: 'gift', title: questsReady === 1 ? '1 Belohnung bereit' : `${questsReady} Belohnungen bereit`, sub: 'Erfolge – jetzt abholen', onClick: () => setScreen({ name: 'quests' }) });
    if (questDaily) nextSteps.push({ icon: 'hourglass', title: questDaily.text, sub: `Tagesquest · ${rewardText(questDaily.reward)}`, progress: questDaily.progress / questDaily.target, onClick: () => setScreen({ name: 'quests' }) });
    if (account?.kind === 'signedOut') nextSteps.push({ icon: 'user', title: 'Konto erstellen', sub: 'Für Erfolge, Duelle gegen Spieler und Speichern auf allen Geräten', onClick: () => setGuestState(false) });
  }

  return (
    <>
    <PageArt design={pageDesign} />
    <UpdateNotice />
    <SymbolTips />
    <div className={`app ${screen.name === 'admin' ? 'app-wide' : ''} ${pageDesign ? 'has-page-art' : ''}`} style={skinStyle(getSkin(save.skins.card).colors)}>
      {newCards.length > 0 && (screen.name === 'menu' || screen.name === 'events') && (
        <NewCardNotice cards={newCards} reducedMotion={reducedMotion}
          onInbox={() => { setNewCards([]); setScreen({ name: 'inbox' }); }} onClose={() => setNewCards([])} />
      )}
      {showTutorialOffer && !newCards.length && (
        <Suspense fallback={null}>
          <TutorialOffer onStart={() => { setTutorialOffer(false); setScreen({ name: 'tutorial' }); }}
            onSkip={() => { setTutorialState('skipped'); setTutorialOffer(false); }} />
        </Suspense>
      )}
      {loginOpen && loginCal && screen.name === 'menu' && !showTutorialOffer && (
        <Suspense fallback={null}>
          <LoginCalendar view={loginCal} onView={setLoginCal} onClose={() => setLoginOpen(false)} onAdopt={cloud.adoptServer} reducedMotion={reducedMotion} cardSkin={save.skins.card} />
        </Suspense>
      )}
      {account?.kind === 'recovery' && <NewPassword onDone={() => setAccount({ kind: 'signedIn', account: account.account })} />}
      {account?.kind === 'signedOut' && !guest && screen.name === 'menu' && <Welcome onGuest={() => setGuestState(true)} />}
      {screen.name === 'account' && account?.kind === 'signedIn' && (
        <AccountPage account={account.account} onBack={toMenu} onRenamed={(name) => setAccount({ kind: 'signedIn', account: { ...account.account, name } })}
          avatar={myAvatar} onAvatar={() => setScreen({ name: 'avatars' })} />
      )}
      {cloud.accountMode && cloud.phase !== 'ready' && account?.kind !== 'recovery' && (
        <CloudGate phase={cloud.phase} notice={cloud.notice} browserSave={loadSave()} onChoose={cloud.choose} onRetry={cloud.retry} />
      )}
      {screen.name === 'menu' && account?.kind !== 'recovery' && !(account?.kind === 'signedOut' && !guest) && !(cloud.accountMode && cloud.phase !== 'ready') && (
        <Menu
          sync={cloud.accountMode ? cloud.sync : null}
          notice={cloud.notice}
          onNotice={cloud.clearNotice}
          account={account?.kind === 'signedIn' ? account.account.name : account?.kind === 'signedOut' ? 'guest' : null}
          onAccount={() => {
            if (account?.kind === 'signedIn') setScreen({ name: 'account' });
            else setGuestState(false);
          }}
          save={save}
          saveOk={saveOk}
          isAdmin={admin}
          onPlay={startRun}
          playOpen={playMenu}
          onPlayOpen={setPlayMenu}
          onOnline={cloud.uid && cloud.phase === 'ready' ? (start) => setScreen({ name: 'online', random: start === 'random' }) : undefined}
          onDraft={() => setScreen({ name: cloud.uid && cloud.phase === 'ready' ? 'draft' : 'draftPractice' })}
          onRaid={cloud.uid && cloud.phase === 'ready' ? () => setScreen({ name: 'raid' }) : undefined}
          onTower={() => setScreen({ name: 'tower' })}
          onQuests={account ? () => setScreen({ name: 'quests' }) : undefined}
          questsReady={questsReady}
          shopReady={shopReady}
          chatNew={chatNew}
          avatar={account?.kind === 'signedIn' ? myAvatar : null}
          tab={menuTab}
          onTab={setMenuTab}
          onAvatars={account?.kind === 'signedIn' && cloud.uid ? () => setScreen({ name: 'avatars' }) : undefined}
          nextSteps={nextSteps}
          eventCard={eventCard}
          eventNewPieces={eventNewPieces}
          raidCard={raidCard}
          onEvents={cloud.uid && cloud.phase === 'ready' ? () => setScreen({ name: 'events' }) : undefined}
          onCommunity={() => setScreen({ name: 'community' })}
          inbox={cloud.uid ? inboxCount : null} onInbox={() => setScreen({ name: 'inbox' })}
          onNavigate={(name) => setScreen(name === 'campaign' ? { name } : name === 'collection' ? { name } : name === 'deck' ? { name } : { name })}
          runes={runesOn}
          equippedRune={equippedRune}
          onToggleReducedMotion={() =>
            setSave((s) => ({ ...s, settings: { ...s.settings, reducedMotion: !s.settings.reducedMotion } }))
          }
        />
      )}
      {/* Screens loaded on demand (see lazyScreen.ts); usually already fetched in the background. */}
      <Suspense fallback={<main className="screen"><p className="muted center">Lädt …</p></main>}>
      {screen.name === 'collection' && (
        <Collection save={save} onBack={toMenu} focus={screen.focus ?? null}
          onEdition={(cardId, editionId) => setSave((s) => equipEdition(s, cardId, editionId))} />
      )}
      {screen.name === 'forge' && (
        <main className="screen">
          <Header title="Runenschmiede" onBack={toMenu} />
          <Forge save={save} onChange={setSave} server={cloud.accountMode ? { adopt: cloud.adoptServer } : null}
            onCard={(cardId) => setScreen({ name: 'collection', focus: cardId })} />
        </main>
      )}
      {screen.name === 'events' && cloud.uid && (
        <Events owner={cloud.uid} reducedMotion={reducedMotion} onAdopt={cloud.adoptServer} onBack={toMenu}
          onCard={(cardId) => setScreen({ name: 'collection', focus: cardId })} onCollection={() => setScreen({ name: 'collection' })}
          onInbox={() => setScreen({ name: 'inbox' })} onNewCards={(c) => setNewCards((x) => [...x, ...c])} />
      )}
      {screen.name === 'deck' && (
        <DeckEditor save={save} onSave={(deck) => setSave((s) => ({ ...s, deck }))} onBack={screen.back ? () => setScreen(screen.back!) : toMenu} initialTab={screen.tab}
          runes={runesOn ? {
            owned: ownedRunes, equipped: equippedRune, lockText: runeLockText,
            onEquip: (id) => setSave((s) => ({ ...s, runes: { ...s.runes, equipped: id } })),
          } : null} />
      )}
      {screen.name === 'rules' && <Rules onBack={toMenu} runes={runesOn} />}
      {screen.name === 'privacy' && <Privacy onBack={toMenu} />}
      {screen.name === 'inbox' && cloud.uid && (
        <Inbox onBack={toMenu} onAdopt={cloud.adoptServer} onCount={setInboxCount} reducedMotion={reducedMotion} cardSkin={save.skins.card} />
      )}
      {screen.name === 'shop' && (
        <div className="tabbed-screen">
          <Shop save={save} onChange={setSave} onBack={toMenu} server={cloud.accountMode ? { adopt: cloud.adoptServer } : null} top={menuTop}
            player={cloud.accountMode ? cloud.uid : null} admin={admin} onAccount={() => { setGuestState(false); toMenu(); }} />
          {tabBar('shop')}
        </div>
      )}
      {screen.name === 'community' && !cloud.uid && (
        <div className="tabbed-screen">
          <main className="screen community">
            {menuTop}
            <h2 className="menu-sub-title tab-title">Community</h2>
            <p className="shop-note">Clans und Chat gibt es mit einem kostenlosen Konto – so wissen die anderen Spieler, mit wem sie schreiben.</p>
            {account?.kind === 'signedOut' && <button type="button" className="btn btn-primary btn-wide" onClick={() => { setGuestState(false); toMenu(); }}>Anmelden oder Konto erstellen</button>}
          </main>
          {tabBar('community')}
        </div>
      )}
      {screen.name === 'community' && cloud.uid && (
        <div className="tabbed-screen">
          <Community uid={cloud.uid} coins={save.coins} top={menuTop} onAdopt={cloud.adoptServer} onPrivacy={() => setScreen({ name: 'privacy' })} />
          {tabBar('community')}
        </div>
      )}
      {screen.name === 'avatars' && <Avatars onAvatar={setMyAvatar} onBack={toMenu} />}
      {screen.name === 'online' && cloud.uid && (
        <Online
          uid={cloud.uid}
          deck={repairDeck(save.deck, save.unlocked, CARDS).deck}
          rune={duelRune('league')}
          reducedMotion={reducedMotion}
          autoQueue={screen.random}
          onFinished={cloud.retry}
          onExit={toMenu}
        />
      )}
      {screen.name === 'draft' && cloud.uid && (
        <Online
          uid={cloud.uid}
          mode="draft"
          skin={getSkin(save.skins.runner).colors}
          onPractice={() => setScreen({ name: 'draftPractice' })}
          deck={[]}
          rune={duelRune('league')}
          reducedMotion={reducedMotion}
          onFinished={cloud.retry}
          onExit={toMenu}
        />
      )}
      {screen.name === 'quests' && (
        <div className="tabbed-screen">
          <Quests signedIn={!!cloud.uid && cloud.phase === 'ready'} reducedMotion={reducedMotion}
            onAccount={account?.kind === 'signedOut' ? () => { setGuestState(false); toMenu(); } : undefined}
            onAdopt={cloud.adoptServer} onBack={toMenu} initialTab={screen.tab} top={menuTop} />
          {tabBar('quests')}
        </div>
      )}
      {screen.name === 'raid' && cloud.uid && (
        <Raid unlocked={save.unlocked} deck={repairDeck(save.deck, save.unlocked, CARDS).deck} rune={duelRune('raid')} reducedMotion={reducedMotion}
          onSaveChanged={cloud.retry} onExit={toMenu} onInbox={() => setScreen({ name: 'inbox' })}
          startOnDeck={screen.deck} onDeck={(tab) => setScreen({ name: 'deck', tab, back: { name: 'raid', deck: true } })} />
      )}
      {screen.name === 'raidTest' && (
        <RaidTestFight config={screen.config} phase={screen.phase} unlocked={save.unlocked} deck={repairDeck(save.deck, save.unlocked, CARDS).deck}
          rune={duelRune('raid')} reducedMotion={reducedMotion} onExit={() => setScreen({ name: 'admin' })} />
      )}
      {screen.name === 'draftPractice' && (
        <DraftPractice reducedMotion={reducedMotion} skin={getSkin(save.skins.runner).colors} rune={duelRune('league')}
          onExit={() => setScreen({ name: cloud.uid && cloud.phase === 'ready' ? 'draft' : 'menu' })} />
      )}
      {screen.name === 'league' && (
        <League
          save={save}
          reducedMotion={reducedMotion}
          skin={getSkin(save.skins.runner).colors}
          runes={runesOn ? { player: duelRune('league'), equipped: equippedRune } : null}
          onSaveDeck={(leagueDeck) => setSave((s) => ({ ...s, leagueDeck }))}
          account={cloud.uid && cloud.phase === 'ready' ? { uid: cloud.uid, adopt: cloud.adoptServer } : null}
          online={cloud.uid && cloud.phase === 'ready' ? { onFinished: cloud.retry } : null}
          onExit={toMenu}
        />
      )}
      {screen.name === 'admin' && (
        <Suspense fallback={<main className="screen"><p className="muted center">Kartenverwaltung lädt …</p></main>}>
        <Admin
          onCatalogChange={applyRecords}
          onSettingsChange={(s: GameSettings) => {
            setGameSettings(s);
            setFeatures(s.features);
            if (lastRecords.current) pendingRecords.current = lastRecords.current;
          }}
          onDesignsChange={applyDesigns}
          onCampaignChange={applyCampaign}
          onTestCampaign={(missionId) => setScreen({ name: 'campaign', preview: true, missionId })}
          onTestTower={(floorId) => setScreen({ name: 'tower', test: true, floorId })}
          onTestRaid={(config, phase) => setScreen({ name: 'raidTest', config, phase })}
          campaign={campaign}
          onBack={toMenu}
        />
        </Suspense>
      )}
      {screen.name === 'campaign' && (
        <Campaign
          key={`${screen.preview ? 'test' : 'play'}-${screen.missionId ?? ''}`}
          content={campaign}
          progress={campaignProgress}
          onProgress={setCampaignProgress}
          deck={repairDeck(save.deck, save.unlocked, CARDS).deck}
          unlocked={save.unlocked}
          reducedMotion={reducedMotion}
          skin={getSkin(save.skins.runner).colors}
          preview={screen.preview}
          startMissionId={screen.missionId}
          playerRune={duelRune('campaign')}
          runesOn={runesOn}
          account={cloud.uid && cloud.phase === 'ready' ? { uid: cloud.uid, adopt: cloud.adoptServer } : null}
          onExit={screen.preview ? () => setScreen({ name: 'admin' }) : toMenu}
        />
      )}
      {screen.name === 'tower' && (
        <Tower
          key={`${screen.test ? 'test' : 'play'}-${screen.floorId ?? ''}`}
          deck={repairDeck(save.deck, save.unlocked, CARDS).deck}
          unlocked={save.unlocked}
          reducedMotion={reducedMotion}
          playerRune={duelRune('campaign')}
          runesOn={runesOn}
          account={cloud.uid && cloud.phase === 'ready' ? { uid: cloud.uid, adopt: cloud.adoptServer } : null}
          signedIn={account?.kind === 'signedIn'}
          test={screen.test && admin}
          startFloorId={screen.floorId}
          onDeck={() => setScreen({ name: 'deck', back: { name: 'tower', test: screen.test } })}
          onAccount={() => setScreen({ name: 'account' })}
          onExit={screen.test ? () => setScreen({ name: 'admin' }) : toMenu}
        />
      )}
      {screen.name === 'runner' && (
        <Runner
          key={screen.runId}
          deck={screen.deck}
          unlocked={save.unlocked}
          reducedMotion={reducedMotion}
          skin={getSkin(save.skins.runner).colors}
          ticket={screen.ticket}
          onFinish={(picks, inputs, skippedAt) => setScreen({ name: 'battle', picks, level: screen.level, ticket: screen.ticket, run: { inputs, skippedAt } })}
          onQuit={toMenu}
        />
      )}
      {screen.name === 'battle' && (
        <Battle
          key={screen.battleId}
          picks={screen.picks}
          unlocked={save.unlocked}
          reducedMotion={reducedMotion}
          ticket={screen.ticket}
          ai={{ level: screen.level }}
          onEnd={(outcome, score, _first, record) => finishBattle(screen.level, outcome, score, screen.ticket, screen.run, record)}
          onQuit={toMenu}
          runes={{ player: duelRune('adventure'), cpu: duelRune('adventure') ? 'random' : null }}
        />
      )}
      {screen.name === 'tutorial' && (
        <Tutorial signedIn={!!cloud.uid && cloud.phase === 'ready'} unlocked={save.unlocked} reducedMotion={reducedMotion}
          onMenu={toMenu} onInbox={() => setScreen({ name: 'inbox' })} onAccount={() => { setGuestState(false); toMenu(); }} />
      )}
      {screen.name === 'result' && (
        <Result outcome={screen.outcome} reward={screen.reward} score={screen.score} coins={screen.status === "checking" ? save.coins + screen.reward.coins : save.coins} status={screen.status} level={screen.level} onAgain={() => startRun(screen.level)} onMenu={toMenu} />
      )}
      </Suspense>
    </div>
    </>
  );
}
