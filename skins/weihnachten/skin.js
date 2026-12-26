// Design „Weihnachten“. Alles, was nur zu Weihnachten passt, steht in diesem Ordner:
// Texte, Bilder, Deko und Töne hier, Farben und Muster in skin.css.
// Was hier fehlt, kommt aus dem Standard-Design.

import { shouts } from '../comic.js?v=18';

// ---------------------------------------------------------------- Deko

const NS = 'http://www.w3.org/2000/svg';
const H = 36;          // Höhe der Girlande
const SPAN = 210;      // Abstand der Aufhängepunkte
const LIGHT_GAP = 26;  // Abstand der Lichter
const LIGHTS = ['red', 'gold', 'ice', 'gold'];

function el(name, attrs) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

// Immer dieselben „Zufallszahlen“, damit die Girlande nach jedem Neubau gleich aussieht
const noise = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

function garland(box) {
  const w = Math.max(320, Math.round(box.clientWidth || window.innerWidth));
  const spans = Math.max(1, Math.round(w / SPAN));
  const span = w / spans;
  // Girlande hängt zwischen den Aufhängepunkten durch
  const y = (x) => 5 + 9 * Math.sin(Math.PI * ((x % span) / span));

  const svg = el('svg', { viewBox: `0 0 ${w} ${H}`, width: '100%', height: H, 'aria-hidden': 'true', focusable: 'false' });
  const chain = el('g', { class: 'garland' });

  // Tannennadeln in zwei Grüntönen
  let dark = '';
  let light = '';
  for (let x = 0, i = 0; x <= w; x += 2.5, i++) {
    const side = i % 2 ? 1 : -1;
    const len = 5 + noise(i) * 4;
    const d = `M${x.toFixed(1)} ${y(x).toFixed(1)}l${(3 + noise(i + 500) * 3).toFixed(1)} ${(side * len).toFixed(1)}`;
    if (i % 3) dark += d; else light += d;
  }
  let d = '';
  for (let x = 0; x <= w; x += 4) d += (x ? ' L' : 'M') + x + ' ' + y(x).toFixed(2);
  chain.append(el('path', { d, class: 'branch' }));
  chain.append(el('path', { d: dark, class: 'needles' }));
  chain.append(el('path', { d: light, class: 'needles light' }));

  const n = Math.ceil(w / LIGHT_GAP);
  for (let i = 0; i < n; i++) {
    const cx = i * LIGHT_GAP + LIGHT_GAP / 2;
    const top = y(cx) + 4;
    const bulb = el('g', { class: 'bulb ' + LIGHTS[i % LIGHTS.length] });
    bulb.append(el('circle', { cx, cy: (top + 5).toFixed(1), r: 7, class: 'glow' }));
    bulb.append(el('rect', { x: cx - 1.6, y: (top - 1).toFixed(1), width: 3.2, height: 3, rx: 0.8, class: 'cap' }));
    bulb.append(el('path', { d: `M${cx} ${(top + 1.6).toFixed(1)}c3.4 1.6 3.4 6 0 8.6c-3.4 -2.6 -3.4 -7 0 -8.6Z`, class: 'glass' }));
    // Versetzte Startzeit: Die Lichter funkeln durcheinander
    bulb.style.animationDelay = `${(-noise(i + 90) * 4).toFixed(2)}s`;
    bulb.style.animationDuration = `${(2.6 + (i % 3) * 0.7).toFixed(2)}s`;
    chain.append(bulb);
  }

  // Rote Schleifen an den Aufhängepunkten
  for (let i = 1; i < spans; i++) {
    const x = i * span;
    const bow = el('g', { class: 'bow', transform: `translate(${x.toFixed(1)} 6)` });
    bow.append(el('path', { d: 'M0 0l-4.5 13l3.4 -1.4l1.6 2.6l2 -13Z M0 0l4.5 13l-3.4 -1.4l-1.6 2.6l-2 -13Z', class: 'tail' }));
    bow.append(el('path', { d: 'M0 0C-4 -6 -11 -6 -11 -1S-4 5 0 0C4 -6 11 -6 11 -1S4 5 0 0Z' }));
    bow.append(el('circle', { cx: 0, cy: 0, r: 2.4, class: 'knot' }));
    chain.append(bow);
  }
  svg.append(chain);
  box.replaceChildren(svg);
}

