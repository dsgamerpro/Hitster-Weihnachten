// Design „Eva & Taifun Holo“: Eva und das Pferd Taifun, Kristalle in Rosa, Gold und Holo-Folie. Dazu Hufgetrappel, Jagdhorn und Wind.
// Gesperrt, bis an diesem Handy alle fünf Prüfungen im Turnier bestanden sind: siehe lock und js/reward.js.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

import { askTilt, shimmer, redraw } from '../holo.js?v=24';

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: Hufe, Horn, Wind und Kristall

const D = 293.66;
const up = (steps) => D * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen D
const SCALE = [0, 2, 4, 7, 9];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Ein Huf auf festem Boden */
const clop = ({ tone, hiss }, t, gain = 0.3, f = 1) => { tone(t, 430 * f, 0.055, { type: 'triangle', gain: gain * 0.7, to: 210 * f, attack: 0.001 }); tone(t, 135 * f, 0.09, { gain, to: 62, attack: 0.002 }); hiss(t, 0.045, { freq: 1150 * f, q: 1.6, gain: gain * 0.8, attack: 0.001 }); };
/** Galopp: drei Schläge, kurze Schwebe. n: so viele Sprünge */
const gallop = (kit, t, n = 2, { pace = 0.36, gain = 0.28, grow = 0 } = {}) => { for (let i = 0; i < n; i++) [0, 0.24, 0.46].forEach((d, k) => clop(kit, t + (i + d) * pace, (gain + grow * i) * [0.8, 0.9, 1.1][k], [1.12, 1, 0.9][k])); };
/** Jagdhorn: weicher Ansatz, dann strahlt es */
const horn = ({ tone }, t, s, dur = 0.3, gain = 0.07) => { for (const d of [0.997, 1.004]) tone(t, up(s) * d, dur, { type: 'sawtooth', gain, cut: 700, cutTo: 2300, attack: 0.03, hold: 0.7 }); tone(t, up(s), dur, { type: 'triangle', gain: gain * 1.2, attack: 0.02, hold: 0.7 }); };
const crystal = ({ pluck, tone }, t, s, dur = 0.8, gain = 0.08) => { pluck(t, up(s), dur, { ratio: 3.5, index: 0.8, gain, soft: 0.12 }); tone(t, up(s) * 2.004, dur * 0.7, { gain: gain * 0.28, attack: 0.004 }); };
/** Eine Bö fährt durchs Bild */
const gust = ({ hiss }, t, dur, gain = 0.26, { low = 380, high = 1700 } = {}) => { hiss(t, dur * 0.62, { freq: low, to: high, q: 1.7, gain, attack: dur * 0.42 }); hiss(t + dur * 0.36, dur * 0.64, { freq: high, to: low, q: 1.7, gain: gain * 0.8, attack: dur * 0.18 }); };
/** Wiehern: springt hoch und fällt bebend ab */
const neigh = ({ tone, hiss }, t, { dur = 0.95, gain = 0.09, pitch = 1 } = {}) => {
  tone(t, 620 * pitch, 0.13, { type: 'sawtooth', gain: gain * 0.7, to: 1180 * pitch, cut: 2600, q: 2, attack: 0.03, hold: 0.95 });
  tone(t + 0.12, 1180 * pitch, dur - 0.12, { type: 'sawtooth', gain, to: 520 * pitch, cut: 3000, cutTo: 1300, q: 2.5, vib: 95 * pitch, rate: 12.5, attack: 0.01, hold: 0.55 });
  hiss(t, dur, { freq: 2300, to: 1200, q: 0.9, gain: gain * 0.7, attack: 0.05, hold: 0.4 });
};
/** Schnauben mit flatternden Nüstern */
const snort = ({ hiss, tone }, t, gain = 0.3) => { for (let i = 0; i < 9; i++) hiss(t + i * 0.036, 0.034, { freq: 620 - i * 28, q: 0.8, gain: gain * (1 - i * 0.085), attack: 0.004 }); tone(t, 125, 0.3, { type: 'sawtooth', gain: gain * 0.2, to: 74, cut: 420, attack: 0.02 }); };
/** Startglocke am Turnierplatz */
const gong = ({ tone }, t, gain = 0.15, f = 1245) => { for (const [m, v, d] of [[1, 1, 1], [2.4, 0.5, 0.55], [3.9, 0.3, 0.3]]) tone(t, f * m, 0.85 * d, { gain: gain * v, attack: 0.001 }); };
/** Eine Stange fällt und rollt aus */
const pole = ({ pluck, tone, hiss }, t, gain = 0.3) => { [[0, 1], [0.13, 0.75], [0.21, 0.5], [0.27, 0.34], [0.32, 0.22]].forEach(([d, v], i) => { pluck(t + d, 330 + (i % 2) * 90, 0.16, { ratio: 1.41, index: 1.6, gain: gain * v, soft: 0.2 }); tone(t + d, 150, 0.07, { gain: gain * v * 0.8, to: 88, attack: 0.001 }); hiss(t + d, 0.03, { freq: 1700, gain: gain * v * 0.6, attack: 0.001 }); }); };
const boom = ({ tone, hiss }, t, dur = 0.9, gain = 0.4) => { tone(t, 92, dur * 0.6, { gain, to: 38, attack: 0.004 }); hiss(t, dur, { type: 'lowpass', freq: 520, to: 120, q: 0.7, gain: gain * 0.9, attack: 0.01 }); };

