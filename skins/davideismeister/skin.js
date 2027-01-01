// Design „David Eismeister Holo“: David auf der Eismaschine, in Nachtblau, Eisblau, Orange und Silber. Dazu Stadionorgel, Torhorn und Schlittschuhe.
// Gesperrt, bis an diesem Handy 60 Meter Eis glatt sind: siehe lock und js/reward.js.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

import { askTilt, shimmer, redraw } from '../holo.js?v=24';

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: Orgel, Horn, Puck und Kufen

const C = 261.63;
const up = (steps) => C * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen C
const SCALE = [0, 2, 4, 7, 9];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Stadionorgel: mehrere Pfeifen auf einmal, leicht zitternd */
const organ = ({ tone }, t, s, dur = 0.25, gain = 0.06) => { [[1, 1], [2, 0.7], [3, 0.34], [4, 0.26], [0.5, 0.55]].forEach(([m, v]) => tone(t, up(s) * m, dur, { gain: gain * v, attack: 0.012, hold: 0.86, vib: up(s) * m * 0.006, rate: 6.6 })); };
const chord = (kit, t, list, dur, gain = 0.045) => list.forEach((s) => organ(kit, t, s, dur, gain));
/** Torhorn: tief, breit, unüberhörbar */
const horn = ({ tone }, t, dur = 0.9, gain = 0.09) => { [-20, -13, -8].forEach((s, i) => { for (const d of [0.994, 1.006]) tone(t, up(s) * d, dur, { type: 'sawtooth', gain: gain * [1, 0.8, 0.6][i], cut: 620, cutTo: 1250, q: 1.2, attack: 0.05, hold: 0.9 }); }); };
/** Puck trifft auf Holz */
const puck = ({ tone, pluck, hiss }, t, gain = 0.34, f = 1) => { pluck(t, 860 * f, 0.09, { ratio: 1.41, index: 1.5, gain: gain * 0.8, soft: 0.2 }); tone(t, 240 * f, 0.07, { type: 'triangle', gain, to: 120 * f, attack: 0.001 }); hiss(t, 0.025, { freq: 2800, gain: gain * 0.8, attack: 0.001 }); };
/** Puck kracht an die Bande */
const board = ({ tone, hiss }, t, gain = 0.4) => { tone(t, 118, 0.26, { gain, to: 52, attack: 0.002 }); hiss(t, 0.14, { type: 'lowpass', freq: 1500, to: 300, q: 0.8, gain: gain * 0.9, attack: 0.001 }); for (const d of [0.05, 0.09, 0.14]) hiss(t + d, 0.02, { freq: 1800, gain: gain * 0.3, attack: 0.001 }); };
/** Kufen auf Eis: ein Schritt */
const skate = ({ hiss }, t, dur = 0.2, gain = 0.24) => { hiss(t, dur, { freq: 2300, to: 5200, q: 0.9, gain, attack: dur * 0.4 }); hiss(t, dur * 0.9, { type: 'lowpass', freq: 560, to: 300, gain: gain * 0.5, attack: dur * 0.3 }); };
/** Vollbremsung, das Eis spritzt */
const spray = ({ hiss }, t, dur = 0.34, gain = 0.34) => { hiss(t, dur, { type: 'highpass', freq: 2400, to: 5600, gain, attack: 0.02 }); hiss(t, dur * 0.7, { freq: 1300, to: 700, q: 0.8, gain: gain * 0.6, attack: 0.01 }); };
const ice = ({ pluck, tone }, t, s, dur = 0.7, gain = 0.08) => { pluck(t, up(s), dur, { ratio: 5.2, index: 0.5, gain, soft: 0.1 }); tone(t, up(s) * 2.01, dur * 0.5, { gain: gain * 0.3, attack: 0.003 }); };
/** Trillerpfeife mit Kugel */
const whistle = ({ tone, hiss }, t, dur = 0.3, gain = 0.1) => { tone(t, 2450, dur, { gain, vib: 170, rate: 34, attack: 0.012, hold: 0.85 }); tone(t, 2780, dur, { gain: gain * 0.5, vib: 150, rate: 34, attack: 0.012, hold: 0.85 }); hiss(t, dur, { freq: 3100, q: 2, gain: gain * 0.8, attack: 0.012, hold: 0.8 }); };
/** Motor der Eismaschine, tuckert und zieht an */
const motor = ({ tone, hiss }, t, dur = 0.8, gain = 0.16, { from = 46, to = 74 } = {}) => { tone(t, from, dur, { type: 'sawtooth', gain, to, cut: 260, cutTo: 620, q: 2, vib: 5, rate: 19, attack: 0.06, hold: 0.8 }); tone(t, from * 2, dur, { type: 'square', gain: gain * 0.3, to: to * 2, cut: 380, cutTo: 800, vib: 7, rate: 19, attack: 0.06, hold: 0.8 }); hiss(t, dur, { type: 'lowpass', freq: 420, to: 900, gain: gain * 0.6, attack: dur * 0.3, hold: 0.7 }); };
const crowd = ({ hiss }, t, dur = 1.2, gain = 0.14) => { hiss(t, dur, { freq: 760, to: 1250, q: 0.7, gain, attack: dur * 0.3, hold: 0.55 }); hiss(t, dur, { freq: 1900, q: 0.9, gain: gain * 0.45, attack: dur * 0.35, hold: 0.5 }); };

