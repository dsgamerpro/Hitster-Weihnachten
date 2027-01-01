// Versionsnummer und Neuigkeiten. Nach jedem Update zeigt die App beim ersten Start alles, was man verpasst hat: Seite für
// Seite zum Durchwischen, das Neueste zuerst. Zu geht das Fenster dann erst mit dem Knopf auf der letzten Seite.
//
// Bei jeder neuen Version gehört hier ein Eintrag dazu: VERSION erhöhen (dieselbe Zahl wie in ?v=…) und die
// Neuerungen in NEWS eintragen. Die Logiktests schlagen an, wenn eins davon fehlt. Soll eine Version still kommen, bleibt
// ihre Liste leer: Dann geht für sie kein Fenster auf.
// Zu sehen ist davor immer eine 1: Aus 17 wird „Version 1.17“. Intern bleibt es bei der ganzen Zahl, denn daran
// erkennen auch ältere Versionen auf anderen Handys, dass es etwas Neues gibt (lookForUpdate).
import { $, h, icon, calm, onClosed, openSheet, sheetOpen } from './ui.js?v=24';
import { SKINS, isLocked } from './skin.js?v=24';

export const VERSION = 24;
/** So steht die Version in der App: 17 → „1.17“ */
export const label = (v) => `1.${v}`;

/**
 * Version → Neuerungen. Zwei Arten:
 *   [Symbol, Überschrift, ein Satz dazu]   kommt mit den anderen auf eine Seite, höchstens drei zusammen
 *   { skin, title, text, free }            eigene Seite mit großem Bild. free: beide Texte, falls der gesperrte Skin hier schon frei ist
 */
