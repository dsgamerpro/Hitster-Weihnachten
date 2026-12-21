// Spiellogik von Merry Hits, ganz ohne Oberfläche.
//
// Eine Partie ist ein einfaches Objekt, das sich als JSON speichern lässt. Ablauf eines Zugs:
//   handoff (Handy weitergeben) → pile (Karte aussuchen) → listen (Song hören)
//   → place (einsortieren) → result (Auflösung) → nächster Zug … → end

export const LIMITS = {
  goalMin: 2, goalMax: 50,
  timeMin: 10, timeMax: 300,
  playersMin: 1, playersMax: 10,
};
export const PILE_SIZE = 16;   // so viele Karten liegen gleichzeitig auf dem Haufen
export const CARD_DESIGNS = 6; // verschiedene Geschenkpapiere

const PLAYER_COLORS = ['#b5152b', '#14573a', '#c98a00', '#2b6c99', '#8a3f8f', '#d2602a', '#3f7f7a', '#6b4b2a', '#c23b78', '#4a4f9c'];

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** Fairer Zufall: jede Reihenfolge ist gleich wahrscheinlich. */
export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------- Partie anlegen

/** So viele Songs braucht eine Partie mindestens: pro Person eine Startkarte und ein Zug. */
export function minSongs(playerCount) { return playerCount * 2; }

/** Mit so vielen Songs erreicht sicher jemand das Ziel, auch wenn die Hälfte danebengeht. */
export function comfortableSongs(playerCount, goal) { return playerCount + playerCount * (goal - 1) * 2; }

/**
 * Neue Partie.
 * songs: [{ id, t: Titel, a: Interpret, y: Jahr, c: Cover, d: Länge in ms }]
 * used: IDs, die nicht mehr vorkommen sollen (Karten aus vorherigen Runden)
 */
export function createGame({ players, songs, goal, timeLimit = 0, playlist = {}, used = [], rng = Math.random }) {
  if (!players.length) throw new Error('Es fehlen Mitspieler.');
  const usedSet = new Set(used);
  const free = songs.filter((s) => s && s.id && Number.isInteger(s.y) && !usedSet.has(s.id));
  if (free.length < minSongs(players.length)) throw new Error('Zu wenige Songs für diese Runde.');

  const deck = shuffle(free.map((s) => s.id), rng);
  const g = {
    v: 1,
    playlist: { id: playlist.id || '', name: playlist.name || '' },
    goal: clamp(Math.round(goal), LIMITS.goalMin, LIMITS.goalMax),
    timeLimit: timeLimit ? clamp(Math.round(timeLimit), LIMITS.timeMin, LIMITS.timeMax) : 0,
    songs: Object.fromEntries(free.map((s) => [s.id, { t: s.t, a: s.a, y: s.y, c: s.c || '', d: s.d || 0 }])),
    players: players.map((p, i) => ({
      name: String((p && p.name) || '').trim() || `Spieler ${i + 1}`,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      cards: [],
    })),
    used: [...usedSet],
    drawn: [],
    deck,
    pile: [],
    turn: 0,
    round: 1,
    phase: 'handoff',
    current: null,
    last: null,
    log: [],
    end: null,
  };
  for (const p of g.players) {
    const id = g.deck.pop();
    g.drawn.push(id);
    p.cards.push({ id, y: g.songs[id].y });
  }
  fillPile(g, rng);
  return g;
}

/** Neue Karten rutschen unten in den Haufen nach, die oberen bleiben liegen, wie sie sind. */
export function fillPile(g, rng = Math.random) {
  const fresh = [];
  while (g.pile.length + fresh.length < PILE_SIZE && g.deck.length) {
    fresh.push({
      id: g.deck.pop(),
      x: round3((rng() + rng() - 1) * 0.8), // −1 … 1, zur Mitte hin dichter
      y: round3((rng() + rng() - 1) * 0.8),
      r: Math.round((rng() - 0.5) * 56),
      d: Math.floor(rng() * CARD_DESIGNS),
    });
  }
  g.pile.unshift(...fresh);
}
const round3 = (n) => Math.round(n * 1000) / 1000;

export const activePlayer = (g) => g.players[g.turn];
export const cardsLeft = (g) => g.pile.length + g.deck.length;

// ---------------------------------------------------------------- Zug

export function openPile(g) {
  if (g.phase !== 'handoff') return false;
  g.phase = 'pile';
  return true;
}

/** Karte auf dem Haufen verschieben. Sie liegt danach obenauf. */
export function moveCard(g, id, x, y) {
  const i = g.pile.findIndex((c) => c.id === id);
  if (i < 0) return false;
  const [card] = g.pile.splice(i, 1);
  card.x = round3(clamp(x, -1, 1));
  card.y = round3(clamp(y, -1, 1));
  g.pile.push(card);
  return true;
}

