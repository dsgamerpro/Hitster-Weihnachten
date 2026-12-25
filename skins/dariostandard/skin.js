// Design „Dario Standard“: Dario im Sakko am DJ-Pult, Comic in Magenta, Weiß und Schwarz. Dazu Wähltöne, Piano-House und Fingerschnipsen.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const rnd = (from, to) => from + Math.random() * (to - from);
const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- Töne: Telefon trifft Piano-House

const F = 349.23;
const up = (steps) => F * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen F
const SCALE = [0, 2, 4, 7, 9];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Tastentöne: zwei Töne je Ziffer */
const ROWS = [697, 770, 852, 941];
const COLS = [1209, 1336, 1477];
const dial = ({ tone }, t, digit, dur = 0.09, gain = 0.07) => { const [r, c] = digit ? [Math.floor((digit - 1) / 3), (digit - 1) % 3] : [3, 1]; for (const f of [ROWS[r], COLS[c]]) tone(t, f, dur, { gain, attack: 0.004, hold: 0.85 }); };
/** Freizeichen und Besetztzeichen: 425 Hz, wie in Deutschland üblich */
const line = ({ tone }, t, dur, gain = 0.12, f = 425) => { tone(t, f, dur, { gain, attack: 0.01, hold: 0.92 }); tone(t, f * 2, dur, { gain: gain * 0.16, attack: 0.01, hold: 0.92 }); };
/** Altes Telefon mit zwei Glocken */
const ring = ({ tone }, t, dur, gain = 0.06) => { for (let i = 0; i * 0.045 < dur; i++) for (const m of [1, 2.7]) tone(t + i * 0.045, (i % 2 ? 1310 : 1090) * m, 0.12, { gain: gain / m, attack: 0.001 }); };
const snap = ({ tone, hiss }, t, gain = 0.22) => { hiss(t, 0.035, { freq: 2300, q: 2.2, gain, attack: 0.001 }); tone(t, 1750, 0.03, { type: 'triangle', gain: gain * 0.5, to: 1150, attack: 0.001 }); hiss(t + 0.012, 0.07, { freq: 1500, q: 1.2, gain: gain * 0.35, attack: 0.002 }); };
const kick = ({ tone, hiss }, t, gain = 0.4) => { tone(t, 150, 0.24, { gain, to: 46, attack: 0.002 }); hiss(t, 0.01, { freq: 2400, gain: gain * 0.2, attack: 0.001 }); };
const hat = ({ hiss }, t, gain = 0.06, dur = 0.04) => hiss(t, dur, { type: 'highpass', freq: 8400, gain, attack: 0.001 });
const piano = ({ pluck, tone }, t, steps, dur = 0.5, gain = 0.07) => steps.forEach((s) => { pluck(t, up(s), dur, { ratio: 1, index: 1.5, gain, soft: 0.22 }); tone(t, up(s) * 2.004, dur * 0.45, { type: 'triangle', gain: gain * 0.4, attack: 0.002 }); });
const bass = ({ tone }, t, s, dur = 0.2, gain = 0.2) => { tone(t, up(s - 24), dur, { type: 'triangle', gain, attack: 0.005, hold: 0.5 }); tone(t, up(s - 24), dur, { type: 'square', gain: gain * 0.22, cut: 520, attack: 0.005, hold: 0.4 }); };
const clunk = ({ tone, hiss }, t, gain = 0.26) => { tone(t, 210, 0.08, { type: 'triangle', gain, to: 105, attack: 0.001 }); hiss(t, 0.03, { freq: 1700, gain: gain * 0.6, attack: 0.001 }); };

