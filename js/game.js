// Spiellogik, ganz ohne Oberfläche.
//
// Eine Partie ist ein einfaches Objekt, das sich als JSON speichern lässt. Ablauf eines Zugs:
//   handoff (Handy weitergeben) → pile (Karte aussuchen) → listen (Song hören)
//   → place (einsortieren) → result (Auflösung) → nächster Zug … → end
//
// Zwei Spielarten (mode):
//   turns     reihum: Wer dran ist, sucht aus und sortiert ein.
//   together  alle gleichzeitig: Eine Person sucht aus, dann sortieren alle denselben Song in ihre eigene
//             Zeitleiste ein. Geht nur, wenn jeder ein eigenes Handy hat.

export const LIMITS = {
  goalMin: 2, goalMax: 50,
  timeMin: 10, timeMax: 300,
  playersMin: 1, playersMax: 10,
};
export const PILE_SIZE = 16;   // so viele Karten liegen gleichzeitig auf dem Haufen
export const CARD_DESIGNS = 6; // verschiedene Muster der verpackten Karten

const PLAYER_COLORS = ['#b5152b', '#14573a', '#c98a00', '#2b6c99', '#8a3f8f', '#d2602a', '#3f7f7a', '#6b4b2a', '#c23b78', '#4a4f9c'];

export const playerColor = (i) => PLAYER_COLORS[i % PLAYER_COLORS.length];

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

/** Gemischter Stapel. Gezogen wird hinten: Songs mit unsicherem Jahr (u) liegen vorn und kommen nur dran, wenn die anderen nicht reichen. */
export function makeDeck(songs, rng = Math.random) {
  const part = (u) => shuffle(songs.filter((s) => !!s.u === u).map((s) => s.id), rng);
  return [...part(true), ...part(false)];
}

/** So viele Songs braucht eine Partie mindestens: pro Person eine Startkarte und ein Zug. */
export function minSongs(playerCount) { return playerCount * 2; }

/** Mit so vielen Songs erreicht sicher jemand das Ziel, auch wenn die Hälfte danebengeht. */
export function comfortableSongs(playerCount, goal, mode = 'turns') { return playerCount + (mode === 'together' ? 1 : playerCount) * (goal - 1) * 2; }

/**
 * Neue Partie.
 * songs: [{ id, t: Titel, a: Interpret, y: Jahr, c: Cover, d: Länge in ms, u: Jahr unsicher }]
 * players: [{ name, face: Profilbild, dev: Handy, pid: Person (nur beim Spiel mit mehreren Handys) }]
 * used: IDs, die nicht mehr vorkommen sollen (Karten aus vorherigen Runden)
 */
