// Design „Standard“: Plattenladen in den Siebzigern. Passt das ganze Jahr.
// Dieses Design ist die Grundlage: Fehlt einem anderen Design ein Text, ein Bild oder ein Ton, wird der von hier genommen.
// Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

import { shouts } from '../comic.js?v=17';

const C5 = 523.3, E5 = 659.3, G5 = 784, A5 = 880, C6 = 1046.5, D6 = 1174.7, E6 = 1318.5, G6 = 1568;

// ---------------------------------------------------------------- Deko: Streifen und schwebende Noten

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const STRIPES = ['s1', 's2', 's3', 's4'];
const swoosh = STRIPES.map((c, i) => { const o = i * 23; return `<path class="${c}" d="M-40 ${330 + o}H206A${120 + o} ${120 + o} 0 0 0 ${326 + o} 210V-2000"/>`; }).join('');

// ---------------------------------------------------------------- Töne: Disco statt Glöckchen

const clap = ({ hiss }, t, gain = 0.3) => { for (const d of [0, 0.012, 0.026]) hiss(t + d, 0.09, { freq: 1700, q: 1.2, gain, attack: 0.001 }); };
const kick = ({ tone }, t) => tone(t, 150, 0.2, { gain: 0.42, to: 46, attack: 0.002 });
const brass = ({ tone }, t, notes, dur, gain = 0.09) => notes.forEach((f) => { tone(t, f, dur, { type: 'sawtooth', gain, cut: 2600, attack: 0.015 }); });

const sounds = {
  /** Hülle auf, ein kurzer Lauf nach oben */
  unwrap(kit, t) {
    kit.hiss(t, 0.34, { freq: 1200, to: 4600, q: 0.7, gain: 0.32, attack: 0.05 });
    [C5, E5, G5, A5, C6].forEach((f, i) => kit.tone(t + 0.12 + i * 0.055, f, 0.22, { type: 'triangle', gain: 0.13 }));
  },
  /** Richtig: Bläser und Klatscher */
  right(kit, t) {
    brass(kit, t, [C5, E5, G5], 0.13);
    brass(kit, t + 0.15, [C5, E5, G5], 0.13);
    brass(kit, t + 0.3, [E5, G5, C6], 0.6, 0.1);
    clap(kit, t + 0.15, 0.22);
    clap(kit, t + 0.3, 0.3);
  },
  /** Weiter: zwei Klangstäbe */
  handoff({ tone }, t) {
    [[0, G5], [0.14, C6]].forEach(([d, f]) => { tone(t + d, f, 0.4, { gain: 0.24, attack: 0.002 }); tone(t + d, f * 4, 0.08, { gain: 0.06, attack: 0.001 }); });
  },
  /** Los geht’s: Trommelauftakt */
  start(kit, t) {
    kick(kit, t);
    [0.16, 0.26, 0.36].forEach((d, i) => kit.tone(t + d, 260 - i * 50, 0.13, { gain: 0.3, to: 110 }));
    clap(kit, t + 0.48, 0.34);
    brass(kit, t + 0.48, [C5, E5, G5], 0.4);
  },
  /** Siegerehrung: Disco-Fanfare */
  finale(kit, t) {
    const beat = 0.24;
    for (let i = 0; i < 8; i++) { kick(kit, t + i * beat * 2 * 0.75); if (i % 2) clap(kit, t + i * beat * 2 * 0.75, 0.26); }
    let x = 0;
    for (const [f, len] of [[G5, 0.5], [C6, 0.5], [E6, 1], [C6, 0.5], [E6, 0.5], [G6, 1.5], [E6, 0.5], [D6, 0.5], [E6, 0.5], [C6, 3]]) {
      brass(kit, t + x * beat, [f, f / 2], len * beat * 0.95, 0.1);
      x += len;
    }
    [[0, 131], [2, 131], [4, 175], [6, 131]].forEach(([b, f]) => kit.tone(t + b * beat, f, 0.4, { type: 'triangle', gain: 0.2 }));
    brass(kit, t + x * beat, [C5, E5, G5, C6], 0.9, 0.09);
  },
};

