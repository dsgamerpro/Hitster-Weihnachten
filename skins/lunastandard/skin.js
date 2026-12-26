// Design „Luna Standard“: Luna im hellen Musikstudio. Porzellanweiß, Flieder und Graphit, dazu klare Glasklänge.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

import { shouts } from '../comic.js?v=16';

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: Glas, E-Piano und ein kleiner Hund

const A = 440;
const up = (steps) => A * 2 ** (steps / 12);          // Halbtöne über dem Kammerton
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const step = (i) => up(SCALE[i % 7] + 12 * Math.floor(i / 7)); // A-Dur-Tonleiter
const A5 = up(12), CIS6 = up(16), E6 = up(19), A6 = up(24);

const glass = ({ pluck, tone }, t, f, gain = 0.15, dur = 0.9) => { pluck(t, f, dur, { ratio: 3.5, index: 0.9, gain }); tone(t, f * 2, dur * 0.5, { gain: gain * 0.25, attack: 0.002 }); };
const keys = ({ pluck }, t, f, gain = 0.2, dur = 0.6) => { pluck(t, f, dur, { ratio: 1, index: 1.5, gain }); pluck(t, f, dur * 0.3, { ratio: 14, index: 0.4, gain: gain * 0.3 }); };
const pad = ({ tone }, t, notes, dur, gain = 0.035) => notes.forEach((f) => { for (const d of [0.996, 1.005]) tone(t, f * d, dur, { type: 'sawtooth', gain, cut: 700, cutTo: 2600, attack: 0.06, hold: 0.45 }); });
const kick = ({ tone }, t, gain = 0.36) => tone(t, 135, 0.2, { gain, to: 44, attack: 0.002 });
const hat = ({ hiss }, t, gain = 0.07) => hiss(t, 0.045, { type: 'highpass', freq: 8000, gain, attack: 0.001 });
const snap = ({ hiss }, t, gain = 0.2) => { for (const d of [0, 0.011]) hiss(t + d, 0.1, { freq: 2300, q: 1.1, gain, attack: 0.001 }); };
const woof = ({ bark }, t, gain = 0.42) => { bark(t, { pitch: 1.12, gain, dur: 0.13 }); bark(t + 0.19, { pitch: 1.2, gain, dur: 0.14 }); };

