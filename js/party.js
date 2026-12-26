// Ansicht beim Spiel mit mehreren Handys, auf jedem Handy dieselbe, auch auf dem des Gastgebers.
// Sie bekommt den Stand (host.js oder guest.js) und zeigt daraus, was für dieses Handy gerade wichtig ist:
// selbst spielen, den anderen zusehen oder warten. Tippt jemand, geht ein Wunsch an den Gastgeber.
import * as stage from './stage.js?v=16';
import { buzz, keepAwake, calm, setText, preloadCover, toast } from './ui.js?v=16';
import { sound } from './sound.js?v=16';
import { formatTime } from './common.js?v=16';
import { t } from './skin.js?v=16';
import { openYearSheet } from './year-sheet.js?v=16';
import { setYear } from './library.js?v=16';

const { el } = stage;

let link = null;       // { dev, host: bin ich Gastgeber, act(wunsch), face(schlüssel), unlock(), hostName(), take(): Gastgeber werden }
let S = null;          // Stand
let L = null;          // Kleinkram: Wiedergabe, Uhr, Lücke
let at = 0;            // wann L kam
let run = 0;
let busy = false;
let place = false;     // ich bin beim Einsortieren
let slot = null;       // meine Lücke
let sent = null;       // meine Antwort in dieser Runde: { slot, ms } oder { pass, ms }
let dug = 0;           // so viele Karten habe ich zur Seite gelegt
let pileSince = 0;
let ticker = 0;
let alertText = null;  // Fehler der Wiedergabe, nur beim Gastgeber
let lost = false;

export const isShown = () => !!link;

export function openParty(l) {
  link = l;
  S = null;
  L = null;
  run += 1;
  stage.direct(ctrl);
  keepAwake(true);
  clearInterval(ticker);
  ticker = setInterval(drawClock, 250);
  setLost(false);
}

export function closeParty() {
  if (!link) return;
  run += 1;
  clearInterval(ticker);
  stage.clear();
  stage.setQuiet(false);
  keepAwake(false);
  setLost(false);
  link = null;
  S = null;
}

/** Verbindung hakt. next: wer den Gastgeber ersetzt und wann (outlook in guest.js), slow: nur eine Antwort ist noch unterwegs */
export function setLost(v, next = null, slow = false) {
  lost = v;
  if (!el.netNote) return;
  el.netNote.hidden = !v && !slow;
  el.netNote.classList.toggle('soft', slow);
  el.btnTake.hidden = !v || !next || !next.ready;
  if (el.netNote.hidden) return;
  const who = link ? link.hostName() : 'Gastgeber';
  const heir = !next || next.left === null ? '' : next.left <= 0 ? ' Gleich geht es weiter.' : ` ${next.mine ? 'Du übernimmst' : `${next.name} übernimmt`} in ${next.left} s.`;
  setText(el.netText, slow ? 'Deine Antwort ist unterwegs …' : link && link.host ? 'Internet weg. Die anderen Handys warten …' : next && next.away ? `${who} ist kurz aus der App gegangen.${heir}` : `${who} ist nicht zu erreichen.${heir}`);
}

// ---------------------------------------------------------------- Wer bin ich?

const g = () => S.g;
const together = () => g().mode === 'together';
const active = () => g().players[g().turn];
const myTurn = () => active().dev === link.dev;
const shared = () => g().players.filter((p) => p.dev === link.dev).length > 1; // mehrere an diesem Handy
const mySeat = () => (together() ? g().players.findIndex((p) => p.dev === link.dev) : myTurn() ? g().turn : -1);
const answered = () => !!sent || (together() && L.done.includes(mySeat()));
const mayAnswer = () => g().phase === 'listen' && mySeat() >= 0 && !answered();
const mayMusic = () => link.host || myTurn();
const send = (a) => link.act({ ...a, k: g().k });
/** Töne macht das Handy der Person, um die es geht, und das des Gastgebers. Sonst klimpern fünf Handys durcheinander. */
const loud = () => link.host || mySeat() >= 0;

