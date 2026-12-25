// Design „Luna Legendär“: Luna als Weltstar. Nachtschwarz, Gold und Amethyst, dazu Fanfaren, Harfe und Pauken.
// Gesperrt, bis an diesem Handy jemand eine Partie gewonnen hat: siehe lock und js/reward.js.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: ein kleiner Konzertsaal

const D = 293.66;
const up = (steps) => D * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen D
const SCALE = [0, 2, 4, 7, 9];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

const harp = ({ pluck }, t, f, gain = 0.2, dur = 0.9) => { pluck(t, f, dur, { ratio: 1, index: 0.7, gain, soft: 0.14 }); pluck(t, f * 2, dur * 0.4, { ratio: 2, index: 0.4, gain: gain * 0.2 }); };
const gem = ({ pluck, tone }, t, f, gain = 0.1, dur = 0.6) => { pluck(t, f, dur, { ratio: 2.76, index: 0.6, gain }); tone(t, f * 2.01, dur * 0.4, { gain: gain * 0.3, attack: 0.002 }); };
const glitter = (kit, t, n, len, gain = 0.05) => { for (let i = 0; i < n; i++) gem(kit, t + rnd(0, len), step(15 + Math.floor(rnd(0, 9))), gain * rnd(0.6, 1), rnd(0.2, 0.5)); };
const brass = ({ tone }, t, notes, dur, gain = 0.07, bright = 3000) => notes.forEach((f) => { for (const d of [0.997, 1.004]) tone(t, f * d, dur, { type: 'sawtooth', gain, cut: bright, cutTo: bright * 0.4, attack: 0.025, hold: 0.55 }); });
const choir = ({ tone }, t, notes, dur, gain = 0.03) => notes.forEach((f) => { for (const d of [0.994, 1.006]) tone(t, f * d, dur, { type: 'sawtooth', gain, cut: 950, q: 2, attack: 0.14, hold: 0.5, vib: 3, rate: 5.3 }); });
const drum = ({ tone, hiss }, t, gain = 0.4, f = 82) => { tone(t, f * 1.35, 0.42, { gain, to: f, attack: 0.003 }); tone(t, f * 2.3, 0.14, { gain: gain * 0.3, to: f * 1.6, attack: 0.002 }); hiss(t, 0.03, { freq: 480, gain: gain * 0.4, attack: 0.001 }); };
const crash = ({ hiss }, t, gain = 0.1, dur = 1.1) => { hiss(t, dur, { type: 'highpass', freq: 5600, gain, attack: 0.003 }); hiss(t, dur * 0.5, { freq: 3400, q: 0.7, gain: gain * 0.7, attack: 0.002 }); };
/** Wuff im großen Saal: Es kommt zweimal leise zurück */
const woof = ({ bark }, t, gain = 0.44, pitch = 0.98) => [[0, 1], [0.21, 0.2], [0.42, 0.07]].forEach(([d, v]) => bark(t + d, { pitch, gain: gain * v, dur: 0.16 }));
const applause = ({ hiss }, t, len, gain = 0.09) => { for (let i = 0; i < 70; i++) { const x = Math.random(); hiss(t + x * len, 0.022, { freq: rnd(900, 2500), q: 0.9, gain: gain * rnd(0.4, 1) * Math.sin(Math.PI * Math.min(1, 0.15 + x * 0.85)) + 0.004, attack: 0.001 }); } };

