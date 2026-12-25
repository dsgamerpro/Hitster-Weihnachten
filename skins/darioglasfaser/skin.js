// Design „Dario Ultra Glasfaser“: Lichtfasern in Magenta und Türkis, Kristall und Holo-Folie. Dazu Lichtimpulse, Laser und ein altes Modem.
// Gesperrt, bis an diesem Handy die ganze Leitung liegt: siehe lock und js/reward.js.
// Was hier fehlt (einige Texte), kommt aus dem Standard-Design. Ein eigenes Design bauen: siehe README, Abschnitt „Designs“.

const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const rnd = (from, to) => from + Math.random() * (to - from);

// ---------------------------------------------------------------- Töne: Glas, Licht und ein altes Modem

const E = 329.63;
const up = (steps) => E * 2 ** (steps / 12);          // Halbtöne über dem eingestrichenen E
const SCALE = [0, 2, 4, 7, 11];
const step = (i) => up(SCALE[i % 5] + 12 * Math.floor(i / 5)); // fünf Töne, die immer zusammenpassen

/** Glas, angeschlagen: heller Anschlag, langer Nachklang */
const glass = ({ pluck, tone }, t, f, dur = 0.7, gain = 0.09) => { pluck(t, f, dur, { ratio: 3.5, index: 0.9, gain, soft: 0.12 }); tone(t, f * 2.005, dur * 0.7, { gain: gain * 0.28, attack: 0.004 }); };
/** Lichtimpuls: saust in einem Wimpernschlag durch die Leitung */
const zip = ({ tone, hiss }, t, { from = 320, to = 3600, dur = 0.16, gain = 0.08 } = {}) => { tone(t, from, dur, { type: 'sawtooth', gain, to, cut: 1800, cutTo: 7200, q: 3, attack: 0.012, hold: 0.55 }); hiss(t, dur, { freq: from * 3, to: to * 2, q: 1.2, gain: gain * 1.5, attack: dur * 0.5 }); };
const pad = ({ tone }, t, steps, dur, gain = 0.024) => steps.forEach((s) => { for (const d of [0.995, 1.006]) tone(t, up(s) * d, dur, { type: 'sawtooth', gain, cut: 700, cutTo: 3000, attack: 0.06, hold: 0.6 }); });
const kick = ({ tone }, t, gain = 0.42) => tone(t, 145, 0.26, { gain, to: 42, attack: 0.002 });
const sub = ({ tone }, t, s, dur = 0.3, gain = 0.22) => { tone(t, up(s - 24), dur, { gain, attack: 0.006, hold: 0.6 }); tone(t, up(s - 24), dur, { type: 'sawtooth', gain: gain * 0.25, cut: 420, attack: 0.006, hold: 0.5 }); };
const tick = ({ hiss }, t, gain = 0.09) => hiss(t, 0.03, { type: 'highpass', freq: 8800, gain, attack: 0.001 });
const spark = ({ hiss }, t, n = 8, len = 0.3, gain = 0.2) => { for (let i = 0; i < n; i++) hiss(t + rnd(0, len), rnd(0.006, 0.018), { type: 'highpass', freq: rnd(3200, 8200), gain: rnd(gain * 0.3, gain), attack: 0.001 }); };
/** Modem: Die Gegenstellen pfeifen sich an */
const modem = ({ tone, hiss }, t, dur, gain = 0.05) => {
  const n = Math.max(1, Math.round(dur / 0.055));
  for (let i = 0; i < n; i++) {
    const at = t + i * 0.055;
    tone(at, [1200, 2400, 1650, 2250, 980, 1850][Math.floor(rnd(0, 6))], 0.055, { type: i % 3 ? 'square' : 'sawtooth', gain, cut: 3400, attack: 0.002, hold: 0.9 });
    hiss(at, 0.055, { freq: rnd(1100, 2600), q: 0.7, gain: gain * 2.2, attack: 0.002, hold: 0.9 });
  }
};
const DTMF = [[941, 1336], [697, 1209], [770, 1209], [852, 1477], [697, 1336], [770, 1477], [852, 1209]];
const dial = ({ tone }, t, i, dur = 0.06, gain = 0.06) => DTMF[i % 7].forEach((f) => tone(t, f, dur, { gain, attack: 0.003, hold: 0.85 }));