const sounds = {
  /** David angetippt: Pfiff, Orgel oder ein Schlagschuss */
  pet(kit, t) {
    const r = Math.random();
    if (r < 0.35) { skate(kit, t, 0.18, 0.28); puck(kit, t + 0.17, 0.5); board(kit, t + 0.34, 0.34); } else if (r < 0.7) [[0, 7], [0.11, 9], [0.22, 12], [0.36, 9], [0.47, 12]].forEach(([d, s]) => organ(kit, t + d, s, d === 0.47 ? 0.4 : 0.1, 0.11)); else { kit.tone(t, 2300, 0.14, { gain: 0.1, to: 2900, attack: 0.02, hold: 0.8 }); [12, 19, 24, 28].forEach((s, i) => ice(kit, t + 0.14 + i * 0.06, s, 0.7, 0.13)); }
  },
  tap(kit, t) { puck(kit, t, 0.2, rnd(1.05, 1.25)); },
  /** Jemand kommt dazu: angefahren, gebremst */
  join(kit, t) { skate(kit, t, 0.16, 0.18); skate(kit, t + 0.14, 0.16, 0.22); spray(kit, t + 0.29, 0.26, 0.26); organ(kit, t + 0.32, 7, 0.2, 0.06); organ(kit, t + 0.32, 12, 0.2, 0.05); },
  /** Los geht’s: Anpfiff, Bully, Orgel */
  start(kit, t) {
    whistle(kit, t, 0.22, 0.09); puck(kit, t + 0.28, 0.36); puck(kit, t + 0.36, 0.26, 1.1);
    [[0.44, 0], [0.56, 4], [0.68, 7], [0.8, 12]].forEach(([d, s]) => organ(kit, t + d, s, 0.1, 0.085));
    chord(kit, t + 0.98, [0, 4, 7, 12], 0.62, 0.05); crowd(kit, t + 0.7, 1.1, 0.13);
    skate(kit, t + 0.5, 0.18, 0.14); skate(kit, t + 0.72, 0.18, 0.16);
  },
  handoff(kit, t) { skate(kit, t, 0.18, 0.22); puck(kit, t + 0.16, 0.26, 1.1); ice(kit, t + 0.2, 12, 0.5, 0.1); ice(kit, t + 0.28, 19, 0.6, 0.1); },

  /** Platten verteilen: eine nach der anderen übers Eis */
  deal(kit, t, count = 10) { for (let i = 0; i < Math.min(count, 14); i++) { puck(kit, t + i * 0.042, 0.12, 1.1 + noise(i + 4) * 0.5); kit.hiss(t + i * 0.042, 0.05, { type: 'highpass', freq: rnd(2600, 4200), gain: 0.13 }); } },
  lift(kit, t) { kit.hiss(t, 0.14, { freq: 1200, to: 4600, q: 1, gain: 0.24, attack: 0.05 }); },
  drop(kit, t) { puck(kit, t, 0.36, 0.85); },
  pick(kit, t) { puck(kit, t, 0.28); ice(kit, t + 0.05, 12, 0.4, 0.11); ice(kit, t + 0.13, 19, 0.5, 0.11); },
  /** Was ist wohl drin? Eiswürfel klirren */
  rattle(kit, t) { for (let i = 0; i < 9; i++) { kit.pluck(t + i * 0.042 + rnd(0, 0.014), rnd(1900, 3600), 0.11, { ratio: 2.76, index: 1, gain: rnd(0.14, 0.22) }); kit.hiss(t + i * 0.042, 0.01, { freq: 3600, gain: 0.08, attack: 0.001 }); } },
  /** Das Eis bricht, darunter glitzert es */
  unwrap(kit, t) {
    for (let i = 0; i < 16; i++) kit.hiss(t + rnd(0, 0.3), rnd(0.008, 0.03), { type: 'highpass', freq: rnd(1900, 6200), gain: rnd(0.1, 0.3), attack: 0.001 });
    spray(kit, t + 0.04, 0.36, 0.26);
    [0, 4, 7, 9, 12, 16, 19, 24].forEach((s, i) => ice(kit, t + 0.16 + i * 0.045, 7 + s, 0.7, 0.08));
  },
  slide(kit, t) { skate(kit, t, 0.28, 0.26); skate(kit, t + 0.24, 0.3, 0.3); },
  needle(kit, t) { puck(kit, t, 0.3, 0.7); for (let i = 0; i < 9; i++) kit.hiss(t + rnd(0.05, 0.5), 0.007, { freq: rnd(2200, 5600), gain: rnd(0.06, 0.18), attack: 0.001 }); organ(kit, t + 0.1, 0, 0.3, 0.03); },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { kit.pluck(t, step(4 + Math.min(i, 14)), 0.42, { ratio: 5.2, index: 0.5, gain: 0.16, soft: 0.12 }); puck(kit, t, 0.08, 1.5); },

  /** Spannung: Die Orgel klettert, das Stadion klatscht mit, immer schneller */
  roll(kit, t) {
    for (let x = 0, gap = 0.2, i = 0; x < 1; x += gap, gap = Math.max(0.075, gap * 0.84), i++) { organ(kit, t + x, i, gap * 0.8, 0.045 + i * 0.004); kit.hiss(t + x, 0.035, { freq: 1500, q: 0.8, gain: 0.12 + i * 0.014, attack: 0.001 }); }
    crowd(kit, t, 1.08, 0.13);
  },
  /** Richtig: Schuss, Tor, Horn, Jubel */
  right(kit, t) {
    skate(kit, t, 0.12, 0.2); puck(kit, t + 0.1, 0.46); kit.hiss(t + 0.24, 0.16, { freq: 2600, to: 1400, q: 0.8, gain: 0.22, attack: 0.01 });
    horn(kit, t + 0.3, 0.82, 0.075); crowd(kit, t + 0.28, 1.35, 0.17);
    [[0.42, 7], [0.54, 9], [0.66, 12], [0.84, 9]].forEach(([d, s]) => organ(kit, t + d, s, 0.1, 0.055)); chord(kit, t + 0.96, [4, 7, 12], 0.6, 0.045);
    [24, 28, 31, 36].forEach((s, i) => ice(kit, t + 0.6 + i * 0.07, s, 0.8, 0.045));
  },
  /** Falsch: Pfosten! Der Puck prallt ab, die Orgel sackt zusammen */
  wrong(kit, t) {
    skate(kit, t, 0.1, 0.18); puck(kit, t + 0.08, 0.36);
    for (const [m, v] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) kit.tone(t + 0.2, 620 * m, 0.5, { gain: 0.16 * v, attack: 0.001 });
    board(kit, t + 0.42, 0.34);
    [[0.6, 3], [0.78, 2], [0.96, 1]].forEach(([d, s]) => organ(kit, t + d, s - 5, 0.15, 0.06)); kit.tone(t + 1.14, up(-5), 0.6, { type: 'triangle', gain: 0.13, to: up(-12), vib: 5, attack: 0.02, hold: 0.5 });
  },
  /** Weiß ich nicht: Der Puck trudelt ins Aus */
  pass(kit, t) { puck(kit, t, 0.24, 0.9); kit.hiss(t + 0.03, 0.46, { freq: 3200, to: 1100, q: 1, gain: 0.16, attack: 0.02 }); board(kit, t + 0.44, 0.16); },
  /** Zeit um: Schlusssirene */
  timeup(kit, t) { horn(kit, t, 0.72, 0.1); whistle(kit, t + 0.05, 0.16, 0.05); },
  clock(kit, t, left = 1) { puck(kit, t, 0.3, left % 2 ? 1.25 : 1); ice(kit, t, left % 2 ? 19 : 12, 0.2, 0.06); },

  /** Siegerehrung: Die Orgel spielt auf, das Stadion tobt, am Ende das Horn */
  finale(kit, t) {
    const b = 0.38;
    crowd(kit, t, 3.2, 0.11);
    for (let i = 0; i < 16; i++) kit.hiss(t + i * b * 0.5, 0.04, { freq: i % 2 ? 1700 : 1300, q: 0.8, gain: i % 2 ? 0.15 : 0.09, attack: 0.001 });
    [[0, [-12, 0, 4]], [1, [-5, 0, 4]], [2, [-7, 0, 5]], [3, [-7, -3, 5]], [4, [-5, -1, 2]], [5, [-5, 2, 5]], [6, [-12, 0, 4]], [7, [-5, -1, 5]]].forEach(([at, c]) => chord(kit, t + at * b, c, b * 0.7, 0.02));
    [[0, 7, 0.5], [0.5, 12, 0.5], [1, 16, 1], [2, 17, 0.5], [2.5, 16, 0.5], [3, 12, 1], [4, 14, 0.5], [4.5, 11, 0.5], [5, 7, 1], [6, 12, 0.5], [6.5, 14, 0.5], [7, 11, 1]].forEach(([at, s, len]) => organ(kit, t + at * b, s, b * len * 0.9, 0.05));
    const end = t + 8 * b;
    chord(kit, end, [0, 4, 7, 12, 16], 1.15, 0.032); horn(kit, end + 0.05, 1.1, 0.045); crowd(kit, end - 0.1, 1.5, 0.15);
    for (let i = 0; i < 12; i++) ice(kit, end + 0.05 + i * 0.055, SCALE[i % 5] + 12 * (1 + Math.floor(i / 5)), 0.7, 0.045);
  },
};