const sounds = {
  /** Luna gestreichelt: Das Halsband klimpert mit */
  pet(kit, t) {
    woof(kit, t, 0.5, rnd(0.95, 1.1));
    glitter(kit, t + 0.04, 5, 0.3, 0.05);
  },
  /** Knopf: eine Goldmünze */
  tap({ tone, pluck }, t) {
    pluck(t, 1568, 0.09, { ratio: 2.4, index: 0.5, gain: 0.13 });
    tone(t, 520, 0.04, { gain: 0.1, to: 380 });
  },
  /** Jemand kommt dazu: Auftritt mit kleiner Fanfare */
  join(kit, t) {
    brass(kit, t, [up(7)], 0.13, 0.08);
    brass(kit, t + 0.13, [up(12), up(16)], 0.36, 0.06);
    kit.bark(t + 0.36, { pitch: 1.05, gain: 0.26, dur: 0.13 });
  },
  /** Vorhang auf: Harfenlauf, Pauke, Fanfare, Wuff */
  start(kit, t) {
    for (let i = 0; i < 12; i++) harp(kit, t + i * 0.034, step(i + 2), 0.07 + i * 0.006, 0.5);
    drum(kit, t + 0.44, 0.4);
    crash(kit, t + 0.44, 0.07, 0.8);
    brass(kit, t + 0.44, [up(-5), up(0), up(4), up(7)], 0.6, 0.045);
    woof(kit, t + 0.68, 0.4);
  },
  /** Weiter: drei Harfentöne */
  handoff(kit, t) { [7, 12, 16].forEach((s, i) => harp(kit, t + i * 0.09, up(s), 0.2, 1)); },

  /** Platten verteilen: ein Harfenlauf */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      harp(kit, t + i * 0.042, step(i + 3), 0.1, 0.35);
      kit.hiss(t + i * 0.042, 0.05, { freq: rnd(1800, 3200), q: 0.9, gain: 0.17 });
    }
  },
  lift(kit, t) { kit.hiss(t, 0.12, { freq: 1600, to: 5200, gain: 0.2, attack: 0.04 }); gem(kit, t + 0.02, step(14), 0.05, 0.2); },
  drop({ tone, hiss }, t) { tone(t, 170, 0.16, { gain: 0.32, to: 74 }); hiss(t, 0.05, { freq: 1300, gain: 0.12 }); },
  pick(kit, t) { harp(kit, t, up(12), 0.2, 0.4); harp(kit, t + 0.07, up(19), 0.2, 0.6); gem(kit, t + 0.14, up(31), 0.05, 0.4); },
  /** Was ist wohl drin? Es klimpert nach Schmuck */
  rattle(kit, t) { for (let i = 0; i < 8; i++) { gem(kit, t + i * 0.045 + rnd(0, 0.015), step(12 + Math.floor(rnd(0, 8))), 0.11, 0.14); kit.hiss(t + i * 0.045, 0.02, { type: 'highpass', freq: 6200, gain: 0.09, attack: 0.001 }); } },
  /** Goldfolie geht auf, der Chor staunt */
  unwrap(kit, t) {
    kit.hiss(t, 0.36, { freq: 1800, to: 7800, q: 0.6, gain: 0.2, attack: 0.05 });
    for (let i = 0; i < 16; i++) kit.hiss(t + rnd(0, 0.36), rnd(0.008, 0.022), { type: 'highpass', freq: rnd(3600, 8000), gain: rnd(0.07, 0.2), attack: 0.001 });
    choir(kit, t + 0.12, [up(0), up(4), up(7), up(12)], 0.85);
    glitter(kit, t + 0.2, 9, 0.5, 0.055);
  },
  slide({ hiss, tone }, t) { hiss(t, 0.5, { freq: 460, to: 3600, q: 0.7, gain: 0.32, attack: 0.24 }); tone(t, 147, 0.5, { type: 'triangle', gain: 0.09, to: 294, attack: 0.2 }); },
  needle(kit, t) {
    kit.tone(t, 110, 0.22, { gain: 0.36, to: 42 });
    for (let i = 0; i < 8; i++) kit.hiss(t + rnd(0.05, 0.5), 0.007, { freq: rnd(2200, 5000), gain: rnd(0.06, 0.18), attack: 0.001 });
    gem(kit, t + 0.1, step(17), 0.035, 0.4);
  },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { harp(kit, t, step(4 + Math.min(i, 14)), 0.26, 0.35); },

  /** Spannung: Paukenwirbel, das Becken schwillt an */
  roll(kit, t) {
    kit.hiss(t, 1.05, { type: 'highpass', freq: 5200, gain: 0.13, attack: 1 });
    for (let x = 0, i = 0; x < 1.02; x += 0.052, i++) {
      const loud = 0.1 + 0.3 * (x / 1.02) ** 2;
      kit.tone(t + x, i % 2 ? 104 : 98, 0.12, { gain: loud, to: 78, attack: 0.003 });
      kit.hiss(t + x, 0.025, { freq: 420, gain: loud * 0.6, attack: 0.001 });
    }
  },
  /** Richtig: „Ta-taa!“, Goldregen und Wuff */
  right(kit, t) {
    brass(kit, t, [up(7), up(12)], 0.13, 0.07);
    brass(kit, t + 0.15, [up(4), up(7), up(12), up(16)], 0.75, 0.05);
    drum(kit, t + 0.15, 0.32);
    crash(kit, t + 0.15, 0.06, 0.9);
    glitter(kit, t + 0.2, 12, 0.7, 0.055);
    woof(kit, t + 0.56, 0.42);
  },
  /** Falsch: Der Fanfare geht die Luft aus, Luna winselt */
  wrong(kit, t) {
    brass(kit, t, [up(3)], 0.2, 0.09, 1500);
    brass(kit, t + 0.2, [up(2)], 0.2, 0.09, 1300);
    kit.tone(t + 0.4, up(1), 0.62, { type: 'sawtooth', gain: 0.16, to: up(-6), cut: 1100, cutTo: 420, attack: 0.03, hold: 0.4 });
    drum(kit, t + 0.4, 0.26, 62);
    kit.whine(t + 0.72, { pitch: 0.95, gain: 0.12, dur: 0.6 });
  },
  pass(kit, t) { harp(kit, t, up(9), 0.2, 0.5); harp(kit, t + 0.15, up(4), 0.2, 0.9); },
  /** Zeit um: der Theatergong, dreimal */
  timeup(kit, t) { for (let i = 0; i < 3; i++) { gem(kit, t + i * 0.2, up(19), 0.2, 0.5); gem(kit, t + i * 0.2 + 0.09, up(15), 0.18, 0.5); } },
  clock({ pluck, hiss }, t, left = 1) { pluck(t, left % 2 ? 1175 : 880, 0.06, { ratio: 2.4, index: 0.6, gain: 0.2 }); hiss(t, 0.012, { freq: 5200, gain: 0.08 }); },

  /** Siegerehrung: Einzug mit Fanfare, Pauken und stehendem Applaus */
  finale(kit, t) {
    const beat = 0.44;
    [[0, 0, 0.3], [0.67, 0, 0.12], [1, 4, 0.3], [2, 7, 0.55], [3.5, 4, 0.16], [4, 9, 0.4], [5, 7, 0.4], [6, 11, 0.7]].forEach(([b, s, len]) => {
      brass(kit, t + b * beat, [up(s), up(s + 12)], len, 0.055);
      brass(kit, t + b * beat, [up(s - 12)], len, 0.045, 1600);
    });
    [[0, [-12, -5, 4]], [2, [-8, -1, 7]], [4, [-7, 0, 9]], [6, [-5, 2, 11]]].forEach(([b, chord]) => choir(kit, t + b * beat, chord.map(up), beat * 2, 0.024));
    [0, 0.67, 1, 2, 3, 3.5, 4, 5, 6, 6.5, 7, 7.25, 7.5, 7.75].forEach((b) => drum(kit, t + b * beat, b % 2 ? 0.2 : 0.3, b >= 7 ? 98 : 78));
    for (let i = 0; i < 14; i++) harp(kit, t + (6.4 + i * 0.11) * beat, step(i + 3), 0.07, 0.4);
    const end = t + 8 * beat;
    drum(kit, end, 0.42);
    crash(kit, end, 0.08, 1);
    brass(kit, end, [up(-12), up(0), up(4), up(7), up(12)], 0.85, 0.04);
    glitter(kit, end, 10, 0.6, 0.045);
    applause(kit, end - beat, 1.35);
    woof(kit, end + 0.3, 0.42);
  },
};