const sounds = {
  /** Dario angetippt: zweimal geschnipst */
  pet(kit, t) { snap(kit, t, 0.3); snap(kit, t + 0.19, 0.34); if (Math.random() < 0.6) piano(kit, t + 0.38, [12, 16, 19], 0.4, 0.06); },
  /** Knopf: eine Telefontaste */
  tap(kit, t) { dial(kit, t, Math.floor(rnd(1, 10)), 0.07, 0.055); kit.hiss(t, 0.012, { freq: 3000, gain: 0.06, attack: 0.001 }); },
  /** Jemand kommt dazu: Es klingelt kurz an der Tür */
  join({ pluck }, t) { pluck(t, up(16), 0.55, { ratio: 3, index: 0.5, gain: 0.16 }); pluck(t + 0.19, up(12), 0.8, { ratio: 3, index: 0.5, gain: 0.16 }); },
  /** Los geht’s: abgehoben, Freizeichen, Piano */
  start(kit, t) {
    clunk(kit, t); line(kit, t + 0.07, 0.2, 0.09);
    kick(kit, t + 0.32); snap(kit, t + 0.32, 0.2); bass(kit, t + 0.32, 0, 0.4);
    piano(kit, t + 0.32, [0, 4, 7, 11, 14], 0.8, 0.055);
  },
  /** Weiter: durchgestellt */
  handoff(kit, t) { dial(kit, t, 5, 0.06, 0.05); piano(kit, t + 0.09, [7, 11, 14], 0.4, 0.06); },

  /** Platten verteilen: Eine Nummer wird gewählt */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      dial(kit, t + i * 0.042, 1 + Math.floor(noise(i + 5) * 9), 0.034, 0.045);
      kit.hiss(t + i * 0.042, 0.045, { freq: rnd(1700, 2900), q: 0.9, gain: 0.17 });
    }
  },
  lift({ hiss }, t) { hiss(t, 0.11, { freq: 1200, to: 3600, gain: 0.26, attack: 0.03 }); },
  drop(kit, t) { clunk(kit, t, 0.28); },
  pick(kit, t) { snap(kit, t, 0.2); piano(kit, t + 0.02, [12, 16], 0.2, 0.07); piano(kit, t + 0.13, [16, 19], 0.35, 0.07); },
  /** Was ist wohl drin? Kleingeld in der Sakkotasche */
  rattle({ pluck }, t) { for (let i = 0; i < 8; i++) pluck(t + i * 0.045 + rnd(0, 0.015), rnd(2100, 3900), 0.1, { ratio: 1.41, index: 0.9, gain: rnd(0.05, 0.11) }); },
  /** Auf mit dem Umschlag, dann ein Lauf auf dem Klavier */
  unwrap(kit, t) {
    kit.hiss(t, 0.3, { freq: 1500, to: 5200, q: 0.6, gain: 0.26, attack: 0.03 });
    for (let i = 0; i < 12; i++) kit.hiss(t + rnd(0, 0.3), rnd(0.008, 0.02), { type: 'highpass', freq: rnd(2800, 6400), gain: rnd(0.07, 0.18), attack: 0.001 });
    [0, 4, 7, 11, 14, 16, 19].forEach((s, i) => piano(kit, t + 0.12 + i * 0.048, [s], 0.4, 0.075));
  },
  slide({ hiss }, t) { hiss(t, 0.5, { freq: 420, to: 2700, q: 0.8, gain: 0.38, attack: 0.24 }); },
  needle({ tone, hiss }, t) {
    tone(t, 140, 0.18, { gain: 0.38, to: 54 });
    for (let i = 0; i < 9; i++) hiss(t + rnd(0.04, 0.5), 0.007, { freq: rnd(1900, 4600), gain: rnd(0.07, 0.2), attack: 0.001 });
  },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot({ pluck, tone }, t, i = 0) { const f = step(Math.min(i, 14)); pluck(t, f, 0.34, { ratio: 1, index: 1.5, gain: 0.15, soft: 0.22 }); tone(t, f * 2.004, 0.12, { type: 'triangle', gain: 0.05, attack: 0.002 }); },

  /** Spannung: Die Nummer wird gewählt. Geht jemand ran? */
  roll(kit, t) {
    [0, 0.17, 0.33, 0.47, 0.59, 0.7, 0.79, 0.87, 0.94].forEach((d, i) => dial(kit, t + d, [0, 1, 7, 1, 9, 6, 5, 8, 3][i], 0.055, 0.05 + i * 0.006));
    kit.hiss(t, 1.05, { freq: 700, to: 6200, q: 0.9, gain: 0.17, attack: 0.95 });
  },
  /** Richtig: Verbunden! Klavier, Bass und ein Schnipser */
  right(kit, t) {
    kick(kit, t); bass(kit, t, 0, 0.24); piano(kit, t, [0, 4, 7, 11, 14], 0.3, 0.05);
    piano(kit, t + 0.21, [2, 5, 9, 12, 16], 0.24, 0.05); snap(kit, t + 0.21, 0.22); bass(kit, t + 0.21, 2, 0.16);
    kick(kit, t + 0.42, 0.34); bass(kit, t + 0.42, 5, 0.5); piano(kit, t + 0.42, [4, 9, 12, 16, 19], 0.95, 0.055);
    snap(kit, t + 0.63, 0.24);
    [24, 28, 31].forEach((s, i) => kit.pluck(t + 0.5 + i * 0.07, up(s), 0.5, { ratio: 2, index: 0.7, gain: 0.06 }));
  },
  /** Falsch: Besetzt. Dann wird aufgelegt */
  wrong(kit, t) {
    for (let i = 0; i < 3; i++) line(kit, t + i * 0.24, 0.13, 0.17);
    clunk(kit, t + 0.76, 0.32);
    piano(kit, t + 0.8, [-13, -10, -7], 0.7, 0.07);
  },
  /** Weiß ich nicht: aufgelegt, Freizeichen */
  pass(kit, t) { clunk(kit, t, 0.24); line(kit, t + 0.1, 0.34, 0.1); },
  /** Zeit um: Es klingelt */
  timeup(kit, t) { ring(kit, t, 0.34, 0.16); ring(kit, t + 0.48, 0.34, 0.16); },
  clock(kit, t, left = 1) { snap(kit, t, 0.16); kit.tone(t, left % 2 ? 1209 : 941, 0.04, { gain: 0.12, attack: 0.002 }); },

  /** Siegerehrung: acht Schläge Piano-House, am Ende klingelt es zum Gratulieren */
  finale(kit, t) {
    const beat = 0.46;
    for (let i = 0; i < 8; i++) { kick(kit, t + i * beat, 0.36); hat(kit, t + (i + 0.5) * beat, 0.09, 0.07); if (i % 2) snap(kit, t + i * beat, 0.24); }
    [[0, 0, [0, 4, 7, 11]], [2, -3, [-3, 0, 4, 7]], [4, 5, [0, 5, 9, 12]], [6, 7, [2, 5, 7, 11]]].forEach(([b, root, chord]) => {
      for (const off of [0, 0.75, 1.5]) piano(kit, t + (b + off) * beat, chord, 0.26, 0.042);
      for (const off of [0, 0.75, 1.25, 1.5]) bass(kit, t + (b + off) * beat, root > 4 ? root - 12 : root, beat * 0.36, 0.15);
    });
    [[0.5, 19], [1, 16], [1.5, 19], [2.5, 19], [3, 16], [3.5, 14], [4.5, 21], [5, 19], [5.5, 16], [6.5, 14], [7, 16], [7.5, 19]].forEach(([b, s]) => kit.pluck(t + b * beat, up(s), 0.35, { ratio: 2, index: 1, gain: 0.075 }));
    const end = t + 8 * beat;
    kick(kit, end); snap(kit, end, 0.28); bass(kit, end, 0, 0.7);
    piano(kit, end, [0, 4, 7, 11, 14, 19], 1.2, 0.05);
    ring(kit, end + 0.3, 0.26, 0.035);
  },
};