const sounds = {
  /** Eva und Taifun angetippt: schnauben, manchmal ein Wiehern */
  pet(kit, t) { if (Math.random() < 0.45) neigh(kit, t, { dur: 0.8, gain: 0.15, pitch: rnd(0.95, 1.08) }); else { snort(kit, t, 0.55); crystal(kit, t + 0.34, 12, 0.6, 0.12); crystal(kit, t + 0.42, 19, 0.8, 0.12); } },
  /** Knopf: ein Schritt */
  tap(kit, t) { clop(kit, t, 0.17, rnd(1.1, 1.3)); },
  /** Jemand kommt dazu: angeritten, dann die Glocke */
  join(kit, t) { gallop(kit, t, 1, { pace: 0.3, gain: 0.2 }); gong(kit, t + 0.27, 0.12); },
  /** Los geht’s: Startglocke, Galopp und Horn */
  start(kit, t) {
    gong(kit, t, 0.15); gallop(kit, t + 0.2, 2, { pace: 0.32, gain: 0.24, grow: 0.06 });
    horn(kit, t + 0.36, 0, 0.14); horn(kit, t + 0.52, 7, 0.14); horn(kit, t + 0.68, 12, 0.7, 0.075); horn(kit, t + 0.68, 4, 0.7, 0.05);
    [12, 16, 19, 24].forEach((s, i) => crystal(kit, t + 0.78 + i * 0.06, s, 0.7, 0.05));
  },
  handoff(kit, t) { clop(kit, t, 0.2, 1.1); clop(kit, t + 0.09, 0.22); crystal(kit, t + 0.14, 7, 0.4, 0.08); crystal(kit, t + 0.22, 14, 0.6, 0.08); },

  /** Platten verteilen: leichter Trab */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      clop(kit, t + i * 0.042, 0.13, 1.1 + noise(i + 5) * 0.4);
      kit.hiss(t + i * 0.042, 0.045, { freq: rnd(1700, 2900), q: 0.9, gain: 0.17 });
    }
  },
  lift(kit, t) { kit.hiss(t, 0.13, { freq: 700, to: 2800, q: 1.2, gain: 0.26, attack: 0.05 }); },
  drop(kit, t) { clop(kit, t, 0.34, 0.9); },
  pick(kit, t) { clop(kit, t, 0.24); crystal(kit, t + 0.05, 12, 0.3, 0.09); crystal(kit, t + 0.13, 19, 0.5, 0.09); },
  /** Was ist wohl drin? Schnallen am Halfter klirren */
  rattle({ pluck }, t) { for (let i = 0; i < 8; i++) pluck(t + i * 0.045 + rnd(0, 0.016), rnd(1900, 4200), 0.13, { ratio: 2.4, index: 0.9, gain: rnd(0.13, 0.22) }); },
  /** Eine Bö reißt das Papier weg, darunter funkeln Kristalle */
  unwrap(kit, t) {
    gust(kit, t, 0.5, 0.34, { low: 700, high: 4200 });
    for (let i = 0; i < 13; i++) kit.hiss(t + rnd(0, 0.32), rnd(0.008, 0.02), { type: 'highpass', freq: rnd(2800, 6800), gain: rnd(0.06, 0.18), attack: 0.001 });
    [0, 4, 7, 9, 12, 16, 19, 24].forEach((s, i) => crystal(kit, t + 0.14 + i * 0.045, 7 + s, 0.6, 0.085));
  },
  slide(kit, t) { gust(kit, t, 0.56, 0.4, { low: 420, high: 2900 }); },
  needle(kit, t) { clop(kit, t, 0.36, 0.8); for (let i = 0; i < 8; i++) kit.hiss(t + rnd(0.05, 0.5), 0.007, { freq: rnd(2200, 5600), gain: rnd(0.06, 0.18), attack: 0.001 }); crystal(kit, t + 0.1, 12, 0.5, 0.05); },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { const f = step(4 + Math.min(i, 14)); kit.pluck(t, f, 0.42, { ratio: 3.5, index: 0.8, gain: 0.14, soft: 0.12 }); clop(kit, t, 0.09, 1.4); },

  /** Spannung: Der Anlauf aufs Hindernis, immer schneller, der Wind zieht an */
  roll(kit, t) {
    for (let x = 0, pace = 0.34, i = 0; x < 0.96; x += pace, pace = Math.max(0.2, pace * 0.84), i++) gallop(kit, t + x, 1, { pace, gain: 0.18 + i * 0.05 });
    kit.hiss(t, 1.05, { freq: 420, to: 2900, q: 1.5, gain: 0.24, attack: 0.95 });
    kit.tone(t, up(-12), 1.05, { type: 'sawtooth', gain: 0.07, to: up(0), cut: 400, cutTo: 2200, attack: 0.6, hold: 0.95 });
  },
  /** Richtig: Absprung, Landung, Fanfare */
  right(kit, t) {
    kit.hiss(t, 0.2, { freq: 900, to: 3600, q: 1.1, gain: 0.24, attack: 0.1 });
    clop(kit, t + 0.2, 0.42, 0.85); clop(kit, t + 0.27, 0.34);
    horn(kit, t + 0.22, 7, 0.13); horn(kit, t + 0.37, 7, 0.1); horn(kit, t + 0.49, 12, 0.85, 0.08); horn(kit, t + 0.49, 4, 0.85, 0.05); horn(kit, t + 0.49, 7, 0.85, 0.05);
    gallop(kit, t + 0.56, 2, { pace: 0.32, gain: 0.2 });
    [12, 16, 19, 24, 28, 31].forEach((s, i) => crystal(kit, t + 0.52 + i * 0.06, s, 0.9, 0.05));
  },
  /** Falsch: Die Stange fällt, Taifun schnaubt */
  wrong(kit, t) { clop(kit, t, 0.3, 0.85); pole(kit, t + 0.07, 0.34); snort(kit, t + 0.62, 0.34); horn(kit, t + 0.5, -5, 0.2, 0.045); horn(kit, t + 0.72, -9, 0.5, 0.045); },
  /** Weiß ich nicht: im Schritt außen herum */
  pass(kit, t) { [0, 0.17, 0.34, 0.51].forEach((d, i) => clop(kit, t + d, 0.2 - i * 0.035, 1.05 - (i % 2) * 0.12)); },
  /** Zeit um: Abgeläutet */
  timeup(kit, t) { for (const d of [0, 0.19, 0.38]) gong(kit, t + d, 0.16, 1109); },
  clock(kit, t, left = 1) { clop(kit, t, 0.3, left % 2 ? 1.2 : 1); },

  /** Siegerehrung: Ehrenrunde im Galopp mit Hörnern, am Ende wiehert Taifun */
  finale(kit, t) {
    const b = 0.4;
    gallop(kit, t, 9, { pace: b, gain: 0.17 });
    [[0, [0, 4, 7]], [2, [-3, 0, 4]], [4, [5, 9, 12]], [6, [2, 7, 11]]].forEach(([at, chord]) => chord.forEach((s) => horn(kit, t + at * b, s, b * 1.9, 0.026)));
    [[0, 7, 0.5], [0.5, 7, 0.5], [1, 12, 1], [2, 9, 0.5], [2.5, 7, 0.5], [3, 4, 1], [4, 9, 0.5], [4.5, 12, 0.5], [5, 14, 1], [6, 11, 0.5], [6.5, 12, 0.5], [7, 14, 1]].forEach(([at, s, len]) => horn(kit, t + at * b, s, b * len * 0.92, 0.06));
    const end = t + 8 * b;
    [0, 4, 7, 12, 16].forEach((s) => horn(kit, end, s, 1.1, 0.04)); boom(kit, end, 0.6, 0.3);
    for (let i = 0; i < 14; i++) crystal(kit, end + i * 0.05, SCALE[i % 5] + 12 * (1 + Math.floor(i / 5)), 0.8, 0.045);
    neigh(kit, end + 0.5, { gain: 0.075 });
  },
};

