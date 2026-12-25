// Design „Fabio Standard“: Fabio am DJ-Pult, Comic in Kobaltblau, Weiß und Rot, dazu Scratches, Beats und die Lufthupe.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: ein DJ-Pult

const G = 392;
const up = (steps) => G * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen G
const SCALE = [0, 3, 5, 7, 10];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Platte von Hand gedreht. from, to: Tonhöhe, so klingt es vor oder zurück */
const scratch = ({ hiss, tone }, t, from, to, dur = 0.09, gain = 0.3) => {
  hiss(t, dur, { freq: from * 5, to: to * 5, q: 2.4, gain, attack: dur * 0.25, hold: 0.5 });
  tone(t, from, dur, { type: 'sawtooth', gain: gain * 0.42, to, cut: 2400, q: 3, attack: dur * 0.2, hold: 0.5 });
};
const wicka = (kit, t, gain = 0.3) => { scratch(kit, t, 190, 560, 0.075, gain); scratch(kit, t + 0.085, 520, 170, 0.09, gain); };
const kick = ({ tone, hiss }, t, gain = 0.42) => { tone(t, 165, 0.26, { gain, to: 46, attack: 0.002 }); hiss(t, 0.012, { freq: 2600, gain: gain * 0.25, attack: 0.001 }); };
const clap = ({ hiss }, t, gain = 0.24) => { for (const [d, v] of [[0, 0.7], [0.012, 0.6], [0.024, 1]]) hiss(t + d, d ? 0.11 : 0.03, { freq: 1500, q: 0.9, gain: gain * v, attack: 0.001 }); };
const hat = ({ hiss }, t, gain = 0.07, dur = 0.04) => hiss(t, dur, { type: 'highpass', freq: 8200, gain, attack: 0.001 });
const stab = ({ tone }, t, notes, dur = 0.2, gain = 0.05) => notes.forEach((f) => { for (const d of [0.995, 1.006]) tone(t, f * d, dur, { type: 'sawtooth', gain, cut: 3600, cutTo: 900, q: 1.5, attack: 0.004, hold: 0.3 }); });
const bass = ({ tone }, t, f, dur = 0.2, gain = 0.16) => { tone(t, f, dur, { type: 'square', gain, cut: 640, cutTo: 260, q: 2, attack: 0.004, hold: 0.5 }); tone(t, f / 2, dur, { gain, attack: 0.004, hold: 0.5 }); };
/** Lufthupe: drei Kurze, ein Langer */
const airhorn = ({ tone }, t, gain = 0.06, beats = [[0, 0.1], [0.14, 0.1], [0.28, 0.1], [0.42, 0.62]]) => beats.forEach(([d, len]) => [466, 588, 699].forEach((f) => { for (const x of [0.99, 1.008]) tone(t + d, f * x, len, { type: 'sawtooth', gain, to: f * x * 0.975, cut: 4200, q: 0.8, attack: 0.008, hold: 0.85 }); }));
const crowd = ({ hiss }, t, dur, gain = 0.07) => { for (const [f, v] of [[900, 1], [1500, 0.8], [2400, 0.5]]) hiss(t, dur, { freq: f, to: f * 1.25, q: 1.4, gain: gain * v, attack: dur * 0.3, hold: 0.5 }); };