const sounds = {
  /** Dario angetippt: Ein Lichtimpuls saust durch die Jacke */
  pet(kit, t) { zip(kit, t, { gain: 0.09 }); [0, 4, 7, 11].forEach((s, i) => glass(kit, t + 0.1 + i * 0.05, up(12 + s), 0.5, 0.075)); if (Math.random() < 0.3) modem(kit, t + 0.42, 0.22, 0.03); },
  /** Knopf: ein Tropfen Licht */
  tap({ tone, hiss }, t) { tone(t, 1250, 0.05, { gain: 0.15, to: 1900, attack: 0.002 }); hiss(t, 0.012, { freq: 5200, gain: 0.06, attack: 0.001 }); },
  /** Jemand kommt dazu: Verbindung steht */
  join(kit, t) { glass(kit, t, up(12), 0.4, 0.11); glass(kit, t + 0.1, up(19), 0.4, 0.11); glass(kit, t + 0.2, up(24), 0.8, 0.11); },
  /** Los geht’s: kurz gewählt, dann schießt das Licht los */
  start(kit, t) {
    for (let i = 0; i < 4; i++) dial(kit, t + i * 0.065, i + 1, 0.05, 0.045);
    zip(kit, t + 0.24, { from: 180, to: 5200, dur: 0.3, gain: 0.09 });
    kick(kit, t + 0.52); sub(kit, t + 0.52, 0, 0.5); pad(kit, t + 0.52, [0, 7, 11, 16], 0.8, 0.026);
    [12, 16, 19, 23, 28].forEach((s, i) => glass(kit, t + 0.54 + i * 0.05, up(s), 0.7, 0.05));
  },
  /** Weiter: Das Signal springt zum nächsten Knoten */
  handoff(kit, t) { zip(kit, t, { from: 500, to: 2600, dur: 0.12, gain: 0.06 }); glass(kit, t + 0.1, up(16), 0.35, 0.08); glass(kit, t + 0.18, up(23), 0.6, 0.08); },

  /** Platten verteilen: Datenpakete */
  deal(kit, t, count = 10) {
    for (let i = 0; i < Math.min(count, 14); i++) {
      kit.pluck(t + i * 0.042, step(5 + (i * 3) % 10), 0.12, { ratio: 3.5, index: 0.7, gain: 0.07 });
      kit.hiss(t + i * 0.042, 0.035, { freq: rnd(3000, 5600), q: 1.4, gain: 0.13 });
    }
  },
  lift({ hiss, tone }, t) { hiss(t, 0.12, { freq: 1800, to: 7000, gain: 0.18, attack: 0.04 }); tone(t, 700, 0.12, { gain: 0.05, to: 1500, attack: 0.03 }); },
  drop({ tone, hiss }, t) { tone(t, 210, 0.15, { gain: 0.34, to: 66, attack: 0.002 }); hiss(t, 0.03, { freq: 2600, gain: 0.12, attack: 0.001 }); },
  pick(kit, t) { zip(kit, t, { from: 700, to: 3000, dur: 0.09, gain: 0.06 }); glass(kit, t + 0.06, up(16), 0.3, 0.1); glass(kit, t + 0.15, up(23), 0.5, 0.1); },
  /** Was ist wohl drin? Kristalle klirren */
  rattle({ pluck }, t) { for (let i = 0; i < 8; i++) pluck(t + i * 0.045 + rnd(0, 0.016), rnd(2600, 5200), 0.14, { ratio: 2.76, index: 0.7, gain: rnd(0.05, 0.1) }); },
  /** Die Folie reißt, darunter geht das Licht an */
  unwrap(kit, t) {
    kit.hiss(t, 0.34, { freq: 1700, to: 8400, q: 0.6, gain: 0.22, attack: 0.04 }); spark(kit, t, 16, 0.34, 0.2);
    [0, 4, 7, 11, 14, 19, 23].forEach((s, i) => glass(kit, t + 0.12 + i * 0.046, up(12 + s), 0.6, 0.06));
  },
  slide(kit, t) { kit.hiss(t, 0.5, { freq: 500, to: 5200, q: 0.8, gain: 0.3, attack: 0.28 }); kit.tone(t, 165, 0.5, { type: 'sawtooth', gain: 0.07, to: 660, cut: 1400, attack: 0.22 }); },
  /** Nadel setzt auf, der Laser fährt hoch */
  needle(kit, t) { kit.tone(t, 125, 0.2, { gain: 0.38, to: 48 }); spark(kit, t + 0.04, 7, 0.4, 0.16); kit.tone(t + 0.06, 420, 0.46, { type: 'triangle', gain: 0.05, to: 1660, attack: 0.2 }); },
  /** Lücke gewählt: weiter unten in der Zeitleiste klingt es höher */
  slot(kit, t, i = 0) { glass(kit, t, step(4 + Math.min(i, 14)), 0.4, 0.13); },

  /** Spannung: Das Signal rast immer schneller durch die Leitung */
  roll(kit, t) {
    for (let x = 0, gap = 0.15, i = 0; x < 1; x += gap, gap = Math.max(0.036, gap * 0.85), i++) { glass(kit, t + x, step(3 + i), 0.16, 0.05 + 0.05 * x); tick(kit, t + x, 0.05 + 0.08 * x); }
    kit.tone(t, 110, 1.05, { type: 'sawtooth', gain: 0.1, to: 440, cut: 500, cutTo: 4200, q: 3, attack: 0.5, hold: 0.95 });
    kit.hiss(t, 1.05, { freq: 600, to: 8600, q: 0.9, gain: 0.17, attack: 0.95 });
  },
  /** Richtig: In Lichtgeschwindigkeit angekommen */
  right(kit, t) {
    zip(kit, t, { from: 260, to: 5600, dur: 0.2, gain: 0.1 });
    kick(kit, t + 0.14, 0.4); sub(kit, t + 0.14, 0, 0.4, 0.18); pad(kit, t + 0.14, [0, 7, 11, 16], 0.42, 0.022);
    pad(kit, t + 0.52, [5, 9, 12, 19], 0.9, 0.024); sub(kit, t + 0.52, 5, 0.6, 0.16); kick(kit, t + 0.52, 0.3);
    [12, 16, 19, 23, 24, 28, 31, 35].forEach((s, i) => glass(kit, t + 0.17 + i * 0.058, up(s), 0.8, 0.055));
  },
  /** Falsch: Es zischt, dann meldet sich nur noch das Modem */
  wrong(kit, t) {
    spark(kit, t, 12, 0.18, 0.3);
    kit.tone(t, up(7), 0.34, { type: 'sawtooth', gain: 0.12, to: up(-12), cut: 2600, cutTo: 400, attack: 0.005, hold: 0.5 });
    modem(kit, t + 0.32, 0.3, 0.04);
    kit.tone(t + 0.66, up(-10), 0.24, { type: 'square', gain: 0.08, cut: 900, attack: 0.004, hold: 0.7 }); kit.tone(t + 0.92, up(-14), 0.4, { type: 'square', gain: 0.08, cut: 700, attack: 0.004, hold: 0.6 });
  },
  /** Weiß ich nicht: Ping ohne Antwort */
  pass(kit, t) { [0, 0.2, 0.4].forEach((d, i) => glass(kit, t + d, up(12), 0.3, 0.12 / (i + 1))); },
  /** Zeit um: Verbindung getrennt */
  timeup({ tone }, t) { for (const [d, f] of [[0, 1100], [0.16, 1100], [0.32, 820]]) { tone(t + d, f, 0.12, { type: 'square', gain: 0.09, cut: 3200, attack: 0.003, hold: 0.85 }); tone(t + d, f / 2, 0.12, { gain: 0.14, attack: 0.003, hold: 0.85 }); } },
  clock({ pluck, hiss }, t, left = 1) { pluck(t, left % 2 ? 1319 : 988, 0.09, { ratio: 3.5, index: 0.6, gain: 0.2 }); hiss(t, 0.012, { freq: 5600, gain: 0.09, attack: 0.001 }); },

  /** Siegerehrung: acht Schläge mit voller Bandbreite, am Ende ein Feuerwerk aus Glas */
  finale(kit, t) {
    const beat = 0.44;
    for (let i = 0; i < 8; i++) { kick(kit, t + i * beat, 0.36); tick(kit, t + (i + 0.5) * beat, 0.12); if (i % 2) { kit.hiss(t + i * beat, 0.16, { freq: 2100, q: 0.6, gain: 0.17, attack: 0.001, hold: 0.25 }); } }
    [[0, 0, [0, 7, 11, 16]], [2, -4, [-4, 3, 8, 12]], [4, 5, [5, 9, 12, 19]], [6, 7, [2, 7, 11, 14]]].forEach(([b, root, chord]) => {
      pad(kit, t + b * beat, chord, beat * 1.95, 0.017);
      for (let i = 0; i < 8; i++) sub(kit, t + (b + i * 0.25) * beat, (root > 4 ? root - 12 : root) + (i % 4 === 3 ? 12 : 0), beat * 0.2, 0.11);
      for (let i = 0; i < 8; i++) glass(kit, t + (b + i * 0.25) * beat, up(chord[(i * 3) % 4] + 12 + (i > 3 ? 12 : 0)), 0.4, 0.034);
    });
    const end = t + 8 * beat;
    zip(kit, end - 0.2, { from: 200, to: 6000, dur: 0.22, gain: 0.08 });
    kick(kit, end); sub(kit, end, 0, 0.9, 0.18); pad(kit, end, [0, 7, 11, 16, 19], 1.1, 0.022);
    for (let i = 0; i < 14; i++) glass(kit, end + i * 0.045, step(5 + i), 0.7, 0.045);
  },
};