/** Zur Feier: ein letzter Donner, der Wind legt sich. Taifun wiehert, dann funkeln die Kristalle (nach lock.dark Millisekunden). */
function calmAfterStorm(kit, t) {
  boom(kit, t, 1.2, 0.36); kit.hiss(t, 1.15, { freq: 1900, to: 320, q: 1.4, gain: 0.3, attack: 0.08 });
  const go = t + 1.1;
  neigh(kit, go, { dur: 1.05, gain: 0.15 });
  [[0.1, 0, 0.16], [0.28, 7, 0.16], [0.46, 12, 1.2]].forEach(([d, s, len]) => { horn(kit, go + d, s, len, 0.08); horn(kit, go + d, s + 4, len, 0.045); });
  for (let i = 0; i < 20; i++) crystal(kit, go + 0.3 + i * 0.06, SCALE[i % 5] + 12 * (1 + Math.floor(i / 7)), 1, 0.05);
  gallop(kit, go + 1.1, 4, { pace: 0.34, gain: 0.2 });
  [0, 4, 7, 12, 16].forEach((s) => horn(kit, go + 1.75, s, 1.3, 0.036));
}
/** Solange man Taifun die Hand hinhält: Ein Huf nach dem anderen kommt näher. near: 0 bis 1 */
function comeCloser(kit, t, near = 0) { clop(kit, t, 0.12 + near * 0.3, 1.15 - near * 0.25); clop(kit, t + 0.13, 0.1 + near * 0.26, 1.05 - near * 0.2); if (near > 0.2) crystal(kit, t + 0.05, SCALE[Math.floor(near * 9) % 5] + (near > 0.55 ? 24 : 12), 0.6, 0.05); }

// ---------------------------------------------------------------- Effekte: Parcours

