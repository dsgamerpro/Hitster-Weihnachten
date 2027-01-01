// Design „Rena Superwoman Holo“: Rena als Superheldin über der nächtlichen Stadt, in Königsblau, Scharlachrot und Gold. Dazu Blechbläser, Pauken und Flugwind.
// Gesperrt, bis an diesem Handy alle fünf Felder in Renas Comic ausgemalt sind: siehe lock und js/reward.js.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

import { askTilt, shimmer, redraw } from '../holo.js?v=24';

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: Bläser, Pauke, Harfe und Flugwind

const B = 233.08;
const up = (steps) => B * 2 ** (steps / 12);          // Halbtöne über dem kleinen B
const SCALE = [0, 2, 4, 7, 9];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Blechbläser im Kino: zwei Stimmen, leicht verstimmt, gehen auf wie ein Vorhang */
const brass = ({ tone }, t, s, dur = 0.3, gain = 0.07) => { for (const d of [0.995, 1.005]) tone(t, up(s) * d, dur, { type: 'sawtooth', gain, cut: 480, cutTo: 2900, q: 0.8, attack: 0.022, hold: 0.72 }); tone(t, up(s - 12), dur, { type: 'sawtooth', gain: gain * 0.7, cut: 420, cutTo: 1100, attack: 0.025, hold: 0.72 }); };
const timpani = ({ tone, hiss }, t, s = 0, gain = 0.34) => { tone(t, up(s - 12) * 1.12, 0.62, { gain, to: up(s - 12), attack: 0.003 }); tone(t, up(s - 12) * 1.5, 0.3, { gain: gain * 0.35, attack: 0.003 }); hiss(t, 0.05, { type: 'lowpass', freq: 700, gain: gain * 0.7, attack: 0.001 }); };
const harp = ({ pluck }, t, s, dur = 0.8, gain = 0.09) => pluck(t, up(s), dur, { ratio: 3, index: 0.7, gain, soft: 0.16 });
/** Zitternde Streicher, sie kommen von unten und ziehen an */
const strings = ({ tone }, t, s, dur, gain = 0.05, cutTo = 2400) => { for (const d of [0.994, 1.006]) tone(t, up(s) * d, dur, { type: 'sawtooth', gain, cut: 500, cutTo, attack: dur * 0.5, hold: 0.93, vib: up(s) * 0.011, rate: 13 }); };
/** Rena fliegt vorbei */
const whoosh = ({ hiss, tone }, t, dur = 0.5, gain = 0.3, { low = 320, high = 2400 } = {}) => { hiss(t, dur * 0.6, { freq: low, to: high, q: 1.3, gain, attack: dur * 0.38 }); hiss(t + dur * 0.4, dur * 0.6, { freq: high, to: low * 1.3, q: 1.3, gain: gain * 0.85, attack: dur * 0.12 }); tone(t, 90, dur, { type: 'triangle', gain: gain * 0.4, to: 210, attack: dur * 0.4, hold: 0.6 }); };
/** Faustschlag: Bumm und Papierknall */
const pow = ({ tone, hiss }, t, gain = 0.42) => { tone(t, 190, 0.26, { gain, to: 44, attack: 0.002 }); hiss(t, 0.11, { type: 'lowpass', freq: 2600, to: 380, q: 0.7, gain: gain * 0.9, attack: 0.001 }); hiss(t, 0.03, { type: 'highpass', freq: 2400, gain: gain * 0.5, attack: 0.001 }); };
const star = ({ tone, pluck }, t, s, gain = 0.06, dur = 0.9) => { tone(t, up(s), dur, { gain, attack: 0.004 }); tone(t, up(s) * 2.01, dur * 0.6, { gain: gain * 0.4, attack: 0.004 }); pluck(t, up(s) * 2, dur * 0.3, { ratio: 3.5, index: 0.5, gain: gain * 0.5, soft: 0.1 }); };
/** Der Ruf: kurz, kurz, lang. Kommt beim Start, bei „Richtig“ und zur Siegerehrung vor */
const call = (kit, t, { b = 0.11, gain = 0.075, end = 0.8 } = {}) => { brass(kit, t, 0, b * 0.95, gain * 0.8); brass(kit, t + b, 4, b * 0.95, gain * 0.85); brass(kit, t + b * 2, 7, b * 1.8, gain * 0.9); brass(kit, t + b * 4, 14, end, gain); brass(kit, t + b * 4, 9, end, gain * 0.6); };

