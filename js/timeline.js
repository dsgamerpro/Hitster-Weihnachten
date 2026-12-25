// Die Zeitleiste: gelegte Karten mit Lücken dazwischen. Die neue Karte lässt sich in eine Lücke
// ziehen oder per Tipp auf die Lücke legen.
import { h, icon, cover, calm, buzz } from './ui.js?v=15';
import { sound } from './sound.js?v=15';

const DRAG_START = 6;
const EDGE = 64; // so nah am Rand scrollt die Zeitleiste beim Ziehen mit

export function slotLabel(cards, i) {
  const left = cards[i - 1];
  const right = cards[i];
  if (!left && !right) return 'Hierhin';
  if (!left) return `vor ${right.y}`;
  if (!right) return `nach ${left.y}`;
  return left.y === right.y ? `auch ${left.y}` : `${left.y} bis ${right.y}`;
}

export class Timeline {
  /** info(id) liefert { t, a, c }, onSelect(slot) kommt bei jeder neuen Lücke. */
  constructor({ list, scroller, dockCard, info, onSelect }) {
    Object.assign(this, { list, scroller, dockCard, info, onSelect });
    this.cards = [];
    this.slot = null;
    this.enabled = false;
    this.drag = null;
    this.bindDrag(dockCard);
  }

  /** Zeitleiste zum Einsortieren zeigen. */
  open(cards, slot = null) {
    this.cancelDrag();
    this.cards = cards;
    this.enabled = true;
    this.slot = slot;
    this.draw();
    requestAnimationFrame(() => {
      const el = this.list.querySelector('.myst') || this.list.children[Math.floor(this.list.children.length / 2)];
      if (el) this.scrollTo(el, false);
    });
  }