export function createGame({ players, songs, goal, timeLimit = 0, playlist = {}, used = [], mode = 'turns', rng = Math.random }) {
  if (!players.length) throw new Error('Es fehlen Mitspieler.');
  const usedSet = new Set(used);
  const free = songs.filter((s) => s && s.id && Number.isInteger(s.y) && !usedSet.has(s.id));
  if (free.length < minSongs(players.length)) throw new Error('Zu wenige Songs für diese Runde.');

  const deck = makeDeck(free, rng);
  const g = {
    v: 1,
    mode: mode === 'together' ? 'together' : 'turns',
    playlist: { id: playlist.id || '', name: playlist.name || '' },
    goal: clamp(Math.round(goal), LIMITS.goalMin, LIMITS.goalMax),
    timeLimit: timeLimit ? clamp(Math.round(timeLimit), LIMITS.timeMin, LIMITS.timeMax) : 0,
    songs: Object.fromEntries(free.map((s) => [s.id, { t: s.t, a: s.a, y: s.y, c: s.c || '', d: s.d || 0, ...(s.u ? { u: 1 } : {}) }])),
    players: players.map((p, i) => ({
      name: String((p && p.name) || '').trim() || `Spieler ${i + 1}`,
      color: playerColor(i),
      face: (p && p.face) || '',
      ...(p && p.dev ? { dev: p.dev, pid: p.pid || p.dev } : {}),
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
  g.current = { id, d: card.d, pickMs: Math.round(pickMs), moved, thinkMs: 0, started: false, slot: null, ...(g.mode === 'together' ? { answers: {} } : {}) };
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

/** War die Stelle richtig? Alles, was vom Jahr abhängt. cards: Zeitleiste ohne die neue Karte, slot: null heißt nicht einsortiert */
function judge(cards, slot, year) {
  const placed = slot !== null;
  const ok = placed && fits(cards, slot, year);
  return {
    y: year,
    ok,
    right: rightSlot(cards, year),
    miss: placed && !ok ? missBy(cards, slot, year) : 0,
    gap: placed && slot > 0 && slot < cards.length ? cards[slot].y - cards[slot - 1].y : null, // so weit war die Lücke, in Jahren
    near: ok ? Math.min(...[cards[slot - 1], cards[slot]].filter(Boolean).map((c) => Math.abs(c.y - year))) : null, // so dicht liegt die nächste Karte daneben
  };
}

/** Eine Antwort bewerten: Ergebnis festhalten, richtige Karte zur Zeitleiste legen. */
function score(g, i, kind, { slot = null, thinkMs = 0 }) {
  const p = g.players[i];
  const { id, pickMs, moved } = g.current;
  const year = g.songs[id].y;
  const placed = kind !== 'pass' && Number.isInteger(slot) && slot >= 0 && slot <= p.cards.length;
  const picked = i === g.turn;
  const result = {
    p: i,
    id,
    kind: placed ? 'place' : kind === 'timeout' ? 'timeout' : 'pass',
    late: kind === 'timeout',
    slot: placed ? slot : null,
    ...judge(p.cards, placed ? slot : null, year),
    pickMs: picked ? pickMs : null,
    moved: picked ? moved : 0,
    thinkMs: Math.round(thinkMs),
  };
  if (result.ok) p.cards.splice(slot, 0, { id, y: year });
  g.log.push(result);
  return result;
}

/**
 * Das Jahr des gerade aufgelösten Songs war falsch: Der Zug zählt so, als hätte von Anfang an das richtige dagestanden.
 * Liefert false, wenn sich nichts ändert.
 */
export function correctYear(g, year) {
  if (g.phase !== 'result' || !Number.isInteger(year)) return false;
  const { id } = g.last;
  if (g.songs[id].y === year) return false;
  g.songs[id].y = year;
  g.fix = { ...g.fix, [id]: year };
  // Neue Objekte statt die alten zu ändern: Wer den Stand von eben noch hat, muss den Unterschied sehen können
  const results = [];
  g.log = g.log.map((l) => {
    if (l.id !== id) return l; // jeder Song kommt in einer Partie nur einmal dran
    const p = g.players[l.p];
    p.cards = p.cards.filter((c) => c.id !== id);
    const r = { ...l, ...judge(p.cards, l.slot, year) };
    if (r.ok) p.cards.splice(r.slot, 0, { id, y: year });
    results.push(r);
    return r;
  });
  g.last = { ...(g.last.results ? { ...g.last, y: year, results } : results[results.length - 1]), fixed: true };
  return true;
}

/**
 * Zug auflösen.
 * kind: 'place' (einsortiert), 'pass' (weiß ich nicht) oder 'timeout' (Zeit abgelaufen).
 * Läuft die Zeit ab und die Karte liegt schon in einer Lücke, zählt sie dort.
 */
export function resolveTurn(g, kind, { slot = null, thinkMs = 0 } = {}) {
  if (g.phase !== 'listen' && g.phase !== 'place') return null;
  g.last = score(g, g.turn, kind, { slot, thinkMs });
  g.phase = 'result';
  return g.last;
}

/** Alle gleichzeitig: Eine Person legt sich fest. Ändern geht danach nicht mehr. */
export function lockAnswer(g, i, kind, { slot = null, thinkMs = 0 } = {}) {
  if (g.mode !== 'together' || g.phase !== 'listen' || !g.players[i] || g.current.answers[i]) return false;
  g.current.answers[i] = { kind, slot, thinkMs };
  return true;
}
export const waitingFor = (g) => (g.mode === 'together' && g.phase === 'listen' ? g.players.map((_, i) => i).filter((i) => !g.current.answers[i]) : []);

/**
 * Alle gleichzeitig: Runde auflösen. Wer noch nichts abgegeben hat, bekommt rest ('timeout' oder 'pass')
 * und bei Zeitablauf die Lücke, in der seine Karte gerade liegt (slots[i]).
 */
export function resolveRound(g, { rest = 'pass', slots = {}, thinkMs = 0 } = {}) {
  if (g.mode !== 'together' || g.phase !== 'listen') return null;
  const { id, answers } = g.current;
  const results = g.players.map((_, i) => {
    const a = answers[i] || { kind: rest, slot: rest === 'timeout' ? slots[i] ?? null : null, thinkMs };
    return score(g, i, a.kind, a);
  });
  g.last = { id, y: g.songs[id].y, results };
  g.phase = 'result';
  return g.last;
}

/** Nach der Auflösung: nächste Person oder Spielende. */
export function nextTurn(g) {
  if (g.phase !== 'result') return false;
  g.current = null;
  const reached = g.mode === 'together' ? g.players.some((p) => p.cards.length >= g.goal) : activePlayer(g).cards.length >= g.goal;
  if (reached) { finish(g, 'goal'); return true; }
  if (!cardsLeft(g)) { finish(g, 'empty'); return true; }
  passOn(g);
  return true;
}

/** Wer dran ist, ist gerade nicht da: die nächste Person sucht aus. */
export function skipPick(g) {
  if (g.phase !== 'pile' && g.phase !== 'handoff') return false;
  passOn(g);
  return true;
}

function passOn(g) {
  g.turn = (g.turn + 1) % g.players.length;
  if (g.mode === 'together' || g.turn === 0) g.round += 1; // spielen alle gleichzeitig, ist jeder Song eine Runde
  g.phase = 'handoff';
}

function finish(g, reason) {
  g.phase = 'end';
  g.end = { reason };
}

// ---------------------------------------------------------------- Neustart

/** Gleiche Runde nochmal: alle Karten sind wieder dabei. */
export function restartSame(g, songs, rng = Math.random) {
  return createGame({ players: g.players, songs, goal: g.goal, timeLimit: g.timeLimit, playlist: g.playlist, mode: g.mode, used: [], rng });
}

/** Weiter in derselben Playlist, aber ohne alle Karten, die schon gezogen wurden. */
export function restartFresh(g, songs, rng = Math.random) {
  return createGame({ players: g.players, songs, goal: g.goal, timeLimit: g.timeLimit, playlist: g.playlist, mode: g.mode, used: spentIds(g), rng });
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
      i, name: p.name, color: p.color, face: p.face || '', cards: p.cards.length, turns: turns.length, hits,
      rate: turns.length ? hits / turns.length : 0,
      avgMs: turns.length ? think / turns.length : 0,
    };
  });
  rows.sort((a, b) => b.cards - a.cards || a.i - b.i);
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].cards === r.cards ? rows[i - 1].rank : i + 1; });
  return rows;
}

