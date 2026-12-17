// Card classes, terrain types and the special effects – defined once, here.
// Cards only store a class id and an effect id; all behaviour lives in the duel engine (battle.ts).

export type CardClass = 'krieger' | 'magier' | 'natur' | 'feuer' | 'frost' | 'schatten';

export const CLASSES: CardClass[] = ['krieger', 'magier', 'natur', 'feuer', 'frost', 'schatten'];

export const CLASS_INFO: Record<CardClass, { label: string; icon: string; focus: string }> = {
  krieger: { label: 'Krieger', icon: '⚔️', focus: 'Direkter Kampf und Verteidigung' },
  magier: { label: 'Magier', icon: '🔮', focus: 'Magische Verstärkung und Schutz' },
  natur: { label: 'Natur', icon: '🌿', focus: 'Zusammenspiel mit Natur und Wald' },
  feuer: { label: 'Feuer', icon: '🔥', focus: 'Offensive und Lava' },
  frost: { label: 'Frost', icon: '❄️', focus: 'Defensive und Eis' },
  schatten: { label: 'Schatten', icon: '🌑', focus: 'Schwächung und Überraschung' },
};

export type Terrain = 'normal' | 'wald' | 'lava' | 'eis' | 'schatten' | 'runen' | 'schlacht';

export const TERRAINS: Terrain[] = ['normal', 'wald', 'lava', 'eis', 'schatten', 'runen', 'schlacht'];

/** Element of a class: on its own terrain a card gets +1 on all values. */
export const CLASS_TERRAIN: Record<CardClass, Exclude<Terrain, 'normal'>> = {
  natur: 'wald', feuer: 'lava', frost: 'eis', schatten: 'schatten', magier: 'runen', krieger: 'schlacht',
};
/** Bonus on all four values for a card on the terrain of its class. */
export const ELEMENT_BONUS = 1;

export const TERRAIN_INFO: Record<Terrain, { label: string; icon: string }> = {
  normal: { label: 'Normal', icon: '' },
  wald: { label: 'Wald', icon: '🌲' },
  lava: { label: 'Lava', icon: '🌋' },
  eis: { label: 'Eis', icon: '❄️' },
  schatten: { label: 'Schatten', icon: '🌑' },
  runen: { label: 'Runenfeld', icon: 'ᚱ' },
  schlacht: { label: 'Schlachtfeld', icon: '⚔️' },
};

export type EffectId =
  | 'kampfgeist' | 'schildwall' | 'arkane_kraft' | 'magische_barriere' | 'wurzelkraft'
  | 'naturbund' | 'flammenherz' | 'frostpanzer' | 'schattenmantel' | 'schwaechender_blick'
  | 'wirbelwind' | 'kettenuebernahme' | 'dominanz' | 'standhaft';

export interface EffectDef {
  id: EffectId;
  name: string;
  /** Class the effect belongs to; null = cross-class (every class may have it). */
  cls: CardClass | null;
  /** When it works: once when played, or as long as a condition holds. */
  trigger: 'play' | 'condition';
  /** Terrain the effect needs (terrain effects only). */
  terrain?: Terrain;
  /** Rule text shown in the admin editor and the card details. */
  text: string;
  /** Very short version for the duel hint line. */
  short: string;
  /** Strength in Σ points for balancing (measured in test duels, see BALANCING.md). */
  value: number;
}

