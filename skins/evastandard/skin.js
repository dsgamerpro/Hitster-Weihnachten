// Design „Eva Standard“: Eva im blauen Hoodie am DJ-Pult, Comic in Rosa und Blau. Dazu Kaugummiblasen, Klatschen und Pop.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const rnd = (from, to) => from + Math.random() * (to - from);
const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- Töne: Kaugummi-Pop

const G = 392;
const up = (steps) => G * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen G
const SCALE = [0, 2, 4, 7, 9];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Eine Kaugummiblase platzt. f: Tonhöhe */
const pop = ({ tone, hiss }, t, f = 520, gain = 0.26) => { tone(t, f, 0.075, { gain, to: f * 2.7, attack: 0.002, hold: 0.3 }); hiss(t + 0.05, 0.02, { type: 'highpass', freq: 3600, gain: gain * 0.4, attack: 0.001 }); };
/** Und so wird sie aufgeblasen */
const blow = ({ tone, hiss }, t, dur, gain = 0.09) => { tone(t, 210, dur, { type: 'triangle', gain, to: 640, vib: 9, rate: 17, attack: dur * 0.5, hold: 0.9 }); hiss(t, dur, { freq: 700, to: 1900, q: 1.4, gain: gain * 1.1, attack: dur * 0.6 }); };
const clap = ({ hiss }, t, gain = 0.26) => { for (const d of [0, 0.011, 0.024]) hiss(t + d, d > 0.02 ? 0.13 : 0.014, { freq: 1500, q: 0.9, gain, attack: 0.001 }); };
const kick = ({ tone, hiss }, t, gain = 0.4) => { tone(t, 165, 0.2, { gain, to: 50, attack: 0.002 }); hiss(t, 0.01, { freq: 2600, gain: gain * 0.2, attack: 0.001 }); };
const hat = ({ hiss }, t, gain = 0.06) => hiss(t, 0.035, { type: 'highpass', freq: 8800, gain, attack: 0.001 });
const synth = ({ tone }, t, steps, dur = 0.3, gain = 0.036) => steps.forEach((s) => { for (const d of [0.996, 1.005]) tone(t, up(s) * d, dur, { type: 'sawtooth', gain, cut: 3400, cutTo: 1100, attack: 0.008, hold: 0.45 }); });
const bass = ({ tone }, t, s, dur = 0.16, gain = 0.2) => { tone(t, up(s - 24), dur, { type: 'triangle', gain, attack: 0.004, hold: 0.55 }); tone(t, up(s - 12), dur, { type: 'square', gain: gain * 0.16, cut: 700, attack: 0.004, hold: 0.4 }); };
const chime = ({ pluck }, t, s, dur = 0.5, gain = 0.09) => pluck(t, up(s), dur, { ratio: 4, index: 0.5, gain, soft: 0.16 });
/** Herzschlag: bumm-bumm */
const beat = ({ tone }, t, gain = 0.4) => { for (const [d, v] of [[0, 1], [0.17, 0.72]]) { tone(t + d, 118, 0.15, { gain: gain * v, to: 54, attack: 0.004 }); tone(t + d, 240, 0.06, { type: 'triangle', gain: gain * v * 0.3, to: 120, attack: 0.002 }); } };