function snow(box) {
  const count = Math.min(34, Math.round(window.innerWidth / 18) + 8);
  const flakes = Array.from({ length: count }, (_, i) => {
    const f = document.createElement('i');
    const size = 5 + noise(i + 1) * 9;
    const dur = 11 + noise(i + 30) * 12;
    f.style.left = `${(noise(i + 60) * 100).toFixed(1)}%`;
    f.style.width = f.style.height = `${size.toFixed(1)}px`;
    f.style.opacity = (0.35 + noise(i + 120) * 0.5).toFixed(2);
    f.style.setProperty('--drift', `${Math.round((noise(i + 150) - 0.5) * 90)}px`);
    f.style.animationDuration = `${dur.toFixed(1)}s`;
    f.style.animationDelay = `${(-noise(i + 180) * dur).toFixed(1)}s`;
    return f;
  });
  box.replaceChildren(...flakes);
}


const VILLAGE = `<svg class="village" viewBox="0 0 480 180" preserveAspectRatio="xMidYMax meet"><path d="M0 180 L0 152 C40 138 82 146 122 153 C170 161 200 148 246 147 C300 146 330 160 372 154 C414 148 448 140 480 148 L480 180 Z M13.8 143.8 L18.2 143.8 L18.2 151.2 L13.8 151.2 Z M16 88 L23.1 114 L8.9 114 Z M16 101.6 L26.8 130.2 L5.2 130.2 Z M16 116.5 L30.3 145 L1.7 145 Z M40.5 142.6 L43.5 142.6 L43.5 147.9 L40.5 147.9 Z M42 103 L47.1 121.5 L36.9 121.5 Z M42 112.7 L49.7 132.9 L34.3 132.9 Z M42 123.2 L52.1 143.5 L31.9 143.5 Z M465.7 141.4 L470.3 141.4 L470.3 149.3 L465.7 149.3 Z M468 82 L475.6 109.7 L460.4 109.7 Z M468 96.5 L479.5 126.9 L456.5 126.9 Z M468 112.4 L483.2 142.7 L452.8 142.7 Z M438.4 143.4 L441.6 143.4 L441.6 148.9 L438.4 148.9 Z M440 102 L445.3 121.3 L434.7 121.3 Z M440 112.1 L448 133.3 L432 133.3 Z M440 123.2 L450.6 144.3 L429.4 144.3 Z M170.2 150 L173.8 150 L173.8 156 L170.2 156 Z M172 105 L177.8 126 L166.2 126 Z M172 116 L180.7 139 L163.3 139 Z M172 128 L183.5 151 L160.5 151 Z M316 150.2 L320 150.2 L320 157.2 L316 157.2 Z M318 98 L324.7 122.4 L311.3 122.4 Z M318 110.8 L328.1 137.4 L307.9 137.4 Z M318 124.7 L331.3 151.4 L304.7 151.4 Z M342.7 154.2 L345.3 154.2 L345.3 158.8 L342.7 158.8 Z M344 120 L348.4 136 L339.6 136 Z M344 128.4 L350.6 145.8 L337.4 145.8 Z M344 137.5 L352.7 155 L335.3 155 Z M64 125 L102 125 L102 154 L64 154 Z M89.8 106 L94 106 L94 120 L89.8 120 Z M61 125 L83 105 L105 125 Z M112 134 L146 134 L146 159 L112 159 Z M135.1 117.8 L138.9 117.8 L138.9 129.8 L135.1 129.8 Z M109 134 L129 117 L149 134 Z M366 132 L404 132 L404 160 L366 160 Z M391.8 114 L396 114 L396 127.2 L391.8 127.2 Z M363 132 L385 113 L407 132 Z M404 122 L430 122 L430 156 L404 156 Z M401 122 L417 106 L433 122 Z M232 104 L252 104 L252 154 L232 154 Z M229.5 104 L242 58 L254.5 104 Z M241.3 46 L242.7 46 L242.7 59 L241.3 59 Z M238.6 49.4 L245.4 49.4 L245.4 50.8 L238.6 50.8 Z M252 122 L294 122 L294 154 L252 154 Z M250 122 L258 102 L290 102 L297 122 Z M201.4 130.6 L210.8 130.6 L210.8 132.2 L201.4 132.2 Z M203 125.4 L209.2 125.4 L209.2 130.8 L203 130.8 Z"/><path class="village-snow" d="M0 152 C40 138 82 146 122 153 C170 161 200 148 246 147 C300 146 330 160 372 154 C414 148 448 140 480 148 L480 151 C448 143.5 414 151.5 372 157.5 C330 163 300 149.5 246 150.5 C200 151.5 170 164.5 122 156.5 C82 149.5 40 141.5 0 155.5 Z M16 88 L19 98.9 L17 97 L16 99.8 L15 97 L13 98.9 Z M16 101.6 L20.6 113.6 L17.6 111.5 L16 114.6 L14.4 111.5 L11.4 113.6 Z M16 116.5 L22 128.5 L18.1 126.3 L16 129.5 L13.9 126.3 L10 128.5 Z M42 103 L44.1 110.8 L42.7 109.4 L42 111.4 L41.3 109.4 L39.9 110.8 Z M42 112.7 L45.2 121.2 L43.1 119.7 L42 121.9 L40.9 119.7 L38.8 121.2 Z M42 123.2 L46.3 131.7 L43.5 130.2 L42 132.4 L40.5 130.2 L37.7 131.7 Z M468 82 L471.2 93.6 L469.1 91.5 L468 94.6 L466.9 91.5 L464.8 93.6 Z M468 96.5 L472.8 109.3 L469.7 107 L468 110.3 L466.3 107 L463.2 109.3 Z M468 112.4 L474.4 125.1 L470.2 122.8 L468 126.1 L465.8 122.8 L461.6 125.1 Z M440 102 L442.2 110.1 L440.8 108.7 L440 110.8 L439.2 108.7 L437.8 110.1 Z M440 112.1 L443.4 121 L441.2 119.4 L440 121.7 L438.8 119.4 L436.6 121 Z M440 123.2 L444.4 132 L441.6 130.4 L440 132.8 L438.4 130.4 L435.6 132 Z M172 105 L174.4 113.8 L172.8 112.2 L172 114.5 L171.2 112.2 L169.6 113.8 Z M172 116 L175.7 125.7 L173.3 123.9 L172 126.4 L170.7 123.9 L168.3 125.7 Z M172 128 L176.8 137.7 L173.7 135.9 L172 138.4 L170.3 135.9 L167.2 137.7 Z M318 98 L320.8 108.2 L319 106.4 L318 109 L317 106.4 L315.2 108.2 Z M318 110.8 L322.3 122 L319.5 119.9 L318 122.9 L316.5 119.9 L313.7 122 Z M318 124.7 L323.6 135.9 L320 133.9 L318 136.8 L316 133.9 L312.4 135.9 Z M344 120 L345.8 126.7 L344.6 125.5 L344 127.2 L343.4 125.5 L342.2 126.7 Z M344 128.4 L346.8 135.7 L345 134.4 L344 136.3 L343 134.4 L341.2 135.7 Z M344 137.5 L347.7 144.8 L345.3 143.5 L344 145.4 L342.7 143.5 L340.3 144.8 Z M89.1 104.4 L94.8 104.4 L94.8 106.4 L89.1 106.4 Z M60 125.6 L83 103.2 L106 125.6 L102.4 125.6 L83 107.6 L63.6 125.6 Z M134.4 116.2 L139.5 116.2 L139.5 118.2 L134.4 118.2 Z M108 134.6 L129 115.2 L150 134.6 L146.4 134.6 L129 119.6 L111.6 134.6 Z M391.1 112.4 L396.8 112.4 L396.8 114.4 L391.1 114.4 Z M362 132.6 L385 111.2 L408 132.6 L404.4 132.6 L385 115.6 L365.6 132.6 Z M400 122.6 L417 104.2 L434 122.6 L430.4 122.6 L417 108.6 L403.6 122.6 Z M242 57 L249 83 L245.6 80.6 L242 84.5 L238.4 80.6 L235 83 Z M249 122.6 L257.4 100.4 L290.6 100.4 L298 122.6 L294.6 122.6 L288.6 104.2 L259.4 104.2 L252.6 122.6 Z M206 155 a8 8 0 1 1 .1 0 Z M206 141.5 a5.6 5.6 0 1 1 .1 0 Z"/><path class="village-light" d="M71.6 130 L79.2 130 L79.2 138 L71.6 138 Z M86.8 130 L94.4 130 L94.4 138 L86.8 138 Z M81.4 116.6 L84.6 116.6 L84.6 120.2 L81.4 120.2 Z M118.8 138.2 L125.6 138.2 L125.6 144.9 L118.8 144.9 Z M132.4 138.2 L139.2 138.2 L139.2 144.9 L132.4 144.9 Z M127.4 126.9 L130.6 126.9 L130.6 130.5 L127.4 130.5 Z M373.6 136.8 L381.2 136.8 L381.2 144.5 L373.6 144.5 Z M388.8 136.8 L396.4 136.8 L396.4 144.5 L388.8 144.5 Z M383.4 124 L386.6 124 L386.6 127.6 L383.4 127.6 Z M412.7 128 L421.3 128 L421.3 137.6 L412.7 137.6 Z M415.4 115.3 L418.6 115.3 L418.6 118.9 L415.4 118.9 Z M239 122 L239 114 Q242 109.5 245 114 L245 122 Z M238.4 154 L238.4 141 Q242 135.5 245.6 141 L245.6 154 Z M258 143 L258 132.5 Q261 128 264 132.5 L264 143 Z M269 143 L269 132.5 Q272 128 275 132.5 L275 143 Z M280 143 L280 132.5 Q283 128 286 132.5 L286 143 Z M392 34 l3.2 8.2 8.8 .6 -6.8 5.6 2.2 8.6 -7.4 -4.8 -7.4 4.8 2.2 -8.6 -6.8 -5.6 8.8 -.6 Z M402.5 40 Q430 30 452 33 Q430 35.5 404 45.5 Z M403.5 47.5 Q428 41 444 45 Q426 45.5 402.5 51.5 Z"/></svg>`;

