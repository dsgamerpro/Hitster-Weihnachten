// Design „Luna Retro“: Luna als Zeichentrickfigur im Funk-Fernsehen der Siebziger. Dicke Konturen, Sonnenstrahlen, Orgel und Wah-Wah.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

import { shouts } from '../comic.js?v=15';

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: Orgel, Wah-Wah, Bongos, Kuhglocke

const C = 261.63;
const up = (steps) => C * 2 ** (steps / 12); // Halbtöne über dem mittleren C
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const step = (i) => up(12 + SCALE[i % 7] + 12 * Math.floor(i / 7));

const organ = ({ tone }, t, notes, dur, gain = 0.036) => notes.forEach((f) => { for (const [mul, vol] of [[0.5, 0.6], [1, 1], [1.5, 0.5], [2, 0.6], [3, 0.35], [4, 0.2]]) tone(t, f * mul, dur, { gain: gain * vol, attack: 0.008, vib: 3 * mul, rate: 6.4, hold: 0.72 }); });
const wah = ({ tone }, t, f, dur, gain = 0.16, from = 420, to = 2700) => tone(t, f, dur, { type: 'sawtooth', gain, cut: from, cutTo: to, q: 7, attack: 0.006, hold: 0.55 });
const clav = ({ tone }, t, f, dur = 0.14, gain = 0.16) => tone(t, f, dur, { type: 'square', gain, cut: 3400, cutTo: 420, q: 5, attack: 0.002 });
const cow = ({ tone }, t, gain = 0.09) => { tone(t, 562, 0.13, { type: 'square', gain, cut: 2600, attack: 0.001 }); tone(t, 845, 0.1, { type: 'square', gain: gain * 0.8, cut: 3200, attack: 0.001 }); };
const bongo = ({ tone, hiss }, t, f, gain = 0.34) => { tone(t, f * 1.3, 0.13, { gain, to: f, attack: 0.002 }); hiss(t, 0.014, { freq: 2300, gain: gain * 0.35, attack: 0.001 }); };
const kick = ({ tone }, t) => tone(t, 128, 0.17, { gain: 0.4, to: 50, attack: 0.002 });
const clap = ({ hiss }, t, gain = 0.24) => { for (const d of [0, 0.013, 0.027]) hiss(t + d, 0.09, { freq: 1500, q: 1.3, gain, attack: 0.001 }); };
const block = ({ tone }, t, f, gain = 0.26) => tone(t, f, 0.05, { type: 'triangle', gain, to: f * 0.84, attack: 0.001 });
const whistle = ({ tone }, t, from, to, dur, gain = 0.13) => tone(t, from, dur, { gain, to, attack: 0.03, vib: 16, rate: 7, hold: 0.7 });
const xylo = ({ tone }, t, f, gain = 0.24) => { tone(t, f, 0.16, { type: 'triangle', gain, attack: 0.001 }); tone(t, f * 3, 0.05, { gain: gain * 0.35, attack: 0.001 }); };
const woof = ({ bark }, t, gain = 0.5) => { bark(t, { pitch: 0.86, gain, dur: 0.16 }); bark(t + 0.23, { pitch: 0.92, gain, dur: 0.17 }); };