/** Zur Feier: Das alte Modem wählt sich ein, pfeift und rauscht. Dann kommt das Licht (nach lock.dark Millisekunden). */
function connect(kit, t) {
  for (let i = 0; i < 8; i++) dial(kit, t + i * 0.075, i * 3 + 1, 0.06, 0.06);
  kit.tone(t + 0.66, 2100, 0.3, { gain: 0.07, attack: 0.01, hold: 0.9 });
  kit.tone(t + 0.98, 1200, 0.12, { type: 'triangle', gain: 0.1, attack: 0.004, hold: 0.9 }); kit.tone(t + 1.1, 2400, 0.12, { type: 'triangle', gain: 0.07, attack: 0.004, hold: 0.9 });
  modem(kit, t + 1.22, 0.55, 0.045);
  kit.hiss(t + 1.5, 0.68, { freq: 700, to: 9000, q: 0.8, gain: 0.26, attack: 0.6 });
  kit.tone(t + 1.6, 90, 0.58, { type: 'sawtooth', gain: 0.12, to: 720, cut: 500, cutTo: 5200, q: 3, attack: 0.4, hold: 0.95 });
  const go = t + 2.2;
  kick(kit, go, 0.5); sub(kit, go, 0, 0.9, 0.24); pad(kit, go, [0, 7, 11, 16, 19], 1.1, 0.03);
  for (let i = 0; i < 18; i++) glass(kit, go + 0.04 + i * 0.052, step(4 + i), 1, 0.05);
  kick(kit, go + 0.94, 0.42); sub(kit, go + 0.94, 5, 0.9, 0.2); pad(kit, go + 0.94, [5, 9, 12, 19, 21], 1.7, 0.028);
  for (const [d, s] of [[0.98, 24], [1.16, 28], [1.34, 31], [1.52, 36]]) glass(kit, go + d, up(s), 1.3, 0.075);
}

