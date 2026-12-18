// Weihnachtsdeko: Tannengirlande mit Lichtern und Schleifen (Elemente mit der Klasse .garland-box)
// und leiser Schneefall (Elemente mit der Klasse .snowfall).
// Die Girlande wird bei Größenänderung neu gebaut.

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

function build(box) {
  const w = Math.max(320, Math.round(box.clientWidth || window.innerWidth));
  const spans = Math.max(1, Math.round(w / SPAN));
  const span = w / spans;
  // Girlande hängt zwischen den Aufhängepunkten durch
  const y = (x) => 5 + 9 * Math.sin(Math.PI * ((x % span) / span));

  const svg = el('svg', { viewBox: `0 0 ${w} ${H}`, width: '100%', height: H, 'aria-hidden': 'true', focusable: 'false' });
  const garland = el('g', { class: 'garland' });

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
  garland.append(el('path', { d, class: 'branch' }));
  garland.append(el('path', { d: dark, class: 'needles' }));
  garland.append(el('path', { d: light, class: 'needles light' }));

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
    garland.append(bulb);
  }

  // Rote Schleifen an den Aufhängepunkten
  for (let i = 1; i < spans; i++) {
    const x = i * span;
    const bow = el('g', { class: 'bow', transform: `translate(${x.toFixed(1)} 6)` });
    bow.append(el('path', { d: 'M0 0l-4.5 13l3.4 -1.4l1.6 2.6l2 -13Z M0 0l4.5 13l-3.4 -1.4l-1.6 2.6l-2 -13Z', class: 'tail' }));
    bow.append(el('path', { d: 'M0 0C-4 -6 -11 -6 -11 -1S-4 5 0 0C4 -6 11 -6 11 -1S4 5 0 0Z' }));
    bow.append(el('circle', { cx: 0, cy: 0, r: 2.4, class: 'knot' }));
    garland.append(bow);
  }
  svg.append(garland);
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

function init() {
  const boxes = document.querySelectorAll('.garland-box');
  boxes.forEach(build);
  document.querySelectorAll('.snowfall').forEach(snow);
  let lastW = window.innerWidth;
  let t = 0;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (Math.abs(window.innerWidth - lastW) < 8) return;
      lastW = window.innerWidth;
      boxes.forEach(build);
    }, 150);
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
