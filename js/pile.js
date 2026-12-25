// Der Kartenhaufen: Karten lassen sich mit dem Finger wegziehen und bleiben liegen, wo man sie loslässt.
// Ein Tipp wählt eine Karte aus.
import { h, animate, buzz } from './ui.js?v=15';
import { t } from './skin.js?v=15';
import { sound } from './sound.js?v=15';
import { clamp } from './game.js?v=15';

const MOVE_START = 8;   // ab so vielen Pixeln ist es ein Ziehen und kein Tipp
const TAP_MAX = 700;    // länger gedrückt halten heißt: doch nicht auswählen

/** Verpackte Platte mit einem der sechs Muster des Designs. */
export function giftCard(design, tag = 'div', attrs = {}) {
  const bow = h('span', { class: 'bow' });
  bow.append(document.getElementById('tplBow').content.cloneNode(true));
  return h(tag, { class: `gift g${design}`, ...attrs },
    h('span', { class: 'paper' }), h('span', { class: 'ribbon v' }), h('span', { class: 'ribbon h' }), bow);
}

export class Pile {
  /** onPick(id, element), onMove(id, x, y) */
  constructor(box, { onPick, onMove }) {
    Object.assign(this, { box, onPick, onMove, cards: [], locked: false, drag: null });
    new ResizeObserver(() => this.layout()).observe(box);
  }

  /** cards: [{ id, x, y, r, d }], die letzte liegt oben. */
  render(cards, { deal = false } = {}) {
    this.drag = null;
    this.locked = false;
    this.cards = cards.map((c, i) => {
      const el = giftCard(c.d, 'button', { type: 'button', 'data-sound': 'none', 'aria-label': t('pick.one', cards.length - i) });
      const item = { ...c, el };
      el.addEventListener('pointerdown', (e) => this.down(e, item));
      el.addEventListener('click', (e) => { if (e.detail === 0) this.pick(item); }); // Tastatur
      return item;
    });
    this.box.replaceChildren(...this.cards.map((c) => c.el));
    this.layout();
    if (deal) this.cards.forEach((c, i) => animate(c.el, [{ opacity: 0, scale: '.6', translate: '0 -40px' }, { opacity: 1, scale: '1', translate: '0 0' }], { duration: 320, delay: i * 22 }));
  }

  layout() {
    const w = this.box.clientWidth;
    const hgt = this.box.clientHeight;
    if (!w || !hgt) return;
    this.size = Math.round(clamp(Math.min(w * 0.36, hgt * 0.36), 84, 150));
    this.rx = Math.max(0, (w - this.size) / 2);
    this.ry = Math.max(0, (hgt - this.size) / 2);
    this.box.style.setProperty('--card', this.size + 'px');
    this.cards.forEach((c, i) => { c.el.style.zIndex = i + 1; this.place(c); });
  }

  place(c, x = c.x * this.rx, y = c.y * this.ry) {
    c.el.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px)) rotate(${c.r}deg)`;
  }

  down(e, c) {
    if (this.locked || this.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const d = { c, id: e.pointerId, x0: e.clientX, y0: e.clientY, px: c.x * this.rx, py: c.y * this.ry, t0: performance.now(), moved: false, trail: [] };
    this.drag = d;
    c.el.setPointerCapture(e.pointerId);
    c.el.classList.add('held');
    const move = (ev) => this.move(ev, d);
    const up = (ev) => {
      if (ev.pointerId !== d.id) return;
      c.el.removeEventListener('pointermove', move);
      c.el.removeEventListener('pointerup', up);
      c.el.removeEventListener('pointercancel', up);
      if (this.drag === d) this.up(ev, d);
    };
    c.el.addEventListener('pointermove', move);
    c.el.addEventListener('pointerup', up);
    c.el.addEventListener('pointercancel', up);
  }

  move(e, d) {
    if (e.pointerId !== d.id || this.drag !== d) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < MOVE_START) return;
      d.moved = true;
      d.c.el.classList.add('drag');
      d.c.el.style.zIndex = 999;
      buzz(8);
      sound('lift');
    }
    d.x = clamp(d.px + dx, -this.rx, this.rx);
    d.y = clamp(d.py + dy, -this.ry, this.ry);
    this.place(d.c, d.x, d.y);
    d.trail.push({ x: d.x, y: d.y, t: performance.now() });
    if (d.trail.length > 5) d.trail.shift();
  }

  up(e, d) {
    const { c } = d;
    this.drag = null;
    c.el.classList.remove('held', 'drag');
    if (!d.moved) {
      if (e.type === 'pointerup' && performance.now() - d.t0 <= TAP_MAX) this.pick(c);
      return;
    }
    // Mit Schwung losgelassen rutscht die Karte noch ein Stück weiter
    const a = d.trail[0];
    const b = d.trail[d.trail.length - 1];
    const dt = Math.max(16, b.t - a.t);
    const slide = performance.now() - b.t < 80 ? 130 : 0;
    const x = clamp(d.x + ((b.x - a.x) / dt) * slide, -this.rx, this.rx);
    const y = clamp(d.y + ((b.y - a.y) / dt) * slide, -this.ry, this.ry);
    c.x = this.rx ? x / this.rx : 0;
    c.y = this.ry ? y / this.ry : 0;
    this.cards.push(...this.cards.splice(this.cards.indexOf(c), 1)); // liegt jetzt obenauf
    this.cards.forEach((k, i) => { k.el.style.zIndex = i + 1; });
    c.el.classList.add('glide');
    setTimeout(() => c.el.classList.remove('glide'), 320);
    this.place(c);
    sound('drop');
    this.onMove(c.id, c.x, c.y);
  }

  pick(c) {
    if (this.locked) return;
    this.locked = true;
    this.onPick(c.id, c.el);
  }
}