const sounds = {
  /** Rena angetippt: mal ein Klaps, mal ein Sternenfunkeln, mal der Ruf */
  pet(kit, t) {
    const r = Math.random();
    if (r < 0.4) { whoosh(kit, t, 0.24, 0.24, { high: 3000 }); pow(kit, t + 0.17, 0.4); star(kit, t + 0.24, 24, 0.09); } else if (r < 0.7) call(kit, t, { b: 0.08, gain: 0.09, end: 0.4 }); else [12, 16, 19, 24, 28].forEach((s, i) => star(kit, t + i * 0.055, s, 0.09, 0.6));
  },
  tap(kit, t) { harp(kit, t, 12 + [0, 4, 7][Math.floor(Math.random() * 3)], 0.16, 0.16); kit.hiss(t, 0.02, { freq: 2400, gain: 0.08, attack: 0.001 }); },
  /** Jemand kommt dazu: landet neben Rena */
  join(kit, t) { whoosh(kit, t, 0.3, 0.2); timpani(kit, t + 0.25, 0, 0.3); brass(kit, t + 0.27, 7, 0.22, 0.06); brass(kit, t + 0.27, 4, 0.22, 0.045); },
  /** Los geht’s: Pauken, der Ruf, und ab in die Luft */
  start(kit, t) {
    timpani(kit, t, 0, 0.3); timpani(kit, t + 0.12, 0, 0.22); timpani(kit, t + 0.24, 7, 0.32);
    call(kit, t + 0.28, { gain: 0.07, end: 0.85 }); timpani(kit, t + 0.72, 2, 0.32);
    whoosh(kit, t + 0.74, 0.7, 0.24, { high: 3200 });
    [14, 19, 21, 26, 31].forEach((s, i) => star(kit, t + 0.86 + i * 0.06, s, 0.04));
  },
  handoff(kit, t) { whoosh(kit, t, 0.22, 0.2); harp(kit, t + 0.14, 7, 0.4, 0.14); harp(kit, t + 0.22, 14, 0.6, 0.14); },

  /** Platten verteilen: Harfe rauf */
  deal(kit, t, count = 10) { for (let i = 0; i < Math.min(count, 14); i++) { kit.pluck(t + i * 0.042, step(3 + i), 0.5, { ratio: 3, index: 0.6, gain: 0.1, soft: 0.16 }); kit.hiss(t + i * 0.042, 0.045, { freq: rnd(1700, 2900), q: 0.9, gain: 0.16 }); } },
  lift(kit, t) { kit.hiss(t, 0.14, { freq: 600, to: 2800, q: 1.2, gain: 0.26, attack: 0.05 }); },
  drop(kit, t) { timpani(kit, t, 0, 0.3); },
  pick(kit, t) { timpani(kit, t, 0, 0.24); harp(kit, t + 0.05, 12, 0.3, 0.13); harp(kit, t + 0.13, 19, 0.5, 0.13); },
  /** Was ist wohl drin? Röntgenblick: surrt und knistert */
  rattle(kit, t) { kit.tone(t, 620, 0.42, { type: 'triangle', gain: 0.12, to: 940, vib: 70, rate: 26, attack: 0.03, hold: 0.6 }); for (let i = 0; i < 8; i++) kit.hiss(t + i * 0.048 + rnd(0, 0.015), 0.014, { type: 'highpass', freq: rnd(2600, 5200), gain: rnd(0.08, 0.16), attack: 0.001 }); },
  /** Heldenhaft aufgerissen: Ratsch, Wumm, Sterne */
  unwrap(kit, t) {
    kit.hiss(t, 0.3, { freq: 900, to: 5200, q: 0.8, gain: 0.34, attack: 0.12 });
    for (let i = 0; i < 12; i++) kit.hiss(t + rnd(0, 0.28), rnd(0.008, 0.02), { type: 'highpass', freq: rnd(2800, 6800), gain: rnd(0.06, 0.18), attack: 0.001 });
    pow(kit, t + 0.28, 0.34);
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => star(kit, t + 0.32 + i * 0.045, 7 + s, 0.055, 0.7));
  },
  slide(kit, t) { whoosh(kit, t, 0.58, 0.38, { high: 2900 }); },
  needle(kit, t) { kit.tone(t, 130, 0.12, { gain: 0.34, to: 62, attack: 0.002 }); for (let i = 0; i < 9; i++) kit.hiss(t + rnd(0.04, 0.5), 0.007, { freq: rnd(2200, 5600), gain: rnd(0.06, 0.18), attack: 0.001 }); harp(kit, t + 0.1, 12, 0.5, 0.07); },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { kit.pluck(t, step(4 + Math.min(i, 14)), 0.42, { ratio: 3, index: 0.7, gain: 0.16, soft: 0.14 }); kit.hiss(t, 0.05, { freq: 1500, to: 2600, gain: 0.1, attack: 0.01 }); },

  /** Spannung: Paukenwirbel und Streicher, gleich wird es ernst */
  roll(kit, t) {
    for (let x = 0, i = 0; x < 0.98; x += 0.062, i++) kit.tone(t + x, 122, 0.11, { gain: 0.1 + i * 0.016, to: 112, attack: 0.003 });
    strings(kit, t, 0, 1.05, 0.055); strings(kit, t, 7, 1.05, 0.045); strings(kit, t, 13, 1.05, 0.035, 3200);
    kit.hiss(t, 1.05, { freq: 500, to: 3400, q: 1.4, gain: 0.18, attack: 0.95 });
  },
  /** Richtig: Schlag und der Ruf in voller Besetzung */
  right(kit, t) {
    pow(kit, t, 0.3); timpani(kit, t, 0, 0.26);
    call(kit, t + 0.04, { gain: 0.082, end: 0.9 }); timpani(kit, t + 0.48, 2, 0.36); brass(kit, t + 0.48, 2, 0.9, 0.05);
    whoosh(kit, t + 0.5, 0.6, 0.2, { high: 3200 });
    [14, 19, 21, 26, 31, 33].forEach((s, i) => star(kit, t + 0.54 + i * 0.06, s, 0.045));
  },
  /** Falsch: Graf Misston greift daneben, die Posaune rutscht ab */
  wrong(kit, t) {
    for (const [s, d] of [[-5, 1], [-4, 1.01], [1, 0.99]]) kit.tone(t, up(s) * d, 0.34, { type: 'sawtooth', gain: 0.06, cut: 1300, cutTo: 500, attack: 0.008, hold: 0.6 });
    kit.tone(t + 0.36, up(-3), 0.72, { type: 'sawtooth', gain: 0.13, to: up(-12), cut: 1100, cutTo: 340, vib: 6, rate: 6, attack: 0.03, hold: 0.55 });
    timpani(kit, t + 1.02, -7, 0.34);
  },
  /** Weiß ich nicht: Auch Heldinnen machen mal Pause */
  pass(kit, t) { whoosh(kit, t, 0.5, 0.18, { low: 260, high: 1100 }); harp(kit, t + 0.12, 9, 0.4, 0.11); harp(kit, t + 0.28, 4, 0.5, 0.11); },
  /** Zeit um: Alarm in der Zentrale */
  timeup(kit, t) { for (const d of [0, 0.24, 0.48]) { kit.tone(t + d, up(12), 0.11, { type: 'square', gain: 0.07, cut: 2400, attack: 0.004, hold: 0.8 }); kit.tone(t + d + 0.11, up(6), 0.11, { type: 'square', gain: 0.07, cut: 2400, attack: 0.004, hold: 0.8 }); } },
  clock(kit, t, left = 1) { timpani(kit, t, left % 2 ? 0 : -5, 0.3); harp(kit, t, left % 2 ? 24 : 19, 0.16, 0.1); },

  /** Siegerehrung: die ganze Titelmusik */
  finale(kit, t) {
    const b = 0.36;
    for (let i = 0; i < 9; i++) timpani(kit, t + i * b, [0, 0, 5, 5, -3, -3, 7, 7, 0][i], i % 2 ? 0.16 : 0.24);
    [[0, [0, 7]], [2, [5, 9]], [4, [-3, 4]], [6, [2, 7]]].forEach(([at, chord]) => chord.forEach((s) => strings(kit, t + at * b, s, b * 1.95, 0.02, 1700)));
    [[0, 0, 0.5], [0.5, 4, 0.5], [1, 7, 1], [2, 9, 1.5], [3.5, 7, 0.5], [4, 4, 0.5], [4.5, 7, 0.5], [5, 12, 1], [6, 11, 0.5], [6.5, 9, 0.5], [7, 14, 1]].forEach(([at, s, len]) => brass(kit, t + at * b, s, b * len * 0.94, 0.058));
    const end = t + 8 * b;
    [0, 4, 7, 12, 16].forEach((s) => brass(kit, end, s, 1.15, 0.034)); pow(kit, end, 0.28);
    whoosh(kit, end + 0.15, 0.8, 0.18, { high: 3400 });
    for (let i = 0; i < 13; i++) star(kit, end + 0.1 + i * 0.055, SCALE[i % 5] + 12 * (1 + Math.floor(i / 5)), 0.036);
  },
};