  /** Nur zusehen: Karten und, wenn schon gewählt, die Karte in ihrer Lücke. */
  watch(cards, slot = null, label = 'Dein Song') {
    const before = this.enabled || !this.list.querySelector('.myst') ? null : this.slot;
    this.cancelDrag();
    this.cards = cards;
    this.enabled = false;
    this.slot = slot;
    const rows = cards.map((c) => this.cardRow(c));
    const row = slot === null ? null : this.mysteryRow(label);
    if (row) rows.splice(slot, 0, row);
    this.list.replaceChildren(...rows);
    if (!row) return;
    if (before !== slot && !calm()) row.animate([{ transform: 'scale(.92)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    this.scrollTo(row, before !== null);
  }

  draw() {
    const kids = [];
    for (let i = 0; i <= this.cards.length; i++) {
      kids.push(i === this.slot ? this.mysteryRow() : this.slotRow(i));
      if (i < this.cards.length) kids.push(this.cardRow(this.cards[i]));
    }
    this.list.replaceChildren(...kids);
    this.dockCard.hidden = this.slot !== null;
  }

  slotRow(i) {
    const label = slotLabel(this.cards, i);
    return h('li', { class: 'slot', 'data-slot': i },
      h('button', { type: 'button', 'data-sound': 'none', 'aria-label': `Einsortieren: ${label}`, onclick: () => this.select(i) }, h('i', {}, icon('plus')), h('span', { text: label })));
  }

  cardRow(c, cls = '') {
    const s = this.info(c.id);
    return h('li', { class: `tcard ${cls}`, 'data-id': c.id },
      h('b', { class: 'ty', text: c.y }), h('span', { class: 'tt' }, h('b', { text: s.t }), h('small', { text: s.a })), cover(s.c, 'cover', false));
  }

  mysteryRow(label = 'Dein Song') {
    const row = h('li', { class: 'myst', 'data-slot': this.slot },
      h('div', { class: 'mystery' }, h('span', { class: 'q', text: '?' }),
        h('span', {}, h('b', { text: label }), h('small', { text: slotLabel(this.cards, this.slot) })), this.enabled && icon('grip')));
    this.bindDrag(row.firstChild);
    return row;
  }

  select(i, { quiet = false } = {}) {
    if (!this.enabled) return;
    // Die angetippte Stelle soll unter dem Finger bleiben, auch wenn sich oben etwas zusammenschiebt.
    const before = this.list.querySelector(`[data-slot="${i}"]`);
    const y0 = before ? before.getBoundingClientRect().top : null;
    this.slot = i;
    this.draw();
    const row = this.list.querySelector('.myst');
    if (y0 !== null) this.scroller.scrollTop += row.getBoundingClientRect().top - y0;
    if (!calm()) row.animate([{ transform: 'scale(.92)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    this.reveal(row);
    if (!quiet) { buzz(12); sound('slot', i); }
    this.onSelect(i);
  }

  /** Nur so weit scrollen, dass die Zeile ganz zu sehen ist. */
  reveal(el) {
    const r = el.getBoundingClientRect();
    const s = this.scroller.getBoundingClientRect();
    if (r.top < s.top + 8) this.scroller.scrollTop -= s.top + 8 - r.top;
    else if (r.bottom > s.bottom - 8) this.scroller.scrollTop += r.bottom - s.bottom + 8;
  }

  scrollTo(el, smooth = true) {
    const r = el.getBoundingClientRect();
    const s = this.scroller.getBoundingClientRect();
    const top = this.scroller.scrollTop + (r.top + r.height / 2) - (s.top + s.height / 2);
    this.scroller.scrollTo({ top, behavior: smooth && !calm() ? 'smooth' : 'auto' });
  }

  // -------------------------------------------------------------- Ziehen

  bindDrag(el) {
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const d = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, ghost: null, over: null, y: e.clientY, raf: 0 };
      this.drag = d;
      el.setPointerCapture(e.pointerId);
      d.move = (ev) => { if (ev.pointerId === d.id) this.dragMove(ev, d); };
      d.up = (ev) => { if (ev.pointerId === d.id) this.dragEnd(d, ev.type === 'pointerup'); };
      el.addEventListener('pointermove', d.move);
      el.addEventListener('pointerup', d.up);
      el.addEventListener('pointercancel', d.up);
    });
  }

  dragMove(e, d) {
    if (this.drag !== d) return;
    d.y = e.clientY;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < DRAG_START) return;
      d.ghost = d.el.cloneNode(true);
      d.ghost.removeAttribute('id');
      d.ghost.classList.add('ghost');
      d.ghost.style.width = d.w + 'px';
      document.body.append(d.ghost);
      d.el.classList.add('lifted');
      this.list.classList.add('dropping');
      const loop = () => { this.autoScroll(d); d.raf = requestAnimationFrame(loop); };
      d.raf = requestAnimationFrame(loop);
      buzz(8);
      sound('lift');
    }
    d.ghost.style.transform = `translate(${e.clientX - d.dx}px, ${e.clientY - d.dy}px) rotate(-1.5deg)`;
    this.mark(d);
  }

  /** Lücke suchen, die dem Finger am nächsten ist. */
  mark(d) {
    const s = this.scroller.getBoundingClientRect();
    let best = null;
    if (d.y < s.bottom + 12 && d.y > s.top - 60) {
      let dist = Infinity;
      for (const el of this.list.querySelectorAll('[data-slot]')) {
        const r = el.getBoundingClientRect();
        const m = Math.abs(d.y - (r.top + r.height / 2));
        if (m < dist) { dist = m; best = el; }
      }
    }
    if (best === d.over) return;
    if (d.over) d.over.classList.remove('over');
    d.over = best;
    if (best) { best.classList.add('over'); buzz(5); }
  }

  autoScroll(d) {
    const s = this.scroller.getBoundingClientRect();
    let v = 0;
    if (d.y < s.top + EDGE) v = -(s.top + EDGE - d.y) / 5;
    else if (d.y > s.bottom - EDGE && d.y < s.bottom + 40) v = (d.y - (s.bottom - EDGE)) / 5;
    if (!v) return;
    const before = this.scroller.scrollTop;
    this.scroller.scrollTop += Math.max(-14, Math.min(14, v));
    if (this.scroller.scrollTop !== before) this.mark(d);
  }

  dragEnd(d, drop) {
    if (this.drag !== d) return;
    const slot = d.over ? Number(d.over.dataset.slot) : null;
    const moved = !!d.ghost;
    this.cancelDrag();
    if (drop && moved && slot !== null) this.select(slot);
  }

  cancelDrag() {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    cancelAnimationFrame(d.raf);
    d.el.removeEventListener('pointermove', d.move);
    d.el.removeEventListener('pointerup', d.up);
    d.el.removeEventListener('pointercancel', d.up);
    if (d.ghost) d.ghost.remove();
    if (d.over) d.over.classList.remove('over');
    d.el.classList.remove('lifted');
    this.list.classList.remove('dropping');
  }

  close() { this.enabled = false; this.cancelDrag(); }
}