const sounds = {
  /** Eva angetippt: Blase, plopp, und ein Akkord dazu */
  pet(kit, t) { blow(kit, t, 0.24); pop(kit, t + 0.25, 600, 0.32); if (Math.random() < 0.6) synth(kit, t + 0.36, [12, 16, 19], 0.3, 0.03); },
  /** Knopf: eine kleine Blase */
  tap(kit, t) { pop(kit, t, rnd(560, 700), 0.17); },
  join(kit, t) { pop(kit, t, 480, 0.2); chime(kit, t + 0.07, 12, 0.4, 0.12); chime(kit, t + 0.18, 19, 0.7, 0.12); },
  /** Los geht’s: eins, zwei, plopp und Beat */
  start(kit, t) {
    clap(kit, t, 0.2); clap(kit, t + 0.17, 0.24); pop(kit, t + 0.33, 460, 0.28);
    kick(kit, t + 0.36); bass(kit, t + 0.36, 0, 0.4); synth(kit, t + 0.36, [0, 4, 7, 12], 0.7, 0.034);
    [12, 16, 19, 24].forEach((s, i) => chime(kit, t + 0.42 + i * 0.07, s, 0.5, 0.07));
  },
  handoff(kit, t) { pop(kit, t, 520, 0.18); chime(kit, t + 0.08, 9, 0.35, 0.1); chime(kit, t + 0.17, 16, 0.6, 0.1); },

  /** Platten verteilen: Blasen steigen auf */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      pop(kit, t + i * 0.042, 380 + i * 34, 0.1);
      kit.hiss(t + i * 0.042, 0.045, { freq: rnd(1700, 2900), q: 0.9, gain: 0.16 });
    }
  },
  lift({ hiss }, t) { hiss(t, 0.11, { freq: 1300, to: 3800, gain: 0.25, attack: 0.03 }); },
  drop({ tone, hiss }, t) { tone(t, 230, 0.12, { type: 'triangle', gain: 0.32, to: 96, attack: 0.002 }); hiss(t, 0.03, { freq: 1900, gain: 0.14, attack: 0.001 }); },
  pick(kit, t) { pop(kit, t, 500, 0.24); chime(kit, t + 0.06, 12, 0.25, 0.1); chime(kit, t + 0.14, 16, 0.4, 0.1); },
  /** Was ist wohl drin? Bonbons in der Tüte */
  rattle({ pluck, hiss }, t) { for (let i = 0; i < 8; i++) { pluck(t + i * 0.045 + rnd(0, 0.015), rnd(1500, 2700), 0.07, { ratio: 1.7, index: 1.1, gain: rnd(0.06, 0.12) }); hiss(t + i * 0.045, 0.03, { type: 'highpass', freq: 5200, gain: 0.05, attack: 0.002 }); } },
  /** Raus aus dem Kaugummipapier */
  unwrap(kit, t) {
    kit.hiss(t, 0.3, { freq: 1700, to: 5600, q: 0.6, gain: 0.24, attack: 0.03 });
    for (let i = 0; i < 14; i++) kit.hiss(t + rnd(0, 0.3), rnd(0.008, 0.02), { type: 'highpass', freq: rnd(3000, 7000), gain: rnd(0.07, 0.2), attack: 0.001 });
    [0, 4, 7, 9, 12, 16, 19].forEach((s, i) => chime(kit, t + 0.13 + i * 0.05, 5 + s, 0.45, 0.08));
    pop(kit, t + 0.5, 640, 0.2);
  },
  slide({ hiss }, t) { hiss(t, 0.5, { freq: 460, to: 2900, q: 0.8, gain: 0.38, attack: 0.24 }); },
  needle({ tone, hiss }, t) {
    tone(t, 150, 0.18, { gain: 0.38, to: 56 });
    for (let i = 0; i < 9; i++) hiss(t + rnd(0.04, 0.5), 0.007, { freq: rnd(1900, 4600), gain: rnd(0.07, 0.2), attack: 0.001 });
  },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { const f = step(Math.min(i, 14)); kit.pluck(t, f, 0.3, { ratio: 4, index: 0.5, gain: 0.15, soft: 0.16 }); kit.tone(t, f, 0.06, { type: 'triangle', gain: 0.1, to: f * 1.5, attack: 0.002 }); },

  /** Spannung: Das Herz klopft schneller, die Blase wird immer größer */
  roll(kit, t) {
    [0, 0.4, 0.72].forEach((d, i) => beat(kit, t + d, 0.3 + i * 0.07));
    kit.tone(t, 190, 1.05, { type: 'triangle', gain: 0.13, to: 860, vib: 10, rate: 16, attack: 0.7, hold: 0.95 });
    kit.hiss(t, 1.05, { freq: 600, to: 4200, q: 1.1, gain: 0.16, attack: 0.95 });
  },
  /** Richtig: Plopp! Vier Takte Pop zum Mitklatschen */
  right(kit, t) {
    pop(kit, t, 560, 0.3); kick(kit, t + 0.06); bass(kit, t + 0.06, 0); synth(kit, t + 0.06, [0, 4, 7, 12], 0.17);
    clap(kit, t + 0.25, 0.24); bass(kit, t + 0.25, 5); synth(kit, t + 0.25, [0, 5, 9, 12], 0.17);
    kick(kit, t + 0.44, 0.34); bass(kit, t + 0.44, 7, 0.4); synth(kit, t + 0.44, [2, 7, 11, 14], 0.17);
    clap(kit, t + 0.63, 0.26); bass(kit, t + 0.63, 0, 0.5); synth(kit, t + 0.63, [4, 7, 12, 16], 0.7, 0.038);
    [12, 16, 19, 24, 28].forEach((s, i) => chime(kit, t + 0.64 + i * 0.06, s, 0.6, 0.075));
  },
  /** Falsch: Die Blase platzt mitten ins Gesicht, der Rest eiert davon */
  wrong(kit, t) {
    blow(kit, t, 0.2, 0.1); kit.hiss(t + 0.2, 0.1, { freq: 1500, q: 0.5, gain: 0.5, attack: 0.001 }); kit.tone(t + 0.2, 300, 0.09, { gain: 0.3, to: 90, attack: 0.001 });
    kit.tone(t + 0.33, up(2), 0.26, { type: 'triangle', gain: 0.2, to: up(0), vib: 9, rate: 8, attack: 0.02, hold: 0.6 });
    kit.tone(t + 0.62, up(-3), 0.62, { type: 'triangle', gain: 0.22, to: up(-10), vib: 12, rate: 7, attack: 0.02, hold: 0.5 });
  },
  /** Weiß ich nicht: Die Blase geht lautlos ein */
  pass({ tone, hiss }, t) { tone(t, 620, 0.42, { type: 'triangle', gain: 0.15, to: 200, vib: 14, rate: 15, attack: 0.02, hold: 0.4 }); hiss(t, 0.4, { freq: 1900, to: 600, q: 1.2, gain: 0.12, attack: 0.03 }); },
  timeup(kit, t) { for (let i = 0; i < 6; i++) { chime(kit, t + i * 0.1, i % 2 ? 19 : 16, 0.2, 0.17); hat(kit, t + i * 0.1, 0.08); } pop(kit, t + 0.64, 420, 0.32); },
  /** Die letzten Sekunden: Herzklopfen */
  clock(kit, t, left = 1) { beat(kit, t, 0.34); chime(kit, t, left % 2 ? 16 : 12, 0.12, 0.09); },

  /** Siegerehrung: acht Schläge Pop, am Ende platzen alle Blasen */
  finale(kit, t) {
    const b = 0.45;
    for (let i = 0; i < 8; i++) { kick(kit, t + i * b, 0.36); hat(kit, t + (i + 0.5) * b, 0.1); if (i % 2) clap(kit, t + i * b, 0.24); }
    [[0, 0, [0, 4, 7, 12]], [2, 7, [2, 7, 11, 14]], [4, 9, [0, 4, 9, 12]], [6, 5, [0, 5, 9, 12]]].forEach(([at, root, chord]) => {
      for (const off of [0, 0.75, 1.5]) synth(kit, t + (at + off) * b, chord, 0.22, 0.026);
      for (const off of [0, 0.5, 1, 1.5]) bass(kit, t + (at + off) * b, root > 4 ? root - 12 : root, b * 0.4, 0.15);
    });
    [[0, 16], [0.5, 16], [1, 19], [1.5, 21], [2, 19], [3, 14], [3.5, 16], [4, 16], [4.5, 16], [5, 19], [5.5, 24], [6, 21], [6.5, 19], [7, 16], [7.5, 14]].forEach(([at, s]) => chime(kit, t + at * b, s, 0.35, 0.1));
    const end = t + 8 * b;
    kick(kit, end); clap(kit, end, 0.28); bass(kit, end, 0, 0.7); synth(kit, end, [0, 4, 7, 12, 16], 1.1, 0.03);
    for (let i = 0; i < 9; i++) pop(kit, end + 0.12 + i * 0.075 + rnd(0, 0.03), rnd(420, 980), 0.13);
  },
};