const sounds = {
  /** Luna gestreichelt */
  pet({ bark }, t) {
    const pitch = rnd(0.82, 0.98);
    bark(t, { pitch, gain: 0.55, dur: 0.17 });
    if (Math.random() < 0.5) bark(t + 0.25, { pitch: pitch * 1.07, gain: 0.55, dur: 0.16 });
  },
  tap(kit, t) { block(kit, t, 930, 0.24); },
  /** Jemand kommt dazu: Kuhglocke und Wuff */
  join(kit, t) { cow(kit, t); cow(kit, t + 0.13, 0.1); kit.bark(t + 0.3, { pitch: 0.95, gain: 0.34, dur: 0.14 }); },
  /** Los geht’s: Trommellauf, Orgel, Wuff */
  start(kit, t) {
    [330, 330, 250, 250, 180].forEach((f, i) => bongo(kit, t + i * 0.09, f));
    kick(kit, t + 0.46);
    clap(kit, t + 0.46);
    organ(kit, t + 0.46, [up(0), up(4), up(7), up(10)], 0.55, 0.03);
    woof(kit, t + 0.66);
  },
  /** Weiter: Vibraphon */
  handoff({ pluck, tone }, t) {
    [[0, up(17)], [0.15, up(24)]].forEach(([d, f]) => { pluck(t + d, f, 0.9, { ratio: 4, index: 0.45, gain: 0.2 }); tone(t + d, f, 0.8, { gain: 0.06, vib: 7, rate: 5.5 }); });
  },

  /** Platten verteilen: Pfoten tapsen über den Tisch */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      bongo(kit, t + i * 0.042, i % 2 ? 210 : 275, 0.2);
      kit.hiss(t + i * 0.042, 0.06, { freq: rnd(1100, 2000), q: 0.8, gain: 0.2 });
    }
  },
  lift(kit, t) { whistle(kit, t, 430, 760, 0.13, 0.09); },
  drop(kit, t) { bongo(kit, t, 135, 0.34); },
  /** Wacka! */
  pick(kit, t) { wah(kit, t, up(0), 0.09, 0.14, 500, 1500); wah(kit, t + 0.1, up(7), 0.16, 0.15, 500, 3200); },
  /** Was ist wohl drin? Luna klopft mit der Pfote */
  rattle(kit, t) { [240, 240, 300, 240, 340].forEach((f, i) => bongo(kit, t + i * 0.072, f, 0.3)); },
  /** Papier ab, Orgel-Lauf nach oben */
  unwrap(kit, t) {
    kit.hiss(t, 0.36, { freq: 900, to: 3600, q: 0.7, gain: 0.32, attack: 0.05 });
    [0, 4, 7, 10, 12, 16, 19].forEach((s, i) => organ(kit, t + 0.1 + i * 0.05, [up(s)], i === 6 ? 0.5 : 0.09, 0.055));
    cow(kit, t + 0.42, 0.07);
  },
  /** Lotusflöte: Die Platte rutscht heraus */
  slide(kit, t) { whistle(kit, t, 390, 1180, 0.46, 0.11); kit.hiss(t, 0.45, { freq: 500, to: 1900, q: 0.8, gain: 0.16, attack: 0.2 }); },
  /** Nadel auf eine viel gespielte Platte */
  needle({ tone, hiss }, t) {
    tone(t, 160, 0.15, { gain: 0.34, to: 64 });
    hiss(t, 0.85, { type: 'highpass', freq: 2400, gain: 0.018, attack: 0.05 });
    for (let i = 0; i < 24; i++) hiss(t + rnd(0.04, 0.85), rnd(0.005, 0.012), { freq: rnd(1200, 3800), gain: rnd(0.08, 0.3), attack: 0.001 });
  },
  /** Lücke gewählt: Xylophon, weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { xylo(kit, t, step(Math.min(i, 14)), 0.26); },

  /** Bongowirbel mit steigendem Becken */
  roll(kit, t) {
    for (let i = 0; i < 28; i++) {
      const p = i / 27;
      bongo(kit, t + 1.02 * p ** 0.86, (i % 2 ? 190 : 250) * (1 + p * 0.5), 0.1 + 0.26 * p ** 2);
    }
    kit.hiss(t, 1.05, { type: 'highpass', freq: 5200, gain: 0.13, attack: 0.95 });
    wah(kit, t, up(-12), 1.04, 0.1, 160, 1900);
  },
  /** Richtig: Orgel, Klatscher und „Wuff, wuff!“ */
  right(kit, t) {
    organ(kit, t, [up(0), up(4), up(7)], 0.12);
    organ(kit, t + 0.17, [up(0), up(4), up(7)], 0.12);
    organ(kit, t + 0.34, [up(5), up(9), up(12)], 0.6);
    cow(kit, t); cow(kit, t + 0.17); cow(kit, t + 0.34);
    clap(kit, t + 0.17, 0.18); clap(kit, t + 0.34);
    woof(kit, t + 0.62);
  },
  /** Falsch: gestopfte Trompete, „wah, wah, waaah“ */
  wrong(kit, t) {
    [[0, up(3), 0.2], [0.22, up(2), 0.2]].forEach(([d, f, dur]) => wah(kit, t + d, f, dur, 0.15, 1500, 480));
    kit.tone(t + 0.45, up(1), 0.75, { type: 'sawtooth', gain: 0.15, to: up(-0.6), cut: 1700, cutTo: 420, q: 6, attack: 0.02, vib: 9, rate: 5.5, hold: 0.6 });
    kit.whine(t + 0.72, { pitch: 0.82, gain: 0.1, dur: 0.6 });
  },
  /** Boing */
  pass({ tone }, t) { tone(t, 150, 0.6, { type: 'triangle', gain: 0.2, to: 330, vib: 62, rate: 17, hold: 0.25 }); },
  /** Ringglocke: Runde vorbei */
  timeup({ bell }, t) { for (const d of [0, 0.17, 0.34]) bell(t + d, 1080, 0.2, 0.75); },
  clock(kit, t, left = 1) { block(kit, t, left % 2 ? 1180 : 860, 0.32); },

  /** Siegerehrung: Funk-Titelmusik, am Ende bellt Luna */
  finale(kit, t) {
    const s16 = 0.135;
    const at = (n) => t + n * s16;
    for (let bar = 0; bar < 2; bar++) {
      const o = bar * 14;
      [0, 3, 8, 11].forEach((n) => kick(kit, at(o + n)));
      [4, 12].forEach((n) => clap(kit, at(o + n)));
      [0, 2, 4, 6, 8, 10, 12].forEach((n) => cow(kit, at(o + n), n % 4 ? 0.035 : 0.06));
      const root = bar ? 5 : 0;
      [[0, 0], [2, 0], [3, 12], [5, 10], [6, 7], [8, 0], [10, 3], [11, 4], [13, 7]].forEach(([n, s]) => clav(kit, at(o + n), up(root + s - 12), 0.13, 0.15));
      [[2, 0.1], [5, 0.1], [8, 0.34]].forEach(([n, dur]) => organ(kit, at(o + n), [up(root + 4), up(root + 7), up(root + 10)], dur, 0.034));
    }
    [[0, 12], [2, 15], [3, 16], [5, 19], [8, 21], [10, 19], [11, 16], [14, 17], [16, 20], [17, 21], [19, 24], [22, 26], [24, 24], [26, 23]].forEach(([n, s]) => wah(kit, at(n), up(s), 0.2, 0.1, 700, 3000));
    kick(kit, at(28));
    clap(kit, at(28));
    organ(kit, at(28), [up(0), up(4), up(7), up(10), up(12)], 0.62, 0.036);
    woof(kit, at(28) + 0.2, 0.46);
  },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/lunaretro/img/';
