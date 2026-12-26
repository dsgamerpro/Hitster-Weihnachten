// Jahresliste: Songs, deren Erscheinungsjahr schon vorab geprüft ist (data/jahre.txt).
//
// Aufgenommen ist nur, was zwei unabhängige Datenbanken aufs Jahr genau gleich angeben oder was einzeln entschieden wurde
// (werkzeug/jahresliste/entschieden.txt). Damit steht das Jahr für viele Songs sofort fest, ohne Nachschlagen und auch dann,
// wenn eine Quelle gerade nicht antwortet. Die Liste sagt nur etwas über Jahre. Welche Songs gespielt werden, bestimmt
// allein die Playlist.
import { baseTitle, bareArtist, isOtherVersion, mainArtist, norm } from './years.js?v=17';

const FILE = 'data/jahre.txt?v=17';
const HINTS = 'data/hinweise.txt?v=17'; // dasselbe Format: Jahre aus nur einer Datenbank (zählen als eine Stimme von mehreren) und ab wann es den Interpreten gibt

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
/** Geprüftes Jahr oder null */
export const bookYear = (key) => (list.book && list.book.get(key)) || null;
/** Was die Hinweise über einen Song wissen: { y: Jahr, from: ab wann es den Interpreten gibt }. Lädt sie erst, wenn wirklich etwas nachzuschlagen ist. */
export async function hintYear(song) {
  await hints.load();
  const key = fullKey(song);
  const get = (k) => (hints.book && hints.book.get(k)) || null;
  return { y: get(key), from: get(key.slice(0, key.indexOf('|') + 1)) };
}