// ---------------------------------------------------------------- Töne

const C6 = 1046.5, D6 = 1174.7, E6 = 1318.5, G6 = 1568, C7 = 2093, E7 = 2637;
const rnd = (from, to) => from + Math.random() * (to - from);

const sounds = {
  /** Papier reißt auf, es glitzert */
  unwrap({ hiss, bell }, t) {
    hiss(t, 0.42, { freq: 1500, to: 5200, q: 0.7, gain: 0.3, attack: 0.05 });
    for (let i = 0; i < 16; i++) hiss(t + rnd(0, 0.42), rnd(0.012, 0.04), { type: 'highpass', freq: rnd(1800, 5000), gain: rnd(0.08, 0.24) });
    [C6, E6, G6, C7, E7].forEach((f, i) => bell(t + 0.14 + i * 0.055, f, 0.07, 0.7));
  },
  /** Richtig: Glöckchen und Schellenkranz */
  right({ bell, sleigh }, t) {
    [C6, E6, G6, C7].forEach((f, i) => bell(t + i * 0.085, f, 0.17, i === 3 ? 1.5 : 0.8));
    for (const x of [0, 0.17, 0.34, 0.5]) sleigh(t + x);
  },
  /** Weiter: Ding-dong */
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

// ---------------------------------------------------------------- Das Design

export default {
  id: 'weihnachten',
  label: 'Weihnachten',
  about: 'Ein Schneemann legt auf: Päckchen, Schnee und Glöckchen',
  color: '#f7f4ec',            // Farbe der Statusleiste
  rank: 'basis',
  scene: 'radial-gradient(circle at 50% 30%, #e0475a, transparent 62%), linear-gradient(#a3132a, #5e0a18)', // Hintergrund im Skins-Bereich
  icons: 'icons',              // App-Symbole
  manifest: 'manifest.webmanifest',

  /** Der Schneemann in allen Lebenslagen */
  pics: Object.fromEntries(['dj', 'idle', 'playing', 'choose', 'thinking', 'correct', 'incorrect', 'winner', 'waiting'].map((x) => [x, `skins/weihnachten/img/${x}.svg`])),
  fx: shouts(['Ho ho!', 'Juhu!', 'Hurra!', 'Bimmel!'], ['Ups!', 'Brrr!', 'Oje!']),

  back(box) {
    box.innerHTML = `<div class="snow-bg"></div><div class="snowfall"></div>${VILLAGE}`;
    snow(box.querySelector('.snowfall'));
  },
  top(box) { box.className = 'garland-box'; garland(box); },

  /** Konfetti: Schneeflocke, Stern, Schneeball */
  burst: { shapes: ['', 'star', 'dot'], colors: ['#b5152b', '#8fbfdd', '#dba520', '#17633f', '#ffffff', '#b5152b'] },

  art: {
    hat: `<path d="M12 60C16 30 34 8 58 8C74 8 88 20 91 42L84 45C80 35 74 31 69 31C75 41 78 50 79 60Z" fill="#c4182f"/><path d="M69 31C62 28 54 29 48 34C57 32 66 37 72 46C75 51 77 55 79 60L79 60C78 50 75 41 69 31Z" fill="#94101f" opacity=".55"/><rect x="4" y="55" width="84" height="20" rx="10" fill="#fff"/><path d="M8 69C24 76 68 76 84 69C82 73 79 75 76 75H16C12 75 10 73 8 69Z" fill="#dfe6ea"/><circle cx="89" cy="47" r="9.5" fill="#fff"/><path d="M81.5 52.5a9.5 9.5 0 0 0 16 -1.5a11 11 0 0 1 -16 1.5Z" fill="#dfe6ea"/>`,
    crown: `<path d="M12 60C16 30 34 8 58 8C74 8 88 20 91 42L84 45C80 35 74 31 69 31C75 41 78 50 79 60Z" fill="#c4182f"/><path d="M69 31C62 28 54 29 48 34C57 32 66 37 72 46C75 51 77 55 79 60L79 60C78 50 75 41 69 31Z" fill="#94101f" opacity=".55"/><rect x="4" y="55" width="84" height="20" rx="10" fill="#fff"/><path d="M8 69C24 76 68 76 84 69C82 73 79 75 76 75H16C12 75 10 73 8 69Z" fill="#dfe6ea"/><circle cx="89" cy="47" r="9.5" fill="#fff"/><path d="M81.5 52.5a9.5 9.5 0 0 0 16 -1.5a11 11 0 0 1 -16 1.5Z" fill="#dfe6ea"/>`,
    seal: `<path class="b2" d="M-3 2L-17 22L-10.5 21L-8 26L2 5ZM3 2L17 22L10.5 21L8 26L-2 5Z"/><path class="b1" d="M0 0C-7 -15 -28 -20 -28 -4C-28 11 -8 10 0 0C7 -15 28 -20 28 -4C28 11 8 10 0 0Z"/><path class="b2" d="M-5 -1C-10 -10 -22 -13 -22 -4C-22 4 -11 4 -5 -1ZM5 -1C10 -10 22 -13 22 -4C22 4 11 4 5 -1Z"/><rect class="b1" x="-6" y="-6.5" width="12" height="12" rx="4.5"/><path class="shine" d="M-24.5 -8C-22 -13 -16 -13.5 -12 -11.5M12 -11.5C16 -13.5 22 -13 24.5 -8M-3 -3.5H2"/>`,
    label: `<defs><path id="lblPath" d="M100 100m-71 0a71 71 0 1 1 142 0a71 71 0 1 1-142 0"/></defs><circle cx="100" cy="100" r="100" fill="#b5152b"/><circle cx="100" cy="100" r="92" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/><text fill="#fff" font-size="15" font-weight="800" font-family="system-ui, -apple-system, sans-serif"><textPath href="#lblPath" textLength="440" lengthAdjust="spacing">FROHE WEIHNACHTEN ✦ HITSALOMON ✦</textPath></text><circle cx="100" cy="100" r="56" fill="#14573a"/><path transform="translate(62 100) scale(1.1)" d="M0-8V8M-6.9-4L6.9 4M-6.9 4L6.9-4M0-5.4L-2-7.2M0-5.4L2-7.2M0 5.4L-2 7.2M0 5.4L2 7.2M-4.7-2.7L-7.2-1.9M-4.7-2.7L-5.2-5.3M4.7 2.7L7.2 1.9M4.7 2.7L5.2 5.3M-4.7 2.7L-7.2 1.9M-4.7 2.7L-5.2 5.3M4.7-2.7L7.2-1.9M4.7-2.7L5.2-5.3" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".75"/><path transform="translate(138 100) scale(1.1)" d="M0-8V8M-6.9-4L6.9 4M-6.9 4L6.9-4M0-5.4L-2-7.2M0-5.4L2-7.2M0 5.4L-2 7.2M0 5.4L2 7.2M-4.7-2.7L-7.2-1.9M-4.7-2.7L-5.2-5.3M4.7 2.7L7.2 1.9M4.7 2.7L5.2 5.3M-4.7 2.7L-7.2 1.9M-4.7 2.7L-5.2 5.3M4.7-2.7L7.2-1.9M4.7-2.7L5.2-5.3" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".75"/><path transform="translate(100 134) scale(1.3)" d="M0-8.5L2.4-2.9 8.4-2.6 3.8 1.3 5.3 7.2 0 3.9-5.3 7.2-3.8 1.3-8.4-2.6-2.4-2.9Z" fill="#f2b632"/>`,
  },

  sounds,

  texts: {
    disc: 'Ho ho',
    connected: 'Ho ho ho! Spotify ist verbunden.',
    sfx: 'Rascheln, Glöckchen und Trommelwirbel',

    pick: {
      title: 'Such dir ein Päckchen aus',
      hint: 'Antippen packt aus. Ziehen legt es zur Seite.',
      left: (n) => `Noch ${n} Päckchen im Haufen`,
      next: 'Nächstes Päckchen',
      swap: 'Anderes Päckchen',
      one: (n) => `Päckchen ${n}`,
      other: 'sucht ein Päckchen aus',
    },
    rules: {
      lead: 'Wer dran ist, packt ein Päckchen aus, hört den Song und sortiert ihn in die eigene Zeitleiste ein. Wer zuerst genug Karten hat, gewinnt.',
      pick: 'Wühl im Haufen. Ziehen legt ein Päckchen zur Seite, Antippen packt es aus.',
      empty: 'Ist der Haufen leer, gewinnt, wer die meisten Karten hat.',
    },
    setup: {
      tight: (n) => `${n} Songs könnten knapp werden. Ist der Haufen leer, gewinnt, wer die meisten Karten hat.`,
      long: 'Holt schon mal Plätzchen, das dauert.',
    },
    end: {
      goal: (cards, rounds) => `${cards} in ${rounds}. Ho ho ho!`,
      empty: 'Der Haufen ist leer.',
    },

    right: ['Volltreffer!', 'Sitzt wie die Mütze!', 'Der Weihnachtsmann nickt.', 'Genau da gehört er hin!', 'Glöckchen für dich!', 'Musikalisch: Note 1 mit Sternchen!'],
    wrong: ['Oh Tannenbaum …', 'Daneben gerodelt!', 'Leider nur Kohle im Strumpf.', 'Knapp ist auch vorbei.', 'Das Rentier schüttelt den Kopf.', 'Der kam zu einer anderen Bescherung.'],

    awards: {
      fastPick: { icon: '🧤', title: 'Blind zugegriffen', text: (d) => `Schnellste Auswahl: ${d.time}. Hauptsache, es ist ein Geschenk.` },
      slowPick: { icon: '🎁', title: 'Geschenke-Schüttler', text: (d) => `Langsamste Auswahl: ${d.time}. Jedes Päckchen wollte erst befühlt werden.` },
      fast: { icon: '🦌', title: 'Rentier mit Raketenantrieb', text: (d) => `In ${d.time} einsortiert: ${d.song}${d.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}` },
      slow: { icon: '🐌', title: 'Weihnachtsschnecke', text: (d) => `${d.time} überlegt bei ${d.song}. Der Braten war schneller fertig.` },
      streak: { icon: '🔥', title: 'Heißer als der Glühwein', text: (d) => `${d.n} richtige Karten in Folge.` },
      near: { icon: '🎯', title: 'Knapp am Kamin vorbei', text: (d) => `Nur ${d.years} daneben bei ${d.song}.` },
      late: { icon: '⏳', title: 'Kommt auch zur Bescherung zu spät', text: (d) => `${d.times} ist die Zeit abgelaufen.` },
    },
  },
};