const IMG = 'skins/evataifun/img/';
const SIZE = () => `viewBox="0 0 ${innerWidth} ${innerHeight}" preserveAspectRatio="xMidYMin slice"`;
/** Mitte der freien Fläche unter der Zeitleiste. Ist dort kein Platz, geht es hinter der Karte entlang */
const lane = (space, row) => { const below = space(row)[1]; return below.h > 84 ? below.top + Math.min(below.h / 2 + 14, 96) : row.getBoundingClientRect().bottom + 10; };
const SPARK = 'M0-10C.8-2.800 2.800-.8 10 0 2.800.8.8 2.800 0 10-.8 2.800-2.800.8-10 0-2.800-.8-.8-2.800 0-10Z';
/** Hufeisen, die Zehe zeigt nach rechts */
const SHOE = '<path d="M-8-9C2-14 12-10 12 0S2 14-8 9L-8 5C1 8 7.500 6 7.500 0S1-8-8-5Z"/>';
/** Hindernis: zwei Ständer, zwei Stangen. Mitte unten bei x, y */
const hurdle = (x, y, cls = '') => `<g class="hurdle ${cls}" transform="translate(${x} ${y})"><path class="post" d="M-38 0V-44M38 0V-44M-45 0H-31M31 0H45"/><g class="low"><path class="bar" d="M-38-16H38"/><path class="stripe" d="M-38-16H38"/></g><g class="topbar"><path class="bar" d="M-38-34H38"/><path class="stripe" d="M-38-34H38"/></g></g>`;

const fx = {
  /** Der Sturm zieht sich zusammen */
  roll({ layer }) {
    const arcs = Array.from({ length: 9 }, (_, i) => { const r = 14 + i * 4; const a = noise(i + 3) * 6.28; const b = a + 1.6 + noise(i + 13) * 1.8; return `<path style="--c:${['#ffd98a', '#ff4a99', '#b6f9ff'][i % 3]}" d="M${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}A${r} ${r} 0 0 1 ${(50 + (r - 3) * Math.cos(b)).toFixed(1)} ${(50 + (r - 3) * Math.sin(b)).toFixed(1)}"/>`; }).join('');
    layer('cyclone', `<svg viewBox="0 0 100 100">${arcs}</svg><svg viewBox="0 0 100 100">${arcs}</svg>`, 1300);
  },
  /** Richtig: Hufspuren im Galopp, ein Satz über das Hindernis, weiter */
  right({ layer, space }, row) {
    const w = innerWidth;
    const y = lane(space, row);
    const prints = Array.from({ length: 12 }, (_, i) => {
      const half = i < 6 ? 0 : 1;
      const k = i % 6;
      const x = w * (half ? 0.69 : 0.03) + (k + (k > 2 ? 0.8 : 0)) * w * 0.046;
      return `<g transform="translate(${x.toFixed(0)} ${(y + (k % 2 ? 7 : -7)).toFixed(0)}) scale(0.72)"><g class="shoe" style="--at:${(i * 0.045 + half * 0.2).toFixed(2)}s">${SHOE}</g></g>`;
    }).join('');
    layer('ride', `<svg ${SIZE()}>${hurdle(w / 2, y + 12)}${prints}<path class="leap" pathLength="100" d="M${w * 0.33} ${y}Q${w / 2} ${y - 128} ${w * 0.67} ${y}"/><g transform="translate(${w / 2} ${y - 64})"><path class="glint" d="${SPARK}"/></g></svg>`, 1450);
  },
  /** Falsch: Die oberste Stange fällt */
  wrong({ layer, space }, row) {
    const y = lane(space, row) + 12;
    const x = innerWidth / 2;
    const dust = Array.from({ length: 7 }, (_, i) => `<circle class="dust" cx="${x + (i - 3) * 17}" cy="${y - 3}" r="${(6 + noise(i + 4) * 7).toFixed(1)}" style="--x:${(i - 3) * 9}px"/>`).join('');
    layer('ride', `<svg ${SIZE()}>${dust}${hurdle(x, y, 'down')}</svg>`, 1500);
  },
  /** Siegerehrung: Links und rechts wachsen Kristalle aus dem Boden */
  finale({ layer }) {
    const w = innerWidth;
    const h = innerHeight;
    const gems = Array.from({ length: 14 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const n = noise(i + 7);
      const out = noise(i + 27);
      const x = w / 2 + side * w * (0.3 + 0.23 * out);
      const tall = h * (0.1 + 0.2 * n) * (0.6 + 0.6 * out);
      const half = 9 + noise(i + 47) * 11;
      const [a, b, c] = [['#ffc2dc', '#ff4a99', '#a80f58'], ['#fff1cf', '#ffd98a', '#c98a2a'], ['#e9fdff', '#b6f9ff', '#c7a7ff']][i % 5 === 2 ? 1 : i % 4 === 3 ? 2 : 0];
      return `<g transform="translate(${x.toFixed(0)} ${h + 8}) rotate(${(side * (4 + 22 * out)).toFixed(1)})"><g class="gem" style="--at:${(noise(i + 57) * 0.8).toFixed(2)}s"><path fill="${a}" d="M0 ${-tall}L${-half} ${-tall * 0.76}V0H${-half * 0.2}V${-tall * 0.7}Z"/><path fill="${b}" d="M0 ${-tall}L${half} ${-tall * 0.76}L${-half * 0.2} ${-tall * 0.7}Z"/><path fill="${b}" d="M${-half * 0.2} ${-tall * 0.7}L${half * 0.5} ${-tall * 0.73}V0H${-half * 0.2}Z"/><path fill="${c}" d="M${half * 0.5} ${-tall * 0.73}L${half} ${-tall * 0.76}V0H${half * 0.5}Z"/><path class="glint" transform="translate(0 ${-tall}) scale(1.3)" d="${SPARK}"/></g></g>`;
    }).join('');
    layer('crystals', `<svg ${SIZE()}>${gems}</svg>`, 6400);
  },
  /** Neue Partie: Taifun fegt durchs Bild, man sieht nur den Wind */
  start({ layer }) {
    const w = innerWidth;
    const h = innerHeight;
    const lines = Array.from({ length: 11 }, (_, i) => { const y = h * (0.12 + 0.076 * i); const r = 16 + noise(i + 3) * 26; const x = w * (0.5 + 0.4 * noise(i + 23)); return `<path pathLength="100" style="--at:${(noise(i + 14) * 0.4).toFixed(2)}s;--c:${['#ffd98a', '#ff7ab4', '#fff4e0', '#b6f9ff'][i % 4]}" d="M-30 ${y.toFixed(0)}C${w * 0.3} ${(y - 26).toFixed(0)} ${(x - 60).toFixed(0)} ${(y + 18).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}${i % 3 ? `S${w + 10} ${(y - 30).toFixed(0)} ${w + 40} ${(y - 22).toFixed(0)}` : `c${r} ${-r * 0.4} ${r * 1.1} ${-r * 1.7} 0 ${-r * 1.6}s${-r * 0.9} ${r * 0.9} 0 ${r}`}"/>`; }).join('');
    layer('wind', `<svg ${SIZE()}>${lines}</svg>`, 1500);
  },
  /** Frisch angezogen */
  worn(kit) { fx.start(kit); askTilt(true); },
  /** Eva und Taifun angetippt: Die Edelsteine blitzen auf */
  pet({ layer, burst }, img) {
    askTilt();
    if (img.dataset.pic !== 'dj') { burst(img, 16); return; }
    const r = img.getBoundingClientRect();
    const stars = [[35.3, 33.8], [18, 47], [54.6, 49.5], [72.6, 49.5], [49.5, 87], [8.6, 87.5], [92.5, 88]].map(([x, y], i) => `<svg viewBox="-10 -10 20 20" style="left:${(r.left + (r.width * x) / 100).toFixed(0)}px;top:${(r.top + (r.height * y) / 100).toFixed(0)}px;--d:${(i * 0.06).toFixed(2)}s"><path d="${SPARK}"/></svg>`).join('');
    layer('gleam', stars, 1200);
  },
};