// ---------------------------------------------------------------- Effekte: Licht in der Leitung

const IMG = 'skins/darioglasfaser/img/';
const HUES = ['#ff2fa8', '#40fcff', '#ff7ad0', '#9d7bff'];
const SIZE = () => `viewBox="0 0 ${innerWidth} ${innerHeight}" preserveAspectRatio="xMidYMin slice"`;
/** Eine Faser: matte Leitung, darin ein Impuls mit Schein. --at: wann er losläuft, in Sekunden */
const fiber = (d, i, at) => `<g style="--c:${HUES[i % 4]};--at:${at.toFixed(2)}s"><path class="core" d="${d}" pathLength="100"/><path class="halo" d="${d}" pathLength="100"/><path class="ray" d="${d}" pathLength="100"/></g>`;
/** Mitte der freien Fläche unter der Zeitleiste. Ist dort kein Platz, geht es hinter der Karte entlang */
const lane = (space, row) => { const below = space(row)[1]; return below.h > 70 ? below.top + Math.min(below.h / 2, 80) : row.getBoundingClientRect().bottom; };

const fx = {
  /** Das Licht sammelt sich: Der Ring dreht sich immer schneller */
  roll({ layer }) { layer('gather', `<img src="${IMG}halo.svg?v=15" alt=""><img src="${IMG}halo.svg?v=15" alt="">`, 1300); },
  /** Richtig: Ein Bündel Lichtimpulse schießt unter der Zeitleiste durch */
  right({ layer, space }, row) {
    const w = innerWidth;
    const y = lane(space, row);
    const lines = Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 15; const b = (3 - i) * 13; return fiber(`M-20 ${y + a * 1.5}C${w * 0.3} ${y + a * 1.5} ${w * 0.32} ${y + b * 0.35} ${w * 0.52} ${y + b * 0.35}S${w * 0.76} ${y - a} ${w + 20} ${y - a}`, i, noise(i + 4) * 0.24); }).join('');
    layer('fibers', `<svg ${SIZE()}>${lines}</svg>`, 1350);
  },
  /** Falsch: Die Leitung reißt, es sprüht kurz */
  wrong({ layer, space }, row) {
    const w = innerWidth;
    const y = lane(space, row);
    const half = (x0, x1, dy, i) => `<path style="--c:${HUES[i % 4]}" d="M${x0} ${y + dy}Q${(x0 + x1) / 2} ${y + dy * 0.4} ${x1} ${y + dy * 0.3 + (i % 2 ? 9 : -7)}"/>`;
    const lines = [-14, 0, 14].map((dy, i) => half(-20, w * 0.46, dy, i) + half(w + 20, w * 0.54, -dy, i + 1)).join('');
    const sparks = Array.from({ length: 12 }, (_, i) => `<i style="--x:${Math.round((noise(i + 2) - 0.5) * 130)}px;--y:${Math.round(20 + noise(i + 22) * 60)}px;--d:${(noise(i + 42) * 0.35).toFixed(2)}s;background:${HUES[i % 4]}"></i>`).join('');
    layer('snapped', `<svg ${SIZE()}>${lines}</svg><div style="left:${w / 2}px;top:${Math.round(y)}px">${sparks}</div>`, 1500);
  },
  /** Siegerehrung: Von unten wächst ein Strauß aus Glasfasern, jede Spitze leuchtet auf */
  finale({ layer }) {
    const w = innerWidth;
    const h = innerHeight;
    const stems = Array.from({ length: 18 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const n = noise(i + 7);
      const x = w / 2 + side * w * (0.37 + 0.13 * noise(i + 27));
      const y = h * (0.1 + 0.72 * n);
      const d = `M${w / 2 + side * 5} ${h + 10}C${w / 2 + side * w * 0.08} ${h * 0.86} ${x + side * w * 0.05} ${h * (0.72 + 0.2 * n)} ${x.toFixed(0)} ${y.toFixed(0)}`;
      return `<g style="--c:${HUES[i % 4]};--at:${(noise(i + 57) * 0.7).toFixed(2)}s"><path class="stem" d="${d}" pathLength="100"/><circle class="glow" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="13"/><circle class="tip" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="4"/></g>`;
    }).join('');
    layer('bouquet', `<svg ${SIZE()}>${stems}</svg>`, 6400);
  },
  /** Neue Partie: Lichtimpulse steigen fächerförmig auf */
  start({ layer }) {
    const w = innerWidth;
    const h = innerHeight;
    const lines = Array.from({ length: 13 }, (_, i) => { const x = (i / 12) * w * 1.5 - w * 0.25; return fiber(`M${w / 2 + (i - 6) * 3} ${h + 20}C${w / 2 + (i - 6) * 6} ${h * 0.6} ${x} ${h * 0.62} ${x} -20`, i, noise(i + 14) * 0.26); }).join('');
    layer('fibers', `<svg ${SIZE()}>${lines}</svg>`, 1350);
  },
  /** Frisch angezogen */
  worn(kit) { fx.start(kit); askTilt(true); },
  /** Dario angetippt: Beide Plattenteller blitzen auf, sonst sprühen Funken */
  pet({ layer, burst }, img) {
    askTilt();
    if (img.dataset.pic !== 'dj') { burst(img, 16); return; }
    const r = img.getBoundingClientRect();
    layer('jogs', `<div style="left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px"><b style="left:24.9%"></b><b style="left:75.5%"></b></div>`, 900);
  },
};

