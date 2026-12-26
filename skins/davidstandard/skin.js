// Design „David Standard“: David im schwarzen Polo am DJ-Pult, Comic in Petrol, Eisblau und Orange. Dazu Blitz und
// Zielflagge, E-Gitarre, Schlagzeug und Donner.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const rnd = (from, to) => from + Math.random() * (to - from);
const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- Töne: Rock

const E = 164.81;
const up = (steps) => E * 2 ** (steps / 12);          // Halbtöne über dem kleinen E
const SCALE = [0, 3, 5, 7, 10];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Powerchord auf der E-Gitarre: Grundton, Quinte, Oktave. cut: wie weit der Verstärker aufgedreht ist */
const chord = ({ tone }, t, s, dur = 0.3, gain = 0.045, cut = 2900) => { for (const x of [0, 7, 12]) for (const d of [0.996, 1.005]) tone(t, up(s + x) * d, dur, { type: 'sawtooth', gain, cut, cutTo: cut * 0.42, q: 1.3, attack: 0.004, hold: 0.55 }); };
/** Dasselbe mit dem Handballen abgedämpft: tschak */
const mute = (kit, t, s, gain = 0.06) => { chord(kit, t, s, 0.085, gain, 1000); kit.hiss(t, 0.016, { freq: 2300, gain: gain * 1.2, attack: 0.001 }); };
/** Einzelner Ton, singend */
const solo = ({ tone }, t, s, dur = 0.28, gain = 0.095) => { tone(t, up(s), dur, { type: 'sawtooth', gain, cut: 3600, cutTo: 1900, q: 2.2, vib: dur > 0.25 ? 7 : 0, rate: 6, attack: 0.006, hold: 0.7 }); tone(t, up(s) * 1.004, dur, { type: 'square', gain: gain * 0.4, cut: 2300, attack: 0.006, hold: 0.7 }); };
const kick = ({ tone, hiss }, t, gain = 0.42) => { tone(t, 150, 0.19, { gain, to: 46, attack: 0.002 }); hiss(t, 0.012, { freq: 2400, gain: gain * 0.24, attack: 0.001 }); };
const snare = ({ tone, hiss }, t, gain = 0.24) => { tone(t, 215, 0.1, { type: 'triangle', gain: gain * 0.9, to: 140, attack: 0.001 }); hiss(t, 0.15, { type: 'highpass', freq: 1900, gain, attack: 0.001 }); };
const hat = ({ hiss }, t, gain = 0.06) => hiss(t, 0.035, { type: 'highpass', freq: 8600, gain, attack: 0.001 });
const crash = ({ hiss }, t, dur = 0.9, gain = 0.12) => { hiss(t, dur, { type: 'highpass', freq: 5200, gain, attack: 0.002 }); hiss(t, dur * 0.5, { freq: 3400, q: 0.6, gain: gain * 0.7, attack: 0.002 }); };
/** Es funkt: Knistern und ein Zischen von oben nach unten */
const zap = ({ tone, hiss }, t, dur = 0.16, gain = 0.2) => {
  for (let i = 0; i < 9; i++) hiss(t + rnd(0, dur), rnd(0.006, 0.016), { type: 'highpass', freq: rnd(2400, 6500), gain: gain * rnd(0.5, 1), attack: 0.001 });
  tone(t, 2300, dur, { type: 'sawtooth', gain: gain * 0.28, to: 190, cut: 5200, vib: 150, rate: 88, attack: 0.002, hold: 0.4 });
};
const thunder = ({ tone, hiss }, t, dur = 1, gain = 0.4) => {
  hiss(t, dur, { type: 'lowpass', freq: 1500, to: 90, gain, attack: 0.012 });
  hiss(t + dur * 0.14, dur * 0.8, { type: 'lowpass', freq: 420, to: 70, gain: gain * 0.8, attack: 0.06 });
  tone(t, 74, dur * 0.8, { gain: gain * 0.5, to: 32, attack: 0.012 });
};
const sticks = ({ pluck, hiss }, t, gain = 0.2) => { pluck(t, 1650, 0.06, { ratio: 1.6, index: 0.7, gain }); hiss(t, 0.01, { freq: 3600, gain: gain * 0.4, attack: 0.001 }); };