// ---------------------------------------------------------------- Hintergrund

/** Das Auge des Sturms: Windbögen kreisen um die Mitte, außen treiben Kristalle */
function storm(box) {
  const w = innerWidth;
  const h = innerHeight;
  const COLORS = ['#ffd98a', '#ff4a99', '#ffe9c4', '#c7a7ff', '#ff8dbb'];
  const arc = (cx, cy, r, a, len, i) => `<path d="M${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 ${len > Math.PI ? 1 : 0} 1 ${(cx + r * Math.cos(a + len)).toFixed(1)} ${(cy + r * Math.sin(a + len)).toFixed(1)}" stroke="${COLORS[i % 5]}" opacity="${(0.25 + noise(i + 90) * 0.55).toFixed(2)}"/>`;
  const ring = (from, n, seed) => Array.from({ length: n }, (_, i) => arc(100, 100, from + i * 5.4 + noise(i + seed) * 3, noise(i + seed + 20) * 6.28, 0.6 + noise(i + seed + 40) * 1.9, i + seed)).join('');
  const far = Array.from({ length: 13 }, (_, i) => arc(w / 2, h * 0.34, Math.max(w, 340) * 0.78 + i * 34, noise(i + 5) * 6.28, 0.35 + noise(i + 45) * 0.9, i)).join('');
  const gems = Array.from({ length: 9 }, (_, i) => `<i style="left:${(4 + noise(i + 3) * 92).toFixed(1)}%;top:${(3 + ((i * 11.5 + noise(i + 33) * 9) % 94)).toFixed(1)}%;--s:${(0.5 + noise(i + 63) * 0.8).toFixed(2)};--r:${Math.round((noise(i + 83) - 0.5) * 80)}deg;--d:${(-noise(i + 93) * 5).toFixed(1)}s"></i>`).join('');
  box.innerHTML = `<div class="dusk"></div><svg class="far" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice">${far}</svg><svg class="eye" viewBox="0 0 200 200">${ring(58, 8, 0)}</svg><svg class="eye back" viewBox="0 0 200 200">${ring(61, 7, 60)}</svg><div class="gems">${gems}</div>`;
}

// ---------------------------------------------------------------- Das Turnier