// ---------------------------------------------------------------- Effekte: Der Equalizer schlägt aus

/** Balken unter der Zeitleiste. Ist dort kein Platz mehr, schauen sie nur hinter den Karten hervor */
const bars = ({ layer, space }, row, cls, ms) => {
  const below = space(row)[1];
  const high = Math.min(below.h > 90 ? below.h : 150, 190);
  const foot = below.h > 90 ? below.top + high : row.getBoundingClientRect().bottom + high * 0.7;
  const n = 21;
  const html = Array.from({ length: n }, (_, i) => `<i style="--h:${(0.3 + 0.7 * Math.sin(((i + 0.5) / n) * Math.PI) * (0.55 + 0.45 * noise(i + 9))).toFixed(2)};--d:${(noise(i + 31) * -0.5).toFixed(2)}s"></i>`).join('');
  layer(`bars ${cls}`, `<div style="top:${Math.round(foot - high)}px;height:${Math.round(high)}px">${html}</div>`, ms);
};
const fx = {
  right(kit, row) { bars(kit, row, 'up', 1450); },
  wrong(kit, row) { bars(kit, row, 'flat', 1450); },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/dariostandard/img/';

export default {
  id: 'dariostandard',
  label: 'Dario Standard',
  about: 'Dario am DJ-Pult, Comic in Magenta',
  color: '#fff5fa',
  rank: 'figur',
  scene: 'radial-gradient(circle at 50% 30%, #ff9fd2, transparent 62%), linear-gradient(#e20074, #7d0042)', // Hintergrund im Skins-Bereich
  icons: 'skins/dariostandard/icons',
  manifest: 'skins/dariostandard/manifest.webmanifest',

  /** Dario in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Eine schräge Fläche in Magenta mit Punkten und ein Equalizer, der im Takt wippt, solange Musik läuft */
  back(box) {
    const eq = Array.from({ length: 13 }, (_, i) => `<i style="--h:${(0.34 + 0.66 * noise(i * 3 + 2)).toFixed(2)};--d:${(-noise(i + 11) * 1.1).toFixed(2)}s"></i>`).join('');
    box.innerHTML = `<div class="slab"></div><div class="lines"><i></i><i></i><i></i></div><div class="raster"></div><div class="eq">${eq}</div>`;
  },
  top(box) { box.className = 'tape'; box.replaceChildren(); },

  /** Konfetti: Note, Stern, Punkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#e20074', '#1a151f', '#ff7abf', '#ffffff', '#a00059', '#e20074'] },
  fx,

  art: {
    /** Kopfhörer in Magenta für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#1a151f" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#e20074" stroke-width="7.5" stroke-linecap="round"/><path d="M14 58V50M86 50V58" stroke="#fff" stroke-width="7.5"/><rect x="16" y="44" width="11" height="32" rx="5" fill="#1a151f"/><rect x="73" y="44" width="11" height="32" rx="5" fill="#1a151f"/><rect x="3" y="43" width="17" height="34" rx="8.5" fill="#e20074" stroke="#1a151f" stroke-width="2.5"/><rect x="80" y="43" width="17" height="34" rx="8.5" fill="#e20074" stroke="#1a151f" stroke-width="2.5"/><path d="M8.5 53v14M12 56v8M91.5 53v14M88 56v8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>',
    /** Silberne Krone mit Stern in Magenta für den ersten Platz */
    crown: '<path d="M12 66L6 24L31 43L50 11L69 43L94 24L88 66Z" fill="#eeeaf2" stroke="#1a151f" stroke-width="4" stroke-linejoin="round"/><path d="M12 64H88V76H12Z" fill="#1a151f" stroke="#1a151f" stroke-width="4" stroke-linejoin="round"/><path d="M18 70H82" stroke="#ff7abf" stroke-width="3" stroke-dasharray="3 5"/><path d="M50 32l4 8.6 9.4 1-7 6.4 2 9.3L50 52.6l-8.4 4.7 2-9.3-7-6.4 9.4-1z" fill="#e20074"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Freizeichen! Spotify ist verbunden.',
    sfx: 'Wähltöne, Piano und Fingerschnipsen',

    pick: {
      title: 'Welche Nummer wählst du?',
    },
    setup: {
      long: 'Das wird eine lange Nacht. Sakko auf, Snacks raus!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Sauberer Abschluss!`,
    },

    right: ['Richtig verbunden!', 'Volltreffer!', 'Sitzt wie das Sakko!', 'Dario gibt Daumen hoch!', 'Der Anruf hat sich gelohnt!', 'Direkt durchgestellt!'],
    wrong: ['Falsch verbunden.', 'Kein Anschluss unter diesem Jahr.', 'Leider besetzt.', 'Verwählt!', 'Nur die Mailbox erwischt.', 'Dario schaut lieber weg.'],
    passed: ['Dario grübelt auch noch.', 'Rückruf beim nächsten Song!', 'Ehrlich legt am schönsten auf.'],

    awards: {
      fastPick: { icon: '📲', title: 'Kurzwahltaste', text: (d) => `Schnellste Auswahl: ${d.time}. Die Nummer war wohl eingespeichert.` },
      slowPick: { icon: '📖', title: 'Im Telefonbuch geblättert', text: (d) => `Langsamste Auswahl: ${d.time}. Von A bis Z, und dann nochmal von vorn.` },
      fast: { icon: '⚡', title: 'Beim ersten Klingeln dran', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '⏳', title: 'In der Warteschleife', text: (d) => `${d.time} überlegt bei ${d.song}. Die Wartemusik kennen jetzt alle auswendig.` },
      ear: { icon: '🎧', title: 'Das beste Ohr am Hörer', text: (d) => `${d.hits} von ${d.turns} richtig. Da rauscht kein Jahr vorbei.` },
      streak: { icon: '🔥', title: 'Der heiße Draht', text: (d) => `${d.n} richtige Karten in Folge. Die Leitung glüht.` },
      far: { icon: '🌍', title: 'Falsche Vorwahl', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} hätte eine andere Vorwahl gehabt.` },
      digger: { icon: '📇', title: 'Die ganze Kartei durchsucht', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
