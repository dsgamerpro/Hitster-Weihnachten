// Jahresliste: Songs, deren Erscheinungsjahr schon vorab geprüft ist (data/jahre.txt).
//
// Aufgenommen ist nur, was zwei unabhängige Quellen aufs Jahr genau gleich angeben oder was einzeln entschieden wurde
// (werkzeug/jahresliste). Damit steht das Jahr für viele Songs sofort fest, ohne Nachschlagen und auch dann,
// wenn eine Quelle gerade nicht antwortet. Die Liste sagt nur etwas über Jahre. Welche Songs gespielt werden, bestimmt
// allein die Playlist.
import { baseTitle, bareArtist, isOtherVersion, mainArtist, norm, yearInTitle } from './years.js?v=23';

const FILE = 'data/jahre.txt?v=23';
const HINTS = 'data/hinweise.txt?v=23'; // dasselbe Format: Jahre aus nur einer Datenbank (zählen als eine Stimme von mehreren) und ab wann es den Interpreten gibt

/** Kennung eines Songs, unabhängig von der Spotify-Nummer: „interpret|titel“. Titel nur aus Zeichen („?“) bleiben, wie sie sind */
export const songKey = ({ t, a }) => `${bareArtist(mainArtist(a))}|${norm(baseTitle(t)) || norm(t) || String(t).trim()}`;
/** Dasselbe für Fassungen mit eigenem Jahr (Live, Remix): Hier zählt der ganze Titel */
export const fullKey = (s) => (isOtherVersion(s.t) ? `${bareArtist(mainArtist(s.a))}|${norm(s.t)}` : songKey(s));

/** Inhalt der Datei → Map. Eine Zeile je Interpret: interpret TAB titel=1984 TAB titel=1985 … („interpret~1960“: Vorher gibt es keine Songs von ihm) */
export function parseBook(text) {
  const book = new Map();
  for (const line of String(text).split('\n')) {
    if (!line || line[0] === '#') continue;
    const [who, ...songs] = line.split('\t');
    const [artist, from] = who.split('~');
    if (from) book.set(`${artist}|`, Number(from));
    for (const s of songs) {
      const cut = s.lastIndexOf('=');
      const y = Number(s.slice(cut + 1));
      if (cut > 0 && y >= 1900) book.set(`${artist}|${s.slice(0, cut)}`, y);
    }
  }
  return book;
}

/** Datei einmal laden. Klappt das nicht, geht es ohne sie weiter und wird beim nächsten Mal wieder versucht. */
function loader(file) {
  let loading = null;
  const box = { book: null, load() {
    if (box.book) return Promise.resolve(true);
    if (!loading) {
      loading = fetch(file).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))))
        .then((text) => { box.book = parseBook(text); return true; }, () => false).finally(() => { loading = null; });
    }
    return loading;
  } };
  return box;
}
const list = loader(FILE);
const hints = loader(HINTS);
export const loadBook = () => list.load();

// Kölsch und andere Mundart schreibt jeder anders: „Mer sin eins“ und „Mir sinn eins“, „d'r Dom“ und „der Dom“. Steht ein Titel
// nicht genau so in der Liste, zählt derselbe Interpret mit gleich klingendem Titel. Passen zwei Songs mit verschiedenen Jahren, keiner.
const SOUNDS = [
  [/\b(mir|mer|mr|m r)\b/g, 'mer'], [/\b(der|dr|d r|de|die|da)\b/g, 'de'], [/\b(den|dem|em|im|in|en|ein|eine|ene|ne|n|e|a|et|es|dat|das)\b/g, ''],
  [/\b(und|un|and)\b/g, 'un'], [/\b(ist|is|ess)\b/g, ''], [/\bsinn?d?\b/g, 'sin'], [/\b(ben|bin)\b/g, 'bin'], [/\b(nach|noh|no)\b/g, 'no'], [/\b(von|vun|vum|vom)\b/g, 'vun'],
  [/\b(aus|us)\b/g, 'us'], [/\b(zum|zom|zo|zu|ze)\b/g, 'zo'], [/\b(mit|met)\b/g, 'met'], [/\b(nicht|nit|net)\b/g, 'nit'], [/ck|gg/g, 'k'], [/ph/g, 'f'], [/dt/g, 't'], [/ie/g, 'i'], [/y/g, 'i'], [/ /g, ''], [/(.)\1+/g, '$1'],
];
export const sound = (title) => SOUNDS.reduce((t, [from, to]) => t.replace(from, to), title);
let alike = null; // Interpret -> Map(Klang -> Jahr), 0: mehrdeutig
const heard = new Map(); // schon nachgesehen: Kennung -> Jahr oder null
export function soundIndex(book) {
  const index = new Map();
  for (const [key, y] of book) {
    const cut = key.indexOf('|');
    const s = sound(key.slice(cut + 1));
    if (s.length < 6) continue;
    const who = key.slice(0, cut);
    if (!index.has(who)) index.set(who, new Map());
    const songs = index.get(who);
    songs.set(s, songs.has(s) && songs.get(s) !== y ? 0 : y);
  }
  return index;
}
/** Geprüftes Jahr oder null */
export function bookYear(key) {
  if (!list.book) return null;
  const y = list.book.get(key);
  if (y) return y;
  if (!heard.has(key)) {
    alike = alike || soundIndex(list.book);
    const cut = key.indexOf('|');
    const songs = alike.get(key.slice(0, cut));
    heard.set(key, (songs && songs.get(sound(key.slice(cut + 1)))) || null);
  }
  return heard.get(key);
}
/** Dasselbe für einen Song. „Song - 1984 Version“ ist keine Neuaufnahme, wenn der Song von 1984 ist */
export function bookYearOf(song, key = fullKey(song)) {
  const y = bookYear(key);
  if (y) return y;
  const named = yearInTitle(song.t);
  return named && bookYear(songKey(song)) === named ? named : null;
}
/** Was die Hinweise über einen Song wissen: { y: Jahr, from: ab wann es den Interpreten gibt }. Lädt sie erst, wenn wirklich etwas nachzuschlagen ist. */
export async function hintYear(song) {
  await hints.load();
  const key = fullKey(song);
  const get = (k) => (hints.book && hints.book.get(k)) || null;
  return { y: get(key), from: get(key.slice(0, key.indexOf('|') + 1)) };
}