export default {
  id: 'standard',
  label: 'Standard',
  about: 'Der Plattenladen mit der singenden Schallplatte',
  color: '#fff1dc',
  rank: 'basis',
  scene: 'radial-gradient(circle at 50% 30%, #ffc14d, transparent 62%), linear-gradient(#d8571a, #8a2a06)', // Hintergrund im Skins-Bereich
  icons: 'skins/standard/icons',
  manifest: 'skins/standard/manifest.webmanifest',

  /** Die singende Schallplatte in allen Lebenslagen */
  pics: Object.fromEntries(['dj', 'idle', 'playing', 'choose', 'thinking', 'correct', 'incorrect', 'winner', 'waiting'].map((x) => [x, `skins/standard/img/${x}.svg`])),
  fx: shouts(['Groovy!', 'Dufte!', 'Yeah!', 'Spitze!'], ['Ups!', 'Kratz!', 'Autsch!']),

  back(box) {
    const notes = Array.from({ length: 12 }, (_, i) => `<i style="left:${Math.round(noise(i + 7) * 96)}%;font-size:${Math.round(16 + noise(i + 40) * 16)}px;animation-duration:${(16 + noise(i + 80) * 14).toFixed(1)}s;animation-delay:${(-noise(i + 120) * 26).toFixed(1)}s">${'♪♫♬'[i % 3]}</i>`).join('');
    box.innerHTML = `<div class="rays"></div><svg class="swoosh" viewBox="0 0 400 420" preserveAspectRatio="xMaxYMax slice">${swoosh}</svg><div class="float">${notes}</div>`;
  },
  top(box) { box.className = 'stripe-box'; box.replaceChildren(); },

  /** Konfetti: Note, Stern, Punkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#c8420d', '#f2a922', '#0f6b6b', '#e8788a', '#fff7ea', '#5b2a12'] },

  art: {
    /** Kopfhörer für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 60V44A36 36 0 0 1 86 44V60" fill="none" stroke="#3a2417" stroke-width="8" stroke-linecap="round"/><path d="M20 58V45A30 30 0 0 1 80 45V58" fill="none" stroke="#f2a922" stroke-width="2.5" stroke-linecap="round"/><rect x="4" y="46" width="19" height="31" rx="8.5" fill="#c8420d"/><rect x="77" y="46" width="19" height="31" rx="8.5" fill="#c8420d"/><rect x="17" y="49" width="8" height="25" rx="4" fill="#3a2417"/><rect x="75" y="49" width="8" height="25" rx="4" fill="#3a2417"/>',
    /** Krone für den ersten Platz */
    crown: '<path d="M12 66L6 24L31 42L50 12L69 42L94 24L88 66Z" fill="#f2a922" stroke="#8a5a00" stroke-width="3" stroke-linejoin="round"/><path d="M12 66H88V74H12Z" fill="#d18a10" stroke="#8a5a00" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="54" r="5" fill="#c8420d"/><circle cx="29" cy="56" r="4" fill="#0f6b6b"/><circle cx="71" cy="56" r="4" fill="#0f6b6b"/>',
    /** Aufkleber auf der Plattenhülle (Ausschnitt −30 −20 60 46) */
    seal: '<circle class="b2" cx="0" cy="3" r="21"/><circle class="b1" cx="0" cy="3" r="17.5"/><path class="mark" d="M-6.4 -2.6C-6.4 -10.6 6.6 -10.4 6.4 -2.6C6.3 2.4 0 2.6 0 7.6M0 12.6V12.8"/>',
    /** Etikett der Schallplatte (200 × 200) */
    label: '<defs><path id="lblPath" d="M100 100m-71 0a71 71 0 1 1 142 0a71 71 0 1 1-142 0"/></defs><circle cx="100" cy="100" r="100" fill="#c8420d"/><circle cx="100" cy="100" r="93" fill="none" stroke="#f2a922" stroke-width="4"/><text fill="#fff7ea" font-size="15" font-weight="800" font-family="system-ui, -apple-system, sans-serif"><textPath href="#lblPath" textLength="440" lengthAdjust="spacing">GUTE MUSIK ✦ GUTE LAUNE ✦ HITSALOMON ✦</textPath></text><circle cx="100" cy="100" r="58" fill="#f2a922"/><circle cx="100" cy="100" r="50" fill="#0f6b6b"/><path d="M50 100A50 50 0 0 0 150 100Z" fill="#0a5252"/>',
  },

  sounds,

  texts: {
    disc: 'Hits!',
    connected: 'Spotify ist verbunden. Musik ab!',
    sfx: 'Plattenknistern, Klatschen und Trommelwirbel',

    pick: {
      title: 'Such dir eine Platte aus',
      hint: 'Antippen packt sie aus. Ziehen legt sie zur Seite.',
      left: (n) => `Noch ${n === 1 ? 'eine Platte' : `${n} Platten`} im Stapel`,
      next: 'Nächste Platte',
      swap: 'Andere Platte',
      one: (n) => `Platte ${n}`,
      other: 'sucht eine Platte aus',
    },
    rules: {
      lead: 'Wer dran ist, zieht eine Platte, hört den Song und sortiert ihn in die eigene Zeitleiste ein. Wer zuerst genug Karten hat, gewinnt.',
      pick: 'Wühl im Stapel. Ziehen legt eine Platte zur Seite, Antippen packt sie aus.',
      empty: 'Ist der Stapel leer, gewinnt, wer die meisten Karten hat.',
    },
    setup: {
      tight: (n) => `${n} Songs könnten knapp werden. Ist der Stapel leer, gewinnt, wer die meisten Karten hat.`,
      long: 'Stellt schon mal Knabberzeug hin, das dauert.',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Bravo!`,
      empty: 'Der Stapel ist leer.',
    },

    right: ['Volltreffer!', 'Sitzt!', 'Ohren wie ein Luchs!', 'Genau da gehört er hin!', 'Da kennt sich jemand aus!', 'Musikalisch: Note 1 mit Sternchen!'],
    wrong: ['Leider daneben!', 'Falsche Rille erwischt.', 'Da ist die Nadel gesprungen.', 'Knapp ist auch vorbei.', 'Andere Platte, anderes Jahr.', 'Da war der Ohrwurm schneller.'],
    passed: ['Ehrliche Antwort!', 'Kann man nicht wissen.', 'Beim nächsten Mal!'],

    awards: {
      fastPick: { icon: '🧤', title: 'Blind zugegriffen', text: (d) => `Schnellste Auswahl: ${d.time}. Hauptsache Musik.` },
      slowPick: { icon: '🗃️', title: 'Stöbert noch im Regal', text: (d) => `Langsamste Auswahl: ${d.time}. Jede Hülle wollte erst begutachtet werden.` },
      fast: { icon: '🚀', title: 'Schneller als das Intro', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🐌', title: 'Langspielplatte', text: (d) => `${d.time} überlegt bei ${d.song}. Da war die B-Seite schneller durch.` },
      ear: { icon: '👂', title: 'Das goldene Ohr', text: (d) => `${d.hits} von ${d.turns} richtig. Hat heimlich als Radio gearbeitet.` },
      streak: { icon: '🔥', title: 'Heiß gelaufen', text: (d) => `${d.n} richtige Karten in Folge.` },
      far: { icon: '🕰️', title: 'Zeitreise-Unfall', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. Falsch abgebogen, irgendwo hinter ${d.year}.` },
      near: { icon: '🎯', title: 'Haarscharf vorbei', text: (d) => `Nur ${d.years} daneben bei ${d.song}.` },
      pass: { icon: '🤷', title: 'Ehrlich währt am längsten', text: (d) => `${d.times} „Weiß ich nicht“. Wenigstens nicht geschummelt.` },
      late: { icon: '⏳', title: 'Kommt immer zum letzten Refrain', text: (d) => `${d.times} ist die Zeit abgelaufen.` },
      digger: { icon: '🐭', title: 'Der Wühlmaus-Preis', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