const sounds = {
  /** Fabio angetippt: kurz an der Platte gedreht */
  pet(kit, t) { wicka(kit, t, 0.34); if (Math.random() < 0.6) scratch(kit, t + 0.2, 200, 640, 0.13, 0.34); },
  /** Knopf: ein Pad */
  tap({ tone, hiss }, t) { tone(t, 300, 0.06, { type: 'triangle', gain: 0.24, to: 150, attack: 0.002 }); hiss(t, 0.02, { freq: 3800, gain: 0.08, attack: 0.001 }); },
  /** Jemand kommt dazu */
  join(kit, t) { stab(kit, t, [up(0), up(3), up(7)], 0.12); stab(kit, t + 0.12, [up(5), up(8), up(12)], 0.3); clap(kit, t + 0.12, 0.2); },
  /** Los geht’s: Scratch, dann der Drop */
  start(kit, t) {
    wicka(kit, t); wicka(kit, t + 0.2);
    kit.hiss(t + 0.1, 0.36, { freq: 600, to: 6400, q: 0.8, gain: 0.16, attack: 0.32 });
    kick(kit, t + 0.46); clap(kit, t + 0.46, 0.22);
    stab(kit, t + 0.46, [up(-12), up(0), up(3), up(7), up(10)], 0.5, 0.055);
    bass(kit, t + 0.46, up(-24), 0.45);
  },
  /** Weiter: der Fader rutscht rüber */
  handoff(kit, t) { scratch(kit, t, 170, 420, 0.13, 0.22); stab(kit, t + 0.13, [up(3), up(7), up(12)], 0.28, 0.045); },

  /** Platten verteilen: jede ein Schlag auf dem Pad */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      hat(kit, t + i * 0.042, 0.12, 0.03);
      kit.tone(t + i * 0.042, step(i % 7), 0.07, { type: 'square', gain: 0.045, cut: 2400, attack: 0.002 });
      if (i % 4 === 0) kick(kit, t + i * 0.042, 0.24);
    }
  },
  lift(kit, t) { scratch(kit, t, 220, 480, 0.08, 0.2); },
  drop(kit, t) { kit.tone(t, 190, 0.14, { gain: 0.34, to: 70, attack: 0.002 }); kit.hiss(t, 0.04, { freq: 1600, gain: 0.14 }); },
  pick(kit, t) { clap(kit, t, 0.2); stab(kit, t, [up(7), up(12)], 0.09, 0.05); stab(kit, t + 0.1, [up(10), up(15)], 0.22, 0.05); },
  /** Was ist wohl drin? Shaker */
  rattle(kit, t) { for (let i = 0; i < 6; i++) kit.hiss(t + i * 0.06, 0.045, { type: 'highpass', freq: 5200, gain: i % 2 ? 0.13 : 0.22, attack: 0.008 }); },
  /** Auf mit der Folie, dann ein Sirenen-Lauf */
  unwrap(kit, t) {
    kit.hiss(t, 0.3, { freq: 1900, to: 7200, q: 0.6, gain: 0.24, attack: 0.03 });
    for (let i = 0; i < 16; i++) kit.hiss(t + rnd(0, 0.32), rnd(0.008, 0.022), { type: 'highpass', freq: rnd(3200, 7600), gain: rnd(0.08, 0.22), attack: 0.001 });
    [0, 3, 7, 10, 12, 15].forEach((s, i) => kit.tone(t + 0.14 + i * 0.05, up(s), 0.12, { type: 'square', gain: 0.055, cut: 3200, attack: 0.002 }));
    clap(kit, t + 0.44, 0.22);
  },
  slide(kit, t) { kit.hiss(t, 0.5, { freq: 420, to: 3800, q: 0.7, gain: 0.34, attack: 0.24 }); scratch(kit, t + 0.34, 180, 420, 0.14, 0.12); },
  needle({ tone, hiss }, t) {
    tone(t, 130, 0.2, { gain: 0.4, to: 48 });
    for (let i = 0; i < 9; i++) hiss(t + rnd(0.04, 0.5), 0.007, { freq: rnd(2000, 4800), gain: rnd(0.07, 0.2), attack: 0.001 });
  },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { kit.tone(t, step(Math.min(i, 14)), 0.12, { type: 'square', gain: 0.09, cut: 2800, cutTo: 900, attack: 0.002 }); hat(kit, t, 0.08); },

  /** Spannung: Der Aufbau vor dem Drop, die Snare wird immer schneller */
  roll(kit, t) {
    kit.hiss(t, 1.05, { freq: 500, to: 8000, q: 0.9, gain: 0.24, attack: 0.95 });
    for (let x = 0, gap = 0.13; x < 1; x += gap, gap = Math.max(0.034, gap * 0.84)) {
      const loud = 0.1 + 0.2 * x * x;
      kit.hiss(t + x, 0.07, { freq: 1900, q: 0.7, gain: loud, attack: 0.001 });
      kit.tone(t + x, 180 + x * 260, 0.06, { gain: loud * 0.9, to: 130, attack: 0.002 });
    }
  },
  /** Richtig: Drop mit Lufthupe */
  right(kit, t) {
    kick(kit, t); clap(kit, t, 0.24);
    stab(kit, t, [up(0), up(3), up(7), up(12)], 0.3, 0.045);
    bass(kit, t, up(-24), 0.3, 0.13);
    airhorn(kit, t + 0.2, 0.034, [[0, 0.09], [0.12, 0.09], [0.24, 0.42]]);
    kick(kit, t + 0.44, 0.34);
    crowd(kit, t + 0.3, 0.8, 0.06);
  },
  /** Falsch: Jemand hält die Platte an */
  wrong(kit, t) {
    for (const [f, v] of [[up(-5), 1], [up(-1), 0.7], [up(2), 0.6]]) kit.tone(t, f, 0.72, { type: 'sawtooth', gain: 0.12 * v, to: f * 0.16, cut: 2200, cutTo: 260, attack: 0.01, hold: 0.55 });
    kit.hiss(t, 0.6, { freq: 1600, to: 180, q: 1.5, gain: 0.16, hold: 0.5 });
    kit.tone(t + 0.72, 92, 0.24, { gain: 0.34, to: 44, attack: 0.003 });
  },
  pass(kit, t) { scratch(kit, t, 420, 230, 0.14, 0.24); scratch(kit, t + 0.17, 330, 170, 0.18, 0.22); },
  /** Zeit um: zweimal die Hupe */
  timeup(kit, t) { airhorn(kit, t, 0.05, [[0, 0.2], [0.27, 0.34]]); },
  clock(kit, t, left = 1) { kit.tone(t, left % 2 ? 1320 : 990, 0.04, { type: 'square', gain: 0.1, cut: 4000, attack: 0.002 }); hat(kit, t, 0.08); },

  /** Siegerehrung: acht Schläge vom Set, dann die Lufthupe */
  finale(kit, t) {
    const beat = 0.465;
    for (let i = 0; i < 8; i++) {
      kick(kit, t + i * beat, 0.38);
      hat(kit, t + (i + 0.5) * beat, 0.1, 0.07);
      hat(kit, t + (i + 0.25) * beat, 0.04); hat(kit, t + (i + 0.75) * beat, 0.04);
      if (i % 2) clap(kit, t + i * beat, 0.2);
    }
    [[0, -24], [0.75, -24], [1.5, -21], [2, -29], [2.75, -29], [3.5, -24], [4, -28], [4.75, -28], [5.5, -24], [6, -26], [6.75, -26], [7.5, -22]].forEach(([b, s]) => bass(kit, t + b * beat, up(s), beat * 0.42, 0.12));
    [[0, [0, 3, 7]], [2, [-5, 0, 3]], [4, [-4, 0, 3]], [6, [-2, 2, 5]]].forEach(([b, chord]) => { for (const off of [0, 0.75, 1.5]) stab(kit, t + (b + off) * beat, chord.map(up), 0.16, 0.03); });
    wicka(kit, t + 3.5 * beat, 0.2); wicka(kit, t + 7.25 * beat, 0.22); wicka(kit, t + 7.62 * beat, 0.22);
    const end = t + 8 * beat;
    kick(kit, end); clap(kit, end, 0.24);
    stab(kit, end, [up(-12), up(0), up(3), up(7), up(12)], 0.6, 0.035);
    airhorn(kit, end + 0.06, 0.032, [[0, 0.1], [0.13, 0.1], [0.26, 0.5]]);
    crowd(kit, end - beat, 1.5, 0.07);
  },
};

