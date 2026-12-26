// Design „Rena Standard“: Rena im kirschroten Pullover am DJ-Pult, Comic in Kirschrot, Creme und Mint. Dazu Ringe und
// Noten, eine Big Band mit Bläsern, Kontrabass und Klarinette.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const rnd = (from, to) => from + Math.random() * (to - from);
const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- Töne: Big Band

const F = 349.23;
const up = (steps) => F * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen F
const SCALE = [0, 2, 4, 7, 9];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Bläsersatz: alle zusammen, kurz und knackig oder lang mit Beben */
const brass = ({ tone }, t, steps, dur = 0.15, gain = 0.036) => steps.forEach((s) => { for (const d of [0.996, 1.005]) tone(t, up(s) * d, dur, { type: 'sawtooth', gain, cut: 4200, cutTo: 1300, attack: 0.012, hold: 0.6, vib: dur > 0.4 ? 5 : 0, rate: 5.5 }); });
/** Trompete mit Dämpfer: waah */
const wah = ({ tone }, t, s, dur = 0.24, gain = 0.15, to = s, vib = 5) => { tone(t, up(s), dur, { type: 'sawtooth', gain, to: up(to), cut: 2100, cutTo: 480, q: 4.5, vib, rate: 6, attack: 0.02, hold: 0.7 }); tone(t, up(s), dur, { type: 'triangle', gain: gain * 0.5, to: up(to), vib, rate: 6, attack: 0.02, hold: 0.7 }); };
const clarinet = ({ tone }, t, s, dur = 0.2, gain = 0.12) => { tone(t, up(s), dur, { type: 'triangle', gain, vib: dur > 0.25 ? 6 : 0, rate: 5.5, attack: 0.012, hold: 0.7 }); tone(t, up(s) * 3, dur * 0.8, { gain: gain * 0.13, attack: 0.012 }); };
const bass = ({ pluck, hiss }, t, s, dur = 0.34, gain = 0.32) => { pluck(t, up(s - 24), dur, { ratio: 1, index: 1.1, gain, soft: 0.3 }); hiss(t, 0.018, { freq: 1100, gain: gain * 0.2, attack: 0.001 }); };
const kick = ({ tone }, t, gain = 0.3) => tone(t, 120, 0.16, { gain, to: 50, attack: 0.003 });
/** Besen auf der Trommel */
const brush = ({ hiss }, t, gain = 0.15, dur = 0.11) => hiss(t, dur, { freq: 3500, to: 5200, q: 0.5, gain, attack: dur * 0.18 });
const ride = ({ tone, hiss }, t, gain = 0.05) => { hiss(t, 0.2, { type: 'highpass', freq: 7600, gain, attack: 0.002 }); tone(t, 5230, 0.16, { gain: gain * 0.25, attack: 0.001 }); };
const crash = ({ hiss }, t, dur = 1, gain = 0.1) => hiss(t, dur, { type: 'highpass', freq: 5600, gain, attack: 0.004 });
const wood = ({ pluck }, t, f = 1250, gain = 0.2) => pluck(t, f, 0.07, { ratio: 1.5, index: 0.5, gain });