const sounds = {
  /** David angetippt: ein Funke springt über */
  pet(kit, t) { zap(kit, t, 0.2, 0.24); if (Math.random() < 0.6) { solo(kit, t + 0.18, 12, 0.1, 0.08); solo(kit, t + 0.28, 15, 0.3, 0.09); } else thunder(kit, t + 0.12, 0.7, 0.26); },
  /** Knopf: der Fußschalter am Verstärker */
  tap({ tone, hiss }, t) { tone(t, 330, 0.06, { type: 'square', gain: 0.13, to: 220, cut: 1600, attack: 0.001 }); hiss(t, 0.014, { freq: 2700, gain: 0.12, attack: 0.001 }); },
  /** Jemand steigt ein: Kabel rein, Akkord */
  join(kit, t) { zap(kit, t, 0.05, 0.1); mute(kit, t + 0.06, 0); chord(kit, t + 0.17, 5, 0.38, 0.034); },
  /** Los geht’s: Der Schlagzeuger zählt ein */
  start(kit, t) {
    sticks(kit, t); sticks(kit, t + 0.17); snare(kit, t + 0.3, 0.16);
    kick(kit, t + 0.38); crash(kit, t + 0.38, 0.8, 0.1); chord(kit, t + 0.38, 0, 0.75, 0.05); solo(kit, t + 0.42, 24, 0.6, 0.05);
  },
  handoff(kit, t) { mute(kit, t, 7, 0.045); solo(kit, t + 0.1, 12, 0.3, 0.085); },

  /** Platten verteilen: ein Wirbel über alle Trommeln */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      kit.tone(t + i * 0.042, 300 - i * 13, 0.075, { type: 'triangle', gain: 0.18, to: 170 - i * 7, attack: 0.001 });
      kit.hiss(t + i * 0.042, 0.04, { freq: rnd(1700, 2900), q: 0.9, gain: 0.15 });
    }
  },
  lift({ hiss }, t) { hiss(t, 0.11, { freq: 1200, to: 3700, gain: 0.26, attack: 0.03 }); },
  drop({ tone, hiss }, t) { tone(t, 180, 0.13, { gain: 0.36, to: 66, attack: 0.002 }); hiss(t, 0.03, { freq: 1700, gain: 0.14, attack: 0.001 }); },
  pick(kit, t) { mute(kit, t, 0, 0.05); solo(kit, t + 0.07, 12, 0.08, 0.075); solo(kit, t + 0.15, 17, 0.22, 0.075); },
  /** Was ist wohl drin? Schrauben in der Werkzeugkiste */
  rattle({ pluck, hiss }, t) { for (let i = 0; i < 8; i++) { pluck(t + i * 0.045 + rnd(0, 0.015), rnd(1700, 3300), 0.06, { ratio: 1.47, index: 1.4, gain: rnd(0.05, 0.1) }); hiss(t + i * 0.045, 0.02, { freq: 3600, gain: 0.09, attack: 0.001 }); } },
  /** Hülle auf: ein Lauf die Gitarre hinauf, am Ende funkt es */
  unwrap(kit, t) {
    kit.hiss(t, 0.3, { freq: 1500, to: 5400, q: 0.6, gain: 0.24, attack: 0.03 });
    [0, 3, 5, 7, 10, 12, 15].forEach((s, i) => solo(kit, t + 0.1 + i * 0.05, 12 + s, 0.075, 0.06));
    solo(kit, t + 0.45, 29, 0.32, 0.06); zap(kit, t + 0.44, 0.14, 0.13);
  },
  slide({ hiss }, t) { hiss(t, 0.5, { freq: 430, to: 2700, q: 0.8, gain: 0.4, attack: 0.24 }); },
  /** Nadel drauf: Der Verstärker brummt kurz an */
  needle({ tone, hiss }, t) {
    tone(t, 145, 0.18, { gain: 0.36, to: 54 }); tone(t + 0.04, 100, 0.34, { type: 'sawtooth', gain: 0.045, cut: 600, attack: 0.08, hold: 0.4 });
    for (let i = 0; i < 9; i++) hiss(t + rnd(0.04, 0.5), 0.007, { freq: rnd(1900, 4600), gain: rnd(0.07, 0.2), attack: 0.001 });
  },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot({ tone, hiss }, t, i = 0) { const f = step(Math.min(i, 14)) * 2; tone(t, f, 0.12, { type: 'sawtooth', gain: 0.1, cut: 2600, cutTo: 700, q: 2, attack: 0.003, hold: 0.3 }); tone(t, f, 0.09, { type: 'triangle', gain: 0.1, attack: 0.002 }); hiss(t, 0.012, { freq: 2600, gain: 0.07, attack: 0.001 }); },

  /** Spannung: Das Gewitter zieht auf, die Gitarre koppelt zurück */
  roll(kit, t) {
    for (let i = 0; i < 20; i++) kit.hiss(t + i * 0.05, 0.05, { type: 'highpass', freq: 1700, gain: 0.03 + i * 0.0075, attack: 0.001 });
    kit.hiss(t, 1.05, { type: 'lowpass', freq: 90, to: 560, gain: 0.3, attack: 0.6 });
    kit.tone(t, up(0), 1.05, { type: 'sawtooth', gain: 0.1, to: up(24), cut: 700, cutTo: 4200, q: 1.6, vib: 5, rate: 7, attack: 0.4, hold: 0.95 });
  },
  /** Richtig: Der Blitz schlägt ein, vier Akkorde */
  right(kit, t) {
    zap(kit, t, 0.12, 0.2); kick(kit, t + 0.05); crash(kit, t + 0.05, 0.7, 0.09); chord(kit, t + 0.05, 0, 0.16);
    snare(kit, t + 0.25, 0.2); chord(kit, t + 0.25, 3, 0.16);
    kick(kit, t + 0.45, 0.36); chord(kit, t + 0.45, 5, 0.16);
    snare(kit, t + 0.65, 0.24); kick(kit, t + 0.65, 0.3); crash(kit, t + 0.65, 0.9, 0.1); chord(kit, t + 0.65, 0, 0.85, 0.05);
    [12, 15, 17, 19, 24].forEach((s, i) => solo(kit, t + 0.66 + i * 0.065, s, i === 4 ? 0.5 : 0.075, 0.06));
  },
  /** Falsch: Kurzschluss. Der Akkord sackt ab, dann ist der Strom weg */
  wrong(kit, t) {
    zap(kit, t, 0.24, 0.26); kit.tone(t, 90, 0.16, { gain: 0.34, to: 40, attack: 0.002 });
    for (const x of [0, 7, 12]) for (const d of [0.994, 1.007]) kit.tone(t + 0.16, up(x) * d, 0.95, { type: 'sawtooth', gain: 0.05, to: up(x - 19), cut: 2500, cutTo: 260, q: 1.4, attack: 0.006, hold: 0.45 });
    kit.hiss(t + 1.02, 0.02, { freq: 1900, gain: 0.2, attack: 0.001 }); thunder(kit, t + 0.9, 0.75, 0.16);
  },
  /** Weiß ich nicht: Verstärker aus */
  pass({ tone, hiss }, t) { hiss(t, 0.014, { freq: 2300, gain: 0.16, attack: 0.001 }); tone(t + 0.02, up(12), 0.38, { type: 'sawtooth', gain: 0.12, to: up(0), cut: 1900, cutTo: 260, q: 1.6, attack: 0.008, hold: 0.4 }); },
  timeup(kit, t) { for (let i = 0; i < 6; i++) { kit.tone(t + i * 0.1, up(i % 2 ? 31 : 36), 0.07, { type: 'square', gain: 0.075, cut: 3200, attack: 0.002, hold: 0.6 }); hat(kit, t + i * 0.1, 0.08); } chord(kit, t + 0.64, -5, 0.34, 0.04, 2000); kick(kit, t + 0.64, 0.3); },
  /** Die letzten Sekunden: gedämpfte Saiten im Takt */
  clock(kit, t, left = 1) { mute(kit, t, left % 2 ? 3 : 0, 0.055); hat(kit, t, 0.09); },

  /** Siegerehrung: acht Schläge Rock, am Ende donnert es */
  finale(kit, t) {
    const b = 0.42;
    crash(kit, t, 0.9, 0.09);
    for (let i = 0; i < 8; i++) { if (i % 2) snare(kit, t + i * b, 0.2); else kick(kit, t + i * b, 0.38); hat(kit, t + i * b, 0.05); hat(kit, t + (i + 0.5) * b, 0.08); if (i % 4 === 2) kick(kit, t + (i + 0.5) * b, 0.32); }
    [[0, 0], [2, 3], [4, 5], [6, -2]].forEach(([at, s]) => { chord(kit, t + at * b, s, b * 1.1, 0.032); mute(kit, t + (at + 1) * b, s, 0.034); mute(kit, t + (at + 1.5) * b, s, 0.034); });
    [[0, 12], [0.5, 15], [1, 17], [1.5, 19], [2.5, 22], [3, 19], [3.5, 17], [4, 17], [4.5, 19], [5, 22], [5.5, 24], [6.5, 26], [7, 22], [7.5, 19]].forEach(([at, s]) => solo(kit, t + at * b, s, b * 0.46, 0.066));
    const end = t + 8 * b;
    kick(kit, end); crash(kit, end, 1.1, 0.13); chord(kit, end, 0, 1.1, 0.045); solo(kit, end, 24, 1, 0.07); thunder(kit, end + 0.05, 1.05, 0.3);
  },
};