// ---------------------------------------------------------------- Effekte: Comic-Lautmalerei

const shout = ({ layer, space }, row, words, cls) => {
  const gap = space(row).find((g) => g.h > 104);
  if (!gap) return; // viele Karten, kein Platz: dann lieber gar nicht
  const points = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; const d = i % 2 ? 37 : 47 + (i % 4 ? 0 : 3); return `${(50 + Math.cos(a) * d).toFixed(1)},${(50 + Math.sin(a) * d * 0.82).toFixed(1)}`; }).join(' ');
  layer(`shout ${cls}`.trim(), `<b style="left:${innerWidth - 86}px;top:${Math.round(gap.top + Math.min(gap.h / 2, 70))}px"><svg viewBox="0 0 100 100"><polygon points="${points}"/></svg><span>${words[Math.floor(Math.random() * words.length)]}</span></b>`, 1250);
};
const fx = {
  right(kit, row) { shout(kit, row, ['Bäm!', 'Boom!', 'Yeah!', 'Drop!'], 'good'); },
  wrong(kit, row) { shout(kit, row, ['Ups!', 'Kratz!', 'Autsch!'], 'oops'); },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/fabiostandard/img/';

export default {
  id: 'fabiostandard',
  label: 'Fabio Standard',
  about: 'Fabio am DJ-Pult, Comic in Blau und Rot',
  color: '#f1f6ff',
  rank: 'figur',
  scene: 'radial-gradient(circle at 50% 30%, #7fb0ff, transparent 62%), linear-gradient(#1f55f2, #0a2290)', // Hintergrund im Skins-Bereich
  icons: 'skins/fabiostandard/icons',
  manifest: 'skins/fabiostandard/manifest.webmanifest',

  /** Fabio in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Schräge Streifen wie auf der Jacke und Comic-Punkte, die im Takt wippen */
  back(box) { box.innerHTML = '<div class="dots a"></div><div class="dots b"></div><div class="stripes"><i></i><i></i><i></i><i></i></div>'; },
  top(box) { box.className = 'tape'; box.replaceChildren(); },

  /** Konfetti: Blitz, Stern, Punkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#0b3bea', '#f0142f', '#ffffff', '#4fc3ff', '#071334', '#0b3bea'] },
  fx,

  art: {
    /** Weißer Kopfhörer mit Blau und Rot für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#071334" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#fff" stroke-width="7.5" stroke-linecap="round"/><rect x="16" y="44" width="11" height="32" rx="5" fill="#0b3bea" stroke="#071334" stroke-width="2.5"/><rect x="73" y="44" width="11" height="32" rx="5" fill="#0b3bea" stroke="#071334" stroke-width="2.5"/><rect x="3" y="43" width="17" height="34" rx="8.5" fill="#fff" stroke="#071334" stroke-width="2.5"/><rect x="80" y="43" width="17" height="34" rx="8.5" fill="#fff" stroke="#071334" stroke-width="2.5"/><path d="M15.5 49V71M84.5 49V71" stroke="#f0142f" stroke-width="3.5" stroke-linecap="round"/>',
    /** Silberne Krone mit blauem Stern für den ersten Platz */
    crown: '<path d="M12 66L6 24L31 43L50 11L69 43L94 24L88 66Z" fill="#e8eef8" stroke="#071334" stroke-width="4" stroke-linejoin="round"/><path d="M12 64H88V76H12Z" fill="#f0142f" stroke="#071334" stroke-width="4" stroke-linejoin="round"/><path d="M50 32l4 8.6 9.4 1-7 6.4 2 9.3L50 52.6l-8.4 4.7 2-9.3-7-6.4 9.4-1z" fill="#0b3bea"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Check, eins, zwei! Spotify ist verbunden.',
    sfx: 'Scratches, Beats und die Lufthupe',

    pick: {
      title: 'Welche Platte legst du auf?',
    },
    setup: {
      long: 'Das wird ein langes Set. Stellt schon mal Getränke kalt.',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Was für ein Set!`,
    },

    right: ['Der Drop sitzt!', 'Genau im Takt!', 'Hände hoch!', 'Fabio gibt Daumen hoch!', 'Volltreffer!', 'Die Menge tobt!'],
    wrong: ['Ups, falsche Rille!', 'Da springt die Platte.', 'Knapp neben dem Takt.', 'Das war der falsche Drop.', 'Andere Platte, anderes Jahr.', 'Fabio schaut lieber weg.'],
    passed: ['Ehrlich mixt am besten.', 'Fabio grübelt auch noch.', 'Beim nächsten Mal!'],

    awards: {
      fastPick: { icon: '🎚️', title: 'Schnellster Griff ins Plattenregal', text: (d) => `Schnellste Auswahl: ${d.time}. So füllt man eine Tanzfläche.` },
      slowPick: { icon: '📦', title: 'Alle Kisten durchgewühlt', text: (d) => `Langsamste Auswahl: ${d.time}. Die Tanzfläche war zwischendurch leer.` },
      fast: { icon: '⚡', title: 'Schneller als der Beat', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🌅', title: 'Sperrstunde', text: (d) => `${d.time} überlegt bei ${d.song}. Draußen wurde es schon hell.` },
      ear: { icon: '🎧', title: 'Das absolute DJ-Gehör', text: (d) => `${d.hits} von ${d.turns} richtig. Diese Ohren dürfen ans Pult.` },
      streak: { icon: '🔥', title: 'Das Pult brennt', text: (d) => `${d.n} richtige Karten in Folge. Perfekt gemixt.` },
      far: { icon: '📼', title: 'Falsches Jahrzehnt aufgelegt', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} hätte im anderen Koffer gelegen.` },
      digger: { icon: '💿', title: 'Der Kistenwühler-Preis', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