export const NEWS = {
  24: [], // Animationen im Hauptmenü bleiben nicht mehr stehen, auf Wunsch ohne Fenster
  23: [
    { skin: 'renasuperwoman', title: 'Zu gewinnen: Rena Superwoman Holo', text: 'Graf Misston hat die Musik gestohlen! Fünf Superkräfte malen Renas Comic Feld für Feld aus. Welche das sind, steht unter „Skins“.', free: ['Neuer Skin: Rena Superwoman Holo', 'Großstadtnacht, Heldenmusik und schimmerndes Cape. Auf diesem Handy schon freigeschaltet, zu finden unter „Skins“.'] },
    { skin: 'davideismeister', title: 'Zu gewinnen: David Eismeister Holo', text: '60 Meter Eis warten auf David. Jeder richtige Song macht einen Meter spiegelglatt, Hattrick und Sieg bringen mehr. Den Stand zeigt „Skins“.', free: ['Neuer Skin: David Eismeister Holo', 'Eishalle, Stadionorgel und schimmerndes Eis. Auf diesem Handy schon freigeschaltet, zu finden unter „Skins“.'] },
    ['shirt', 'Freischalten mit dem Finger', 'Ist alles geschafft, hebt Rena mit einem Wisch nach oben ab. Bei David wischst du die zugefrorene Scheibe frei.'],
    ['camera', 'Zwei neue Profilbilder', 'Rena Superwoman und David Eismeister gibt es als Profilbild, sobald der Skin dazu freigeschaltet ist.'],
  ],
  22: [
    { skin: 'davidstandard', title: 'Neuer Skin: David Standard', text: 'David am DJ-Pult in Petrol und Orange, mit Blitz, Zielflagge und E-Gitarre. Liegt ab sofort unter „Skins“ bereit.' },
    { skin: 'renastandard', title: 'Neuer Skin: Rena Standard', text: 'Rena am DJ-Pult in Kirschrot und Mint, mit Schallringen, tanzenden Noten und Big Band. Auch dieser Skin ist sofort dabei.' },
    ['shirt', 'Skins ruhig durchblättern', 'Mit den Pfeilen und beim Wischen bleibt die Seite jetzt stehen und rutscht nicht mehr nach unten.'],
    ['camera', 'Neue Profilbilder', 'David und Rena gibt es auch als Profilbild, egal welchen Skin du trägst.'],
  ],
  21: [], // berichtigte Jahre und bessere Titelsuche
  20: [], // Karnevalsjahre und geduldigere Prüfung, auf Wunsch ohne Fenster
  19: [], // nur neue Karnevalsjahre, auf Wunsch ohne Fenster
  18: [
    ['music', 'Karneval gründlich geprüft', 'Über 3.000 Karnevals- und Partysongs neu abgeglichen, von Bläck Fööss und Höhner bis Mickie Krause.'],
    ['check', 'Doppelt so viele feste Jahre', 'Über 20.000 Songs haben jetzt ein geprüftes Jahr. Deine Playlists übernehmen es von selbst.'],
    ['search', 'Versteht Kölsch', '„Mer sin eins“ oder „Mir sinn eins“? Beides klappt. Und Karnevals-Sampler verfälschen das Jahr nicht mehr.'],
  ],
  17: [
    { skin: 'evastandard', title: 'Neuer Skin: Eva Standard', text: 'Eva am DJ-Pult in Rosa und Blau, mit Klangwellen, schlagendem Herz und Kaugummi-Pop. Liegt ab sofort unter „Skins“ bereit.' },
    { skin: 'evataifun', title: 'Zu gewinnen: Eva & Taifun Holo', text: 'Gewinnt Taifuns Turnier: fünf Prüfungen von Klasse E bis zum Großen Preis, höchstens eine pro Partie. Den Weg dorthin zeigt „Skins“.', free: ['Neuer Skin: Eva & Taifun Holo', 'Kristalle, Hufgetrappel und Holo-Folie. Auf diesem Handy schon freigeschaltet, zu finden unter „Skins“.'] },
    ['bell', 'Keine Neuerung mehr verpassen', 'Hier steht ab jetzt alles, was seit deinem letzten Update dazugekommen ist. Zum Nachlesen: Einstellungen, „Was ist neu?“.'],
    ['refresh', 'Neue Zählung', 'Die Versionen heißen jetzt 1.17, 1.18 und so weiter. Die letzte war also 1.16.'],
  ],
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
const OLDEST = Math.min(...Object.keys(NEWS).map(Number)) - 1; // schon in Gebrauch, aber ohne Merker: noch aus der Zeit vor diesem Fenster
const last = () => { try { return Number(localStorage.getItem(KEY)) || (used ? OLDEST : VERSION); } catch { return VERSION; } };
const remember = () => { try { localStorage.setItem(KEY, VERSION); } catch { /* dann eben noch einmal */ } };

/** Alles, was seit Version from dazugekommen ist, das Neueste zuerst */
export const since = (from) => Object.keys(NEWS).map(Number).filter((v) => v > from && v <= VERSION).sort((a, b) => b - a);

/** Aufteilen auf Seiten: große Bilder einzeln, der Rest zu höchstens dritt und möglichst gleichmäßig */
export function pages(from) {
  return since(from).flatMap((v) => {
    const list = NEWS[v].filter(Array.isArray);
    const n = Math.ceil(list.length / 3);
    const cut = (i) => Math.ceil((i * list.length) / n);
    return [...NEWS[v].filter((x) => !Array.isArray(x)).map((x) => ({ v, ...x })), ...Array.from({ length: n }, (_, i) => ({ v, list: list.slice(cut(i), cut(i + 1)) }))];
  });
}

// ---------------------------------------------------------------- Fenster zum Durchwischen

const TOGETHER = 'Spielt ihr mit mehreren Handys, brauchen alle dieselbe Version. Einfach die Seite auf jedem Handy einmal neu laden.';
let book = [];     // Seiten, die gerade im Fenster sind
let at = 0;        // aufgeschlagene Seite
let goal = null;   // dorthin rollt es gerade nach einem Tipp auf „Weiter“
let since0 = 0;    // seit wann die letzte Seite zu sehen ist
let must = false;  // nach einem Update: erst bestätigen, dann geht es zu

function leaf({ list, skin, title, text, free }, i) {
  const end = i === book.length - 1 && h('p', { class: 'muted small', text: TOGETHER });
  if (list) return h('li', {}, h('ul', { class: 'news' }, ...list.map(([sign, head, body]) => h('li', {}, icon(sign), h('div', {}, h('b', { text: head }), h('small', { text: body }))))), end);
  const s = SKINS.find((x) => x.id === skin);
  const shut = isLocked(s);
  const [head, body] = !shut && free ? free : [title, text];
  return h('li', { class: 'big' },
    h('div', { class: `news-pic ${s.foil ? 'holo' : ''}`, style: `--scene:${s.scene}` }, h('img', { src: `${shut ? s.lock.shadow : s.pics.dj}?v=${VERSION}`, alt: '', draggable: 'false' }), shut && icon('lock')),
    h('b', { text: head }), h('p', { text: body }), end);
}

/** Überschrift, Punkte und Knopf zur aufgeschlagenen Seite */
function turn(i) {
  if (i === book.length - 1 && at !== i) since0 = performance.now();
  at = i;
  const { v } = book[i];
  $('#sheet-news-t').textContent = v === book[0].v ? `Neu in Version ${label(v)}` : `Neu seit Version ${label(v)}`;
  $('#newsPage').textContent = `Seite ${i + 1} von ${book.length}`;
  [...$('#newsDots').children].forEach((d, k) => d.classList.toggle('on', k === i));
  $('#newsNext').textContent = i < book.length - 1 ? 'Weiter' : 'Alles klar';
}

/** Neuigkeiten zeigen. from: alles ab der Version danach. hold: Nur der Knopf auf der letzten Seite schließt */
export function openNews(from = OLDEST, hold = false) {
  must = hold;
  book = pages(from);
  goal = null;
  since0 = 0;
  const box = $('#newsPages');
  box.replaceChildren(...book.map(leaf));
  $('#newsDots').replaceChildren(...(book.length > 1 ? book.map(() => h('i')) : []));
  $('#newsClose').hidden = hold;
  $('#sheet-news').toggleAttribute('data-hold', hold);
  at = 0;
  turn(0);
  openSheet('sheet-news');
  box.scrollLeft = 0;
}

function next() {
  const box = $('#newsPages');
  if (at < book.length - 1) {
    goal = at + 1;
    turn(goal);
    box.children[goal].scrollTop = 0;
    box.scrollTo({ left: goal * box.clientWidth, behavior: calm() ? 'auto' : 'smooth' });
    return;
  }
  if (performance.now() - since0 < 450) return; // ein Doppeltipp auf „Weiter“ soll die letzte Seite nicht gleich zuklappen
  must = false;
  remember();
  $('#sheet-news').close();
}

/** Erster Start nach einem Update: alles Verpasste zeigen. Liefert true, wenn das Fenster aufgegangen ist. */
export function newsDue() {
  const from = last();
  if (from >= VERSION || !pages(from).length) { remember(); return false; } // nichts verpasst oder nur stille Versionen
  if (sheetOpen()) return false;
  openNews(from, true);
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
    $('#updateText').textContent = `Version ${label(v)} ist da`;
    $('#btnUpdate').hidden = false;
  } catch { /* ohne Internet eben später */ }
}
export function menuNews() { lookForUpdate(); }
// Auf dem Handy bleibt die App oft tagelang offen: auch nachsehen, wenn sie aus dem Hintergrund zurückkommt
document.addEventListener('visibilitychange', () => { if (document.body.dataset.screen === 'menu') lookForUpdate(); });