/** Karte auswählen. pickMs: wie lange gesucht wurde, moved: wie viele Karten weggelegt wurden. */
export function pickCard(g, id, { pickMs = 0, moved = 0 } = {}, rng = Math.random) {
  if (g.phase !== 'pile') return false;
  const i = g.pile.findIndex((c) => c.id === id);
  if (i < 0) return false;
  const [card] = g.pile.splice(i, 1);
  g.drawn.push(id);
  g.current = { id, d: card.d, pickMs: Math.round(pickMs), moved, thinkMs: 0, started: false, slot: null };
  g.phase = 'listen';
  fillPile(g, rng);
  return true;
}

/** Der Song lässt sich nicht abspielen: Karte kommt raus, die Person sucht sich eine neue aus. */
export function discardBroken(g) {
  if (g.phase !== 'listen' && g.phase !== 'place') return false;
  g.current = null;
  if (!cardsLeft(g)) { finish(g, 'empty'); return true; }
  g.phase = 'pile';
  return true;
}

/** Passt ein Jahr an diese Stelle? Gleiches Jahr zählt davor und danach als richtig. */
export function fits(cards, slot, year) {
  const left = cards[slot - 1];
  const right = cards[slot];
  return (!left || left.y <= year) && (!right || year <= right.y);
}

/** Erste richtige Stelle für ein Jahr. */
export function rightSlot(cards, year) {
  let i = 0;
  while (i < cards.length && cards[i].y < year) i++;
  return i;
}

/** Um wie viele Jahre liegt das Jahr neben der gewählten Lücke? */
export function missBy(cards, slot, year) {
  const left = cards[slot - 1];
  const right = cards[slot];
  if (left && year < left.y) return left.y - year;
  if (right && year > right.y) return year - right.y;
  return 0;
}

/**
 * Zug auflösen.
 * kind: 'place' (einsortiert), 'pass' (weiß ich nicht) oder 'timeout' (Zeit abgelaufen).
 * Läuft die Zeit ab und die Karte liegt schon in einer Lücke, zählt sie dort.
 */
export function resolveTurn(g, kind, { slot = null, thinkMs = 0 } = {}) {
  if (g.phase !== 'listen' && g.phase !== 'place') return null;
  const p = activePlayer(g);
  const { id, pickMs, moved } = g.current;
  const year = g.songs[id].y;
  const placed = kind !== 'pass' && Number.isInteger(slot) && slot >= 0 && slot <= p.cards.length;
  const ok = placed && fits(p.cards, slot, year);
  const result = {
    p: g.turn,
    id,
    y: year,
    kind: placed ? 'place' : kind === 'timeout' ? 'timeout' : 'pass',
    late: kind === 'timeout',
    ok,
    slot: placed ? slot : null,
    right: rightSlot(p.cards, year),
    miss: placed && !ok ? missBy(p.cards, slot, year) : 0,
    pickMs,
    moved,
    thinkMs: Math.round(thinkMs),
  };
  if (ok) p.cards.splice(slot, 0, { id, y: year });
  g.log.push(result);
  g.last = result;
  g.phase = 'result';
  return result;
}

/** Nach der Auflösung: nächste Person oder Spielende. */
export function nextTurn(g) {
  if (g.phase !== 'result') return false;
  g.current = null;
  if (activePlayer(g).cards.length >= g.goal) { finish(g, 'goal'); return true; }
  if (!cardsLeft(g)) { finish(g, 'empty'); return true; }
  g.turn = (g.turn + 1) % g.players.length;
  if (g.turn === 0) g.round += 1;
  g.phase = 'handoff';
  return true;
}

function finish(g, reason) {
  g.phase = 'end';
  g.end = { reason };
}

// ---------------------------------------------------------------- Neustart

/** Gleiche Runde nochmal: alle Karten sind wieder dabei. */
export function restartSame(g, songs, rng = Math.random) {
  return createGame({ players: g.players, songs, goal: g.goal, timeLimit: g.timeLimit, playlist: g.playlist, used: [], rng });
}

/** Weiter in derselben Playlist, aber ohne alle Karten, die schon gezogen wurden. */
export function restartFresh(g, songs, rng = Math.random) {
  return createGame({ players: g.players, songs, goal: g.goal, timeLimit: g.timeLimit, playlist: g.playlist, used: spentIds(g), rng });
}

export const spentIds = (g) => [...new Set([...g.used, ...g.drawn])];

export function freshSongCount(g, songs) {
  const spent = new Set(spentIds(g));
  return songs.filter((s) => !spent.has(s.id)).length;
}

// ---------------------------------------------------------------- Auswertung

/** Rangliste: meiste Karten zuerst, bei Gleichstand geteilter Platz. */
export function ranking(g) {
  const rows = g.players.map((p, i) => {
    const turns = g.log.filter((l) => l.p === i);
    const hits = turns.filter((l) => l.ok).length;
    const think = turns.reduce((s, l) => s + l.thinkMs, 0);
    return {
      i, name: p.name, color: p.color, cards: p.cards.length, turns: turns.length, hits,
      rate: turns.length ? hits / turns.length : 0,
      avgMs: turns.length ? think / turns.length : 0,
    };
  });
  rows.sort((a, b) => b.cards - a.cards || a.i - b.i);
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].cards === r.cards ? rows[i - 1].rank : i + 1; });
  return rows;
}