export const EFFECTS: Record<EffectId, EffectDef> = {
  kampfgeist: {
    id: 'kampfgeist', short: 'Höchster Wert +1', name: 'Kampfgeist', cls: 'krieger', trigger: 'play', value: 1.9,
    text: 'Beim Ausspielen: Der höchste Wert erhält +1 (bei Gleichstand oben, rechts, unten, links).',
  },
  schildwall: {
    id: 'schildwall', short: '+1 neben eigener Karte', name: 'Schildwall', cls: 'krieger', trigger: 'condition', value: 2.4,
    text: 'Solange eine eigene Karte direkt angrenzt: +1 auf alle Seiten, die nicht zu einer eigenen Karte zeigen.',
  },
  arkane_kraft: {
    id: 'arkane_kraft', short: 'Alle Werte +1', name: 'Arkane Kraft', cls: 'magier', trigger: 'play', value: 4,
    text: 'Beim Ausspielen: Alle vier Werte erhalten +1.',
  },
  magische_barriere: {
    id: 'magische_barriere', short: 'Niedrigster Wert +1 und Schild 🛡', name: 'Magische Barriere', cls: 'magier', trigger: 'play', value: 1,
    text: 'Beim Ausspielen: Der niedrigste Wert erhält +1 (bei Gleichstand alle niedrigsten). Ein Schild 🛡 verhindert die nächste Schwächung durch einen gegnerischen Effekt.',
  },
  wurzelkraft: {
    id: 'wurzelkraft', short: 'Ein niedrigster Wert +1, wächst noch einmal', name: 'Wurzelkraft', cls: 'natur', trigger: 'play', value: 0.7,
    text: 'Beim Ausspielen: Einer der niedrigsten Werte erhält +1 – bei Gleichstand der, der zu einer Gegnerkarte zeigt, sonst zu einem freien Feld (danach oben, rechts, unten, links). Gehört die Karte nach deinem nächsten Zug noch dir, wächst sie nach derselben Regel noch einmal um +1. Für einen Gegner, der sie erobert, wächst sie nicht.',
  },
  naturbund: {
    id: 'naturbund', short: '+1 neben eigener Naturkarte', name: 'Naturbund', cls: 'natur', trigger: 'condition', value: 0.5,
    text: 'Solange eine eigene Naturkarte direkt angrenzt: +1 auf alle Seiten, die nicht zu einer eigenen Karte zeigen.',
  },
  flammenherz: {
    id: 'flammenherz', short: 'Greift mit +1 an', name: 'Flammenherz', cls: 'feuer', trigger: 'condition', value: 3,
    text: 'Greift diese Karte an, zählen ihre Werte im Vergleich +1 (höchstens 10). Beim Verteidigen gilt der normale Wert.',
  },
  frostpanzer: {
    id: 'frostpanzer', short: 'Verteidigt mit +1', name: 'Frostpanzer', cls: 'frost', trigger: 'condition', value: 1.6,
    text: 'Wird diese Karte angegriffen, zählen ihre Werte im Vergleich +1 (höchstens 10). Beim Angreifen gilt der normale Wert.',
  },
  schattenmantel: {
    id: 'schattenmantel', short: 'Wer sie erobert, bekommt −1', name: 'Schattenmantel', cls: 'schatten', trigger: 'condition', value: 0.6,
    text: 'Wird diese Karte erobert, verliert die Karte, die sie erobert hat, −1 auf alle Werte (bis Duellende). Eine Magische Barriere blockt das.',
  },
  schwaechender_blick: {
    id: 'schwaechender_blick', short: 'Gegner daneben −1 auf alle Werte', name: 'Schwächender Blick', cls: 'schatten', trigger: 'play', value: 2.1,
    text: 'Beim Ausspielen: Eine angrenzende gegnerische Karte verliert −1 auf alle Werte (bis Duellende). Bei mehreren Gegnern wählst du das Ziel.',
  },
  wirbelwind: {
    id: 'wirbelwind', short: 'Beim Legen drehbar (90°-Schritte)', name: 'Wirbelwind', cls: null, trigger: 'play', value: 2,
    text: 'Beim Legen wählst du die Ausrichtung: Die vier Werte drehen sich in 90°-Schritten mit (das Bild bleibt aufrecht). Die Ausrichtung bleibt bis Duellende.',
  },
  kettenuebernahme: {
    id: 'kettenuebernahme', short: 'Eroberte Karten greifen weiter an', name: 'Kettenübernahme', cls: null, trigger: 'play', value: 3.9,
    text: 'Erobert diese Karte beim Legen eine Gegnerkarte, greift die eroberte Karte ihrerseits angrenzende Gegner an (eine weitere Stufe) – mit −1 auf ihre Werte. Dabei erobert nur ein höherer Wert, nie ein Gleichstand (auch nicht mit Dominanz).',
  },
  dominanz: {
    id: 'dominanz', short: 'Gewinnt auch bei Gleichstand', name: 'Dominanz', cls: null, trigger: 'condition', value: 3,
    text: 'Greift diese Karte an, setzt sie sich auch bei Gleichstand durch und übernimmt die Gegnerkarte – außer gegen Karten mit Standhaft.',
  },
  standhaft: {
    id: 'standhaft', short: 'Bei Gleichstand nie übernommen', name: 'Standhaft', cls: null, trigger: 'condition', value: 0.6,
    text: 'Bei Gleichstand kann diese Karte nie übernommen werden – auch nicht von Karten mit Dominanz.',
  },
};

export const EFFECT_IDS = Object.keys(EFFECTS) as EffectId[];

export function isCardClass(v: unknown): v is CardClass {
  return typeof v === 'string' && (CLASSES as string[]).includes(v);
}

export function isEffectId(v: unknown): v is EffectId {
  return typeof v === 'string' && v in EFFECTS;
}