/** Zur Feier: Der Motor springt an, das Rundumlicht kreist. Nach lock.dark Millisekunden tobt das Stadion. */
function rollOut(kit, t) {
  for (const [d, g] of [[0, 0.16], [0.2, 0.18], [0.4, 0.2]]) kit.tone(t + d, 74, 0.13, { type: 'sawtooth', gain: g, to: 52, cut: 420, vib: 9, rate: 24, attack: 0.01 });
  motor(kit, t + 0.56, 1.9, 0.19, { from: 42, to: 82 });
  const go = t + 1.15;
  horn(kit, go, 1.05, 0.08); crowd(kit, go, 2.4, 0.17); spray(kit, go, 0.4, 0.24);
  [[0.5, 0], [0.62, 4], [0.74, 7], [0.86, 12], [1.04, 7]].forEach(([d, s]) => organ(kit, go + d, s, 0.1, 0.06)); chord(kit, go + 1.18, [0, 4, 7, 12, 16], 1.3, 0.036);
  for (let i = 0; i < 18; i++) ice(kit, go + 0.3 + i * 0.07, SCALE[i % 5] + 12 * (1 + Math.floor(i / 7)), 0.8, 0.045);
}
/** Solange der Finger wischt: Es schabt, und je mehr frei ist, desto heller klirrt es. near: 0 bis 1 */
function scrape(kit, t, near = 0) { kit.hiss(t, 0.17, { freq: 2100 + near * 900, to: 3900 + near * 1500, q: 0.9, gain: 0.26, attack: 0.05 }); kit.hiss(t, 0.14, { type: 'lowpass', freq: 640, to: 360, gain: 0.14, attack: 0.03 }); if (Math.random() < 0.34 + near * 0.5) ice(kit, t + 0.05, SCALE[Math.floor(Math.random() * 5)] + (near > 0.5 ? 24 : 12), 0.5, 0.07); }

// ---------------------------------------------------------------- Zeichnungen