const pickMin = (list, key) => list.reduce((best, x) => (best === null || x[key] < best[key] ? x : best), null);
const pickMax = (list, key) => list.reduce((best, x) => (best === null || x[key] > best[key] ? x : best), null);

/** Längste Serie richtiger Karten je Person. */
function streaks(g) {
  return g.players.map((_, p) => {
    let best = 0;
    let run = 0;
    for (const l of g.log) {
      if (l.p !== p) continue;
      run = l.ok ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return { p, n: best };
  });
}

/**
 * Lustige Auszeichnungen. Es kommen nur die vor, für die es in der Partie Daten gibt.
 * Ergebnis: [{ key, icon, title, p, text }]
 */
export function awards(g) {
  const out = [];
  const add = (key, icon, title, p, text) => out.push({ key, icon, title, p, text });
  const log = g.log;
  const placed = log.filter((l) => l.kind === 'place');
  const song = (l) => `„${g.songs[l.id].t}“`;

  const fastPick = pickMin(log, 'pickMs');
  const slowPick = pickMax(log, 'pickMs');
  if (fastPick) add('fastPick', '🧤', 'Blind zugegriffen', fastPick.p, `Schnellste Auswahl: ${dur(fastPick.pickMs)}. Hauptsache, es ist ein Geschenk.`);
  if (slowPick && slowPick !== fastPick) add('slowPick', '🎁', 'Geschenke-Schüttler', slowPick.p, `Langsamste Auswahl: ${dur(slowPick.pickMs)}. Jedes Päckchen wollte erst befühlt werden.`);

  const fast = pickMin(placed, 'thinkMs');
  const slow = pickMax(placed, 'thinkMs');
  if (fast) add('fast', '🦌', 'Rentier mit Raketenantrieb', fast.p, `In ${dur(fast.thinkMs)} einsortiert: ${song(fast)}${fast.ok ? '. Und auch noch richtig!' : '. Leider falsch, aber schnell!'}`);
  if (slow && slow !== fast) add('slow', '🐌', 'Weihnachtsschnecke', slow.p, `${dur(slow.thinkMs)} überlegt bei ${song(slow)}. Der Braten war schneller fertig.`);

  const rank = ranking(g).filter((r) => r.turns > 0);
  const ear = rank.slice().sort((a, b) => b.rate - a.rate || b.hits - a.hits)[0];
  if (ear && ear.hits) add('ear', '👂', 'Das goldene Ohr', ear.i, `${ear.hits} von ${ear.turns} richtig. Hat heimlich als Radio gearbeitet.`);

  const streak = pickMax(streaks(g), 'n');
  if (streak && streak.n >= 2) add('streak', '🔥', 'Heißer als der Glühwein', streak.p, `${streak.n} richtige Karten in Folge.`);

  const wrong = placed.filter((l) => !l.ok);
  const far = pickMax(wrong, 'miss');
  const near = pickMin(wrong, 'miss');
  if (far && far.miss >= 5) add('far', '🕰️', 'Zeitreise-Unfall', far.p, `${far.miss} Jahre daneben bei ${song(far)}. Falsch abgebogen, irgendwo hinter ${far.y}.`);
  if (near && near !== far && near.miss <= 3) add('near', '🎯', 'Knapp am Kamin vorbei', near.p, `Nur ${near.miss === 1 ? 'ein Jahr' : near.miss + ' Jahre'} daneben bei ${song(near)}.`);

  const count = (fn) => pickMax(g.players.map((_, p) => ({ p, n: log.filter((l) => l.p === p).reduce((s, l) => s + fn(l), 0) })), 'n');
  const pass = count((l) => (l.kind === 'pass' ? 1 : 0));
  if (pass && pass.n) add('pass', '🤷', 'Ehrlich währt am längsten', pass.p, `${times(pass.n)} „Weiß ich nicht“. Wenigstens nicht geschummelt.`);
  const late = count((l) => (l.late ? 1 : 0));
  if (late && late.n) add('late', '⏳', 'Kommt auch zur Bescherung zu spät', late.p, `${times(late.n)} ist die Zeit abgelaufen.`);
  const digger = count((l) => l.moved);
  if (digger && digger.n >= 3) add('digger', '🐭', 'Der Wühlmaus-Preis', digger.p, `${digger.n} Karten zur Seite gelegt, bis die richtige dabei war.`);
  return out;
}

const times = (n) => (n === 1 ? 'Einmal' : `${n}-mal`);

/** Millisekunden lesbar: „0,8 Sekunden“, „12 Sekunden“, „1:05 Minuten“. */
export function dur(ms) {
  const s = ms / 1000;
  if (s < 9.95) { const t = s.toFixed(1); return t === '1.0' ? '1 Sekunde' : `${t.replace('.', ',').replace(',0', '')} Sekunden`; }
  const r = Math.round(s);
  if (r < 60) return `${r} Sekunden`;
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')} Minuten`;
}