const sounds = {
  /** Rena angetippt: ein Triller auf der Klarinette, manchmal antwortet die ganze Band */
  pet(kit, t) { [12, 14, 12, 14].forEach((s, i) => clarinet(kit, t + i * 0.055, s, 0.06, 0.13)); clarinet(kit, t + 0.22, 19, 0.34, 0.14); if (Math.random() < 0.6) { brass(kit, t + 0.4, [4, 7, 9, 14], 0.1, 0.03); brass(kit, t + 0.54, [4, 7, 9, 14], 0.24, 0.03); } },
  /** Knopf: ein Holzblock */
  tap(kit, t) { wood(kit, t, rnd(1080, 1240), 0.19); },
  join(kit, t) { bass(kit, t, 0, 0.3, 0.2); clarinet(kit, t + 0.04, 7, 0.12); clarinet(kit, t + 0.16, 12, 0.36); },
  /** Los geht’s: Die Band wird eingezählt */
  start(kit, t) {
    wood(kit, t, 1250); wood(kit, t + 0.18, 1250); brush(kit, t + 0.28);
    kick(kit, t + 0.36); bass(kit, t + 0.36, 0, 0.5); crash(kit, t + 0.36, 0.8, 0.07); brass(kit, t + 0.36, [0, 4, 7, 9, 14], 0.7, 0.032);
    [12, 14, 16, 19, 24].forEach((s, i) => clarinet(kit, t + 0.42 + i * 0.05, s, i === 4 ? 0.4 : 0.06, 0.09));
  },
  handoff(kit, t) { bass(kit, t, 7, 0.16, 0.22); bass(kit, t + 0.12, 9, 0.16, 0.22); clarinet(kit, t + 0.2, 12, 0.3, 0.11); },

  /** Platten verteilen: Der Kontrabass läuft los */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      kit.pluck(t + i * 0.042, step(i % 10) / 2, 0.1, { ratio: 1, index: 0.8, gain: 0.13 });
      kit.hiss(t + i * 0.042, 0.045, { freq: rnd(2300, 3700), q: 0.8, gain: 0.16 });
    }
  },
  lift({ hiss }, t) { hiss(t, 0.11, { freq: 1500, to: 4200, gain: 0.24, attack: 0.03 }); },
  drop(kit, t) { bass(kit, t, 0, 0.16, 0.34); kit.hiss(t, 0.03, { freq: 1500, gain: 0.13, attack: 0.001 }); },
  pick(kit, t) { wood(kit, t, 1180, 0.14); clarinet(kit, t + 0.05, 7, 0.07); clarinet(kit, t + 0.12, 12, 0.07); clarinet(kit, t + 0.19, 16, 0.22); },
  /** Was ist wohl drin? Kastagnetten */
  rattle(kit, t) { for (let i = 0; i < 9; i++) wood(kit, t + i * 0.042 + rnd(0, 0.01), rnd(1700, 2300), rnd(0.07, 0.13)); },
  /** Hülle auf: Die Klarinette rutscht nach oben, die Bläser setzen ein */
  unwrap(kit, t) {
    kit.hiss(t, 0.3, { freq: 1600, to: 5400, q: 0.6, gain: 0.24, attack: 0.03 });
    kit.tone(t + 0.05, up(0), 0.42, { type: 'triangle', gain: 0.13, to: up(24), vib: 5, rate: 7, attack: 0.03, hold: 0.9 });
    brass(kit, t + 0.47, [4, 9, 12, 16], 0.26, 0.03); ride(kit, t + 0.47, 0.06);
  },
  slide({ hiss }, t) { hiss(t, 0.5, { freq: 520, to: 3300, q: 0.7, gain: 0.36, attack: 0.24 }); },
  needle({ tone, hiss }, t) {
    tone(t, 150, 0.18, { gain: 0.36, to: 58 });
    for (let i = 0; i < 10; i++) hiss(t + rnd(0.04, 0.5), 0.007, { freq: rnd(1900, 4600), gain: rnd(0.07, 0.2), attack: 0.001 });
  },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { const f = step(Math.min(i, 14)); kit.tone(t, f, 0.16, { type: 'triangle', gain: 0.15, attack: 0.008, hold: 0.4 }); kit.tone(t, f * 3, 0.1, { gain: 0.022, attack: 0.008 }); kit.hiss(t, 0.012, { freq: 2300, gain: 0.05, attack: 0.001 }); },

  /** Spannung: Paukenwirbel, die Bläser schieben sich nach oben */
  roll(kit, t) {
    for (let i = 0; i < 21; i++) { kit.tone(t + i * 0.05, i % 2 ? 92 : 87, 0.07, { gain: 0.1 + i * 0.011, to: 74, attack: 0.002 }); brush(kit, t + i * 0.05, 0.02 + i * 0.005, 0.05); }
    for (const s of [-12, -8, -5]) kit.tone(t, up(s), 1.05, { type: 'sawtooth', gain: 0.035, to: up(s + 7), cut: 500, cutTo: 3000, q: 1.2, vib: 5, rate: 6, attack: 0.7, hold: 0.95 });
  },
  /** Richtig: Tusch! Die ganze Band im Swing */
  right(kit, t) {
    const hit = [4, 7, 9, 12];
    kick(kit, t); bass(kit, t, 0); brass(kit, t, hit, 0.1); ride(kit, t);
    brass(kit, t + 0.23, [5, 9, 12, 14], 0.09); ride(kit, t + 0.23, 0.035);
    bass(kit, t + 0.35, 4); brush(kit, t + 0.35, 0.2); brass(kit, t + 0.35, hit, 0.16); ride(kit, t + 0.35);
    ride(kit, t + 0.58, 0.035); brass(kit, t + 0.58, [5, 8, 11, 14], 0.09);
    kick(kit, t + 0.7); bass(kit, t + 0.7, 12, 0.6); crash(kit, t + 0.7, 0.9, 0.09); brass(kit, t + 0.7, [4, 7, 9, 14, 19], 0.75, 0.034);
    [19, 21, 24, 26, 28, 31].forEach((s, i) => clarinet(kit, t + 0.74 + i * 0.05, s, i === 5 ? 0.42 : 0.055, 0.07));
  },
  /** Falsch: Die Trompete lässt den Kopf hängen */
  wrong(kit, t) {
    [-2, -3, -4].forEach((s, i) => { wah(kit, t + i * 0.25, s, 0.24, 0.13); bass(kit, t + i * 0.25, s - 5, 0.2, 0.2); });
    wah(kit, t + 0.75, -5, 0.95, 0.13, -8, 13); bass(kit, t + 0.75, -12, 0.5, 0.26);
  },
  /** Weiß ich nicht: Die Klarinette zuckt mit den Schultern */
  pass(kit, t) { clarinet(kit, t, 7, 0.12, 0.13); clarinet(kit, t + 0.13, 4, 0.12, 0.13); kit.tone(t + 0.27, up(5), 0.26, { type: 'triangle', gain: 0.13, to: up(0), attack: 0.015, hold: 0.5 }); },
  timeup(kit, t) { for (let i = 0; i < 6; i++) { wood(kit, t + i * 0.1, i % 2 ? 1500 : 1900, 0.2); } brass(kit, t + 0.64, [0, 3, 6, 9], 0.32, 0.04); kick(kit, t + 0.64); },
  /** Die letzten Sekunden: Bass und Holzblock im Wechsel */
  clock(kit, t, left = 1) { wood(kit, t, left % 2 ? 1500 : 1150, 0.18); bass(kit, t, left % 2 ? 7 : 0, 0.2, 0.2); },

  /** Siegerehrung: acht Schläge Swing mit der ganzen Band, dann der Schlussakkord */
  finale(kit, t) {
    const b = 0.42;
    const swing = 0.66; // der zweite Achtel kommt später, dann swingt es
    [0, 4, 7, 9, 2, 5, 7, 11].forEach((s, i) => { bass(kit, t + i * b, s, 0.38, 0.28); ride(kit, t + i * b, 0.05); if (i % 2) { brush(kit, t + i * b, 0.19); ride(kit, t + (i + swing) * b, 0.035); } else kick(kit, t + i * b, 0.24); });
    [[0, [4, 7, 9, 12]], [swing, [4, 7, 9, 12]], [2 + swing, [4, 7, 9, 14]], [4, [2, 5, 9, 12]], [4 + swing, [2, 5, 9, 12]], [6 + swing, [5, 8, 11, 14]]].forEach(([at, c]) => brass(kit, t + at * b, c, 0.13, 0.03));
    [[1, 16], [1 + swing, 19], [2, 21], [2 + swing, 19], [3, 16], [3 + swing, 14], [5, 17], [5 + swing, 21], [6, 24], [6 + swing, 23], [7, 21], [7 + swing, 23]].forEach(([at, s]) => clarinet(kit, t + at * b, s, b * 0.5, 0.11));
    const end = t + 8 * b;
    kick(kit, end); crash(kit, end, 1.1, 0.12); bass(kit, end, 0, 0.8, 0.34); brass(kit, end, [0, 4, 7, 9, 14], 1.05, 0.034); clarinet(kit, end, 24, 1, 0.09);
  },
};