const IMG = 'skins/davideismeister/img/';
const SIZE = () => `viewBox="0 0 ${innerWidth} ${innerHeight}" preserveAspectRatio="xMidYMin slice"`;
/** Mitte der freien Fläche unter der Zeitleiste. Ist dort kein Platz, geht es hinter der Karte entlang */
const lane = (space, row) => { const below = space(row)[1]; return below.h > 84 ? below.top + Math.min(below.h / 2 + 14, 96) : row.getBoundingClientRect().bottom + 10; };
const SPARK = 'M0-10C.8-2.800 2.800-.8 10 0 2.800.8.8 2.800 0 10-.8 2.800-2.800.8-10 0-2.800-.8-.8-2.800 0-10Z';
/** Schneeflocke aus Strichen, 20 breit */
const FLOCKE = [0, 60, 120].map((a) => { const r = (a * Math.PI) / 180; const p = (x, y) => `${(x * Math.cos(r) - y * Math.sin(r)).toFixed(1)} ${(x * Math.sin(r) + y * Math.cos(r)).toFixed(1)}`; return `M${p(0, -10)}L${p(0, 10)}M${p(-2.8, -9)}L${p(0, -6)}L${p(2.8, -9)}M${p(-2.8, 9)}L${p(0, 6)}L${p(2.8, 9)}`; }).join('');
/** Tor von vorn, Mitte unten bei x, y */
const goal = (x, y, s = 1) => `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s})"><path class="net" d="M-34 0L-28-44H28L34 0M-22-44L-25 0M-11-44L-13 0M0-44V0M11-44L13 0M22-44L25 0M-29-34H29M-31-22H31M-32-10H32"/><path class="frame" d="M-36 2V-48H36V2"/></g>`;
const disc = '<g><ellipse cx="0" cy="3.500" rx="15" ry="6" fill="#02060f"/><path d="M-15-1.500v5h30v-5z" fill="#0b1524"/><ellipse cx="0" cy="-1.500" rx="15" ry="6" fill="#26384f" stroke="#8fe9f8" stroke-width="1"/></g>';

// ---------------------------------------------------------------- Effekte: auf dem Eis

const fx = {
  /** Bully: Der Kreis zieht sich zu, der Puck rast außen herum */
  roll({ layer }) {
    const ticks = Array.from({ length: 4 }, (_, i) => `<path d="M0-41v-7" transform="rotate(${45 + i * 90})"/>`).join('');
    layer('bully', `<svg viewBox="-60 -60 120 120"><circle class="line" r="40" pathLength="100"/><circle r="3" fill="#ff8d2b" stroke="none"/>${ticks}<g class="orbit"><g transform="translate(0 -40) scale(.46)">${disc}</g></g></svg>`, 1300);
  },
  /** Richtig: Schuss von links, mitten ins Tor, das Torlicht kreist */
  right({ layer, space }, row) {
    const w = innerWidth;
    const y = lane(space, row) + 20;
    const x = w * 0.8;
    const flakes = Array.from({ length: 12 }, (_, i) => { const a = -Math.PI * (0.08 + (0.84 * i) / 11); const r = 46 + noise(i + 3) * 44; return `<path class="chip" transform-origin="${x} ${y - 8}" style="--x:${(r * Math.cos(a)).toFixed(0)}px;--y:${(r * Math.sin(a)).toFixed(0)}px" d="${SPARK}" transform="translate(${x} ${y - 14})"/>`; }).join('');
    layer('shot', `<svg ${SIZE()}><path class="trail" pathLength="100" d="M-20 ${y + 2}H${x}"/>${goal(x, y)}<g class="siren"><circle cx="${x}" cy="${y - 56}" r="26" fill="#ff8d2b" opacity=".5"/><path d="M${x - 9} ${y - 49}a9 11 0 0 1 18 0z" fill="#ff8d2b" stroke="#061427" stroke-width="2.500"/></g><g class="slap" style="--from:${(-x - 30).toFixed(0)}px"><g transform="translate(${x} ${y - 8})">${disc}</g></g>${flakes}</svg>`, 1450);
  },
  /** Falsch: An den Pfosten, der Puck prallt ab, im Eis bleibt ein Riss */
  wrong({ layer, space }, row) {
    const w = innerWidth;
    const y = lane(space, row) + 20;
    const x = w * 0.64;
    const crack = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 6.28 + 0.5; let d = `M${x - 36} ${y + 4}`; for (let k = 1; k < 5; k++) d += `L${(x - 36 + k * 13 * Math.cos(a + (noise(i * 5 + k) - 0.5))).toFixed(0)} ${(y + 4 + k * 5 * Math.sin(a + (noise(i * 7 + k) - 0.5))).toFixed(0)}`; return `<path class="crack" pathLength="100" d="${d}"/>`; }).join('');
    layer('shot', `<svg ${SIZE()}>${crack}${goal(x, y)}<path class="clang" d="${SPARK}" transform="translate(${x - 36} ${y - 14}) scale(2.400)"/><g class="bounce" style="--from:${(-x - 20).toFixed(0)}px"><g transform="translate(${x - 52} ${y - 8})">${disc}</g></g></svg>`, 1500);
  },
  /** Siegerehrung: Flutlicht kreist, es schneit Flocken und Eisperlen */
  finale({ layer }) {
    const w = innerWidth;
    const h = innerHeight;
    const beams = [[0.04, -26, 0], [0.3, 8, 0.2], [0.7, -8, 0.1], [0.96, 26, 0.3]].map(([x, tilt, at], i) => `<g transform="translate(${(w * x).toFixed(0)} -6)"><path class="flood" style="--r:${tilt}deg;--at:${at}s" fill="url(#deBeam${i % 2})" d="M-6 0L${-w * 0.15} ${h * 0.86}H${w * 0.15}L6 0Z"/></g>`).join('');
    const snow = Array.from({ length: 22 }, (_, i) => `<g transform="translate(${(noise(i + 5) * w).toFixed(0)} ${(-20 - noise(i + 25) * 60).toFixed(0)}) scale(${(0.5 + noise(i + 45) * 0.9).toFixed(2)})"><path class="snow" style="--at:${(noise(i + 65) * 2.4).toFixed(2)}s;--y:${h + 120}px;--x:${((noise(i + 85) - 0.5) * 90).toFixed(0)}px" stroke="${['#ffffff', '#8fe9f8', '#ffb066'][i % 3]}" d="${FLOCKE}"/></g>`).join('');
    layer('arena', `<svg ${SIZE()}><defs><linearGradient id="deBeam0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9f6ff" stop-opacity=".6"/><stop offset="1" stop-color="#c9f6ff" stop-opacity="0"/></linearGradient><linearGradient id="deBeam1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066" stop-opacity=".55"/><stop offset="1" stop-color="#ffb066" stop-opacity="0"/></linearGradient></defs>${beams}${snow}</svg>`, 6400);
  },
  /** Neue Partie: David fährt mit der Maschine unten durchs Bild, dahinter glänzt das Eis */
  start({ layer }) { layer('drive', `<i class="wet"></i><img src="${IMG}unlock.webp?v=24" alt="">`, 1900); },
  /** Frisch angezogen */
  worn(kit) { fx.start(kit); askTilt(true); },
  /** David angetippt: Eis spritzt, die Tasten blitzen */
  pet({ layer, burst }, img) {
    askTilt();
    if (img.dataset.pic !== 'dj') { burst(img, 16); return; }
    const r = img.getBoundingClientRect();
    const spots = [[38.9, 40], [60.7, 39], [51, 54.5], [26, 72], [73, 72], [50.5, 92], [19, 15], [85.500, 15]].map(([x, y], i) => `<svg viewBox="-12 -12 24 24" style="left:${(r.left + (r.width * x) / 100).toFixed(0)}px;top:${(r.top + (r.height * y) / 100).toFixed(0)}px;--d:${(i * 0.055).toFixed(2)}s"><path d="${i % 2 ? FLOCKE : SPARK}" ${i % 2 ? 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"' : 'fill="#fff"'}/></svg>`).join('');
    layer('blink', spots, 1200);
  },
};