/** Fünf Prüfungen, der Reihe nach. got: bestanden? (f: feats in js/game.js) */
const TESTS = [
  { id: 'e', name: 'Klasse E: Erster Ausritt', how: 'Drei richtige Songs in Folge', got: (f) => f.streak >= 3 },
  { id: 'a', name: 'Klasse A: Zeitspringen', how: 'Drei richtige Songs in je unter 15 Sekunden', got: (f) => f.times.filter((ms) => ms < 15000).length >= 3 },
  { id: 'l', name: 'Klasse L: Enge Wendung', how: 'Song richtig zwischen zwei eigene Karten legen, die höchstens 5 Jahre auseinanderliegen', got: (f) => f.tightest <= 5 },
  { id: 'm', name: 'Klasse M: Dreifache Kombination', how: 'Drei richtige Songs in einer Partie zwischen zwei eigene Karten legen, nicht an den Rand', got: (f) => f.between >= 3 },
  { id: 's', name: 'Klasse S: Großer Preis', how: 'Vier richtige Songs in Folge und dazu die Partie gewinnen', got: (f) => f.streak >= 4 && f.won },
].map((p) => ({ ...p, pic: `${IMG}schleife-${p.id}.svg?v=24` }));

const MOODS = ['Taifun scheut noch vor dem Sturm. Klasse E wartet.', 'Der Himmel reißt auf. Weiter geht es mit Klasse A.', 'Taifun findet den Takt. Klasse L steht an.', 'Es klart auf. Jetzt kommt Klasse M.', 'Nur noch der Große Preis!', 'Alle fünf Schleifen! Der Sturm ist vorbei.'];

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => { const [x, y] = [hex(a), hex(b)]; return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(' ')})`; };

/** Turnierplatz: Über jedem Hindernis hängt eine Gewitterwolke. Ist es geschafft, zieht sie ab, und Taifun steht vor dem nächsten. */
function course(done) {
  const n = done.length;
  const k = n / TESTS.length;
  const BASE = 134;
  const X = (i) => 70 + i * 58;           // Hindernis
  const S = (i) => 41 + i * 58;           // hier steht Taifun davor
  const cloud = (i) => { const x = X(i) + 2; const y = 30 + noise(i + 2) * 10; const drops = [0, 1, 2, 3].map((d) => `<path d="M${x - 17 + d * 11} ${y + 15 + (d % 2) * 5}l-5 15"/>`).join(''); return `<g class="cloud"><g stroke="#b6f9ff" stroke-width="1.5" stroke-linecap="round" opacity=".55">${drops}</g>${i % 2 ? `<path d="M${x + 3} ${y + 8}l-8 17h7l-5 17 15-22h-7l5-12z" fill="#ffd98a" stroke="#3a1a3d" stroke-width="1"/>` : ''}<path d="M${x - 24} ${y + 14}a10 10 0 0 1 1-20 14 14 0 0 1 26-6 12 12 0 0 1 17 11 8 8 0 0 1-1 15z" fill="${i % 2 ? '#5a3a63' : '#6b4873'}" stroke="#2a122d" stroke-width="2"/></g>`; };
  const jump = (p, i) => {
    const ok = i < n;
    const now = i === n;
    const x = X(i);
    const high = 24 + i * 5;
    const bars = [0, 1, 2].map((b) => { const y = BASE - 5 - (b * (high - 8)) / 2; return `<path d="M${x - 14} ${y}H${x + 14}" stroke="#2a122d" stroke-width="6.500" stroke-linecap="round"/><path d="M${x - 14} ${y}H${x + 14}" stroke="${ok || now ? '#fff4e6' : '#8f7596'}" stroke-width="4.200" stroke-linecap="round"/><path d="M${x - 14} ${y}H${x + 14}" stroke="${ok || now ? '#ff4a99' : '#6b4873'}" stroke-width="4.200" stroke-dasharray="5.600 5.600"/>`; }).join('');
    const post = ok ? '#ffd98a' : now ? '#ffe9c4' : '#9b82a1';
    const sign = ok ? `<image href="${p.pic}" x="${x - 13}" y="${BASE - high - 32}" width="26" height="26"/>` : `<g class="${now ? 'next' : ''}"><circle cx="${x}" cy="${BASE - high - 15}" r="9" fill="${now ? '#ff4a99' : '#4a2a50'}" stroke="${now ? '#ffe9c4' : '#9b82a1'}" stroke-width="1.8"/><text x="${x}" y="${BASE - high - 11}" text-anchor="middle" font-size="11.500" font-weight="900" fill="${now ? '#fff' : '#cbb4d0'}" font-family="Avenir Next, sans-serif">${p.id.toUpperCase()}</text></g>`;
    return `<path d="M${x - 17} ${BASE}V${BASE - high - 3}M${x + 17} ${BASE}V${BASE - high - 3}" stroke="#2a122d" stroke-width="6" stroke-linecap="round"/><path d="M${x - 17} ${BASE}V${BASE - high - 3}M${x + 17} ${BASE}V${BASE - high - 3}" stroke="${post}" stroke-width="3" stroke-linecap="round"/>${bars}${sign}`;
  };
  const hops = Array.from({ length: n }, (_, i) => `<path d="M${S(i)} ${BASE + 12}Q${X(i)} ${BASE - 78 - i * 8} ${S(i + 1)} ${BASE + 12}" fill="none" stroke="#ffd98a" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round" opacity=".9"/>`).join('');
  const x = S(n);
  return `<svg class="course" viewBox="0 0 360 170"><defs><linearGradient id="coSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix('#1c0c22', '#7a2a72', k)}"/><stop offset="1" stop-color="${mix('#4b2a55', '#ffb08a', k)}"/></linearGradient><radialGradient id="coSun"><stop offset="0" stop-color="#fff6dc"/><stop offset=".35" stop-color="#ffd98a"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient><clipPath id="coTai"><circle cx="${x}" cy="${BASE + 4}" r="17"/></clipPath></defs>
    <rect width="360" height="170" fill="url(#coSky)"/><circle cx="52" cy="${(74 - k * 34).toFixed(0)}" r="46" fill="url(#coSun)" opacity="${k.toFixed(2)}"/>
    <path d="M0 104q46-26 96-10t92-8 88 6 84-12v90H0z" fill="${mix('#2e1636', '#a03c78', k)}"/><path d="M0 116q70-14 150-4t210-6v64H0z" fill="${mix('#3b1d3f', '#c05a80', k)}"/>
    <path d="M0 130q180-12 360 0v40H0z" fill="${mix('#5b3a52', '#e9b48c', k)}"/><path d="M0 131q180-12 360 0" fill="none" stroke="${mix('#7a5470', '#ffe2b8', k)}" stroke-width="2"/>
    ${TESTS.map(jump).join('')}${hops}${TESTS.map((_, i) => (i < n ? '' : cloud(i))).join('')}
    <ellipse cx="${x}" cy="${BASE + 24}" rx="15" ry="3" fill="#1c0c22" opacity=".45"/><circle cx="${x}" cy="${BASE + 4}" r="17" fill="${mix('#6b4873', '#ff8dbb', k)}"/><image href="${IMG}idle.webp?v=24" x="${x - 24}" y="${BASE - 21}" width="72" height="72" clip-path="url(#coTai)"/><circle cx="${x}" cy="${BASE + 4}" r="17" fill="none" stroke="#2a122d" stroke-width="4.500"/><circle cx="${x}" cy="${BASE + 4}" r="17" fill="none" stroke="#ffd98a" stroke-width="2.400"/></svg>`;
}

