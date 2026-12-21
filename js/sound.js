// Toneffekte: Papierrascheln, Glöckchen, Trommelwirbel. Alles entsteht direkt im Browser (Web Audio),
// es gibt keine Tondateien.
//
// Die Musik läuft im Player von Spotify und bleibt davon unberührt: Dieses Modul fasst weder den Player
// noch die Audio-Einstellungen des Handys an. Klappt etwas nicht, bleibt es einfach still.

let ctx = null;
let kit = null;
let on = true;

const LATE = 400; // ms: Kam der Ton so spät erst in Gang, passt er nicht mehr zum Bild

// ---------------------------------------------------------------- Bausteine

/** Werkzeuge zum Klangbauen. c: AudioContext (oder OfflineAudioContext), t: Startzeit in Sekunden */
export function makeKit(c) {
  // Fallen mehrere Töne zusammen, werden die Spitzen weich gekappt statt zu knacken.
  // (Ein Kompressor würde den ersten Ton verschlucken, weil er sich erst einschwingt.)
  const out = c.createWaveShaper();
  out.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = (i - 512) / 512; const a = Math.abs(x); return Math.sign(x) * (a < 0.5 ? a : 0.5 + 0.35 * Math.tanh((a - 0.5) / 0.35)); });
  out.connect(c.destination);

  const noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  /** Lautstärke-Verlauf: schnell da, weich weg. */
  const fade = (t, dur, gain, attack) => {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    return g;
  };
  const run = (src, t, dur) => { src.start(t); src.stop(t + dur + 0.02); };

  /** Ton, auf Wunsch gleitend (to) und gedämpft (cut) */
  const tone = (t, freq, dur, { type = 'sine', gain = 0.2, attack = 0.004, to = freq, cut = 0 } = {}) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = fade(t, dur, gain, attack);
    if (cut) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cut;
      o.connect(f).connect(g);
    } else o.connect(g);
    run(o, t, dur);
  };

  /** Rauschen durch einen Filter: Papier, Besen, Schellen */
  const hiss = (t, dur, { type = 'bandpass', freq = 2000, to = freq, q = 1, gain = 0.1, attack = 0.004 } = {}) => {
    const s = c.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(f).connect(fade(t, dur, gain, attack));
    s.start(t, Math.random() * 0.9);
    s.stop(t + dur + 0.02);
  };

  /** Glockenspiel: Grundton und die schiefen Obertöne einer kleinen Glocke */
  const bell = (t, freq, gain = 0.16, dur = 1.1) => {
    for (const [mul, vol, len] of [[1, 1, 1], [2.76, 0.42, 0.5], [5.4, 0.18, 0.25]]) tone(t, freq * mul, dur * len, { gain: gain * vol, attack: 0.002 });
  };

  /** Ein Schlag mit dem Schellenkranz */
  const sleigh = (t, gain = 0.07) => {
    hiss(t, 0.16, { type: 'highpass', freq: 7200, gain });
    for (const f of [5120, 6350, 7480]) tone(t, f, 0.18, { gain: gain * 0.22, attack: 0.002 });
  };

  return { tone, hiss, bell, sleigh };
}

const rnd = (from, to) => from + Math.random() * (to - from);
const C6 = 1046.5, D6 = 1174.7, E6 = 1318.5, G6 = 1568, C7 = 2093, E7 = 2637;

// ---------------------------------------------------------------- Die Effekte