/** Zur Feier: Rena schießt hoch, es donnert über der Stadt. Nach lock.dark Millisekunden ist sie da, mit der vollen Titelmusik. */
function takeOff(kit, t) {
  pow(kit, t, 0.34); whoosh(kit, t, 1.1, 0.34, { low: 260, high: 4200 });
  for (let x = 0.1, i = 0; x < 0.9; x += 0.058, i++) kit.tone(t + x, 122, 0.1, { gain: 0.06 + i * 0.014, to: 112, attack: 0.003 });
  strings(kit, t + 0.1, 7, 0.9, 0.05, 3200);
  const go = t + 0.95;
  pow(kit, go, 0.34); call(kit, go, { b: 0.12, gain: 0.085, end: 0.5 });
  [[1.0, [0, 4, 7]], [1.24, [2, 5, 9]], [1.48, [4, 7, 12]]].forEach(([d, c]) => c.forEach((s) => brass(kit, go + d, s, d > 1.4 ? 1.3 : 0.22, 0.042)));
  timpani(kit, go + 0.5, 2, 0.3); timpani(kit, go + 1, 0, 0.28); timpani(kit, go + 1.24, 2, 0.28); timpani(kit, go + 1.48, 0, 0.38);
  for (let i = 0; i < 18; i++) star(kit, go + 0.6 + i * 0.07, SCALE[i % 5] + 12 * (1 + Math.floor(i / 7)), 0.042);
}
/** Solange der Finger nach oben wischt: Es rauscht, und die Töne steigen mit. near: 0 bis 1 */
function rising(kit, t, near = 0) { kit.hiss(t, 0.2, { freq: 500 + near * 900, to: 1400 + near * 2200, q: 1.3, gain: 0.14 + near * 0.16, attack: 0.08 }); harp(kit, t, SCALE[Math.round(near * 9) % 5] + (near > 0.5 ? 12 : 0), 0.5, 0.13); brass(kit, t, near * 7, 0.12, 0.02 + near * 0.03); }