export function isTerrain(v: unknown): v is Terrain {
  return typeof v === 'string' && (TERRAINS as string[]).includes(v);
}

/** May a card of this class have the effect? (Cross-class effects fit every class.) */
export function effectFitsClass(effect: EffectId, cls: CardClass | undefined | null): boolean {
  const own = EFFECTS[effect].cls;
  return own === null || own === cls;
}

/** Effects a card of this class may have (its own class effects plus the cross-class ones). */
export function effectsForClass(cls: CardClass | undefined): EffectDef[] {
  return cls ? EFFECT_IDS.map((id) => EFFECTS[id]).filter((e) => effectFitsClass(e.id, cls)) : [];
}

type Four = [number, number, number, number];
const clamp = (n: number) => Math.min(10, Math.max(1, n));

/** First index with the highest/lowest value (ties: top, right, bottom, left). */
function pickIndex(v: Four, pick: 'max' | 'min'): number {
  let best = 0;
  for (let i = 1; i < 4; i++) if (pick === 'max' ? v[i] > v[best] : v[i] < v[best]) best = i;
  return best;
}

/**
 * What the effect does to a card's values in a typical situation – for the admin editor preview.
 * Mirrors the duel engine (battle.ts); tests check that both agree.
 */
export function effectPreview(base: Four, effect: EffectId): { situation: string; values: Four; note?: string } {
  const v = [...base] as Four;
  const add = (i: number, n: number) => { v[i] = clamp(v[i] + n); };
  switch (effect) {
    case 'kampfgeist':
      add(pickIndex(base, 'max'), 1);
      return { situation: 'Nach dem Ausspielen', values: v };
    case 'arkane_kraft':
      [0, 1, 2, 3].forEach((i) => add(i, 1));
      return { situation: 'Nach dem Ausspielen', values: v };
    case 'magische_barriere': {
      const low = Math.min(...base);
      [0, 1, 2, 3].filter((i) => base[i] === low).forEach((i) => add(i, 1));
      return { situation: 'Nach dem Ausspielen', values: v, note: 'Dazu ein Schild 🛡 gegen die nächste Schwächung.' };
    }
    case 'schildwall':
    case 'naturbund':
      [0, 1, 2].forEach((i) => add(i, 1));
      return { situation: effect === 'schildwall' ? 'Eigene Karte links daneben' : 'Eigene Naturkarte links daneben', values: v };
    case 'wurzelkraft': {
      [0, 1].forEach(() => add(pickIndex(v, 'min'), 1));
      return { situation: 'Nach deinem nächsten Zug, ohne Nachbarn', values: v, note: 'Beim Ausspielen +1 auf einen niedrigsten Wert, nach deinem nächsten Zug noch einmal +1. Bei Gleichstand wächst der Wert, der zu einer Gegnerkarte oder einem freien Feld zeigt.' };
    }
    case 'flammenherz':
      [0, 1, 2, 3].forEach((i) => add(i, 1));
      return { situation: 'Beim Angreifen', values: v, note: 'Beim Verteidigen gelten die normalen Werte.' };
    case 'frostpanzer':
      [0, 1, 2, 3].forEach((i) => add(i, 1));
      return { situation: 'Beim Verteidigen', values: v, note: 'Beim Angreifen gelten die normalen Werte.' };
    case 'schattenmantel':
      return { situation: 'Wenn sie erobert wird', values: v, note: 'Die eigenen Werte bleiben gleich – die Karte, die sie erobert, bekommt −1 auf alle Werte.' };
    case 'schwaechender_blick':
      return { situation: 'Beim Ausspielen', values: v, note: 'Die eigenen Werte bleiben gleich – eine Gegnerkarte daneben bekommt −1 auf alle Werte.' };
    case 'wirbelwind':
      return { situation: 'Beim Legen (ungedreht)', values: v, note: `Gedreht um 90° nach rechts: ${[v[3], v[0], v[1], v[2]].join(' / ')} – die Werte werden nur neu angeordnet, nicht verändert.` };
    case 'kettenuebernahme':
      return { situation: 'Beim Legen', values: v, note: 'Die Werte bleiben gleich – eroberte Karten greifen weiter an.' };
    case 'dominanz':
      return { situation: 'Beim Angreifen', values: v, note: 'Die Werte bleiben gleich – bei Gleichstand übernimmt diese Karte trotzdem (nicht gegen Standhaft).' };
    case 'standhaft':
      return { situation: 'Beim Verteidigen', values: v, note: 'Die Werte bleiben gleich – bei Gleichstand nie übernommen, auch nicht durch Dominanz.' };
  }
}