const sounds = {
  /** Luna gestreichelt */
  pet({ bark }, t) {
    const pitch = rnd(1.05, 1.25);
    bark(t, { pitch, gain: 0.5, dur: 0.14 });
    if (Math.random() < 0.5) bark(t + 0.21, { pitch: pitch * 1.06, gain: 0.5, dur: 0.13 });
  },
  tap({ tone, hiss }, t) {
    tone(t, 820, 0.055, { gain: 0.16, to: 1240 });
    hiss(t, 0.012, { freq: 5200, gain: 0.05 });
  },
  /** Jemand kommt dazu: Luna meldet es */
  join(kit, t) {
    glass(kit, t, A5, 0.14, 0.4);
    glass(kit, t + 0.1, E6, 0.14, 0.6);
    kit.bark(t + 0.3, { pitch: 1.25, gain: 0.3, dur: 0.11 });
  },
  /** Los geht’s: Schwung holen, dann Wuff */
  start(kit, t) {
    kit.hiss(t, 0.42, { freq: 700, to: 7000, q: 0.7, gain: 0.2, attack: 0.36 });
    [0, 4, 7].forEach((s, i) => glass(kit, t + i * 0.11, up(12 + s), 0.11, 0.4));
    kick(kit, t + 0.42);
    snap(kit, t + 0.42, 0.16);
    pad(kit, t + 0.42, [up(0), up(4), up(7), up(12)], 0.7);
    woof(kit, t + 0.56);
  },
  /** Weiter: zwei Gläser klingen an */
  handoff(kit, t) { glass(kit, t, CIS6, 0.17, 0.8); glass(kit, t + 0.13, up(23), 0.17, 1.1); },

  /** Platten verteilen: jede mit eigenem Ton */
  deal({ pluck, hiss }, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      pluck(t + i * 0.042, step(i), 0.16, { ratio: 2, index: 0.8, gain: 0.1 });
      hiss(t + i * 0.042, 0.05, { freq: rnd(2400, 4200), q: 0.9, gain: 0.18 });
    }
  },
  lift({ hiss, tone }, t) { hiss(t, 0.12, { freq: 2200, to: 6200, gain: 0.2, attack: 0.04 }); tone(t, 480, 0.11, { gain: 0.07, to: 760, attack: 0.02 }); },
  drop({ hiss, tone }, t) { tone(t, 210, 0.12, { gain: 0.3, to: 92 }); hiss(t, 0.05, { freq: 1900, gain: 0.12 }); },
  pick(kit, t) { keys(kit, t, A5, 0.17, 0.3); keys(kit, t + 0.075, E6, 0.17, 0.4); },
  /** Was ist wohl drin? Luna schnuppert */
  rattle({ sniff }, t) { sniff(t, 3, 0.7); },
  /** Folie knistert, dann glitzert es */
  unwrap(kit, t) {
    kit.hiss(t, 0.32, { freq: 2600, to: 7600, q: 0.6, gain: 0.2, attack: 0.04 });
    for (let i = 0; i < 24; i++) kit.hiss(t + rnd(0, 0.42), rnd(0.008, 0.024), { type: 'highpass', freq: rnd(3200, 7600), gain: rnd(0.08, 0.26), attack: 0.001 });
    [A5, CIS6, E6, A6].forEach((f, i) => glass(kit, t + 0.16 + i * 0.06, f, 0.09, 0.7));
  },
  slide({ hiss, tone }, t) { hiss(t, 0.5, { freq: 520, to: 4600, q: 0.6, gain: 0.3, attack: 0.24 }); tone(t, 220, 0.5, { gain: 0.08, to: 440, attack: 0.2 }); },
  needle({ tone, hiss }, t) {
    tone(t, 122, 0.2, { gain: 0.36, to: 48 });
    tone(t + 0.06, 1760, 0.05, { gain: 0.05 });
    for (let i = 0; i < 6; i++) hiss(t + rnd(0.05, 0.45), 0.006, { freq: rnd(2600, 5200), gain: rnd(0.06, 0.16), attack: 0.001 });
  },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot({ pluck }, t, i = 0) { pluck(t, step(Math.min(i, 14)), 0.24, { ratio: 4, index: 0.7, gain: 0.26 }); },

  /** Spannung: Tonleiter und Rauschen steigen zusammen an */
  roll({ pluck, hiss, tone }, t) {
    hiss(t, 1.05, { freq: 420, to: 7200, q: 0.8, gain: 0.26, attack: 0.95 });
    for (let i = 0; i < 16; i++) {
      const loud = 0.07 + 0.13 * (i / 15) ** 2;
      pluck(t + i * 0.064, step(i / 2 | 0) * (i % 2 ? 1.5 : 1), 0.1, { ratio: 2, index: 1.2, gain: loud });
      if (i % 2 === 0) tone(t + i * 0.064, 110, 0.06, { gain: loud * 1.3, to: 70 });
    }
  },
  /** Richtig: Glitzerlauf, Akkord und „Wuff, wuff!“ */
  right(kit, t) {
    [7, 12, 16, 19, 24].forEach((s, i) => glass(kit, t + i * 0.07, up(s), 0.13, i === 4 ? 1.3 : 0.5));
    pad(kit, t + 0.28, [up(0), up(4), up(7)], 0.9, 0.04);
    woof(kit, t + 0.5);
  },
  /** Falsch: zwei leise Töne nach unten, Luna winselt */
  wrong(kit, t) {
    keys(kit, t, up(6), 0.24, 0.4);
    keys(kit, t + 0.24, up(1), 0.24, 0.8);
    kit.tone(t + 0.24, up(-11), 0.6, { type: 'triangle', gain: 0.14, to: up(-12), attack: 0.02 });
    kit.whine(t + 0.5, { pitch: 1.05, gain: 0.13, dur: 0.62 });
  },
  pass(kit, t) { keys(kit, t, up(9), 0.18, 0.35); keys(kit, t + 0.16, up(5), 0.18, 0.7); },
  timeup({ tone }, t) { for (let i = 0; i < 6; i++) tone(t + i * 0.1 + (i > 2 ? 0.08 : 0), i % 3 === 2 ? 1760 : 1320, 0.07, { type: 'triangle', gain: 0.3, attack: 0.002 }); },
  clock({ tone, hiss }, t, left = 1) { tone(t, left % 2 ? 1568 : 1175, 0.045, { gain: 0.2, attack: 0.002 }); hiss(t, 0.01, { freq: 6000, gain: 0.07 }); },

  /** Siegerehrung: ein kleiner Clubsong, am Ende bellt Luna */
  finale(kit, t) {
    const beat = 0.48;
    for (let i = 0; i < 8; i++) {
      kick(kit, t + i * beat);
      hat(kit, t + (i + 0.5) * beat);
      if (i % 2) snap(kit, t + i * beat);
    }
    [[0, [0, 4, 7]], [2, [-3, 0, 4]], [4, [-7, -3, 0]], [6, [-5, -1, 2]]].forEach(([b, chord]) => {
      for (const off of [0.5, 1, 1.75]) pad(kit, t + (b + off) * beat, chord.map(up), 0.26, 0.034);
      kit.tone(t + b * beat, up(chord[0] - 24), beat * 1.7, { type: 'triangle', gain: 0.17 });
    });
    [[0, 12], [0.5, 16], [1, 19], [1.75, 16], [2.5, 21], [3, 19], [3.5, 16], [4, 17], [4.5, 21], [5, 24], [5.75, 21], [6.5, 23], [7, 19], [7.5, 23]].forEach(([b, s]) => glass(kit, t + b * beat, up(s), 0.11, 0.45));
    const end = t + 8 * beat;
    kick(kit, end);
    pad(kit, end, [up(-12), up(0), up(4), up(7)], 0.7, 0.04);
    [12, 16, 19, 24].forEach((s, i) => glass(kit, end + i * 0.03, up(s), 0.08, 0.65));
    woof(kit, end + 0.16, 0.4);
  },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/lunastandard/img/';