// ---------------------------------------------------------------- Das Design

const IMG = 'skins/lunalegende/img/';

export default {
  id: 'lunalegende',
  label: 'Luna Legendär',
  about: 'Luna als Weltstar in Schwarz und Gold',
  color: '#0f0a1c',
  rank: 'legende',
  scene: 'radial-gradient(circle at 50% 34%, #7a3fd0, transparent 60%), linear-gradient(#24123f, #0b0616)', // Hintergrund im Skins-Bereich
  dark: true,
  icons: 'skins/lunalegende/icons',
  manifest: 'skins/lunalegende/manifest.webmanifest',

  /** Belohnung: erst nach einem Sieg an diesem Handy (js/reward.js) */
  lock: {
    how: 'Gewinne eine Partie, dann gehört dieser Skin dir',
    shadow: `${IMG}unlock.webp`,   // als Schattenriss auf der gesperrten Kachel
    still: `${IMG}unlock.webp`,
    moving: `${IMG}unlock-fx.webp`, // mit wanderndem Glanz, drei Sekunden in Schleife
  },

  /** Luna in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`,
  },

  /** Bühne: Scheinwerfer, goldene Kreise hinter Luna und funkelnde Sterne */
  back(box) {
    const stars = Array.from({ length: 16 }, (_, i) => `<b style="left:${Math.round(3 + noise(i + 17) * 92)}%;top:${Math.round(3 + noise(i + 37) * 88)}%;--z:${Math.round(6 + noise(i + 67) * 14)}px;animation-delay:${(-noise(i + 77) * 7).toFixed(1)}s"></b>`).join('');
    const dust = Array.from({ length: 26 }, (_, i) => `<circle cx="${(noise(i + 5) * 100).toFixed(1)}" cy="${(noise(i + 25) * 100).toFixed(1)}" r="${(0.12 + noise(i + 45) * 0.26).toFixed(2)}"/>`).join('');
    box.innerHTML = `<div class="night"></div><div class="beam l"></div><div class="beam r"></div><svg class="dust" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${dust}</svg><svg class="rings" viewBox="-100 -100 200 200"><circle r="62"/><circle r="72"/><circle r="83"/><circle r="95"/></svg><div class="stars">${stars}</div>`;
  },
  top(box) { box.className = 'gold-line'; box.replaceChildren(); },

  /** Konfetti: Funke, Stern, Punkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#ffd978', '#f2b93b', '#fff4cf', '#a35cff', '#d5b3ff', '#c98a1c'] },

  art: {
    /** Schwarzer Kopfhörer mit Gold und Amethyst für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#8a5a10" stroke-width="11" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#f2c35a" stroke-width="8.5" stroke-linecap="round"/><path d="M22 34A36 36 0 0 1 78 34" fill="none" stroke="#17111f" stroke-width="7.5" stroke-linecap="round"/><rect x="17" y="46" width="9" height="28" rx="4.5" fill="#17111f"/><rect x="74" y="46" width="9" height="28" rx="4.5" fill="#17111f"/><rect x="4" y="43" width="18" height="34" rx="9" fill="#f2c35a" stroke="#8a5a10" stroke-width="1.5"/><rect x="78" y="43" width="18" height="34" rx="9" fill="#f2c35a" stroke="#8a5a10" stroke-width="1.5"/><path d="M13 49l5 11-5 11-5-11zM87 49l5 11-5 11-5-11z" fill="#8b3dff" stroke="#d9b8ff" stroke-width="1"/>',
    /** Goldkrone mit Amethyst für den ersten Platz */
    crown: '<path d="M12 66L5 25L31 43L50 13L69 43L95 25L88 66Z" fill="#f2c35a" stroke="#8a5a10" stroke-width="3" stroke-linejoin="round"/><path d="M5 25L31 43L24 66H12ZM50 13L69 43L60 66H50Z" fill="#fff0bd" opacity=".55"/><path d="M12 66H88V75H12Z" fill="#d99a26" stroke="#8a5a10" stroke-width="3" stroke-linejoin="round"/><path d="M50 30l10 15-10 15-10-15z" fill="#8b3dff" stroke="#fff0bd" stroke-width="2"/><path d="M50 30l10 15H40z" fill="#c99bff"/><circle cx="25" cy="57" r="3.5" fill="#a35cff"/><circle cx="75" cy="57" r="3.5" fill="#a35cff"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Wuff! Spotify ist verbunden. Bühne frei!',
    sfx: 'Fanfaren, Harfe, Pauken und ein königliches Wuff',

    pick: {
      title: 'Welche Platte wird zu Gold?',
    },
    setup: {
      long: 'Das wird eine lange Gala. Stellt schon mal Leckerlis bereit.',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Luna verneigt sich!`,
    },

    right: ['Legendär!', 'Pures Gold!', 'Eine Krone für diese Ohren!', 'Das war Platin!', 'Stehender Applaus!', 'Luna verneigt sich.'],
    wrong: ['Selbst Legenden irren.', 'Diesmal nur Blech.', 'Da wackelt die Krone.', 'Knapp ist auch vorbei.', 'Luna nimmt die Brille ab.', 'Andere Platte, anderes Jahr.'],
    passed: ['Ehrlich wie ein Goldstück.', 'Auch Stars passen mal.', 'Beim nächsten Mal!'],

    awards: {
      fastPick: { icon: '💎', title: 'Griff nach den Juwelen', text: (d) => `Schnellste Auswahl: ${d.time}. Wer Klasse hat, erkennt sie sofort.` },
      slowPick: { icon: '🧐', title: 'Geprüft wie beim Juwelier', text: (d) => `Langsamste Auswahl: ${d.time}. Jede Hülle wurde auf Echtheit untersucht.` },
      fast: { icon: '⚡', title: 'Schneller als der Applaus', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🎭', title: 'Die große Kunstpause', text: (d) => `${d.time} überlegt bei ${d.song}. Das Publikum hielt den Atem an.` },
      ear: { icon: '👑', title: 'Gekröntes Gehör', text: (d) => `${d.hits} von ${d.turns} richtig. Diese Ohren gehören versichert.` },
      streak: { icon: '🏆', title: 'Goldene Serie', text: (d) => `${d.n} richtige Karten in Folge. Platin ist beantragt.` },
      far: { icon: '🕶️', title: 'Zu dunkle Sonnenbrille', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} war dahinter nicht zu sehen.` },
      digger: { icon: '⛏️', title: 'Der Goldgräber-Preis', text: (d) => `${d.n} Karten zur Seite geschaufelt, bis die richtige dabei war.` },
    },
  },
};