// ---------------------------------------------------------------- Hintergrund

/** Eishalle bei Nacht: Flutlicht von oben, das Spielfeld mit Mittelkreis und blauen Linien, leiser Schnee */
function arena(box) {
  const w = innerWidth;
  const h = innerHeight;
  const top = h * 0.66;       // hier beginnt das Eis
  const mid = w / 2;
  const far = (x) => mid + (x - mid) * 0.56;       // hinten läuft alles zusammen
  const line = (x, color, wide) => `<path d="M${far(x).toFixed(0)} ${top.toFixed(0)}L${(mid + (x - mid) * 1.7).toFixed(0)} ${h}" stroke="${color}" stroke-width="${wide}"/>`;
  const marks = Array.from({ length: 9 }, (_, i) => { const y = top + 14 + noise(i + 4) * (h - top - 20); const x = noise(i + 24) * w; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q${(30 + noise(i + 44) * 50).toFixed(0)} ${(-10 + noise(i + 64) * 8).toFixed(0)} ${(70 + noise(i + 84) * 70).toFixed(0)} ${(2 + noise(i + 94) * 9).toFixed(0)}" stroke="#ffffff" stroke-width="1" opacity=".22"/>`; }).join('');
  const seats = Array.from({ length: 5 }, (_, r) => `<path d="M0 ${(top - 24 - r * 15).toFixed(0)}H${w}" stroke="#7fd8ea" stroke-width="5" stroke-dasharray="3 ${7 + (r % 2)}" opacity="${(0.2 - r * 0.034).toFixed(2)}"/>`).join('');
  const flakes = Array.from({ length: 13 }, (_, i) => `<i style="left:${(3 + noise(i + 3) * 94).toFixed(1)}%;--s:${(0.45 + noise(i + 63) * 0.85).toFixed(2)};--t:${(13 + noise(i + 33) * 12).toFixed(1)}s;--d:${(-noise(i + 93) * 24).toFixed(1)}s;--x:${((noise(i + 53) - 0.5) * 120).toFixed(0)}px"><svg viewBox="-12 -12 24 24"><path d="${FLOCKE}"/></svg></i>`).join('');
  box.innerHTML = `<div class="hall"></div><div class="lamp"></div><div class="lamp two"></div><svg class="rink" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="deIce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7f9e"/><stop offset=".4" stop-color="#1b5577"/><stop offset="1" stop-color="#0c2c4d"/></linearGradient></defs>${seats}<path d="M0 ${top.toFixed(0)}H${w}V${h}H0z" fill="url(#deIce)"/><path d="M0 ${(top - 6).toFixed(0)}H${w}" stroke="#d9f7ff" stroke-width="10"/><path d="M0 ${(top + 1).toFixed(0)}H${w}" stroke="#ff8d2b" stroke-width="3.500"/>${line(mid, '#ff6b5e', 5)}${line(mid - w * 0.34, '#4f9dff', 6)}${line(mid + w * 0.34, '#4f9dff', 6)}<ellipse cx="${mid}" cy="${(top + (h - top) * 0.46).toFixed(0)}" rx="${(w * 0.25).toFixed(0)}" ry="${((h - top) * 0.2).toFixed(0)}" stroke="#4f9dff" stroke-width="3.500"/>${marks}</svg><div class="snowfall">${flakes}</div>`;
}

// ---------------------------------------------------------------- 60 Meter Eis

const METERS = 60; // so lang ist eine Eisfläche
/** Was eine Partie an Eis bringt (f: feats in js/game.js) */
const earn = (f) => f.hits + (f.streak >= 3 ? 3 : 0) + (f.won ? 5 : 0);

/** Die Eisfläche von der Seite: David fährt von rechts nach links. Dahinter spiegelt das Eis, davor ist es stumpf und zerkratzt. */
function rink(n) {
  const X = (m) => 344 - m * 5.3;   // Meter → Stelle im Bild
  const TOP = 92;
  const BOT = 166;
  const x = X(n);
  const at = (m, y) => 180 + (X(m) - 180) * (0.86 + ((y - TOP) / (BOT - TOP)) * 0.2);   // vorn ist das Feld etwas breiter
  const line = (m, color, wide) => `<path d="M${at(m, TOP).toFixed(1)} ${TOP}L${at(m, BOT).toFixed(1)} ${BOT}" stroke="${color}" stroke-width="${wide}"/>`;
  const edge = n < METERS ? `M${at(n, TOP).toFixed(1)} ${TOP}L${at(n, BOT).toFixed(1)} ${BOT}` : `M-9 ${TOP}L-9 ${BOT}`;
  const rough = Array.from({ length: 46 }, (_, i) => { const a = noise(i + 2) * 350; const b = TOP + 5 + noise(i + 52) * (BOT - TOP - 9); return `<path d="M${a.toFixed(0)} ${b.toFixed(0)}q${(8 + noise(i + 72) * 16).toFixed(0)} ${(-5 + noise(i + 92) * 9).toFixed(0)} ${(16 + noise(i + 12) * 26).toFixed(0)} ${(-3 + noise(i + 32) * 6).toFixed(0)}"/>`; }).join('');
  const heaps = Array.from({ length: 9 }, (_, i) => `<ellipse cx="${(14 + i * 39 + noise(i) * 16).toFixed(0)}" cy="${(TOP + 12 + noise(i + 9) * 56).toFixed(0)}" rx="${(7 + noise(i + 19) * 8).toFixed(0)}" ry="3.200"/>`).join('');
  const shine = [[20, 102, 44], [70, 118, 70], [150, 108, 52], [210, 132, 84], [268, 112, 56], [110, 150, 96], [290, 154, 50]].map(([a, b, l]) => `<path d="M${a} ${b}h${l}"/>`).join('');
  const posts = [10, 20, 30, 40, 50].map((m) => { const ok = n >= m; return `<g transform="translate(${at(m, BOT).toFixed(1)} 179)"><text text-anchor="middle" font-size="10" font-weight="800" fill="${ok ? '#8fe9f8' : '#7f9bb8'}" font-family="Avenir Next, sans-serif">${m}</text></g>`; }).join('');
  const size = 92;
  const cart = Math.max(-2, Math.min(360 - size + 6, x - size * 0.9));
  const fans = Array.from({ length: 3 }, (_, r) => Array.from({ length: 26 }, (_, i) => `<circle cx="${(7 + i * 14 + (r % 2) * 7).toFixed(0)}" cy="${26 + r * 15}" r="5" fill="${['#1d4a72', '#24567f', '#2f6a92', '#193f63'][Math.floor(noise(i * 3 + r * 11) * 4)]}"/>`).join('')).join('');
  return `<svg class="eisbahn" viewBox="0 0 360 186"><defs><clipPath id="deDone"><path d="${edge}L400 ${BOT}V${TOP}Z"/></clipPath><linearGradient id="deGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9fdff"/><stop offset="1" stop-color="#7fdcf0"/></linearGradient><linearGradient id="deHolo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8fe9f8"/><stop offset=".35" stop-color="#d8c6ff"/><stop offset=".65" stop-color="#ffffff"/><stop offset="1" stop-color="#ffd0a0"/></linearGradient></defs>
    <rect width="360" height="186" fill="#071a33"/>${fans}<path d="M50 0L-6 92H130L62 0zM298 0L230 92H366L310 0z" fill="#c9f6ff" opacity=".13"/>
    <path d="M0 74H360V93H0z" fill="#eafaff"/><path d="M0 88H360V93H0z" fill="#ff8d2b"/><g font-family="Avenir Next, sans-serif" font-weight="900" font-size="10" fill="#0d2746"><text x="52" y="84.500">HITSALOMON</text><text x="238" y="84.500">EISMEISTER</text></g>
    <path d="M0 ${TOP}H360V${BOT}H0z" fill="#8fa6b6"/><g fill="none" stroke="#f3f8fb" stroke-width="1.300" stroke-linecap="round" opacity=".8">${rough}</g><g fill="#f6fafc">${heaps}</g>
    <g clip-path="url(#deDone)"><path d="M0 ${TOP}H400V${BOT}H0z" fill="url(#deGlow)"/><g stroke="#fff" stroke-width="2.400" stroke-linecap="round" opacity=".9">${shine}</g></g>
    <g opacity=".72">${line(20, '#2a6fe0', 5)}${line(40, '#2a6fe0', 5)}${line(30, '#f0442e', 4)}</g><g opacity=".5">${line(4, '#f0442e', 2)}${line(56, '#f0442e', 2)}</g>
    ${n > 0 && n < METERS ? `<path class="wetline" d="${edge}" stroke="url(#deHolo)" stroke-width="5" stroke-linecap="round"/>` : ''}
    <path d="M0 ${BOT}H360V186H0z" fill="#0b2340"/><path d="M0 ${BOT}H360" stroke="#ff8d2b" stroke-width="3"/>${posts}
    <ellipse cx="${(cart + size * 0.48).toFixed(1)}" cy="160" rx="42" ry="4" fill="#04101f" opacity=".3"/><image href="${IMG}unlock.webp?v=24" x="${cart.toFixed(1)}" y="${160 - size * 0.92}" width="${size}" height="${size}"/></svg>`;
}

const MOODS = [
  [0, 'Nach dem letzten Spiel ist das Eis völlig zerkratzt. David startet die Maschine.'],
  [1, 'Die ersten Meter glänzen schon.'],
  [20, 'Das erste Drittel ist spiegelglatt!'],
  [30, 'Halbzeit! Die Mittellinie ist geschafft.'],
  [40, 'Letztes Drittel, die Halle füllt sich.'],
  [50, 'Nur noch ein paar Meter bis zur Bande!'],
  [METERS, 'Spiegelglatt von Bande zu Bande!'],
];

/** Zugefrorene Scheibe über dem Bild: Reif, Eisblumen und Kratzer. Der Finger wischt sie frei (js/touch.js). */
function frost(c, w, h) {
  const r = w * 0.09;
  c.save();
  c.beginPath(); c.moveTo(r, 0); c.arcTo(w, 0, w, h, r); c.arcTo(w, h, 0, h, r); c.arcTo(0, h, 0, 0, r); c.arcTo(0, 0, w, 0, r); c.closePath(); c.clip();
  const g = c.createLinearGradient(0, 0, w, h);
  [[0, '#dff6fd'], [0.35, '#a9dcec'], [0.6, '#cfeef8'], [1, '#86c4dc']].forEach(([k, color]) => g.addColorStop(k, color));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.lineCap = 'round';
  const feather = (x, y, a, len, deep) => {
    if (len < 4) return;
    const x2 = x + len * Math.cos(a); const y2 = y + len * Math.sin(a);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
    if (deep) for (let k = 1; k < 5; k++) for (const side of [-1, 1]) feather(x + (x2 - x) * k * 0.2, y + (y2 - y) * k * 0.2, a + side * 0.95, len * (0.42 - k * 0.055), deep - 1);
  };
  c.strokeStyle = 'rgb(255 255 255 / 0.85)';
  [[0, 0, 0.75], [1, 0, 2.3], [0, 1, -0.8], [1, 1, -2.35], [0.5, 0, 1.5], [0, 0.55, 0.1], [1, 0.5, 3.1], [0.5, 1, -1.6]].forEach(([x, y, a], i) => { c.lineWidth = Math.max(1, w * 0.0045); feather(x * w, y * h, a, w * (0.3 + noise(i + 3) * 0.14), 2); });
  c.strokeStyle = 'rgb(70 140 170 / 0.35)'; c.lineWidth = 1;
  for (let i = 0; i < 20; i++) { c.beginPath(); c.moveTo(noise(i) * w, noise(i + 20) * h); c.lineTo(noise(i) * w + (noise(i + 40) - 0.3) * w * 0.4, noise(i + 20) * h + (noise(i + 60) - 0.5) * h * 0.2); c.stroke(); }
  c.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) { c.globalAlpha = 0.35 + noise(i + 7) * 0.6; c.beginPath(); c.arc(noise(i + 11) * w, noise(i + 211) * h, 0.6 + noise(i + 311) * w * 0.007, 0, 6.3); c.fill(); }
  c.restore();
}

export default {
  id: 'davideismeister',
  label: 'David Eismeister Holo',
  about: 'Eishalle, Stadionorgel und Holo-Eis',
  color: '#061427',
  rank: 'holo',
  scene: 'radial-gradient(circle at 50% 40%, #2fa8cc, transparent 62%), linear-gradient(#0f4a78, #061427)', // Hintergrund im Skins-Bereich
  dark: true,
  foil: true,
  icons: 'skins/davideismeister/icons',
  manifest: 'skins/davideismeister/manifest.webmanifest',

  /** Belohnung: 60 Meter Eis glätten, jeder richtige Song ist einer davon. Dann die Scheibe freiwischen (js/reward.js) */
  lock: {
    total: METERS,
    perGame: 15, // sonst wäre zu mehreren an einem Handy nach zwei Partien alles glatt
    earn,
    unit: (n) => (n === 1 ? 'ein Meter' : `${n} Meter`),
    picture: rink,
    list: [
      { name: 'Richtiger Song', how: 'Jeder zählt, auch die der anderen an diesem Handy', worth: '+1 m', pic: `${IMG}eis-song.svg?v=24` },
      { name: 'Hattrick', how: 'Drei richtige Songs in Folge', worth: '+3 m', pic: `${IMG}eis-hattrick.svg?v=24` },
      { name: 'Partie gewonnen', how: 'Der Pokal bringt ein Extrastück', worth: '+5 m', pic: `${IMG}eis-pokal.svg?v=24` },
    ],
    words: {
      place: 'Davids Eisfläche',
      many: 'Metern',
      fresh: 'Frisches Eis',
      open: 'Zur Eisfläche',
      status: (n) => MOODS.filter(([from]) => n >= from).pop()[1],
      rule: 'Höchstens 15 Meter je Partie. Was glatt ist, bleibt glatt.',
      ready: 'Wisch das Eis frei',
      start: ['Maschine', 'fahren lassen', 'Die Eismaschine das Bild freifahren lassen'],
    },
    look: 'holo eis',
    how: 'Mach mit David 60 Meter Eis spiegelglatt',
    shadow: `${IMG}locked.webp`,
    still: `${IMG}unlock.webp`,
    foil: `${IMG}unlock-folie.webp?v=24`,
    lights: [[45.9, 35.5, 20], [8.3, 72.3, 13], [24.3, 72.6, 13], [55.4, 54.7, 12], [71.5, 15.3, 8], [40, 79, 9], [66.500, 77, 9], [90, 74, 10], [12, 46, 9]], // Rundumlicht, Scheinwerfer, Glanzpunkte: links, oben, Größe in Prozent
    colors: ['#8fe9f8', '#ffffff', '#ff8d2b', '#d8c6ff', '#4f9dff', '#ffd0a0'],
    gesture: 'wipe',
    ice: frost,
    step: scrape,
    sound: rollOut,
    dark: 1150,
    tremble: 0.35,
    text: 'Spiegelglatt von Bande zu Bande! Neue Bilder, Stadionorgel, Torhorn und ein neues Profilbild. Kipp dein Handy im Hauptmenü, dann schimmert das Eis.',
  },

  /** David in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`, halo: `${IMG}halo.webp`, drive: `${IMG}unlock.webp`,
  },

  back: arena,
  top(box) { box.className = 'kante'; box.replaceChildren(); },
  wake() { const ends = [redraw(arena), shimmer()]; return () => ends.forEach((end) => end()); },

  /** Konfetti: Flocke, Eissplitter, Puck */
  burst: { shapes: ['frost', '', 'puck'], colors: ['#8fe9f8', '#ffffff', '#ff8d2b', '#d8c6ff', '#4f9dff', '#ffd0a0'] },
  fx,

  art: {
    /** Silberne Kopfhörer mit orangem Blitz für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#04101f" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#5fd3e6" stroke-width="7.5" stroke-linecap="round"/><path d="M25 22A36 36 0 0 1 60 11" fill="none" stroke="#f2fdff" stroke-width="2.4" stroke-linecap="round"/><rect x="17" y="44" width="10" height="32" rx="5" fill="#1d2c44" stroke="#04101f" stroke-width="2"/><rect x="73" y="44" width="10" height="32" rx="5" fill="#1d2c44" stroke="#04101f" stroke-width="2"/><rect x="2" y="41" width="20" height="37" rx="10" fill="#cfe6f0" stroke="#04101f" stroke-width="2.5"/><rect x="78" y="41" width="20" height="37" rx="10" fill="#cfe6f0" stroke="#04101f" stroke-width="2.5"/><g fill="#ff8d2b" stroke="#04101f" stroke-width="1.200" stroke-linejoin="round"><path d="M14 47L6.500 61h5L9 72.500 17.500 58h-5z"/><path d="M90 47l-7.500 14h5L85 72.500 93.500 58h-5z"/></g>',
    /** Krone aus Eiszapfen für den ersten Platz */
    crown: '<path d="M12 66L5 30L24 46L33 18L44 42L50 6L56 42L67 18L76 46L95 30L88 66Z" fill="#c9f6ff" stroke="#04101f" stroke-width="4" stroke-linejoin="round"/><path d="M50 6L56 42 50 60zM33 18L44 42 36 60zM67 18L76 46 66 60zM95 30L88 62 80 52z" fill="#7fdcf0"/><path d="M12 62H88V76H12Z" fill="#cfd9e4" stroke="#04101f" stroke-width="4" stroke-linejoin="round"/><path d="M17 66h40" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/><path d="M53 44L44 59h6l-3 13 11-16h-6z" fill="#ff8d2b" stroke="#04101f" stroke-width="2.400" stroke-linejoin="round"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Flutlicht an! Spotify ist verbunden.',
    sfx: 'Stadionorgel, Torhorn und Kufen auf Eis',

    pick: {
      title: 'Welche Scheibe geht aufs Eis?',
    },
    setup: {
      long: 'Das geht in die Verlängerung. Zieht euch warm an!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Der Pokal ist da!`,
    },

    right: ['Tooor!', 'Eiskalt verwandelt!', 'Genau in den Winkel!', 'Spiegelglatt!', 'Hart, aber richtig!', 'Das Torlicht brennt!'],
    wrong: ['Nur der Pfosten.', 'Aufs Glatteis geführt.', 'Zwei Minuten Strafbank.', 'Abseits!', 'Ausgerutscht.', 'Übers Tor.'],
    passed: ['Auszeit!', 'Kurz auf die Bank.', 'Fliegender Wechsel!'],

    awards: {
      fastPick: { icon: '🏒', title: 'Bully gewonnen', text: (d) => `Schnellste Auswahl: ${d.time}. Der Puck lag noch gar nicht auf dem Eis.` },
      slowPick: { icon: '🧊', title: 'Erst mal die Kufen schleifen', text: (d) => `Langsamste Auswahl: ${d.time}. Ordentlich geschliffen ist halb gewonnen.` },
      fast: { icon: '⛸️', title: 'Schlagschuss', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und drin!' : '. Leider vorbei, aber mit 160 Sachen!'}` },
      slow: { icon: '🚜', title: 'Im Tempo der Eismaschine', text: (d) => `${d.time} überlegt bei ${d.song}. Dafür ist jetzt alles schön glatt.` },
      ear: { icon: '🥅', title: 'Hält den Kasten sauber', text: (d) => `${d.hits} von ${d.turns} richtig. Hier kommt kein Song vorbei.` },
      streak: { icon: '🎩', title: 'Hattrick und mehr', text: (d) => `${d.n} richtige Karten in Folge. Die Hüte fliegen aufs Eis.` },
      far: { icon: '🧭', title: 'Auf dem falschen Platz', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} wurde eine Halle weiter gespielt.` },
      digger: { icon: '❄️', title: 'Schneeschieber', text: (d) => `${d.n} Karten zur Seite geräumt, bis die richtige dabei war.` },
    },
  },
};