export default {
  id: 'lunastandard',
  label: 'Luna Standard',
  about: 'Luna im Studio, hell und modern',
  color: '#f5f3fb',
  rank: 'figur',
  scene: 'radial-gradient(circle at 50% 30%, #d8c6ff, transparent 62%), linear-gradient(#8a6bd0, #4a3190)', // Hintergrund im Skins-Bereich
  icons: 'skins/lunastandard/icons',
  manifest: 'skins/lunastandard/manifest.webmanifest',

  fx: shouts(['Wuff!', 'Juhu!', 'Wow!', 'Yeah!'], ['Ups!', 'Jaul!', 'Oje!']),

  /** Luna in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Lichtschein, Funken und eine Tonspur, die sich bewegt, solange Musik läuft */
  back(box) {
    const bars = Array.from({ length: 31 }, (_, i) => `<i style="--h:${(0.16 + 0.84 * noise(i + 3)).toFixed(2)};--d:${(-noise(i + 50) * 1.4).toFixed(2)}s;--s:${(0.7 + noise(i + 90) * 0.7).toFixed(2)}s"></i>`).join('');
    const sparks = Array.from({ length: 9 }, (_, i) => `<b style="left:${Math.round(4 + noise(i + 11) * 90)}%;top:${Math.round(6 + noise(i + 31) * 74)}%;--z:${Math.round(9 + noise(i + 61) * 13)}px;animation-delay:${(-noise(i + 71) * 6).toFixed(1)}s"></b>`).join('');
    box.innerHTML = `<div class="glow"></div><div class="wave">${bars}</div><div class="sparks">${sparks}</div>`;
  },
  top(box) { box.className = ''; box.replaceChildren(); },

  /** Konfetti: Funke, Pfote, Punkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#6a4bb0', '#c9b3ec', '#a7a3b8', '#2e2942', '#e7ddfa', '#8f6fd6'] },

  art: {
    /** Kopfhörer für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#a9a5b8" stroke-width="10" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#f1eff7" stroke-width="7" stroke-linecap="round"/><rect x="16" y="46" width="9" height="28" rx="4.5" fill="#8d889f"/><rect x="75" y="46" width="9" height="28" rx="4.5" fill="#8d889f"/><rect x="4" y="44" width="17" height="32" rx="8" fill="#fbfafe" stroke="#b9b4ca" stroke-width="1.5"/><rect x="79" y="44" width="17" height="32" rx="8" fill="#fbfafe" stroke="#b9b4ca" stroke-width="1.5"/><path d="M9.5 51V69M90.5 51V69" stroke="#a98be0" stroke-width="4" stroke-linecap="round"/>',
    /** Silberne Krone für den ersten Platz */
    crown: '<path d="M12 66L6 24L31 42L50 12L69 42L94 24L88 66Z" fill="#dcd9e6" stroke="#8d889f" stroke-width="3" stroke-linejoin="round"/><path d="M12 66H88V74H12Z" fill="#c4c0d3" stroke="#8d889f" stroke-width="3" stroke-linejoin="round"/><path d="M50 44l6 9-6 9-6-9z" fill="#8f6fd6"/><circle cx="29" cy="55" r="4" fill="#a98be0"/><circle cx="71" cy="55" r="4" fill="#a98be0"/><circle cx="6" cy="22" r="4.5" fill="#dcd9e6" stroke="#8d889f" stroke-width="2"/><circle cx="50" cy="10" r="4.5" fill="#dcd9e6" stroke="#8d889f" stroke-width="2"/><circle cx="94" cy="22" r="4.5" fill="#dcd9e6" stroke="#8d889f" stroke-width="2"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Wuff! Spotify ist verbunden.',
    sfx: 'Glasklänge, Schnuppern und ein kleines Wuff',

    pick: {
      title: 'Welche Platte darf es sein?',
    },
    setup: {
      long: 'Stellt schon mal Leckerlis hin, das dauert.',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Luna ist begeistert!`,
    },

    right: ['Luna gibt Pfote!', 'Volltreffer!', 'Sehr feines Gehör!', 'Genau da gehört er hin!', 'Dafür gibt’s ein Leckerli!', 'Wuff! Heißt: Stimmt.'],
    wrong: ['Luna guckt ganz traurig.', 'Leider daneben!', 'Falsche Fährte!', 'Knapp ist auch vorbei.', 'Diesmal kein Leckerli.', 'Andere Platte, anderes Jahr.'],
    passed: ['Ehrliche Antwort!', 'Luna weiß es auch nicht.', 'Beim nächsten Mal!'],

    awards: {
      fastPick: { icon: '🐾', title: 'Pfote drauf, meins!', text: (d) => `Schnellste Auswahl: ${d.time}. Da wurde nicht lange geschnuppert.` },
      slowPick: { icon: '👃', title: 'Gründlich beschnuppert', text: (d) => `Langsamste Auswahl: ${d.time}. Jede Hülle wollte erst geprüft werden.` },
      fast: { icon: '⚡', title: 'Schneller als Luna am Napf', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '😴', title: 'Luna schlief schon', text: (d) => `${d.time} überlegt bei ${d.song}. Zeit genug für ein Nickerchen.` },
      ear: { icon: '🎧', title: 'Gehör wie ein Hund', text: (d) => `${d.hits} von ${d.turns} richtig. Hört vermutlich auch Hundepfeifen.` },
      far: { icon: '🦴', title: 'Knochen falsch vergraben', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. Gebuddelt wurde irgendwo hinter ${d.year}.` },
      digger: { icon: '🐶', title: 'Der Buddel-Preis', text: (d) => `${d.n} Karten zur Seite gescharrt, bis die richtige dabei war.` },
    },
  },
};