// ---------------------------------------------------------------- Hintergrund

/** Nacht mit Glasfasern, die sich in weiten Bögen durchs Bild ziehen. Kleine Lichter laufen darauf entlang, im Spiel nur, solange Musik läuft. */
function night(box) {
  const w = innerWidth;
  const h = innerHeight;
  const big = Math.max(w, h);
  // Zwei Bündel: Kreise um einen Punkt außerhalb. So braucht ein Licht nur eine Drehung, das schont den Akku
  const bundles = [{ x: -big * 0.18, y: h * 1.02, r: big * 0.5, n: 9, gap: 11, turn: 1 }, { x: w + big * 0.3, y: -big * 0.06, r: big * 0.52, n: 9, gap: 12, turn: -1 }];
  let lines = '';
  let lights = '';
  bundles.forEach((b, k) => {
    for (let i = 0; i < b.n; i++) {
      const r = Math.round(b.r + i * b.gap + noise(i + k * 20) * 6);
      const c = HUES[(i + k) % 4];
      lines += `<circle cx="${Math.round(b.x)}" cy="${Math.round(b.y)}" r="${r}" stroke="${c}"/>`;
      if (i % 2 === k) lights += `<b class="${b.turn > 0 ? 'cw' : 'ccw'}" style="left:${Math.round(b.x)}px;top:${Math.round(b.y)}px;--r:${r}px;--c:${c};--t:${(7 + noise(i + 50 + k) * 9).toFixed(1)}s;--d:${(-noise(i + 70 + k) * 16).toFixed(1)}s"><i></i></b>`;
    }
  });
  box.innerHTML = `<div class="dusk"></div><svg class="mesh" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice">${lines}</svg><div class="lights">${lights}</div>`;
}

// ---------------------------------------------------------------- Folie schimmert beim Kippen und unter dem Finger

const TILT_KEY = 'merryhits.kippen';
/** iPhones fragen vor dem ersten Mal nach. Wer ablehnt, wird erst wieder gefragt, wenn er das Design neu wählt. */
function askTilt(again = false) {
  const D = window.DeviceOrientationEvent;
  if (!D || typeof D.requestPermission !== 'function' || (!again && localStorage.getItem(TILT_KEY) === 'nein')) return;
  D.requestPermission().then((answer) => localStorage.setItem(TILT_KEY, answer === 'granted' ? 'ja' : 'nein')).catch(() => { /* dann schimmert sie von selbst */ });
}
/** Läuft, solange das Design an ist. Liefert die Funktion zum Aufräumen. */
function wake() {
  let wide = innerWidth;
  const turn = () => { if (Math.abs(innerWidth - wide) < 8) return; wide = innerWidth; night(document.querySelector('#dekoBack')); }; // Handy gedreht: Bögen neu ziehen
  window.addEventListener('resize', turn);
  const foils = document.querySelectorAll('.foil');
  let want = 0;
  let due = 0;
  const show = () => { due = 0; foils.forEach((f) => f.style.setProperty('--tilt', want.toFixed(2))); };
  const set = (v) => { want = Math.max(-1, Math.min(1, v)); if (!due) due = requestAnimationFrame(show); };
  const tilt = (e) => { if (e.gamma !== null) set(e.gamma / 32); };
  const move = (e) => set((e.clientX / innerWidth) * 2 - 1);
  // Der Sensor meldet sich 60-mal in der Sekunde. Er läuft nur, wo die Folie zu sehen ist (js/ui.js meldet „lebendig“)
  const listen = (on) => {
    window[on ? 'addEventListener' : 'removeEventListener']('deviceorientation', tilt);
    window[on ? 'addEventListener' : 'removeEventListener']('pointermove', move);
  };
  const mood = (e) => listen(e.detail);
  document.addEventListener('lebendig', mood);
  listen(['menu', 'end', 'skins'].includes(document.body.dataset.screen));
  return () => { window.removeEventListener('resize', turn); document.removeEventListener('lebendig', mood); listen(false); cancelAnimationFrame(due); want = 0; show(); };
}

// ---------------------------------------------------------------- Die Leitung