// ---------------------------------------------------------------- Effekte: Notenzeile und Ringe

const NOTE = 'M36 12l50-10v62a17 14 0 1 1-11-13V26L47 32v46a17 14 0 1 1-11-13z';
/** Höhe für den Effekt: unter der Zeitleiste. Ist dort kein Platz, schaut er nur hinter den Karten hervor */
const below = (space, row) => { const b = space(row)[1]; return Math.round(b.h > 80 ? b.top + Math.min(b.h / 2, 84) : row.getBoundingClientRect().bottom); };
const TUNE = [62, 48, 34, 44, 26, 14, 4]; // Höhe der Noten in der Zeile
const staff = ({ layer, space }, row, cls) => layer(`staff ${cls}`, `<div style="top:${below(space, row)}px"><p><i></i><i></i><i></i><i></i><i></i></p>${TUNE.map((y, i) => `<svg viewBox="0 0 100 100" style="left:${7 + i * 13}%;top:${y - 18}px;--d:${(0.16 + i * 0.075).toFixed(2)}s;--r:${Math.round((noise(i + 4) - 0.5) * 150)}deg"><path d="${NOTE}"/></svg>`).join('')}</div>`, 1450);
const fx = {
  /** Eine Notenzeile spielt sich nach oben */
  right(kit, row) { staff(kit, row, 'play'); },
  /** Die Noten purzeln aus der Zeile */
  wrong(kit, row) { staff(kit, row, 'tumble'); },
  /** Rena angetippt: Schallringe und ein paar Noten */
  pet({ layer }, img) {
    const r = img.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height * 0.45);
    const notes = Array.from({ length: 7 }, (_, i) => `<svg viewBox="0 0 100 100" style="left:${Math.round(r.left + r.width * (0.1 + 0.76 * noise(i + 3)))}px;top:${Math.round(r.top + r.height * (0.4 + 0.25 * noise(i + 23)))}px;--s:${(0.6 + noise(i + 43) * 0.7).toFixed(2)};--d:${(i * 0.06).toFixed(2)}s;--x:${Math.round((noise(i + 63) - 0.5) * 70)}px"><path d="${NOTE}"/></svg>`).join('');
    layer('sing', `${[0, 1, 2].map((i) => `<b style="left:${x}px;top:${y}px;--z:${Math.round(r.width)}px;--d:${i * 0.14}s"></b>`).join('')}${notes}`, 1700);
  },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/renastandard/img/';