// ---------------------------------------------------------------- Zeichnungen

const IMG = 'skins/renasuperwoman/img/';
const SIZE = () => `viewBox="0 0 ${innerWidth} ${innerHeight}" preserveAspectRatio="xMidYMin slice"`;
/** Mitte der freien Fläche unter der Zeitleiste. Ist dort kein Platz, geht es hinter der Karte entlang */
const lane = (space, row) => { const below = space(row)[1]; return below.h > 84 ? below.top + Math.min(below.h / 2 + 14, 96) : row.getBoundingClientRect().bottom + 10; };
const SPARK = 'M0-10C.8-2.800 2.800-.8 10 0 2.800.8.8 2.800 0 10-.8 2.800-2.800.8-10 0-2.800-.8-.8-2.800 0-10Z';
const STAR = 'M0-10L2.900-3.700 9.500-3.100 4.500 1.400 6 8 0 4.600-6 8-4.500 1.400-9.500-3.100-2.900-3.700Z';
const NOTE = 'M-3 6a4 3 0 1 1-1.500-2.500V-9L6-11.500V3.500a4 3 0 1 1-1.500-2.500V-7L-1.500-5.400V4z';
/** Gezackte Sprechblase um den Nullpunkt: n Zacken, außen a × b, innen etwas kleiner */
const blast = (a, b, n = 12, seed = 1, deep = 0.7) => `M${Array.from({ length: n * 2 }, (_, i) => { const w = (i * Math.PI) / n - Math.PI / 2; const k = i % 2 ? deep : 0.9 + noise(i + seed) * 0.2; return `${(a * k * Math.cos(w)).toFixed(1)} ${(b * k * Math.sin(w)).toFixed(1)}`; }).join('L')}Z`;

/** Die Dächer der Stadt. w × h groß, unten bündig. lit: so viele Fenster leuchten (0 bis 1) */
function city(w, h, seed = 0, lit = 0.4, dark = '#0a1136', lamp = '#ffd24d') {
  let roofs = `M0 ${h}`;
  let panes = '';
  for (let x = 0, i = seed; x < w; i++) {
    const wide = Math.min(w - x, 22 + Math.round(noise(i) * 30));
    const y = Math.round(h * (0.08 + noise(i + 31) * 0.58));
    const mast = noise(i + 61) > 0.72 ? `V${y}h${wide / 2 - 1}v-${Math.round(h * 0.07)}h2v${Math.round(h * 0.07)}H${x + wide}` : `V${y}H${x + wide}`;
    roofs += `${mast}`;
    for (let wy = y + 8; wy < h - 6; wy += 11) for (let wx = x + 6; wx < x + wide - 6; wx += 9) if (noise(wx * 3.1 + wy * 7.7 + i) < lit) panes += `M${wx} ${wy}h4v5h-4z`;
    x += wide;
  }
  return `<path fill="${dark}" d="${roofs}V${h}Z"/><path fill="${lamp}" opacity=".62" d="${panes}"/>`;
}

// ---------------------------------------------------------------- Effekte: wie im Comic

const SHOUTS = ['ZACK!', 'WUMM!', 'KLING!', 'WUSCH!', 'BÄM!'];
/** Lautwort auf gezacktem Stern, Mitte bei x, y */
const shout = (word, x, y, size = 1, seed = 3) => `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${size})"><g class="shout"><path fill="#0a1136" d="${blast(104, 58, 13, seed)}" transform="translate(5 6)"/><path fill="#ffd24d" stroke="#0a1136" stroke-width="4" d="${blast(102, 56, 13, seed)}"/><path fill="#ff3b4e" d="${blast(82, 42, 13, seed)}"/><text text-anchor="middle" y="12" font-size="35">${word}</text></g></g>`;

