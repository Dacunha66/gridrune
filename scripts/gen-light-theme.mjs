// Heller Modus (Test): derives src/theme-light.auto.css from src/styles.css. Every rule that sets a colour gets a
// copy under `html.theme-light` with light surfaces and dark text (same hue). Cards, avatars, coins, runes and other
// artwork keep their look, and so does the board (frame, fields, terrain symbols stay dark – easier to see). Hand-made fixes live in src/theme-light.css. Run again after styles.css changes:
//   node scripts/gen-light-theme.mjs
import postcss from 'postcss';
import { readFileSync, writeFileSync } from 'fs';

const SRC = 'src/styles.css';
const OUT = 'src/theme-light.auto.css';
const ART = /\.card(-xs|-sm|-md|-lg|-detail)?(?![\w-])|\.cs-|\.kl-|\.kv(?![\w])|\.kv-|\.kcls-|\.avatar|\.coin-icon|\.stone-icon|\.rune-badge|\.flip-|\.back-|\.gem(?![\w-])|\.blot|\.edition|\.frame-|\.forge-frame|\.art(?![\w-])|\.art-emoji|\.owner-ring|\.pack-art|\.foil|\.boss-portrait|\.c-img|\.design-|\.board(?![\w-])|\.board-banner|\.cell(?![\w-])|\.mini-cell|\.terrain-icon|\.tm-|\.toss/;
const SURFACE = /^(background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|--[\w-]*(bg|panel|surface|line|border)[\w-]*)$/;
const TEXT = /^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color)$/;
const SHADOW = /^(text-shadow|filter)$/;
const COLOR = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\([^)]*\)/g;

function parse(c) {
  if (c[0] === '#') {
    let h = c.slice(1);
    if (h.length <= 4) h = [...h].map((x) => x + x).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  const n = c.match(/[\d.]+%?/g).map((x, i) => (x.endsWith('%') ? (i < 3 ? 2.55 : 0.01) * parseFloat(x) : parseFloat(x)));
  return [n[0], n[1], n[2], n[3] ?? 1];
}
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function rgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return [f(0), f(8), f(4)];
}
const out = (h, s, l, a) => { const [r, g, b] = rgb(h, s, Math.max(0, Math.min(1, l))); return a < 1 ? `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})` : `rgb(${r}, ${g}, ${b})`; };

function mapColor(c, kind, prop) {
  const [r, g, b, a] = parse(c);
  const [h, s, l] = hsl([r, g, b]);
  if (kind === 'surface') {
    if (/shadow/.test(prop) && l < 0.2) return out(h, s, l, a * 0.35); // shadows stay dark, but softer
    const gold = h >= 15 && h <= 65 && s > 0.35; // gold leaf and bronze stay as they are
    if (l < 0.5 && !gold) {
      // dark ink-blue / grey panels → warm parchment; dark reds, greens … keep their hue, only lighter
      const ink = s < 0.35 || (h >= 180 && h <= 290);
      return ink ? out(40, 0.42, 0.95 - l * 0.4, a < 1 ? Math.min(1, a * 1.1) : 1) : out(h, s * 0.6, 0.9 - l * 0.3, a);
    }
    return c;
  }
  if (kind === 'text') return l > 0.5 ? out(h, Math.min(1, s * 1.1), 0.12 + (1 - l) * 0.55, a) : c;
  // text-shadow / drop-shadow glows: much quieter on light paper
  return out(h, s, l < 0.3 ? l : Math.min(l, 0.5), a * 0.25);
}

const root = postcss.parse(readFileSync(SRC, 'utf8'));
const result = postcss.root();
let rules = 0;
root.walkRules((rule) => {
  if (rule.parent?.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
  const sels = rule.selectors.filter((s) => !ART.test(s));
  if (!sels.length) return;
  const decls = [];
  // A rule whose background stays dark (gold leaf, bronze) keeps its light text, e.g. the „Entwurf“ pill.
  let darkKept = false;
  rule.walkDecls((d) => {
    if (d.parent !== rule || !/^background(-color|-image)?$/.test(d.prop)) return;
    for (const c of d.value.match(COLOR) ?? []) {
      const [r, g, b, a] = parse(c); const [h, s2, l] = hsl([r, g, b]);
      if (a > 0.6 && l < 0.45 && h >= 15 && h <= 65 && s2 > 0.35) darkKept = true;
    }
  });
  rule.walkDecls((d) => {
    if (d.parent !== rule) return;
    if (darkKept && TEXT.test(d.prop)) return;
    const kind = TEXT.test(d.prop) ? 'text' : SURFACE.test(d.prop) ? 'surface' : SHADOW.test(d.prop) ? 'shadow' : null;
    const inkVar = kind === 'text' && /var\(--(accent|common|uncommon|rare|epic|legendary|mythic)\)/.test(d.value);
    if (!kind || (!COLOR.test(d.value) && !inkVar)) { COLOR.lastIndex = 0; return; }
    COLOR.lastIndex = 0;
    let v = d.value.replace(COLOR, (c) => mapColor(c, kind, d.prop));
    // Text in accent/rarity colours (made for dark ground): darker ink variants, defined in theme-light.css.
    if (kind === 'text') v = v.replace(/var\(--(accent|common|uncommon|rare|epic|legendary|mythic)\)/g, 'var(--$1-ink)');
    if (v !== d.value) decls.push(postcss.decl({ prop: d.prop, value: v, important: d.important }));
  });
  if (!decls.length) return;
  // The board keeps the dark look: nothing on it is lightened (fields, tutorial hints, coin toss …).
  const notOnBoard = (s) => { const i = s.indexOf('::'); return i < 0 ? `${s}:where(:not(.board *))` : `${s.slice(0, i)}:where(:not(.board *))${s.slice(i)}`; };
  const scoped = sels.map((s) => (/^(:root|html)\b/.test(s) ? s.replace(/^(:root|html)/, 'html.theme-light') : `html.theme-light ${notOnBoard(s)}`));
  const copy = postcss.rule({ selectors: scoped });
  decls.forEach((d) => copy.append(d));
  let target = result;
  if (rule.parent?.type === 'atrule') {
    const at = postcss.atRule({ name: rule.parent.name, params: rule.parent.params });
    result.append(at); target = at;
  }
  target.append(copy); rules++;
});
writeFileSync(OUT, `/* Generated by scripts/gen-light-theme.mjs from src/styles.css – do not edit by hand (fixes: src/theme-light.css). */\n${result.toString()}\n`);
console.log(`${OUT}: ${rules} Regeln`);
