// Sicherung: Beim Spiel mit mehreren Handys hält jedes Handy eine Kopie der ganzen Partie. Fällt der Gastgeber aus,
// macht ein anderes Handy genau dort weiter.
//
// Die Kopie besteht aus zwei Teilen: den Songs (groß, ändern sich nicht, kommen einmal in Stücken) und dem Spielstand
// (klein, kommt nach jedem Schritt). Angezeigt wird davon nichts, sonst wäre der laufende Song verraten.
import { makeDeck } from './game.js?v=17';

const PIECE = 12_000; // Zeichen je Stück

/** Songs einer Partie als Text, in Stücken. */
export function songPieces(g) {
  const all = JSON.stringify({ gid: g.gid, used: g.used, songs: Object.entries(g.songs).map(([id, s]) => [id, s.t, s.a, s.y, s.c, s.d, ...(s.u ? [1] : [])]) });
  return Array.from({ length: Math.ceil(all.length / PIECE) }, (_, i) => all.slice(i * PIECE, (i + 1) * PIECE));
}

/** Alles außer den Songs. Unterwegs berichtigte Jahre stehen in fix. face: macht aus einem Bild den kurzen Schlüssel */
export function gameRest(g, face = (f) => f) {
  const { songs, used, deck, ...rest } = g; // der Stapel ergibt sich aus dem, was schon gezogen ist
  return { ...rest, players: g.players.map((p) => ({ ...p, face: face(p.face) })) };
}

/** Partie wieder zusammensetzen. text: alle Stücke hintereinander. Liefert null, wenn etwas nicht passt. */
export function rebuild(text, rest, rng = Math.random) {
  let box;
  try { box = JSON.parse(text); } catch { return null; }
  if (!box || !rest || box.gid !== rest.gid || !Array.isArray(rest.players)) return null;
  const g = JSON.parse(JSON.stringify(rest));
  g.songs = Object.fromEntries(box.songs.map(([id, t, a, y, c, d, u]) => [id, { t, a, y: (g.fix && g.fix[id]) || y, c, d, ...(u ? { u } : {}) }]));
  g.used = box.used;
  const gone = new Set([...g.used, ...g.drawn, ...g.pile.map((c) => c.id)]);
  g.deck = makeDeck(Object.entries(g.songs).map(([id, s]) => ({ id, u: s.u })).filter((s) => !gone.has(s.id)), rng);
  const known = (id) => !!g.songs[id];
  const whole = g.pile.every((c) => known(c.id)) && g.players.every((p) => p.cards.every((c) => known(c.id))) && (!g.current || known(g.current.id)) && !!g.players[g.turn];
  return whole ? g : null;
}

/** Wer übernimmt, wenn der Gastgeber ausfällt? Zuerst Handys mit Spotify, denn dort muss die Musik laufen. Sonst in der Reihenfolge der Liste. */
export const heirs = (people, not = '') => people.filter((p) => p.kind === 'guest' && !p.off && p.id !== not).sort((a, b) => (b.sp ? 1 : 0) - (a.sp ? 1 : 0));