const fx = {
  /** Alle Linien zeigen zur Mitte, wie im Comic kurz vor dem großen Moment */
  roll({ layer }) {
    const rays = Array.from({ length: 34 }, (_, i) => { const a = ((i + noise(i) * 0.8) / 34) * 2 * Math.PI; const w = 0.012 + noise(i + 7) * 0.022; const r = 9 + noise(i + 19) * 6; const p = (ang, rad) => `${(50 + rad * Math.cos(ang)).toFixed(1)} ${(50 + rad * Math.sin(ang)).toFixed(1)}`; return `<path fill="${['#ffd24d', '#ffffff', '#ff5b6b', '#9ec5ff'][i % 4]}" d="M${p(a, r)}L${p(a - w, 96)}L${p(a + w, 96)}Z"/>`; }).join('');
    layer('focus', `<svg viewBox="0 0 100 100">${rays}</svg>`, 1300);
  },
  /** Richtig: Rena saust vorbei und zieht goldene Notenlinien hinter sich her */
  right({ layer, space }, row) {
    const w = innerWidth;
    const y = lane(space, row);
    const path = (d) => `M-20 ${(y + 26 + d).toFixed(0)}C${w * 0.3} ${(y + 44 + d).toFixed(0)} ${w * 0.5} ${(y - 46 + d).toFixed(0)} ${w * 0.72} ${(y - 14 + d).toFixed(0)}S${w} ${(y - 60 + d).toFixed(0)} ${w + 30} ${(y - 76 + d).toFixed(0)}`;
    const staff = [-16, -8, 0, 8, 16].map((d, i) => `<path class="staff" pathLength="100" style="--at:${(i * 0.025).toFixed(3)}s" d="${path(d)}"/>`).join('');
    const notes = [[0.16, 30], [0.36, 2], [0.55, -24], [0.78, -18]].map(([x, d], i) => `<g transform="translate(${(w * x).toFixed(0)} ${(y + d).toFixed(0)}) scale(1.5)"><path class="note" style="--at:${(0.16 + i * 0.1).toFixed(2)}s" d="${NOTE}"/></g>`).join('');
    const stars = Array.from({ length: 7 }, (_, i) => `<g transform="translate(${(w * (0.08 + i * 0.14)).toFixed(0)} ${(y - 30 + noise(i + 5) * 62).toFixed(0)}) scale(${(0.8 + noise(i + 15)).toFixed(2)})"><path class="glint" style="--at:${(0.2 + i * 0.07).toFixed(2)}s" d="${SPARK}"/></g>`).join('');
    layer('flight', `<svg ${SIZE()}>${staff}<path class="cape" pathLength="100" d="${path(0)}"/>${notes}${stars}</svg>`, 1450);
  },
  /** Falsch: Graf Misston schickt eine Wolke, es regnet schiefe Noten */
  wrong({ layer, space }, row) {
    const x = innerWidth / 2;
    const y = lane(space, row);
    const drops = [-46, -16, 18, 48].map((d, i) => `<g transform="translate(${x + d} ${y + 6}) rotate(${[-24, 18, -12, 30][i]}) scale(1.25)"><path class="sour" style="--at:${(0.2 + i * 0.09).toFixed(2)}s" d="${NOTE}"/></g>`).join('');
    layer('flight', `<svg ${SIZE()}>${drops}<g class="gloom" transform-origin="${x} ${y}"><path d="M${x - 62} ${y + 4}a19 19 0 0 1 4-37 27 27 0 0 1 50-13 24 24 0 0 1 42 9 21 21 0 0 1 22 41z"/><path class="bolt" d="M${x + 6} ${y - 24}l-15 24h11l-8 22 24-31H${x + 7}l9-15z"/></g></svg>`, 1500);
  },
  /** Siegerehrung: Die Stadt geht an, Scheinwerfer suchen den Himmel ab */
  finale({ layer }) {
    const w = innerWidth;
    const h = innerHeight;
    const beams = [[0.1, 24, 0], [0.34, -10, 0.25], [0.68, 12, 0.1], [0.92, -24, 0.35]].map(([x, tilt, at], i) => `<g transform="translate(${(w * x).toFixed(0)} ${h})"><path class="beam" style="--r:${tilt}deg;--at:${at}s" fill="url(#rsBeam${i % 2})" d="M-7 0L${-w * 0.16} ${-h * 0.92}H${w * 0.16}L7 0Z"/></g>`).join('');
    layer('skyline', `<svg ${SIZE()}><defs><linearGradient id="rsBeam0" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe9a6" stop-opacity=".75"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></linearGradient><linearGradient id="rsBeam1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff8d99" stop-opacity=".6"/><stop offset="1" stop-color="#ff8d99" stop-opacity="0"/></linearGradient></defs>${beams}<g transform="translate(0 ${h - 120})"><g class="town">${city(w, 124, 4, 0.72)}</g></g></svg>`, 6400);
  },
  /** Neue Partie: ein Ring aus Notenlinien fliegt auf einen zu */
  start({ layer }) {
    const ring = [30, 33, 36, 39, 42].map((r) => `<ellipse cx="50" cy="50" rx="${r}" ry="${(r * 0.62).toFixed(1)}"/>`).join('');
    const notes = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.28; return `<path fill="${i % 2 ? '#ff5b6b' : '#ffd24d'}" stroke="none" transform="translate(${(50 + 36 * Math.cos(a)).toFixed(1)} ${(50 + 22.5 * Math.sin(a)).toFixed(1)}) scale(.42)" d="${i % 3 ? NOTE : STAR}"/>`; }).join('');
    layer('ringout', `<svg viewBox="0 0 100 100">${ring}${notes}</svg>`, 1300);
  },
  /** Frisch angezogen */
  worn(kit) { fx.start(kit); askTilt(true); },
  /** Rena angetippt: ein Lautwort springt aus dem Pult */
  pet({ layer }, img) {
    askTilt();
    const r = img.getBoundingClientRect();
    const size = Math.min(1, Math.max(0.5, r.width / 300));
    const x = Math.max(108 * size, Math.min(innerWidth - 108 * size, r.left + r.width * (0.2 + Math.random() * 0.6)));
    const y = r.top + r.height * (0.74 + Math.random() * 0.12); // über dem Pult, nie vor dem Gesicht
    layer('word', `<svg ${SIZE()}>${shout(SHOUTS[Math.floor(Math.random() * SHOUTS.length)], x, y, size, Math.floor(Math.random() * 40))}</svg>`, 950);
  },
};