/** Die Abschnitte vom Straßenrand bis zu Dario. got: geschafft? (f: feats in js/game.js), way: Verlauf im Bild, at: Platz für das Symbol */
const PARTS = [
  { id: 'verteiler', name: 'Verteiler', how: 'Vier richtige Songs in einer Partie', got: (f) => f.hits >= 4,
    way: 'M34 86V118Q34 130 46 130H86', at: [56, 130] },
  { id: 'fernstrecke', name: 'Fernstrecke', how: 'Zwei richtige Songs, zwischen denen mindestens 30 Jahre liegen', got: (f) => Math.max(...f.years) - Math.min(...f.years) >= 30,
    way: 'M86 130C102 130 104 148 120 148S140 128 158 128', at: [121, 142] },
  { id: 'nadeloehr', name: 'Nadelöhr', how: 'Song richtig zwischen zwei eigene Karten legen, die höchstens 10 Jahre auseinanderliegen', got: (f) => f.tightest <= 10,
    way: 'M158 128H214', at: [186, 128] },
  { id: 'modemkeller', name: 'Modemkeller', how: 'Richtiger Song aus den Neunzigern, als das Modem noch piepste', got: (f) => f.years.some((y) => y >= 1990 && y <= 1999),
    way: 'M214 128C230 128 230 146 246 146H290', at: [252, 146] },
  { id: 'speedtest', name: 'Speedtest', how: 'Zwei richtige Songs in je unter 15 Sekunden', got: (f) => f.times.filter((ms) => ms < 15000).length >= 2,
    way: 'M290 146H302Q312 146 312 136V82', at: [312, 112] },
].map((p) => ({ ...p, pic: `${IMG}teil-${p.id}.svg?v=15` }));

/** So schnell ist die Leitung mit 0, 1, 2 … Abschnitten */
const SPEEDS = ['56 kbit/s', '128 kbit/s', '16 Mbit/s', '100 Mbit/s', '1 Gbit/s', '10 Gbit/s'];
const NAMES = ['ein altes Modem', 'ISDN', 'DSL', 'VDSL', 'fast schon Glasfaser', 'Ultra Glasfaser'];

/** Straße im Querschnitt. Fertige Abschnitte leuchten, und bei Dario wird es mit jedem Stück heller. */
function street(done) {
  const all = PARTS.length;
  const bright = done.length / all;
  const lines = PARTS.map((p) => (done.includes(p.id)
    ? `<g fill="none" stroke-linecap="round"><path d="${p.way}" stroke="#ff2fa8" stroke-width="13" opacity=".28"/><path d="${p.way}" stroke="#ff2fa8" stroke-width="6"/><path d="${p.way}" stroke="#ffd6f0" stroke-width="1.8"/><path class="pulse" d="${p.way}" pathLength="100" stroke="#40fcff" stroke-width="3.6"/></g>`
    : `<path d="${p.way}" fill="none" stroke="#150720" stroke-width="10" stroke-linecap="round"/><path d="${p.way}" fill="none" stroke="#7d5aa6" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>`)).join('');
  const signs = PARTS.map((p) => { const ok = done.includes(p.id); const [x, y] = p.at; return `<circle cx="${x}" cy="${y}" r="13" fill="${ok ? '#4a0f45' : '#2a1440'}" stroke="${ok ? '#40fcff' : '#7d5aa6'}" stroke-width="1.6"/><image href="${p.pic}" x="${x - 9}" y="${y - 9}" width="18" height="18" opacity="${ok ? 1 : 0.35}"/>`; }).join('');
  const stars = Array.from({ length: 14 }, (_, i) => `<circle cx="${Math.round(noise(i + 3) * 250)}" cy="${Math.round(4 + noise(i + 33) * 34)}" r="${(0.5 + noise(i + 63) * 0.8).toFixed(1)}" fill="#fff" opacity="${(0.3 + noise(i + 93) * 0.6).toFixed(2)}"/>`).join('');
  return `<svg class="street" viewBox="0 0 360 170"><defs><linearGradient id="stSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120726"/><stop offset="1" stop-color="#5a1059"/></linearGradient><linearGradient id="stSoil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d1340"/><stop offset="1" stop-color="#170a24"/></linearGradient><clipPath id="stWin"><rect x="274" y="26" width="70" height="54" rx="4"/></clipPath></defs>
    <rect width="360" height="92" fill="url(#stSky)"/>${stars}
    <path d="M0 92V60h22V46h26v20h18V38l14-10 14 10v24h20V50h30v18h16V44h12V34h22v10h10v26h18V54h26v38z" fill="#2a1040"/><path d="M28 54h5M28 62h5M39 54h5M76 48h7M88 48h6M76 58h7M122 58h5M134 58h5M178 44h5M178 54h5M190 54h5M228 62h5" stroke="#ffb3dc" stroke-width="4" opacity=".35"/>
    <path d="M252 92V24L309 2l45 22v68z" fill="#3a1650"/><path d="M246 26L309 1l51 25" fill="none" stroke="#ff2fa8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <g clip-path="url(#stWin)"><rect x="274" y="26" width="70" height="54" fill="#ff2fa8"/><rect x="274" y="26" width="70" height="54" fill="#6421df" opacity=".45"/><image href="${IMG}idle.webp?v=15" x="279" y="25" width="60" height="60"/><rect x="274" y="26" width="70" height="54" fill="#0d0416" opacity="${(0.86 * (1 - bright)).toFixed(2)}"/></g><rect x="274" y="26" width="70" height="54" rx="4" fill="none" stroke="${bright === 1 ? '#40fcff' : '#1a0a2b'}" stroke-width="3.5"/>
    <rect y="90" width="360" height="80" fill="url(#stSoil)"/><path d="M0 91H360" stroke="#8a4f9c" stroke-width="3"/><path d="M60 91H240" stroke="#1a0a2b" stroke-width="5" stroke-dasharray="16 12"/>
    <path d="M160 101q24-9 54 2l-4 13q-24 6-46 0zM162 142q26-7 50 1l5 14q-32 8-60-1z" fill="#4b2c62" stroke="#150720" stroke-width="2"/><path d="M236 122h92v38h-92z" fill="#200c31" stroke="#5f3a7d" stroke-width="2"/>
    <circle cx="14" cy="112" r="3" fill="#4b2c62"/><circle cx="74" cy="154" r="4" fill="#4b2c62"/><circle cx="142" cy="108" r="3" fill="#4b2c62"/><circle cx="346" cy="116" r="3.500" fill="#4b2c62"/>
    <path d="M20 50h30v41H20z" fill="#b9aecb" stroke="#150720" stroke-width="2.500"/><path d="M17 44h36v8H17z" fill="#e20074" stroke="#150720" stroke-width="2.500" stroke-linejoin="round"/><path d="M35 53v37M24 60h7M24 64h7M39 60h7M39 64h7" stroke="#150720" stroke-width="1.800"/><circle cx="28" cy="80" r="2" fill="${done.length ? '#40fcff' : '#5f3a7d'}"/>
    ${lines}${signs}</svg>`;
}