export default {
  id: 'renastandard',
  label: 'Rena Standard',
  about: 'Rena am DJ-Pult in Kirschrot und Mint',
  color: '#fffaf0',
  rank: 'figur',
  scene: 'linear-gradient(115deg, transparent 0 74%, #fff2d8 74% 77%, #99ebcb 77%), repeating-radial-gradient(circle at 50% 44%, #e90932 0 9%, #f63d56 9% 12%)', // Hintergrund im Skins-Bereich
  icons: 'skins/renastandard/icons',
  manifest: 'skins/renastandard/manifest.webmanifest',

  /** Rena in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Schallringe, die im Takt pulsieren, solange Musik läuft */
  back(box) { box.innerHTML = '<div class="hoops"><i></i><i></i><i></i><i></i><i></i></div><div class="raster"></div>'; },
  top(box) { box.className = 'tape'; box.replaceChildren(); },

  /** Konfetti: Note, Ring, Punkt */
  burst: { shapes: ['', 'hoop', 'dot'], colors: ['#e90932', '#5fcfa6', '#141c35', '#ffcf5a', '#ff8a96', '#e90932'] },
  fx,

  art: {
    /** Cremefarbene Kopfhörer mit roten Noten für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#141c35" stroke-width="12" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#fff2d8" stroke-width="7.5" stroke-linecap="round"/><path d="M26 22A36 36 0 0 1 50 11" fill="none" stroke="#e90932" stroke-width="2.6" stroke-linecap="round"/><rect x="16" y="44" width="11" height="32" rx="5" fill="#2c3963" stroke="#141c35" stroke-width="2"/><rect x="73" y="44" width="11" height="32" rx="5" fill="#2c3963" stroke="#141c35" stroke-width="2"/><rect x="2" y="42" width="19" height="35" rx="9.5" fill="#fff2d8" stroke="#141c35" stroke-width="2.5"/><rect x="79" y="42" width="19" height="35" rx="9.5" fill="#fff2d8" stroke="#141c35" stroke-width="2.5"/><g fill="#e90932" stroke="#e90932" stroke-width="1.6" stroke-linejoin="round"><path d="M9 66V52.500l7-1.800V64M9 55.500l7-1.800" fill="none"/><ellipse cx="7.400" cy="66" rx="2.200" ry="1.700"/><ellipse cx="14.400" cy="64.200" rx="2.200" ry="1.700"/><path d="M86 66V52.500l7-1.800V64M86 55.500l7-1.800" fill="none"/><ellipse cx="84.400" cy="66" rx="2.200" ry="1.700"/><ellipse cx="91.400" cy="64.200" rx="2.200" ry="1.700"/></g>',
    /** Goldene Krone mit Note für den ersten Platz */
    crown: '<path d="M12 66L6 24L31 43L50 11L69 43L94 24L88 66Z" fill="#ffd257" stroke="#141c35" stroke-width="4" stroke-linejoin="round"/><path d="M12 64H88V76H12Z" fill="#e90932" stroke="#141c35" stroke-width="4" stroke-linejoin="round"/><path d="M18 70H82" stroke="#99ebcb" stroke-width="3.500" stroke-dasharray="1 7" stroke-linecap="round"/><path d="M45 56V36l14-3.500V52M45 41l14-3.500" fill="none" stroke="#e90932" stroke-width="4" stroke-linejoin="round"/><ellipse cx="41.500" cy="56" rx="5" ry="3.800" fill="#e90932"/><ellipse cx="55.500" cy="52.500" rx="5" ry="3.800" fill="#e90932"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Die Band ist vollzählig! Spotify ist verbunden.',
    sfx: 'Bläser, Kontrabass und Klarinette',

    pick: {
      title: 'Welche Platte kommt aufs Programm?',
    },
    setup: {
      long: 'Das wird ein langes Konzert. Zugaben inklusive!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Zugabe!`,
    },

    right: ['Bravo!', 'Der Ton sitzt!', 'Das hat Swing!', 'Daumen hoch von Rena!', 'Volles Orchester!', 'Tusch, bitte!'],
    wrong: ['Falscher Ton.', 'Knapp an der Note vorbei.', 'Einsatz verpasst.', 'Rena fasst sich an den Kopf.', 'Das stand nicht in den Noten.', 'Andere Tonart!'],
    passed: ['Rena grübelt auch noch.', 'Ein Takt Pause.', 'Beim nächsten Einsatz wieder dabei!'],

    awards: {
      fastPick: { icon: '🎯', title: 'Auf den ersten Ton', text: (d) => `Schnellste Auswahl: ${d.time}. Da saß jeder Griff.` },
      slowPick: { icon: '🎼', title: 'Erst die ganze Partitur gelesen', text: (d) => `Langsamste Auswahl: ${d.time}. Mit allen Wiederholungen.` },
      fast: { icon: '🎺', title: 'Schneller als der Taktstock', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🪑', title: 'Die längste Generalpause', text: (d) => `${d.time} überlegt bei ${d.song}. Die Band hat sich schon mal hingesetzt.` },
      ear: { icon: '👓', title: 'Durchblick beim Zuhören', text: (d) => `${d.hits} von ${d.turns} richtig. Scharf gehört!` },
      streak: { icon: '💃', title: 'Voll im Swing', text: (d) => `${d.n} richtige Karten in Folge. Da wippt der ganze Saal.` },
      far: { icon: '🎹', title: 'Ein paar Oktaven daneben', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} liegt am anderen Ende der Tasten.` },
      digger: { icon: '🗂️', title: 'Das ganze Notenregal sortiert', text: (d) => `${d.n} Karten zur Seite gelegt, bis die richtige dabei war.` },
    },
  },
};