// ---------------------------------------------------------------- Hintergrund

/** Nacht über der Stadt: Rasterpunkte wie gedruckt, Sterne, ein Scheinwerfer mit dem Zeichen am Himmel */
function night(box) {
  const w = innerWidth;
  const h = innerHeight;
  const tall = Math.round(Math.min(h * 0.2, 170));
  const stars = Array.from({ length: 30 }, (_, i) => `<path transform="translate(${(noise(i + 2) * w).toFixed(0)} ${(noise(i + 42) * h * 0.74).toFixed(0)}) scale(${(0.12 + noise(i + 82) * 0.36).toFixed(2)})" fill="${['#ffffff', '#ffe08a', '#bcd0ff'][i % 3]}" opacity="${(0.35 + noise(i + 22) * 0.6).toFixed(2)}" d="${i % 4 ? SPARK : STAR}"/>`).join('');
  box.innerHTML = `<div class="sky"></div><div class="dots"></div><svg class="stars" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice">${stars}</svg><div class="seeker"></div><svg class="roofs far" viewBox="0 0 ${w} ${tall}" preserveAspectRatio="xMidYMax slice">${city(w, tall, 20, 0.16, '#1a2b78', '#9ec5ff')}</svg><svg class="roofs" viewBox="0 0 ${w} ${Math.round(tall * 0.72)}" preserveAspectRatio="xMidYMax slice">${city(w, Math.round(tall * 0.72), 3, 0.3)}</svg>`;
}

// ---------------------------------------------------------------- Renas Comic

/** Fünf Superkräfte, in beliebiger Reihenfolge. got: geschafft? (f: feats in js/game.js) */
const POWERS = [
  { id: 'ohr', name: 'Superohr', how: 'Gleich den ersten eigenen Song der Partie richtig einsortieren', got: (f) => f.first },
  { id: 'zeit', name: 'Zeitreise', how: 'Richtige Songs aus drei verschiedenen Jahrzehnten in einer Partie', got: (f) => f.decades >= 3 },
  { id: 'mut', name: 'Jetzt erst recht', how: 'Nach einem falsch gelegten Song gleich den nächsten eigenen richtig', got: (f) => f.comeback },
  { id: 'blick', name: 'Röntgenblick', how: 'Song richtig einsortieren, der höchstens ein Jahr neben einer deiner Karten liegt', got: (f) => f.closest <= 1 },
  { id: 'faust', name: 'Superschlag', how: 'Die Partie mit mindestens zwei Karten Vorsprung gewinnen', got: (f) => f.won && f.lead >= 2 },
].map((p) => ({ ...p, pic: `${IMG}kraft-${p.id}.svg?v=24` }));

const PLOT = ['Graf Misston hat der Stadt die Musik gestohlen. Nur Rena kann helfen!', 'Ein erster Ton ist zurück. Graf Misston wird nervös.', 'Rena ist ihm auf der Spur.', 'Die halbe Stadt summt schon wieder mit.', 'Nur noch ein Feld bis zum Finale!', 'Ende gut, alles klingt! Rena ist bereit zum Abheben.'];