export default {
  id: 'darioglasfaser',
  label: 'Dario Ultra Glasfaser',
  about: 'Lichtfasern, Kristall und Holo-Folie',
  color: '#100521',
  rank: 'holo',
  scene: 'radial-gradient(circle at 50% 34%, #b01090, transparent 60%), linear-gradient(#2a0f45, #0d0420)', // Hintergrund im Skins-Bereich
  dark: true,
  foil: true,
  icons: 'skins/darioglasfaser/icons',
  manifest: 'skins/darioglasfaser/manifest.webmanifest',

  /** Belohnung: Leitung ausbauen, dann das Licht einschalten (js/reward.js) */
  lock: {
    parts: PARTS,
    picture: street,
    words: {
      place: 'Glasfaser-Ausbau',
      many: 'Abschnitten',
      fresh: 'Neu in der Leitung',
      open: 'Leitung ansehen',
      status: (n) => `Darios Leitung: ${SPEEDS[n]}, ${NAMES[n]}.`,
      rule: 'Nach jeder Partie kommen höchstens zwei geschaffte Abschnitte dazu.',
      ready: 'Die Leitung liegt',
      start: ['Licht', 'an', 'Licht einschalten'],
    },
    look: 'holo glas',
    how: 'Bau Dario eine schnelle Leitung',
    shadow: `${IMG}locked.webp`,
    still: `${IMG}unlock.webp`,
    foil: `${IMG}unlock-folie.webp?v=15`,
    lights: [[35.4, 7.4, 6], [31.6, 9.1, 7], [20.7, 16, 6], [27.1, 17.9, 7], [22.9, 26.7, 6], [14.3, 22, 7], [21, 36.1, 6], [9.3, 39.6, 7], [9.9, 44.9, 6], [17.6, 50.3, 7], [23.6, 54.3, 6], [28.3, 41.7, 6], [31.1, 53.3, 7], [38.6, 58.7, 6], [31, 65, 17], [84, 82, 5], [88.1, 84.3, 5], [92.1, 79, 6]], // Spitzen der Fasern im Bild: links, oben, Größe in Prozent
    colors: ['#ff2fa8', '#40fcff', '#9d7bff', '#ffffff', '#ffd6f0', '#e20074'],
    sound: connect,
    dark: 2200, // so lange wählt sich das Modem ein
    tremble: 0.12,
    ticker: SPEEDS, // läuft dabei durch
    text: 'Dario ist am Netz! Neue Bilder, Lichtimpulse, eigene Klänge und ein neues Profilbild. Kipp dein Handy im Hauptmenü, dann schimmert es.',
  },

  /** Dario in allen Lebenslagen. Die Hüllen und die Schallplatte zeigt skin.css, hier werden sie nur vorgeladen. */
  pics: {
    dj: `${IMG}dj.webp`, idle: `${IMG}idle.webp`, playing: `${IMG}playing.webp`, choose: `${IMG}choose.webp`, thinking: `${IMG}thinking.webp`,
    correct: `${IMG}correct.webp`, incorrect: `${IMG}incorrect.webp`, winner: `${IMG}winner.webp`, waiting: `${IMG}waiting.webp`,
    vinyl: `${IMG}vinyl.webp`, sun: `${IMG}sleeve-sun.webp`, dots: `${IMG}sleeve-dots.webp`, waves: `${IMG}sleeve-waves.webp`, stripes: `${IMG}sleeve-stripes.webp`, halo: `${IMG}halo.svg`,
  },

  back: night,
  top(box) { box.className = 'neon'; box.replaceChildren(); },
  wake,

  /** Konfetti: Kristallsplitter, Funke, Lichtpunkt */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#ff2fa8', '#40fcff', '#9d7bff', '#ffffff', '#ffd6f0', '#e20074'] },
  fx,

  art: {
    /** Kopfhörer mit Kristallrand und Leuchtring für alle, die dran sind (100 × 80) */
    hat: '<path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#ffd6f0" stroke-width="11" stroke-linecap="round"/><path d="M14 58V44A36 36 0 0 1 86 44V58" fill="none" stroke="#e20074" stroke-width="7.5" stroke-linecap="round"/><path d="M27 19A36 36 0 0 1 73 19" fill="none" stroke="#40fcff" stroke-width="2.4" stroke-linecap="round"/><rect x="17" y="45" width="9" height="30" rx="4.5" fill="#160726" stroke="#9d7bff" stroke-width="1.5"/><rect x="74" y="45" width="9" height="30" rx="4.5" fill="#160726" stroke="#9d7bff" stroke-width="1.5"/><rect x="3" y="43" width="18" height="34" rx="9" fill="#d7c9ff" stroke="#160726" stroke-width="2"/><rect x="79" y="43" width="18" height="34" rx="9" fill="#d7c9ff" stroke="#160726" stroke-width="2"/><path d="M5 50l7-6 7 7-6 5zM19 62l-5 8-8-3 5-7zM95 50l-7-6-7 7 6 5zM81 62l5 8 8-3-5-7z" fill="#40fcff" opacity=".85"/><rect x="7" y="49" width="10" height="22" rx="5" fill="#e20074" stroke="#ffd6f0" stroke-width="1.6"/><rect x="83" y="49" width="10" height="22" rx="5" fill="#e20074" stroke="#ffd6f0" stroke-width="1.6"/>',
    /** Krone aus Glasfasern mit leuchtenden Spitzen für den ersten Platz */
    crown: '<g fill="none" stroke-linecap="round" stroke-width="5"><path d="M16 64Q14 40 6 25M29 64Q29 42 28 21" stroke="#ff2fa8"/><path d="M42 64Q43 38 41 14M58 64Q57 38 59 14" stroke="#40fcff"/><path d="M71 64Q71 42 72 21M84 64Q86 40 94 25" stroke="#ff2fa8"/></g><g fill="#fff" stroke-width="2.6"><g stroke="#ff2fa8"><circle cx="6" cy="24" r="5"/><circle cx="28" cy="19" r="5"/><circle cx="72" cy="19" r="5"/><circle cx="94" cy="24" r="5"/></g><g stroke="#40fcff"><circle cx="41" cy="12" r="5.500"/><circle cx="59" cy="12" r="5.500"/></g></g><path d="M10 60H90V75H10Z" fill="#160726" stroke="#ffd6f0" stroke-width="3" stroke-linejoin="round"/><path d="M17 67.500H83" stroke="#40fcff" stroke-width="3" stroke-dasharray="8 5"/>',
    seal: '',
    label: '',
  },

  sounds,

  texts: {
    connected: 'Volle Bandbreite! Spotify ist verbunden.',
    sfx: 'Lichtimpulse, Laser und ein altes Modem',

    pick: {
      title: 'Welche Platte geht ans Netz?',
    },
    setup: {
      long: 'Das wird ein großer Download. Holt euch schon mal was zu trinken!',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. In Lichtgeschwindigkeit ins Ziel!`,
    },

    right: ['Lichtgeschwindigkeit!', 'Volle Bandbreite!', 'Glasklar!', 'Gigabit-Gehör!', 'Ping: null Millisekunden!', 'Direkt durchgeleuchtet!'],
    wrong: ['Verbindung unterbrochen.', 'Paket verloren.', 'Da war wohl der Bagger dran.', 'Fehler 404: Jahr nicht gefunden.', 'Kabel vertauscht.', 'Das lädt noch …'],
    passed: ['Kurz offline.', 'Router wird neu gestartet.', 'Gleich wieder voller Empfang!'],

    awards: {
      fastPick: { icon: '⚡', title: 'Download in Sekunden', text: (d) => `Schnellste Auswahl: ${d.time}. Da war der Ladebalken arbeitslos.` },
      slowPick: { icon: '📞', title: 'Wählt sich noch ein', text: (d) => `Langsamste Auswahl: ${d.time}. Im Hintergrund piepste das Modem.` },
      fast: { icon: '🚀', title: 'Bester Ping der Runde', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '⏳', title: 'Puffert …', text: (d) => `${d.time} überlegt bei ${d.song}. Bei 99 Prozent blieb es stehen.` },
      ear: { icon: '📡', title: 'Bester Empfang', text: (d) => `${d.hits} von ${d.turns} richtig. Fünf Balken, auch im Keller.` },
      streak: { icon: '🔗', title: 'Stabile Verbindung', text: (d) => `${d.n} richtige Karten in Folge, ganz ohne Ruckeln.` },
      far: { icon: '🛰️', title: 'Falscher Satellit', text: (d) => `${d.miss} Jahre daneben bei ${d.song}. ${d.year} sendet auf einer anderen Frequenz.` },
      digger: { icon: '🚧', title: 'Der Bagger-Preis', text: (d) => `${d.n} Karten ausgegraben, bis die richtige dabei war.` },
    },
  },
};