export const EFFECTS = {
  /** Knopf */
  tap({ tone, hiss }, t) {
    tone(t, 640, 0.07, { type: 'triangle', gain: 0.15, to: 430 });
    hiss(t, 0.02, { freq: 3400, gain: 0.05 });
  },
  /** Päckchen werden ausgeteilt */
  deal({ hiss, tone }, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      hiss(t + i * 0.042, 0.07, { freq: rnd(1300, 2500), q: 0.8, gain: 0.3 });
      tone(t + i * 0.042, rnd(240, 320), 0.05, { gain: 0.12, to: 150 });
    }
  },
  /** Päckchen angehoben und wieder abgelegt */
  lift({ hiss }, t) { hiss(t, 0.1, { freq: 1100, to: 2800, gain: 0.34, attack: 0.03 }); },
  drop({ hiss, tone }, t) {
    tone(t, 250, 0.12, { gain: 0.26, to: 110 });
    hiss(t, 0.08, { freq: 950, gain: 0.24 });
  },
  /** Päckchen ausgesucht */
  pick({ tone, hiss }, t) {
    tone(t, 360, 0.14, { type: 'triangle', gain: 0.18, to: 820 });
    hiss(t, 0.1, { freq: 1800, gain: 0.18 });
  },
  /** Schütteln: Was ist wohl drin? */
  rattle({ hiss, tone }, t) {
    for (let i = 0; i < 5; i++) {
      hiss(t + i * 0.07, 0.05, { freq: rnd(1500, 2400), q: 2, gain: 0.42 });
      tone(t + i * 0.07, rnd(280, 380), 0.05, { gain: 0.12, to: 190 });
    }
  },
  /** Papier reißt auf, es glitzert */
  unwrap({ hiss, bell }, t) {
    hiss(t, 0.42, { freq: 1500, to: 5200, q: 0.7, gain: 0.3, attack: 0.05 });
    for (let i = 0; i < 16; i++) hiss(t + rnd(0, 0.42), rnd(0.012, 0.04), { type: 'highpass', freq: rnd(1800, 5000), gain: rnd(0.08, 0.24) });
    [C6, E6, G6, C7, E7].forEach((f, i) => bell(t + 0.14 + i * 0.055, f, 0.07, 0.7));
  },
  /** Platte gleitet aus der Hülle */
  slide({ hiss }, t) { hiss(t, 0.5, { freq: 420, to: 2200, q: 0.8, gain: 0.45, attack: 0.22 }); },
  /** Nadel setzt auf, es knistert kurz */
  needle({ tone, hiss }, t) {
    tone(t, 150, 0.16, { gain: 0.32, to: 70 });
    hiss(t, 0.5, { type: 'highpass', freq: 3000, gain: 0.014, attack: 0.05 });
    for (let i = 0; i < 11; i++) hiss(t + rnd(0.03, 0.5), 0.008, { freq: rnd(1800, 4200), gain: rnd(0.08, 0.26), attack: 0.001 });
  },
  /** Lücke gewählt: Holzklötzchen, weiter unten in der Zeitleiste etwas höher */
  slot({ tone, hiss }, t, i = 0) {
    tone(t, 560 + Math.min(i, 14) * 34, 0.08, { gain: 0.24, attack: 0.002 });
    hiss(t, 0.02, { freq: 2600, gain: 0.08 });
  },
  /** Trommelwirbel, eine knappe Sekunde lang */
  roll({ hiss, tone }, t) {
    for (let x = 0, i = 0; x < 1.02; x += 0.034, i++) {
      const loud = 0.14 + 0.4 * (x / 1.02) ** 2;
      hiss(t + x, 0.06, { freq: i % 2 ? 1500 : 1900, q: 0.5, gain: loud });
      tone(t + x, i % 2 ? 225 : 250, 0.05, { gain: loud * 0.4, to: 160 });
    }
  },
  /** Richtig */
  right({ bell, sleigh }, t) {
    [C6, E6, G6, C7].forEach((f, i) => bell(t + i * 0.085, f, 0.17, i === 3 ? 1.5 : 0.8));
    for (const x of [0, 0.17, 0.34, 0.5]) sleigh(t + x);
  },
  /** Falsch: zwei müde Posaunentöne */
  wrong({ tone }, t) {
    tone(t, 311, 0.3, { type: 'sawtooth', gain: 0.24, to: 290, cut: 1300, attack: 0.03 });
    tone(t + 0.3, 262, 0.62, { type: 'sawtooth', gain: 0.24, to: 205, cut: 1100, attack: 0.03 });
  },
  /** Weiß ich nicht */
  pass({ bell }, t) {
    bell(t, 784, 0.13, 0.7);
    bell(t + 0.15, 587, 0.13, 1);
  },
  /** Zeit um: ein Wecker */
  timeup({ bell }, t) { for (let i = 0; i < 9; i++) bell(t + i * 0.065, i % 2 ? 1661 : 1397, 0.12, 0.28); },
  /** Die letzten Sekunden */
  clock({ tone, hiss }, t, left = 1) {
    tone(t, left % 2 ? 1050 : 840, 0.05, { gain: 0.22, attack: 0.002 });
    hiss(t, 0.015, { freq: 3600, gain: 0.09 });
  },
  /** Handy weitergeben: Ding-dong */
  handoff({ bell, sleigh }, t) {
    bell(t, 988, 0.15, 0.9);
    bell(t + 0.2, 784, 0.16, 1.3);
    sleigh(t, 0.045);
    sleigh(t + 0.2, 0.045);
  },
  /** Los geht’s: Schlittenglocken */
  start({ bell, sleigh }, t) {
    for (const x of [0, 0.14, 0.28, 0.42, 0.56]) sleigh(t + x, 0.08);
    bell(t, G6, 0.11, 0.6);
    bell(t + 0.28, C7, 0.13, 1.2);
  },
  /** Siegerehrung: „Jingle Bells“ (James Lord Pierpont, 1857, gemeinfrei) auf dem Glockenspiel */
  finale({ bell, sleigh, tone }, t) {
    const beat = 0.19;
    let x = 0;
    for (const [f, len] of [[E6, 1], [E6, 1], [E6, 2], [E6, 1], [E6, 1], [E6, 2], [E6, 1], [G6, 1], [C6, 1.5], [D6, 0.5], [E6, 4]]) {
      bell(t + x * beat, f, 0.17, len > 1.5 ? 1.2 : 0.6);
      x += len;
    }
    for (let i = 0; i < 16; i++) sleigh(t + i * beat, i % 4 ? 0.04 : 0.075);
    [262, 262, 330, 262].forEach((f, i) => tone(t + i * 4 * beat, f, 0.5, { type: 'triangle', gain: 0.13 }));
    [C6, G6, C7].forEach((f, i) => bell(t + 12.5 * beat + i * 0.05, f, 0.1, 1.6));
  },
};