/** Das Heft: fünf Felder. Ist eine Kraft geschafft, wird ihr Feld bunt, sonst ist es nur eine Bleistiftskizze. */
function comic(done) {
  // Feld: Ecken, Farbe, Bild (Name, links, oben, Größe), Lautwort (Text, x, y, Drehung), Kasten mit Erzähltext (x, y, Breite)
  const PANELS = [
    { id: 'ohr', at: '8 8 122 8 110 92 8 92', ink: ['#2f63ff', '#9ef0ff'], pic: ['playing', 2, 10, 92], word: ['KLING!', 86, 80, -8], x: 59, y: 50 },
    { id: 'zeit', at: '128 8 244 8 232 92 116 92', ink: ['#7a3ff2', '#9ef0ff'], pic: ['choose', 120, 14, 92], word: ['WUSCH!', 200, 84, -7], x: 180, y: 50 },
    { id: 'mut', at: '250 8 352 8 352 92 238 92', ink: ['#ff8a1f', '#fff0a8'], pic: ['correct', 268, 12, 90], word: ['HOPP!', 276, 27, -12], x: 298, y: 50 },
    { id: 'blick', at: '8 98 134 98 150 190 8 190', ink: ['#0fa08a', '#c9ff7a'], pic: ['thinking', 6, 104, 98], word: ['ZAPP!', 108, 178, -8], x: 74, y: 144 },
    { id: 'faust', at: '140 98 352 98 352 190 156 190', ink: ['#e3142e', '#ffd24d'], pic: ['winner', 196, 96, 112], word: ['BÄM!', 318, 130, 10], x: 250, y: 144 },
  ];
  const defs = PANELS.map((p) => `<clipPath id="rs-${p.id}"><path d="M${p.at}Z"/></clipPath>`).join('');
  const draw = (p, i) => {
    const ok = done.includes(p.id);
    const [img, ix, iy, size] = p.pic;
    const rays = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.283 + i; const q = (b) => `${(p.x + 170 * Math.cos(b)).toFixed(0)} ${(p.y + 170 * Math.sin(b)).toFixed(0)}`; return `M${p.x} ${p.y}L${q(a)}L${q(a + 0.26)}Z`; }).join('');
    const scene = ok
      ? `<path d="M${p.at}Z" fill="${p.ink[0]}"/><path d="${rays}" fill="${p.ink[1]}" opacity=".5"/><rect x="0" y="0" width="360" height="200" fill="url(#rs-dots)"/><image href="${IMG}${img}.webp?v=24" x="${ix}" y="${iy}" width="${size}" height="${size}"/>`
      : `<path d="M${p.at}Z" fill="#e9e4d6"/><path d="${rays}" fill="none" stroke="#b9b2a0" stroke-width=".8" stroke-dasharray="5 3"/><image href="${IMG}${img}.webp?v=24" x="${ix}" y="${iy}" width="${size}" height="${size}" filter="url(#rs-pencil)" opacity=".34"/><text x="${p.x}" y="${p.y + 15}" text-anchor="middle" font-size="42" fill="#5d5747" class="ask">?</text>`;
    const [word, wx, wy, turn] = p.word;
    const label = ok ? `<g class="wordart" transform="translate(${wx} ${wy}) rotate(${turn})"><path d="${blast(37, 18, 11, i * 5 + 2, 0.78)}" fill="#fff" stroke="#0a1136" stroke-width="2"/><text text-anchor="middle" y="5.500" font-size="15" fill="#e3142e">${word}</text></g>` : '';
    return `<g clip-path="url(#rs-${p.id})">${scene}</g><path d="M${p.at}Z" fill="none" stroke="#0a1136" stroke-width="3.200" stroke-linejoin="round"/>${label}`;
  };
  return `<svg class="comic" viewBox="0 0 360 198"><defs>${defs}<pattern id="rs-dots" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3.500" cy="3.500" r="1.300" fill="#fff" opacity=".28"/></pattern><filter id="rs-pencil" color-interpolation-filters="sRGB"><feColorMatrix values="0 0 0 0 .28  0 0 0 0 .27  0 0 0 0 .25  0 0 0 1 0"/></filter></defs><rect width="360" height="198" fill="#fbf7ea"/>${PANELS.map(draw).join('')}</svg>`;
}