/** Vier Wellen übereinander, breiter als der Bildschirm, damit sie wandern können */
const WAVES = ['w1', 'w2', 'w3', 'w4'].map((c, i) => { const y = 26 + i * 25; return `<path class="${c}" d="M0 ${y}${'q30-30 60 0t60 0'.repeat(26)}V260H0Z"/>`; }).join('');

export default {
  id: 'lunaretro',
  label: 'Luna Retro',
  about: 'Luna als Funk-Star der Siebziger',
  color: '#5b2a12',
  rank: 'figur',
  scene: 'radial-gradient(circle at 50% 30%, #ffcf6b, transparent 60%), linear-gradient(#1c8080, #0a4040)', // Hintergrund im Skins-Bereich
  icons: 'skins/lunaretro/icons',
  manifest: 'skins/lunaretro/manifest.webmanifest',

  fx: shouts(['Wuff!', 'Funky!', 'Groovy!', 'Yeah!'], ['Ups!', 'Jaul!', 'Autsch!']),

  /** Luna in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Sonnenstrahlen, Pfotenabdrücke und unten die Wellen */
  back(box) {
    const paws = Array.from({ length: 8 }, (_, i) => `<i style="left:${Math.round(noise(i + 5) * 90)}%;top:${Math.round(8 + noise(i + 25) * 70)}%;--z:${Math.round(18 + noise(i + 45) * 16)}px;--r:${Math.round(noise(i + 65) * 70 - 35)}deg"></i>`).join('');
    box.innerHTML = `<div class="sun"></div><div class="paws">${paws}</div><svg class="waves">${WAVES}</svg>`;
  },
  top(box) { box.className = 'wave-box'; box.replaceChildren(); },

  /** Konfetti: Knochen, Pfote, Punkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#c8420d', '#f2a922', '#0f6b6b', '#5b2a12', '#ffd98a', '#e2661a'] },

  art: {
    /** Kopfhörer für alle, die dran sind (100 × 80) */
    hat: '<g stroke="#3a1a0a" stroke-linejoin="round"><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke-width="13" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#0f6b6b" stroke-width="8" stroke-linecap="round"/><path d="M22 34A30 30 0 0 1 40 15" fill="none" stroke="#3fa39b" stroke-width="3" stroke-linecap="round"/><g fill="#0f6b6b" stroke-width="3"><rect x="14" y="44" width="11" height="32" rx="5"/><rect x="75" y="44" width="11" height="32" rx="5"/></g><g fill="#e2661a" stroke-width="3"><ellipse cx="12" cy="60" rx="9" ry="17"/><ellipse cx="88" cy="60" rx="9" ry="17"/></g></g><ellipse cx="11" cy="60" rx="4" ry="9" fill="#f2a922"/><ellipse cx="89" cy="60" rx="4" ry="9" fill="#f2a922"/>',
    /** Krone für den ersten Platz */
    crown: '<g stroke="#3a1a0a" stroke-width="4" stroke-linejoin="round"><path d="M12 66L6 24L31 42L50 12L69 42L94 24L88 66Z" fill="#f2a922"/><path d="M12 64H88V75H12Z" fill="#c8420d"/><circle cx="6" cy="22" r="5" fill="#f2a922"/><circle cx="50" cy="10" r="5" fill="#f2a922"/><circle cx="94" cy="22" r="5" fill="#f2a922"/></g><path d="M50 40l3 7 7.5.7-5.7 5 1.7 7.4L50 56.2l-6.5 3.9 1.7-7.4-5.7-5 7.5-.7z" fill="#0f6b6b"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Wuff! Spotify ist verbunden.',
    sfx: 'Orgel, Bongos, Wah-Wah und ein kräftiges Wuff',

    pick: {
      title: 'Greif zu, was gefällt!',
    },
    setup: {
      long: 'Stellt schon mal Salzstangen hin, das dauert.',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Da wackelt der Schwanz!`,
    },

    right: ['Groovy!', 'Luna wedelt wie wild!', 'Du hast den Funk!', 'Dufte Leistung!', 'Volltreffer, Baby!', 'Das rockt die Hundehütte!'],
    wrong: ['Da jault sogar Luna.', 'Ab in die Hundehütte!', 'Falsches Jahrzehnt, Baby!', 'Knapp ist auch vorbei.', 'Da liegt der Hund begraben.', 'Leider kein Hit.'],
    passed: ['Cool geblieben!', 'Luna zuckt mit den Ohren.', 'Beim nächsten Mal!'],

    awards: {
      fastPick: { icon: '🐾', title: 'Die schnellste Pfote', text: (d) => `Schnellste Auswahl: ${d.time}. Erst greifen, dann gucken.` },
      slowPick: { icon: '🕶️', title: 'Zu cool zum Hetzen', text: (d) => `Langsamste Auswahl: ${d.time}. Jede Hülle wurde bewundert.` },
      fast: { icon: '🛼', title: 'Rollschuh-Rakete', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '📼', title: 'Bandsalat', text: (d) => `${d.time} überlegt bei ${d.song}. Da musste wohl erst zurückgespult werden.` },
      ear: { icon: '🎧', title: 'Goldenes Schlappohr', text: (d) => `${d.hits} von ${d.turns} richtig. Luna ist ein bisschen neidisch.` },
      streak: { icon: '🕺', title: 'Fieber auf der Tanzfläche', text: (d) => `${d.n} richtige Karten in Folge.` },
      far: { icon: '🦴', title: 'Auf dem falschen Dampfer', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. Luna sucht noch immer hinter ${d.year}.` },
      digger: { icon: '🐶', title: 'Der Buddel-Preis', text: (d) => `${d.n} Karten zur Seite gescharrt, bis die richtige dabei war.` },
    },
  },
};