/**
 * Wer hat wirklich gewonnen? Dafür gibt es die Belohnung (js/reward.js). Ergebnis: Nummern der Personen, bei Gleichstand mehrere.
 * Es zählt: Ziel erreicht oder Haufen leer. Vorzeitig beendet zählt erst ab drei richtigen Karten, sonst reichte Anfangen und Aufhören.
 * Wer allein spielt, muss das Ziel schaffen.
 */
export function champions(g) {
  const { reason } = g.end;
  if (g.players.length === 1 && reason !== 'goal') return [];
  return ranking(g).filter((r) => r.rank === 1 && r.hits >= (reason === 'stopped' ? 3 : 1)).map((r) => r.i);
}

/** Was hat eine Person in dieser Partie geschafft? Danach richten sich die Belohnungen, zum Beispiel die Teile in der Werkstatt (js/reward.js). */
export function feats(g, p) {
  const own = g.log.filter((l) => l.p === p);
  const hits = own.filter((l) => l.ok);
  const cards = g.players.map((x) => x.cards.length);
  return {
    won: champions(g).includes(p),
    hits: hits.length,
    streak: streaks(g)[p].n,
    fastest: Math.min(...hits.map((l) => l.thinkMs).filter((ms) => ms > 0)), // 0 heißt: Der Song lief noch gar nicht
    years: hits.map((l) => l.y),
    times: hits.map((l) => l.thinkMs).filter((ms) => ms > 0),
    tightest: Math.min(...hits.map((l) => l.gap).filter(Number.isInteger)), // engste Lücke zwischen zwei eigenen Karten
    between: hits.filter((l) => Number.isInteger(l.gap)).length, // so oft zwischen zwei eigene Karten gelegt statt an den Rand
    first: !!own.length && own[0].ok, // gleich der erste eigene Song saß
    comeback: own.some((l, i) => i > 0 && l.ok && own[i - 1].kind === 'place' && !own[i - 1].ok), // daneben gelegt, der nächste saß
    decades: new Set(hits.map((l) => Math.floor(l.y / 10))).size,
    closest: Math.min(...hits.map((l) => l.near).filter(Number.isInteger)), // kleinster Abstand zur Karte daneben
    lead: cards[p] - Math.max(0, ...cards.filter((_, i) => i !== p)), // Karten Vorsprung vor allen anderen
  };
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
 * Ergebnis: [{ key, p, d }], d sind die Angaben für den Text. Den Text dazu hat das Design (awards.<key>).
 */
export function awards(g) {
  const out = [];
  const add = (key, p, d) => out.push({ key, p, d });
  const log = g.log;
  const placed = log.filter((l) => l.kind === 'place');
  const picked = log.filter((l) => Number.isFinite(l.pickMs)); // spielen alle gleichzeitig, sucht je Runde nur eine Person aus
  const song = (l) => `„${g.songs[l.id].t}“`;

  const fastPick = pickMin(picked, 'pickMs');
  const slowPick = pickMax(picked, 'pickMs');
  if (fastPick) add('fastPick', fastPick.p, { time: dur(fastPick.pickMs) });
  if (slowPick && slowPick !== fastPick) add('slowPick', slowPick.p, { time: dur(slowPick.pickMs) });

  const fast = pickMin(placed, 'thinkMs');
  const slow = pickMax(placed, 'thinkMs');
  if (fast) add('fast', fast.p, { time: dur(fast.thinkMs), song: song(fast), ok: fast.ok });
  if (slow && slow !== fast) add('slow', slow.p, { time: dur(slow.thinkMs), song: song(slow) });

  const rank = ranking(g).filter((r) => r.turns > 0);
  const ear = rank.slice().sort((a, b) => b.rate - a.rate || b.hits - a.hits)[0];
  if (ear && ear.hits) add('ear', ear.i, { hits: ear.hits, turns: ear.turns });

  const streak = pickMax(streaks(g), 'n');
  if (streak && streak.n >= 2) add('streak', streak.p, { n: streak.n });

  const wrong = placed.filter((l) => !l.ok);
  const far = pickMax(wrong, 'miss');
  const near = pickMin(wrong, 'miss');
  if (far && far.miss >= 5) add('far', far.p, { miss: far.miss, song: song(far), year: far.y });
  if (near && near !== far && near.miss <= 3) add('near', near.p, { years: near.miss === 1 ? 'ein Jahr' : `${near.miss} Jahre`, song: song(near) });

  const count = (fn) => pickMax(g.players.map((_, p) => ({ p, n: log.filter((l) => l.p === p).reduce((s, l) => s + fn(l), 0) })), 'n');
  const pass = count((l) => (l.kind === 'pass' ? 1 : 0));
  if (pass && pass.n) add('pass', pass.p, { times: times(pass.n) });
  const late = count((l) => (l.late ? 1 : 0));
  if (late && late.n) add('late', late.p, { times: times(late.n) });
  const digger = count((l) => l.moved || 0);
  if (digger && digger.n >= 3) add('digger', digger.p, { n: digger.n });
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