export default {
  id: 'renasuperwoman',
  label: 'Rena Superwoman Holo',
  about: 'Großstadtnacht, Heldenmusik und Holo-Cape',
  color: '#0a1238',
  rank: 'holo',
  scene: 'radial-gradient(circle at 50% 38%, #3f7bff, transparent 62%), linear-gradient(#1d3aa8, #0a1238)', // Hintergrund im Skins-Bereich
  dark: true,
  foil: true,
  icons: 'skins/renasuperwoman/icons',
  manifest: 'skins/renasuperwoman/manifest.webmanifest',

  /** Belohnung: fünf Felder im Comic ausmalen, dann Rena mit einem Wisch nach oben abheben lassen (js/reward.js) */
  lock: {
    parts: POWERS,
    picture: comic,
    words: {
      place: 'Renas Comic',
      many: 'Feldern',
      fresh: 'Neues Feld',
      open: 'Zum Comic',
      status: (n) => PLOT[n],
      rule: 'Jede Superkraft malt ein Feld aus. Die Reihenfolge ist egal, höchstens zwei je Partie.',
      ready: 'Wisch nach oben',
      start: ['Hoch', 'hinaus', 'Rena abheben lassen'],
    },
    look: 'holo heldin',
    how: 'Male mit deinen Superkräften Renas Comic aus',
    shadow: `${IMG}locked.webp`,
    still: `${IMG}unlock.webp`,
    foil: `${IMG}unlock-folie.webp?v=24`,
    lights: [[22.3, 82.6, 12], [53.7, 90.2, 15], [85.7, 80.7, 12], [9, 68.2, 10], [50.2, 68.2, 13], [11.5, 36.5, 9], [39, 51, 8], [58, 51, 8], [91.6, 37.9, 10], [74.6, 85.2, 8]], // Sterne im Bild: links, oben, Größe in Prozent
    colors: ['#ffd24d', '#ff3b4e', '#3f7bff', '#ffffff', '#ffe9a6', '#9ef0ff'],
    gesture: 'lift',
    step: rising,
    sound: takeOff,
    dark: 950,
    tremble: 0.5,
    text: 'Graf Misston ist besiegt! Neue Bilder, Heldenmusik, Comic-Effekte und ein neues Profilbild. Kipp dein Handy im Hauptmenü, dann schimmert das Cape.',
  },

  /** Rena in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`, halo: `${IMG}halo.webp`,
  },

  back: night,
  top(box) { box.className = 'hem'; box.replaceChildren(); },
  wake() { const ends = [redraw(night), shimmer()]; return () => ends.forEach((end) => end()); },

  /** Konfetti: Stern, Note, Papierschnipsel */
  burst: { shapes: ['star', '', 'tune'], colors: ['#ffd24d', '#ff3b4e', '#3f7bff', '#ffffff', '#ffe9a6', '#9ef0ff'] },
  fx,

  art: {
    /** Goldene Kopfhörer mit roter Note für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#0a1136" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#f6bf3a" stroke-width="7.5" stroke-linecap="round"/><path d="M25 22A36 36 0 0 1 60 11" fill="none" stroke="#fff3cf" stroke-width="2.4" stroke-linecap="round"/><rect x="17" y="44" width="10" height="32" rx="5" fill="#e3142e" stroke="#0a1136" stroke-width="2"/><rect x="73" y="44" width="10" height="32" rx="5" fill="#e3142e" stroke="#0a1136" stroke-width="2"/><rect x="2" y="41" width="20" height="37" rx="10" fill="#fff3cf" stroke="#0a1136" stroke-width="2.5"/><rect x="78" y="41" width="20" height="37" rx="10" fill="#fff3cf" stroke="#0a1136" stroke-width="2.5"/><g fill="#e3142e"><path d="M9 67a3.200 2.600 0 1 1-1-2V53l8-2v12.500a3.200 2.600 0 1 1-1-2V54.500L9 56z"/><path d="M85 67a3.200 2.600 0 1 1-1-2V53l8-2v12.500a3.200 2.600 0 1 1-1-2V54.500L85 56z"/></g>',
    /** Goldenes Diadem mit Stern für den ersten Platz */
    crown: '<path d="M8 72C6 52 10 40 18 32L34 44 50 10 66 44 82 32C90 40 94 52 92 72 64 62 36 62 8 72Z" fill="#f6bf3a" stroke="#0a1136" stroke-width="4" stroke-linejoin="round"/><path d="M14 64C38 55 62 55 86 64" fill="none" stroke="#fff3cf" stroke-width="3" stroke-linecap="round"/><path d="M50 26l5.600 12 13 1.400-9.700 8.800 2.800 12.800L50 54.500 38.300 61l2.800-12.800-9.700-8.800 13-1.400z" fill="#e3142e" stroke="#0a1136" stroke-width="2.600" stroke-linejoin="round"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Zentrale an alle: Spotify ist verbunden.',
    sfx: 'Heldenfanfare, Pauken und Flugwind',

    pick: {
      title: 'Welche Platte rettest du?',
    },
    setup: {
      long: 'Das wird eine lange Mission. Packt Proviant ein!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Die Stadt ist gerettet!`,
    },

    right: ['Superkraft!', 'Volltreffer!', 'Heldenhaft!', 'BÄM! Richtig!', 'Die Stadt jubelt!', 'Wie im Flug!'],
    wrong: ['Graf Misston lacht.', 'Bruchlandung!', 'Cape verheddert.', 'Haarscharf vorbeigeflogen.', 'Falsche Zeit gerettet.', 'Kryptisch, dieser Song.'],
    passed: ['Auch Helden machen Pause.', 'Erst mal das Cape bügeln.', 'Die Zentrale übernimmt.'],

    awards: {
      fastPick: { icon: '⚡', title: 'Schneller als jeder Notruf', text: (d) => `Schnellste Auswahl: ${d.time}. Da hatte das Telefon noch nicht einmal geklingelt.` },
      slowPick: { icon: '📞', title: 'Musste sich erst umziehen', text: (d) => `Langsamste Auswahl: ${d.time}. Die Telefonzelle war besetzt.` },
      fast: { icon: '🚀', title: 'Im Tiefflug durchs Ziel', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber das Cape sah toll aus!'}` },
      slow: { icon: '🦥', title: 'Rettung mit Anlauf', text: (d) => `${d.time} überlegt bei ${d.song}. Die Stadt hat geduldig gewartet.` },
      ear: { icon: '👂', title: 'Superohr', text: (d) => `${d.hits} von ${d.turns} richtig. Hört Schallplatten durch drei Wände.` },
      streak: { icon: '🦸', title: 'Unaufhaltsam', text: (d) => `${d.n} richtige Karten in Folge. Graf Misston hat gekündigt.` },
      far: { icon: '🌃', title: 'In der falschen Stadt gelandet', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} wäre eine Wolke weiter gewesen.` },
      digger: { icon: '🔎', title: 'Spurensuche', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
