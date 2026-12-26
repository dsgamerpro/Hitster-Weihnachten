// „Zu Lieblingssongs“: Nach der Auflösung kann jeder den gehörten Song im eigenen Spotify-Konto speichern.
// Den Knopf gibt es nur beim Spiel mit mehreren Handys und nur, wo das Handy selbst mit Spotify verbunden ist.
// Gespeichert wird direkt bei Spotify, der Gastgeber erfährt davon nichts.
import * as sp from './spotify.js?v=16';
import { sound } from './sound.js?v=16';
import { $, h, icon, toast, animate, buzz, burst } from './ui.js?v=16';

const CALM = 900; // ms: Ein versehentlicher zweiter Tipp soll den Song nicht gleich wieder entfernen

const LOOK = { // Zustand → [Symbol, Aufschrift]
  add: ['plus', 'Zu Lieblingssongs'],
  busy: ['plus', 'Moment …'],
  saved: ['check', 'In Lieblingssongs'],
  had: ['check', 'Schon in Lieblingssongs'],
};

let btn;
let song = null;          // { id, t }
let savedAt = 0;
let refused = false;      // Spotify lässt dieses Konto nicht speichern
const states = new Map(); // Song → Zustand, solange die Seite offen ist

const can = () => sp.canSave() && !refused;
const stateOf = (id) => states.get(id) || 'add';

export function initLike() {
  btn = $('#btnLike');
  btn.addEventListener('click', tapped);
}

/** Knopf für diesen Song zeigen. Ohne Song oder ohne Verbindung zu Spotify gibt es keinen. */
export function offerLike(next) {
  song = next;
  draw();
}

function draw() {
  btn.hidden = !song || !can();
  if (btn.hidden) return;
  const state = stateOf(song.id);
  const [pic, text] = LOOK[state];
  btn.dataset.state = state;
  btn.disabled = state === 'busy' || state === 'had';
  btn.setAttribute('aria-label', { saved: `„${song.t}“ wieder aus deinen Lieblingssongs entfernen`, had: `„${song.t}“ war schon in deinen Lieblingssongs` }[state] || `„${song.t}“ zu deinen Lieblingssongs hinzufügen`);
  btn.replaceChildren(icon(pic), h('span', { text }));
}

async function tapped() {
  const { id, t } = song;
  const undo = stateOf(id) === 'saved';
  if (undo && performance.now() - savedAt < CALM) return;
  const put = (state) => { states.set(id, state); draw(); };
  put('busy');
  try {
    if (undo) { await sp.unsaveTrack(id); put('add'); return; }
    // Wer den Song längst hat, soll ihn hier nicht aus Versehen entfernen können
    if (await sp.isTrackSaved(id)) { put('had'); return; }
    await sp.saveTrack(id);
    savedAt = performance.now();
    put('saved');
    if (!song || song.id !== id || !btn.offsetParent) { toast(`„${t}“ ist in deinen Lieblingssongs`); return; } // das Spiel ist schon weiter
    sound('join');
    buzz(20);
    burst(btn, 14);
    animate(btn, [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 320, fill: 'none' });
  } catch (e) {
    if (e.status === 403) refused = true;
    put(undo ? 'saved' : 'add');
    toast(explain(e));
  }
}

function explain(e) {
  if (e.status === 401) return 'Deine Spotify-Anmeldung ist abgelaufen. Verbinde dich in den Einstellungen neu.';
  if (e.status === 403) return 'Spotify lässt dieses Konto hier keine Songs speichern.';
  if (!e.status || e.status === 429) return sp.explainError(e);
  return 'Das hat bei Spotify nicht geklappt. Tipp nochmal.';
}

/**
 * Angebot, das Speichern freizuschalten: im Warteraum, im Spielaufbau und in den Einstellungen.
 * Liefert true, wenn auf diesem Handy schon alles bereit ist.
 */
export function drawOffer(box, connect) {
  const ready = can();
  $('.sp-text span', box).textContent = ready ? 'Gefällt dir ein Song? Nach der Auflösung kannst du ihn in deinem Spotify speichern.'
    : sp.isLoggedIn() ? 'Erlaub der App einmal, gehörte Songs in deinem Spotify zu speichern.' : 'Verbinde dein Spotify, dann kannst du gehörte Songs bei dir speichern.';
  const b = $('button', box);
  b.textContent = sp.isLoggedIn() ? 'Erlauben' : 'Verbinden';
  b.hidden = ready;
  b.onclick = connect;
  return ready;
}
