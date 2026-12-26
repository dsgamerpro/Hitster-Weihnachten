// Blatt „Erscheinungsjahr“: Jahr von Hand eintragen, aus der Musikauswahl oder bei der Auflösung im Spiel.
import { $, openSheet, closeSheet } from './ui.js?v=18';

let onSave = null;
let onReset = null;

export function initYearSheet() {
  $('#yearForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const y = parseInt($('#yearInput').value, 10);
    if (!onSave || !(y >= 1900 && y <= new Date().getFullYear())) return;
    closeSheet('sheet-year');
    onSave(y);
  });
  $('#yearReset').addEventListener('click', () => { closeSheet('sheet-year'); if (onReset) onReset(); });
}

/** song: { t, a }, y: Jahr, das jetzt gilt, save(jahr), reset(): eigenes Jahr wieder verwerfen (sonst gibt es den Knopf nicht) */
export function openYearSheet({ song, y, note, button = 'Speichern', save, reset = null }) {
  onSave = save;
  onReset = reset;
  $('#yearSong').textContent = song.t;
  $('#yearArtist').textContent = song.a;
  $('#yearNote').textContent = note;
  $('#yearInput').max = new Date().getFullYear();
  $('#yearInput').value = y || '';
  $('#yearForm button[type=submit] span').textContent = button;
  $('#yearReset').hidden = !reset;
  openSheet('sheet-year');
}