const people = (counts) => g().players.map((p, i) => ({
  name: p.name, color: p.color, face: link.face(p.f), n: counts ? counts[i] : p.cards.length, off: p.off,
  on: together() && g().phase !== 'pile' ? i === mySeat() : i === g().turn,
  done: together() && g().phase === 'listen' && (L.done.includes(i) || (i === mySeat() && !!sent)),
}));

function drawHead(counts) {
  const x = g();
  const mineOnly = myTurn() && !shared();
  const title = x.phase === 'listen' && together() ? 'Alle sind dran' : x.phase === 'result' && together() ? 'Auflösung' : mineOnly ? 'Du bist dran' : `${active().name} ist dran`;
  stage.head({ title, info: `Runde ${x.round} · Ziel: ${x.goal} Karten`, players: people(counts), goal: x.goal });
}

/** „Warte auf Mama und Papa …“, bei vielen nur die Zahl */
function waitFor(names) {
  if (!names.length) return 'Gleich kommt die Lösung …';
  return names.length > 3 ? `Noch ${names.length} überlegen …` : `Warte auf ${names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}` : names[0]} …`;
}

// ---------------------------------------------------------------- Neuer Stand

export function showState(next) {
  if (!link || !next.g) return;
  const prev = S && S.g;
  const moved = S && S.host !== next.host; // anderer Gastgeber
  S = next;
  setLive(next.live);
  preloadCover(next.g.art);
  // Ein Jahr wurde berichtigt: Jedes Handy merkt es sich, falls es selbst einmal die Musik macht
  if (next.g.last && next.g.last.fixed) setYear(next.g.songs[next.g.last.id], next.g.last.y);
  if (prev && prev.k === next.g.k) {
    if (prev.last && next.g.last && prev.last.y !== next.g.last.y) { run += 1; busy = false; showResult(false); toast(`Berichtigt: „${next.g.songs[next.g.last.id].t}“ ist von ${next.g.last.y}.`); return; }
    // Meine Antwort kannte vielleicht nur der alte Gastgeber
    if (moved && sent && next.g.phase === 'listen' && !(L.done || []).includes(mySeat())) send(sent.pass ? { do: 'pass', ms: sent.ms } : { do: 'lock', slot: sent.slot, ms: sent.ms });
    refresh();
    return;
  }
  run += 1;
  busy = false;
  place = false;
  slot = null;
  sent = null;
  alertText = null;
  stage.clear();
  stage.setQuiet(!loud());
  const inOrder = !!prev && next.g.k === prev.k + 1; // sonst wurde etwas verpasst: ohne Animation gleich zum Ergebnis
  if (g().phase === 'handoff') showHandoff();
  else if (g().phase === 'pile') showPile(prev);
  else if (g().phase === 'listen') showListen(inOrder && prev.phase === 'pile');
  else if (g().phase === 'result') showResult(inOrder, prev);
  drawClock();
}

/** Gleicher Spielschritt, nur Beiwerk hat sich geändert: Namen, Bilder, wer verbunden ist. */
function refresh() {
  if (busy) return;
  drawHead();
  if (g().phase === 'handoff') showHandoff(false);
  else if (g().phase === 'pile' && !myTurn()) watchPile(false);
  else if (g().phase === 'listen') drawListen();
}

function setLive(l) { if (l) { L = l; at = performance.now(); } }

export function showLive(l) {
  if (!link || !S || l.k !== g().k) return;
  const before = L;
  setLive(l);
  if (g().phase !== 'listen') return;
  if (before.done.length !== l.done.length) {
    drawHead();
    if (loud() && sent) sound('slot', l.done.length);
  }
  if (busy) return;
  // Zusehen: Die Person am Zug geht zur Zeitleiste oder wieder zurück
  if (!together() && !myTurn() && l.v !== 'error') {
    if (l.place !== before.place || phaseShown() !== (l.place ? 'place' : 'listen')) { if (l.place) watchPlace(); else showListen(false); return; }
    if (l.place && l.slot !== before.slot) watchPlace();
  }
  drawListen();
}
const phaseShown = () => stage.phaseNow();

// ---------------------------------------------------------------- Aussuchen

function showHandoff(fresh = true) {
  drawHead();
  const mine = myTurn();
  stage.handoff({ kicker: mine ? 'Handy weitergeben an' : `Runde ${g().round}`, player: people()[g().turn], sub: mine ? '' : t('pick.other'), button: mine ? 'Ich bin dran' : '', players: people(), goal: g().goal, fresh });
  offerSkip();
  if (mine && fresh) { sound('handoff'); buzz([30, 60, 30]); }
}

function showPile(prev) {
  drawHead();
  if (!myTurn()) { watchPile(true); return; }
  dug = 0;
  pileSince = performance.now();
  stage.showPile(g().pile, g().left, true);
  stage.pile.locked = true; // Wer gerade noch auf „Weiter“ getippt hat, soll nicht aus Versehen etwas auswählen
  const my = run;
  setTimeout(() => { if (my === run) stage.pile.locked = false; }, calm() ? 0 : 650);
  if (prev && prev.phase !== 'handoff') { sound('handoff'); buzz([30, 60, 30]); }
}

function watchPile(fresh) {
  stage.handoff({ kicker: `Runde ${g().round}`, player: people()[g().turn], sub: t('pick.other'), button: '', players: people(), goal: g().goal, fresh });
  offerSkip();
}

function offerSkip() {
  if (active().off) stage.waiting(`${active().name} ist gerade nicht verbunden.`, link.host ? `${active().name} überspringen` : '');
}

// ---------------------------------------------------------------- Hören und einsortieren

async function showListen(unwrap) {
  const my = run;
  if (unwrap) {
    busy = true;
    stage.setPhase('listen');
    drawHead();
    stage.readyDeck();
    drawListen();
    const from = picked || centerCard();
    picked = null;
    await stage.unwrap(from, from.size, g().d, () => my !== run);
    if (my !== run) return;
    busy = false;
  }
  picked = null;
  if (!together() && !myTurn() && L.place) { watchPlace(); return; }
  stage.setPhase('listen');
  drawHead();
  stage.readyDeck();
  el.deck.classList.add('armed');
  drawListen();
}
let picked = null;
function centerCard() {
  const size = Math.min(130, window.innerWidth * 0.34);
  return { left: window.innerWidth / 2 - size / 2, top: window.innerHeight * 0.5, width: size, height: size, size };
}

/** Knöpfe, Texte und Plattenspieler an die Lage anpassen. */
function drawListen() {
  if (g().phase !== 'listen') return;
  const v = L.v;
  const names = g().players;
  const host = link.hostName();
  const seat = mySeat();
  const can = mayAnswer();
  // Hakt die Musik, muss der Gastgeber den Hinweis sehen, egal was er gerade macht
  if (link.host && v === 'error' && phaseShown() !== 'listen') { stage.timeline.close(); place = false; stage.setPhase('listen'); stage.readyDeck(); }
  const view = busy ? 'loading' : v;
  const status = v === 'tap' && !link.host ? `Einmal auf dem Handy von ${host} auf die Platte tippen` : v === 'error' && !link.host ? `Die Musik hakt. ${host} kümmert sich darum.`
    : v === 'paused' && !mayMusic() ? 'Kurz angehalten' : v === 'ended' && !mayMusic() ? 'Das war der ganze Song' : seat < 0 && v === 'playing' ? `${together() ? 'Alle überlegen' : `${active().name} überlegt`} …` : '';
  stage.deckView(!link.host && v === 'error' ? 'loading' : view, status);
  stage.listenButtons({ mine: can, ready: !busy && !['loading', 'error', 'idle'].includes(v), restart: mayMusic(), canRestart: ['playing', 'paused', 'ended'].includes(v) });
  if (link.host && v === 'error' && alertText) stage.showAlert(alertText.text, alertText.opts); else stage.hideAlert();
  drawNow();
  if (busy) return;
  if (answered()) {
    if (phaseShown() !== 'place' && v !== 'error') lockedPlace();
    const open = names.map((p, i) => ({ p, i })).filter(({ i }) => i !== seat && !L.done.includes(i)).map(({ p }) => p.name);
    stage.waiting(waitFor(open), link.host && open.length ? 'Jetzt auflösen' : '');
  } else if (can) stage.waiting('');
  else if (together()) stage.waiting(waitFor(names.filter((_, i) => !L.done.includes(i)).map((p) => p.name)), link.host ? 'Jetzt auflösen' : '');
  else if (active().off) stage.waiting(`${active().name} ist gerade nicht verbunden.`, link.host ? 'Ohne Antwort auflösen' : '');
  else stage.waiting('');
}

function drawNow() {
  const v = L.v;
  if (phaseShown() !== 'place') return;
  if (answered()) { stage.now(sent && sent.pass ? 'Abgegeben' : 'Karte liegt!', `Der Song läuft weiter · ${formatTime(position())}`); return; }
  const mine = mayAnswer();
  const tapHere = mayMusic();
  const info = v === 'paused' ? (tapHere ? 'Angehalten. Tipp auf die Platte.' : 'Kurz angehalten') : v === 'ended' ? (tapHere ? 'Song zu Ende. Tipp auf die Platte.' : 'Song zu Ende')
    : v === 'loading' ? 'Wird geladen …' : v === 'tap' ? (link.host ? 'Tipp auf die Platte.' : `Auf dem Handy von ${link.hostName()} antippen`) : `Der Song läuft weiter · ${formatTime(position())}`;
  stage.now(mine ? 'Wo gehört der Song hin?' : `${active().name} sortiert ein`, info);
}

const position = () => Math.min(L.len || 0, L.pos + (L.v === 'playing' ? (performance.now() - at) / 1000 : 0));

/** Der Person am Zug beim Einsortieren zusehen. */
function watchPlace() {
  stage.showPlace({ cards: active().cards, slot: L.slot, mine: false, label: `Karte von ${active().name}` });
  drawNow();
  drawListen();
}

/** Ich habe mich festgelegt: Karte liegt, warten auf die anderen. */
function lockedPlace() {
  const s = sent ? sent.slot ?? null : null;
  stage.showPlace({ cards: g().players[mySeat()].cards, slot: s, mine: false, label: 'Dein Song' });
}

// ---------------------------------------------------------------- Uhr

function drawClock() {
  if (!link || !S || !S.g) return;
  const limit = g().phase === 'listen' ? g().timeLimit : 0;
  const ms = L.ms + (L.run && !lost ? performance.now() - at : 0);
  const left = limit - ms / 1000;
  stage.timer(left, limit);
  if (g().phase !== 'listen') return;
  if (limit && L.run && mayAnswer()) stage.countDown(Math.ceil(left));
  stage.armAt(L.len ? Math.min(1, position() / L.len) : 0);
  drawNow();
}

// ---------------------------------------------------------------- Auflösung

async function showResult(animated, prev) {
  const x = g();
  const my = run;
  // Beim gleichzeitigen Spiel sieht jeder die eigene Zeitleiste, Zuschauer die der Person, die ausgesucht hat
  const seat = together() ? Math.max(mySeat(), -1) : x.turn;
  const who = seat >= 0 ? seat : x.turn;
  const res = together() ? x.last.results[who] : x.last;
  const gained = (i) => (together() ? x.last.results[i].ok : i === x.last.p && x.last.ok);
  const p = x.players[who];
  const cards = res.ok ? p.cards.filter((c) => c.id !== x.last.id) : p.cards;
  busy = animated;
  stage.resetBeep();
  drawHead(animated ? x.players.map((q, i) => q.cards.length - (gained(i) ? 1 : 0)) : undefined);
  if (!(await stage.reveal({ res, cards, animated, song: x.songs[x.last.id], gone: () => my !== run, onScore: () => drawHead() }))) return;
  const winners = x.players.filter((q) => q.cards.length >= x.goal);
  const won = together() ? winners.length > 0 : winners.includes(p);
  const over = won || !x.left;
  const me = p.dev === link.dev && !shared();
  const next = x.players[(x.turn + 1) % x.players.length];
  const press = link.host || myTurn();
  const nextText = over ? 'Zur Siegerehrung' : next.dev === link.dev && !shared() ? 'Weiter, du bist dran' : `Weiter an ${next.name}`;
  stage.verdict({
    ok: res.ok, kind: res.kind,
    title: stage.verdictTitle(res, x.n, won && res.ok && winners.includes(p)),
    text: stage.verdictText(res, { who: me ? null : p.name, cards: p.cards.length, goal: x.goal, won: winners.includes(p) }),
    next: press ? nextText : '',
    wait: over ? 'Gleich kommt die Siegerehrung …' : `${active().name} macht gleich weiter …`,
    like: x.last.id,
    all: together() ? x.players.map((q, i) => ({ name: q.name, face: link.face(q.f), color: q.color, ok: x.last.results[i].ok, n: q.cards.length })) : null,
  });
  busy = false;
}

/** Fehler der Wiedergabe (nur beim Gastgeber). */
export function showError(text, opts) { alertText = { text, opts }; if (S && S.g && g().phase === 'listen') drawListen(); }

// ---------------------------------------------------------------- Knöpfe

const ctrl = {
  song: (id) => g().songs[id],
  ready() { link.unlock(); send({ do: 'open' }); },
  pick(id, cardEl) {
    link.unlock();
    buzz(20);
    sound('pick');
    const r = cardEl.getBoundingClientRect();
    picked = { left: r.left, top: r.top, width: r.width, height: r.height, size: cardEl.offsetWidth };
    send({ do: 'pick', id, ms: Math.round(performance.now() - pileSince), moved: dug });
  },
  move() { dug += 1; },
  toggle() {
    link.unlock();
    if (!mayMusic()) return;
    send({ do: 'toggle' });
  },
  restart() { link.unlock(); send({ do: 'restart' }); },
  toPlace() {
    if (busy || !mayAnswer()) return;
    const from = el.vinyl.getBoundingClientRect();
    place = true;
    stage.showPlace({ cards: g().players[mySeat()].cards, slot, from });
    drawNow();
    send({ do: 'slot', place: true, slot });
  },
  toListen() {
    if (busy) return;
    stage.timeline.close();
    place = false;
    showListen(false);
    send({ do: 'slot', place: false, slot });
  },
  select(s) { slot = s; el.btnConfirm.disabled = false; send({ do: 'slot', place: true, slot: s }); },
  confirm() {
    if (busy || slot === null || !mayAnswer()) return;
    link.unlock();
    answer({ slot }, { do: 'lock', slot });
  },
  canPass: () => !busy && mayAnswer(),
  pass() { answer({ pass: true }, { do: 'pass' }); },
  next() { if (!busy) { link.unlock(); send({ do: 'next' }); } },
  /** „Jahr falsch?“: Der Gastgeber berichtigt sofort, alle anderen schlagen es ihm vor. */
  wrong() {
    if (busy || g().phase !== 'result') return;
    const { last, k, songs } = g();
    const song = songs[last.id];
    openYearSheet({ song, y: last.y, note: link.host ? stage.FIX_NOTE : `Stimmt das Jahr nicht? ${link.hostName()} bekommt deinen Vorschlag. Mit einem Ja wird der Zug neu gewertet.`, button: link.host ? 'Berichtigen' : 'Vorschlagen', save: (y) => {
      if (y === last.y) return;
      link.act({ do: 'year', id: last.id, y, k });
      if (!link.host) toast('Vorschlag ist unterwegs.');
    } });
  },
  force() { send({ do: 'force' }); },
  retry() { link.unlock(); alertText = null; stage.hideAlert(); send({ do: 'retry' }); },
  swap() { send({ do: 'swap' }); },
  take() { if (link.take) link.take(); },
};

function answer(what, wish) {
  const ms = Math.round(L.ms + (L.run ? performance.now() - at : 0)); // so lange habe ich überlegt
  sent = { ...what, ms };
  stage.timeline.close();
  place = false;
  if (together()) { sound('drop'); buzz(20); lockedPlace(); drawHead(); drawListen(); } else { el.btnConfirm.disabled = true; stage.listenButtons({ mine: true, ready: false, restart: false }); }
  send({ ...wish, ms });
}