/** after: läuft, wenn das Fenster nach dem Update bestätigt ist */
export function initNews(after) {
  if (!used && last() === VERSION) remember(); // ganz neu hier: nichts verpasst
  document.querySelectorAll('[data-version]').forEach((x) => { x.textContent = `Version ${label(VERSION)}`; });
  $('#btnNews').addEventListener('click', () => openNews());
  $('#btnUpdate').addEventListener('click', async () => {
    $('#btnUpdate').disabled = true;
    // Erst die frische Seite in den Zwischenspeicher holen, sonst lädt Safari womöglich die alte noch einmal
    await fetch(location.href, { cache: 'reload' }).catch(() => { /* dann eben direkt neu laden */ });
    location.reload();
  });
  const box = $('#newsPages');
  $('#newsNext').addEventListener('click', next);
  box.addEventListener('scroll', () => {
    const i = Math.max(0, Math.min(book.length - 1, Math.round(box.scrollLeft / (box.clientWidth || 1))));
    if (goal !== null && i !== goal) return; // rollt noch
    goal = null;
    if (i !== at) turn(i);
  }, { passive: true });
  for (const type of ['touchstart', 'wheel', 'pointerdown']) box.addEventListener(type, () => { goal = null; }, { passive: true });
  new ResizeObserver(() => { if (book.length && box.clientWidth) box.scrollLeft = at * box.clientWidth; }).observe(box); // Handy gedreht
  const d = $('#sheet-news');
  d.addEventListener('cancel', (e) => { if (must) e.preventDefault(); }); // Esc-Taste oder Zurück-Geste
  onClosed(d, () => {
    // Manche Browser schließen beim zweiten Zurück trotzdem. Dann gilt es nicht als gelesen und kommt beim nächsten Start wieder
    const update = d.hasAttribute('data-hold');
    d.removeAttribute('data-hold');
    if (update) after();
  });
}
