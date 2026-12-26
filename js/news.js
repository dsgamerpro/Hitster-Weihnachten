// Versionsnummer und Neuigkeiten. Nach jedem Update zeigt die App beim ersten Start einmal, was neu ist.
//
// Bei jeder neuen Version gehört hier ein Eintrag dazu: VERSION erhöhen (dieselbe Zahl wie in ?v=…) und die
// Neuerungen in NEWS eintragen. Die Logiktests schlagen an, wenn eins davon fehlt.
import { $, h, icon, onClosed, openSheet, sheetOpen } from './ui.js?v=16';

export const VERSION = 16;

/** Version → Neuerungen: [Symbol, Überschrift, ein Satz dazu] */
export const NEWS = {
  16: [
    ['check', 'Viel genauere Jahre', 'Für über 10.000 bekannte Songs steht das geprüfte Jahr fest in der App. Alle anderen werden strenger geprüft als bisher, auch die in euren Playlists.'],
    ['search', 'Jahr falsch? Sag Bescheid', 'Nach der Auflösung antippen und das richtige Jahr eintragen: Der Zug wird neu gewertet, und das Jahr gilt ab jetzt immer.'],
    ['music', 'Nur geprüfte Songs', 'Songs mit unsicherem Jahr bleiben beim Spielen draußen. Der Schalter dafür steht beim Spielaufbau, sobald es solche Songs gibt.'],
    ['share', 'Songliste teilen', 'In der Musikauswahl lässt sich eine Playlist mit allen Jahren verschicken, um sie in Ruhe durchzusehen.'],
  ],
  15: [
    ['phones', 'Rausgeflogen? Einfach wieder rein', 'Code eingeben oder „Zurück in die Runde“ tippen: Dein Platz und deine Karten sind noch da. Den Code zeigt jedes Handy im Spielmenü.'],
    ['crown', 'Die Partie überlebt den Gastgeber', 'Fällt sein Handy aus, übernimmt nach etwa 20 Sekunden ein anderes. Ist es mit Spotify verbunden, läuft dort auch die Musik weiter.'],
    ['battery', 'Kühleres Handy, mehr Akku', 'Im Spiel bewegt sich nur noch, was nötig ist. In den Einstellungen gibt es zusätzlich „Akku sparen“.'],
    ['check', 'Verlässlichere Jahre', 'Ein Jahr gilt erst als sicher, wenn zwei Quellen es nennen. Unsichere Songs kommen nur dran, wenn die sicheren nicht reichen.'],
    ['shirt', 'Skins haben einen eigenen Bereich', 'Große Vorschau, deine Sammlung und der Weg zu den gesperrten Skins, direkt im Hauptmenü.'],
    ['music', 'Vier Skins aufgefrischt', 'Weihnachten, Standard, Luna Standard und Luna Retro. Titel und Cover erscheinen jetzt bei jeder Auflösung.'],
  ],
};

const KEY = 'merryhits.version'; // zuletzt gesehene Version
// Beim Laden nachsehen, bevor der Rest der App etwas speichert: War sie auf diesem Handy schon einmal in Gebrauch?
const used = ['settings', 'playlists', 'design', 'ich', 'jahre', 'partie'].some((k) => { try { return localStorage.getItem(`merryhits.${k}`) !== null; } catch { return false; } });
const last = () => { try { return Number(localStorage.getItem(KEY)) || (used ? VERSION - 1 : VERSION); } catch { return VERSION; } };
const remember = () => { try { localStorage.setItem(KEY, VERSION); } catch { /* dann eben noch einmal */ } };

/** Alles, was seit Version from dazugekommen ist, das Neueste zuerst */
export const since = (from) => Object.keys(NEWS).map(Number).filter((v) => v > from && v <= VERSION).sort((a, b) => b - a);

/** Neuigkeiten zeigen. from: ab welcher Version, ohne Angabe nur die aktuelle */
export function openNews(from = VERSION - 1) {
  $('#sheet-news-t').textContent = `Neu in Version ${VERSION}`;
  const list = since(from);
  $('#newsList').replaceChildren(...list.flatMap((v) => [
    v !== VERSION && h('li', { class: 'news-v', text: `Version ${v}` }),
    ...NEWS[v].map(([sign, title, text]) => h('li', {}, icon(sign), h('div', {}, h('b', { text: title }), h('small', { text: text })))),
  ]).filter(Boolean));
  openSheet('sheet-news');
}

/** Erster Start nach einem Update: Banner zeigen. Liefert true, wenn er aufgegangen ist. */
export function newsDue() {
  const from = last();
  if (from >= VERSION) { remember(); return false; }
  if (sheetOpen()) return false;
  openNews(from);
  return true;
}

// ---------------------------------------------------------------- Gibt es schon eine neuere Version?

let asked = 0;
/** Im Hauptmenü ab und zu nachsehen, ob auf der Webseite eine neuere Version liegt. */
async function lookForUpdate() {
  if (Date.now() - asked < 600_000 || document.visibilityState !== 'visible') return;
  asked = Date.now();
  try {
    const page = await (await fetch(`${location.pathname}?neu=${asked}`, { cache: 'no-store' })).text();
    const v = Number((/js\/app\.js\?v=(\d+)/.exec(page) || [])[1]);
    if (!(v > VERSION)) return;
    $('#updateText').textContent = `Version ${v} ist da`;
    $('#btnUpdate').hidden = false;
  } catch { /* ohne Internet eben später */ }
}
export function menuNews() { lookForUpdate(); }
// Auf dem Handy bleibt die App oft tagelang offen: auch nachsehen, wenn sie aus dem Hintergrund zurückkommt
document.addEventListener('visibilitychange', () => { if (document.body.dataset.screen === 'menu') lookForUpdate(); });

/** after: läuft, wenn der Banner nach dem Update geschlossen wird */
export function initNews(after) {
  document.querySelectorAll('[data-version]').forEach((x) => { x.textContent = `Version ${VERSION}`; });
  $('#btnNews').addEventListener('click', () => openNews());
  $('#btnUpdate').addEventListener('click', async () => {
    $('#btnUpdate').disabled = true;
    // Erst die frische Seite in den Zwischenspeicher holen, sonst lädt Safari womöglich die alte noch einmal
    await fetch(location.href, { cache: 'reload' }).catch(() => { /* dann eben direkt neu laden */ });
    location.reload();
  });
  onClosed($('#sheet-news'), () => { const first = last() < VERSION; remember(); if (first) after(); });
}