// ---------------------------------------------------------------- Abspielen

/** Handys geben den Ton nur nach einem Tipp frei. Das erste Mal läuft deshalb immer in einem Tipp. */
function open() {
  if (ctx) return ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  ctx = new Ctx();
  kit = makeKit(ctx);
  return ctx;
}

/** Effekt abspielen, z. B. sound('right'). Fehler bleiben still: Ein Geräusch darf das Spiel nie aufhalten. */
export function sound(name, ...args) {
  if (!on || document.visibilityState !== 'visible') return;
  try {
    const c = open();
    if (!c) return;
    const go = () => { if (c === ctx) EFFECTS[name](kit, c.currentTime + 0.01, ...args); };
    if (c.state === 'running') { go(); return; }
    const asked = performance.now();
    c.resume().then(() => { if (performance.now() - asked < LATE) go(); }, () => {});
  } catch { /* dann eben ohne Ton */ }
}

export function setSound(v) {
  on = !!v;
  if (!on) close();
}

function close() {
  if (!ctx) return;
  ctx.close().catch(() => {});
  ctx = null;
  kit = null;
}

// Nach einem App-Wechsel ist der alte Ausgang auf iPhones oft stumm: beim nächsten Tipp neu anlegen
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') close(); });

/** Knöpfe klicken von selbst. data-sound am Knopf wählt einen anderen Effekt, „none“ heißt: Der Knopf meldet sich selbst. */
export function initSound() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, label.opt, .switch');
    if (!b || b.disabled || (b.tagName === 'LABEL' && e.target.tagName !== 'INPUT')) return; // ein Tipp auf die Beschriftung klickt zweimal
    const name = b.dataset.sound || 'tap';
    if (name !== 'none') sound(name);
  });
}