// ---------------------------------------------------------------- Effekte: Klangwelle mit Herz

const HEART = 'M50 88C20 64 8 47 8 30 8 16 18 8 29 8c9 0 17 5 21 14 4-9 12-14 21-14 11 0 21 8 21 22 0 17-12 34-42 58z';
/** Höhe der Balken: außen niedrig, zum Herzen hin wilder */
const waves = (n, seed) => Array.from({ length: n }, (_, i) => `<i style="--h:${(0.16 + 0.84 * noise(i * 3 + seed) * (0.35 + 0.65 * (i / n))).toFixed(2)};--d:${(i * -0.07).toFixed(2)}s"></i>`).join('');
/** Welle, Herz, Welle unter der Zeitleiste. Ist dort kein Platz, schaut sie nur hinter den Karten hervor */
const pulse = ({ layer, space }, row, cls) => {
  const below = space(row)[1];
  const y = below.h > 80 ? below.top + Math.min(below.h / 2, 84) : row.getBoundingClientRect().bottom;
  layer(`pulse ${cls}`, `<div style="top:${Math.round(y)}px"><p>${waves(16, 5)}</p><svg viewBox="0 0 100 96"><path d="${HEART}"/><path class="crack" d="M50 20l-9 15 15 10-12 15 8 26"/></svg><p>${waves(16, 9)}</p></div>`, 1450);
};
const fx = {
  right(kit, row) { pulse(kit, row, 'up'); },
  wrong(kit, row) { pulse(kit, row, 'flat'); },
  /** Eva angetippt: Herzen steigen auf */
  pet({ layer }, img) {
    const r = img.getBoundingClientRect();
    const hearts = Array.from({ length: 9 }, (_, i) => `<svg viewBox="0 0 100 96" style="left:${Math.round(r.left + r.width * (0.12 + 0.76 * noise(i + 3)))}px;top:${Math.round(r.top + r.height * (0.45 + 0.3 * noise(i + 23)))}px;--s:${(0.55 + noise(i + 43) * 0.75).toFixed(2)};--d:${(i * 0.055).toFixed(2)}s;--x:${Math.round((noise(i + 63) - 0.5) * 60)}px"><path d="${HEART}"/></svg>`).join('');
    layer('love', hearts, 1700);
  },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/evastandard/img/';

export default {
  id: 'evastandard',
  label: 'Eva Standard',
  about: 'Eva am DJ-Pult, Comic in Rosa und Blau',
  color: '#f4f6ff',
  rank: 'figur',
  scene: 'radial-gradient(circle at 50% 30%, #9fdcff, transparent 58%), linear-gradient(115deg, #2d5bd9 0 58%, #fff 58% 61%, #ff5299 61%)', // Hintergrund im Skins-Bereich
  icons: 'skins/evastandard/icons',
  manifest: 'skins/evastandard/manifest.webmanifest',

  /** Eva in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Schräge Fläche in Blau und Rosa, davor eine Klangwelle, die im Takt atmet, solange Musik läuft */
  back(box) {
    box.innerHTML = `<div class="slab"></div><div class="lines"><i></i><i></i><i></i></div><div class="raster"></div><div class="wave"><p>${waves(13, 2)}</p><p>${waves(13, 7)}</p></div>`;
  },
  top(box) { box.className = 'tape'; box.replaceChildren(); },

  /** Konfetti: Herz, Note, Punkt */
  burst: { shapes: ['', 'note', 'dot'], colors: ['#ff5299', '#2d5bd9', '#9fdcff', '#111939', '#ffb3d1', '#ff5299'] },
  fx,

  art: {
    /** Rosa Kopfhörer mit Herz für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#111939" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#ff5299" stroke-width="7.5" stroke-linecap="round"/><path d="M26 22A36 36 0 0 1 50 11" fill="none" stroke="#ffc1da" stroke-width="2.6" stroke-linecap="round"/><rect x="16" y="44" width="11" height="32" rx="5" fill="#111939"/><rect x="73" y="44" width="11" height="32" rx="5" fill="#111939"/><rect x="2" y="42" width="19" height="35" rx="9.5" fill="#ff5299" stroke="#111939" stroke-width="2.5"/><rect x="79" y="42" width="19" height="35" rx="9.5" fill="#ff5299" stroke="#111939" stroke-width="2.5"/><path d="M11.500 65.500c-4-3-5.500-5.200-5.500-7.400 0-3.500 4.200-4.200 5.500-1.400 1.300-2.800 5.500-2.100 5.500 1.400 0 2.200-1.500 4.400-5.500 7.400zM88.500 65.500c-4-3-5.500-5.200-5.500-7.400 0-3.500 4.200-4.200 5.500-1.400 1.300-2.800 5.500-2.100 5.500 1.400 0 2.200-1.500 4.400-5.500 7.400z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>',
    /** Goldene Krone mit rosa Herz für den ersten Platz */
    crown: '<path d="M12 66L6 24L31 43L50 11L69 43L94 24L88 66Z" fill="#ffd257" stroke="#111939" stroke-width="4" stroke-linejoin="round"/><path d="M12 64H88V76H12Z" fill="#2d5bd9" stroke="#111939" stroke-width="4" stroke-linejoin="round"/><path d="M18 70H82" stroke="#9fdcff" stroke-width="3" stroke-dasharray="3 5"/><path d="M50 60c-9-7-12-11.500-12-16.500 0-7.500 9-9 12-3 3-6 12-4.500 12 3C62 48.500 59 53 50 60z" fill="#ff5299" stroke="#111939" stroke-width="2.6" stroke-linejoin="round"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Kopfhörer sitzen! Spotify ist verbunden.',
    sfx: 'Kaugummiblasen, Klatschen und Pop',

    pick: {
      title: 'Welche Platte wird dein Lieblingslied?',
    },
    setup: {
      long: 'Das wird ein langer Abend. Hoodie an, Kaugummi raus!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Mit ganz viel Herz!`,
    },

    right: ['Herztreffer!', 'Voll mein Song!', 'Daumen hoch von Eva!', 'Genau im Takt!', 'Das ging direkt ins Herz!', 'Pop-Profi!'],
    wrong: ['Plopp, geplatzt.', 'Ups, verhört.', 'Herzschmerz.', 'Eva beißt die Zähne zusammen.', 'Falscher Takt, richtiger Mut.', 'Aus dem Takt geraten.'],
    passed: ['Eva grübelt auch noch.', 'Augen zu und weiter träumen.', 'Beim nächsten Refrain klappt’s!'],

    awards: {
      fastPick: { icon: '💘', title: 'Liebe auf den ersten Blick', text: (d) => `Schnellste Auswahl: ${d.time}. Diese Platte oder keine.` },
      slowPick: { icon: '🌼', title: 'Liebt mich, liebt mich nicht', text: (d) => `Langsamste Auswahl: ${d.time}. Jede Platte wurde einzeln befragt.` },
      fast: { icon: '💓', title: 'Schneller als der Herzschlag', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🫧', title: 'Die größte Kaugummiblase', text: (d) => `${d.time} überlegt bei ${d.song}. So lange hält sonst keine.` },
      ear: { icon: '🎧', title: 'Mit Herz und Kopfhörer', text: (d) => `${d.hits} von ${d.turns} richtig. Da sitzt jeder Ton.` },
      streak: { icon: '💖', title: 'Im siebten Pop-Himmel', text: (d) => `${d.n} richtige Karten in Folge.` },
      far: { icon: '💔', title: 'Herzschmerz des Abends', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} hätte so gern zurückgeschrieben.` },
      digger: { icon: '🍬', title: 'Wühlt in der Bonbontüte', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