export default {
  id: 'evataifun',
  label: 'Eva & Taifun Holo',
  about: 'Kristalle, Hufgetrappel und Holo-Folie',
  color: '#1d0a20',
  rank: 'holo',
  scene: 'radial-gradient(circle at 50% 34%, #e0508f, transparent 60%), linear-gradient(#5a1746, #210c23)', // Hintergrund im Skins-Bereich
  dark: true,
  foil: true,
  icons: 'skins/evataifun/icons',
  manifest: 'skins/evataifun/manifest.webmanifest',

  /** Belohnung: fünf Prüfungen reiten, dann Taifun die Hand hinhalten (js/reward.js) */
  lock: {
    parts: TESTS,
    ladder: true, // der Reihe nach, höchstens eine pro Partie
    picture: course,
    words: {
      place: 'Taifuns Turnier',
      many: 'Schleifen',
      fresh: 'Bestanden',
      open: 'Zum Turnier',
      status: (n) => MOODS[n],
      rule: 'Die Prüfungen gehen der Reihe nach, höchstens eine pro Partie.',
      ready: 'Halt Taifun die Hand hin',
      start: ['Hand', 'gedrückt halten', 'Taifun die Hand hinhalten'],
    },
    look: 'holo kristall',
    how: 'Reite mit Taifun durch den Sturm',
    shadow: `${IMG}locked.webp`,
    still: `${IMG}unlock.webp`,
    foil: `${IMG}unlock-folie.webp?v=24`,
    lights: [[7.4, 73.4, 9], [10.5, 69.5, 12], [16, 81.3, 11], [24.2, 85.2, 12], [35.2, 87.1, 12], [42.6, 86.7, 9], [54.7, 86.3, 9], [68, 86.700, 13], [85.2, 78.9, 13], [65.8, 64.8, 11], [23.3, 42.2, 8], [48.8, 88.7, 15], [42.4, 28.9, 10]], // Edelsteine im Bild: links, oben, Größe in Prozent. Sie leuchten in dieser Reihenfolge auf
    colors: ['#ff4a99', '#ffd98a', '#b6f9ff', '#ffffff', '#ffc2dc', '#f9bc55'],
    gesture: 'hold',
    hold: 2600, // so lange muss man die Hand hinhalten, bis Taifun Vertrauen fasst
    step: comeCloser,
    sound: calmAfterStorm,
    dark: 1100,
    tremble: 0.1,
    text: 'Der Sturm ist vorbei, Taifun vertraut dir! Neue Bilder, Hufgetrappel, Kristallklänge und ein neues Profilbild. Kipp dein Handy im Hauptmenü, dann schimmert es.',
  },

  /** Eva und Taifun in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`, halo: `${IMG}halo.svg`,
  },

  back: storm,
  top(box) { box.className = 'braid'; box.replaceChildren(); },
  wake() { const ends = [redraw(storm), shimmer()]; return () => ends.forEach((end) => end()); },

  /** Konfetti: Kristall, Funke, Hufeisen */
  burst: { shapes: ['', 'star', 'shoe'], colors: ['#ff4a99', '#ffd98a', '#b6f9ff', '#ffffff', '#ffc2dc', '#f9bc55'] },
  fx,

  art: {
    /** Goldene Kopfhörer mit Edelstein für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#2a122d" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#f3bd62" stroke-width="7.5" stroke-linecap="round"/><path d="M25 22A36 36 0 0 1 60 11" fill="none" stroke="#fff1cf" stroke-width="2.4" stroke-linecap="round"/><rect x="17" y="44" width="10" height="32" rx="5" fill="#d2558c" stroke="#2a122d" stroke-width="2"/><rect x="73" y="44" width="10" height="32" rx="5" fill="#d2558c" stroke="#2a122d" stroke-width="2"/><rect x="2" y="41" width="20" height="37" rx="10" fill="#f3bd62" stroke="#2a122d" stroke-width="2.5"/><rect x="78" y="41" width="20" height="37" rx="10" fill="#f3bd62" stroke="#2a122d" stroke-width="2.5"/><g stroke="#8c0740" stroke-width="1.200" stroke-linejoin="round"><path d="M12 47l5.500 12.500L12 72 6.500 59.500zM88 47l5.500 12.500L88 72 82.500 59.500z" fill="#ff4a99"/><path d="M12 47v25L6.500 59.500zM88 47v25l-5.500-12.500z" fill="#ffc2dc"/></g>',
    /** Goldene Krone mit Kristallspitzen für den ersten Platz */
    crown: '<path d="M12 66L6 28L30 45L50 16L70 45L94 28L88 66Z" fill="#f3bd62" stroke="#2a122d" stroke-width="4" stroke-linejoin="round"/><path d="M12 63H88V76H12Z" fill="#ffd98a" stroke="#2a122d" stroke-width="4" stroke-linejoin="round"/><g stroke="#2a122d" stroke-width="2" stroke-linejoin="round"><path d="M50 2l7.500 14L50 32l-7.500-16z" fill="#ff4a99"/><path d="M6 17l5 9-5 11-5-11zM94 17l5 9-5 11-5-11z" fill="#b6f9ff"/><path d="M50 38l8 11-8 12-8-12z" fill="#ff4a99"/></g><path d="M50 2v30l-7.500-16zM50 38v23l-8-12z" fill="#ffc2dc"/><path d="M20 69.500h60" stroke="#c98a2a" stroke-width="2.500" stroke-dasharray="7 5"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Aufgesattelt! Spotify ist verbunden.',
    sfx: 'Hufgetrappel, Jagdhorn und Kristallklänge',

    pick: {
      title: 'Welche Platte kommt in den Sattel?',
    },
    setup: {
      long: 'Das wird ein langer Ausritt. Packt Möhren ein!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Ehrenrunde!`,
    },

    right: ['Fehlerfrei!', 'Sauber drüber!', 'Null Fehlerpunkte!', 'Taifun wiehert vor Freude!', 'Kristallklar!', 'Im gestreckten Galopp!'],
    wrong: ['Die Stange liegt unten.', 'Vier Fehlerpunkte.', 'Taifun legt die Ohren an.', 'Zu früh abgesprungen.', 'Knapp vorbeigeritten.', 'Verweigert.'],
    passed: ['Eine Runde im Schritt.', 'Kurz verschnaufen.', 'Erst mal eine Möhre.'],

    awards: {
      fastPick: { icon: '🐎', title: 'Aus dem Stand in den Galopp', text: (d) => `Schnellste Auswahl: ${d.time}. Die Startglocke war noch gar nicht verklungen.` },
      slowPick: { icon: '🥕', title: 'Erst noch eine Möhre', text: (d) => `Langsamste Auswahl: ${d.time}. Gut gefüttert reitet es sich besser.` },
      fast: { icon: '🌪️', title: 'Schnell wie Taifun', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch fehlerfrei!' : '. Leider gerissen, aber was für ein Tempo!'}` },
      slow: { icon: '🌾', title: 'Unterwegs gegrast', text: (d) => `${d.time} überlegt bei ${d.song}. Das Gras war einfach zu gut.` },
      ear: { icon: '🐴', title: 'Gespitzte Ohren', text: (d) => `${d.hits} von ${d.turns} richtig. Taifun hätte es nicht besser gehört.` },
      streak: { icon: '🏵️', title: 'Fehlerfreier Umlauf', text: (d) => `${d.n} richtige Karten in Folge, keine Stange gefallen.` },
      far: { icon: '🧭', title: 'Beim Ausritt verirrt', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. Nach ${d.year} ging es an der Koppel links.` },
      digger: { icon: '🧹', title: 'Den ganzen Stall ausgemistet', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