// ---------------------------------------------------------------- Effekte: Zielflagge und Blitz

const BOLT = 'M58 2L14 56h27L31 98l52-60H53z';
/** Höhe für den Effekt: unter der Zeitleiste. Ist dort kein Platz, schaut er nur hinter den Karten hervor */
const below = (space, row) => { const b = space(row)[1]; return Math.round(b.h > 80 ? b.top + Math.min(b.h / 2, 84) : row.getBoundingClientRect().bottom); };
const fx = {
  /** Die Zielflagge rauscht durch, vorneweg der Blitz */
  right({ layer, space }, row) { layer('dash', `<div style="top:${below(space, row)}px"><p><i></i><svg viewBox="0 0 100 100"><path d="${BOLT}"/></svg></p></div>`, 1350); },
  /** Kurzschluss: Der Blitz flackert und geht aus */
  wrong({ layer, space }, row) { layer('fuse', `<div style="top:${below(space, row)}px"><i></i><svg viewBox="0 0 100 100"><path d="${BOLT}"/></svg><i></i></div>`, 1450); },
  /** David angetippt: Funken nach allen Seiten */
  pet({ layer }, img) {
    const r = img.getBoundingClientRect();
    const sparks = Array.from({ length: 10 }, (_, i) => `<svg viewBox="0 0 100 100" style="left:${Math.round(r.left + r.width / 2)}px;top:${Math.round(r.top + r.height * 0.4)}px;--a:${i * 36 + Math.round(noise(i + 3) * 22)}deg;--far:${Math.round(r.width * (0.42 + 0.2 * noise(i + 9)))}px;--s:${(0.6 + noise(i + 43) * 0.7).toFixed(2)};--d:${(noise(i + 5) * 0.12).toFixed(2)}s"><path d="${BOLT}"/></svg>`).join('');
    layer('sparks', sparks, 1100);
  },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/davidstandard/img/';

export default {
  id: 'davidstandard',
  label: 'David Standard',
  about: 'David am DJ-Pult in Petrol und Orange',
  color: '#f1f9fb',
  rank: 'figur',
  scene: 'repeating-conic-gradient(#071c28 0 25%, #fff 0 50%) 0 100% / 20px 20px repeat-x padding-box, radial-gradient(circle at 44% 34%, #2bb3c0, transparent 56%), linear-gradient(115deg, #006674 0 62%, #fff 62% 65%, #ff790b 65%)', // Hintergrund im Skins-Bereich
  icons: 'skins/davidstandard/icons',
  manifest: 'skins/davidstandard/manifest.webmanifest',

  /** David in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Schräge Rennstrecke zwischen zwei Zielflaggen. Die Karos ziehen vorbei, solange Musik läuft */
  back(box) { box.innerHTML = '<div class="lane"><p><i></i></p><p><i></i></p></div><div class="raster"></div>'; },
  top(box) { box.className = 'tape'; box.replaceChildren(); },

  /** Konfetti: Blitz, Karo, Punkt */
  burst: { shapes: ['', 'check', 'dot'], colors: ['#ff790b', '#006674', '#071c28', '#2bb3c0', '#ffb066', '#ff790b'] },
  fx,

  art: {
    /** Petrolfarbene Kopfhörer mit Blitz für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#071c28" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#0a7c8c" stroke-width="7.5" stroke-linecap="round"/><path d="M26 22A36 36 0 0 1 50 11" fill="none" stroke="#9de4ef" stroke-width="2.6" stroke-linecap="round"/><rect x="16" y="44" width="11" height="32" rx="5" fill="#071c28"/><rect x="73" y="44" width="11" height="32" rx="5" fill="#071c28"/><rect x="2" y="42" width="19" height="35" rx="9.5" fill="#9de4ef" stroke="#071c28" stroke-width="2.5"/><rect x="79" y="42" width="19" height="35" rx="9.5" fill="#9de4ef" stroke="#071c28" stroke-width="2.5"/><path d="M13.500 48.500L6 61h4.700L8.700 70.500 17 58h-5.200zM90.500 48.500L83 61h4.700L85.700 70.500 94 58h-5.200z" fill="#ff790b" stroke="#071c28" stroke-width="1" stroke-linejoin="round"/>',
    /** Goldene Krone mit Blitz und Zielflagge für den ersten Platz */
    crown: '<path d="M12 66L6 24L31 43L50 11L69 43L94 24L88 66Z" fill="#ffd257" stroke="#071c28" stroke-width="4" stroke-linejoin="round"/><path d="M12 64H88V76H12Z" fill="#fff" stroke="#071c28" stroke-width="4" stroke-linejoin="round"/><path d="M14 67.500H86" stroke="#071c28" stroke-width="5" stroke-dasharray="6 6"/><path d="M20 72.500H86" stroke="#071c28" stroke-width="5" stroke-dasharray="6 6"/><path d="M54 28L38 48h10l-4 14 19-22H52z" fill="#ff790b" stroke="#071c28" stroke-width="2.6" stroke-linejoin="round"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Strom ist drauf! Spotify ist verbunden.',
    sfx: 'E-Gitarre, Schlagzeug und Donner',

    pick: {
      title: 'Welche Platte geht an den Start?',
    },
    setup: {
      long: 'Das wird ein Langstreckenrennen. Boxenstopps einplanen!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Zielflagge!`,
    },

    right: ['Volle Spannung!', 'Blitzsauber!', 'Zielflagge!', 'Daumen hoch von David!', 'Eingeschlagen!', 'Bestzeit!'],
    wrong: ['Kurzschluss.', 'Sicherung raus.', 'Ab ins Kiesbett.', 'Falsch abgebogen.', 'Nur Donner, kein Blitz.', 'David kratzt sich am Kopf.'],
    passed: ['David grübelt auch noch.', 'Kurzer Boxenstopp.', 'Nächste Runde, neuer Start!'],

    awards: {
      fastPick: { icon: '🏁', title: 'Blitzstart', text: (d) => `Schnellste Auswahl: ${d.time}. Die Ampel war kaum aus.` },
      slowPick: { icon: '🔧', title: 'Längster Boxenstopp', text: (d) => `Langsamste Auswahl: ${d.time}. In der Zeit wechseln andere alle vier Reifen. Zweimal.` },
      fast: { icon: '⚡', title: 'Schneller als der Blitz', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🐢', title: 'Safety-Car-Phase', text: (d) => `${d.time} überlegt bei ${d.song}. Überholen war verboten.` },
      ear: { icon: '🎧', title: 'Unter Hochspannung', text: (d) => `${d.hits} von ${d.turns} richtig. Diese Ohren stehen unter Strom.` },
      streak: { icon: '🔋', title: 'Voll geladen', text: (d) => `${d.n} richtige Karten in Folge. Da springt der Funke über.` },
      far: { icon: '🧭', title: 'Falsche Ausfahrt', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} lag in der anderen Richtung.` },
      digger: { icon: '🛞', title: 'Einmal alles durchprobiert', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
