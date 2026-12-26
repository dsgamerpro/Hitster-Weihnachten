// Bildschirm „Mitspielen“: Code eingeben, Name und Bild wählen, warten, bis der Gastgeber startet.
// Verteilt danach, was vom Gastgeber kommt: Warteraum, Partie oder Siegerehrung.
import * as guest from './guest.js?v=16';
import * as party from './party.js?v=16';
import * as sp from './spotify.js?v=16';
import { openFinale } from './finale.js?v=16';
import { claim, celebrate } from './reward.js?v=16';
import { cleanCode } from './net.js?v=16';
import { chooseFace, faceEl, resolveFace, loadAccount, spotifyFace, onAccount, me, saveMe } from './faces.js?v=16';
import { playerColor } from './game.js?v=16';
import { drawOffer } from './like.js?v=16';
import { sound } from './sound.js?v=16';
import { nice, drawRoomCode } from './room.js?v=16';
import { $, fx, h, icon, toast, ask, keepAwake, plural, openSheet, closeSheet } from './ui.js?v=16';

const KEY = 'merryhits.gast'; // { code, at, in: noch dabei, host: Name }: Nach einem Neuladen geht es ohne Nachfrage weiter
const BACK = 12 * 3600_000;   // so lange steht „Zurück in die Runde“ im Hauptmenü
const SOON = 45 * 60_000;     // so lange geht es nach einem Neuladen ganz von selbst zurück

let app;
let code = '';
let status = '';

/** Letzte Runde, in der dieses Handy war, oder null */
export const lastRoom = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && cleanCode(x.code) && Date.now() - x.at < BACK ? x : null; } catch { return null; } };
let keptAt = 0;
function keep(patch = {}) {
  if (patch.in === undefined && Date.now() - keptAt < 20_000) return;
  keptAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify({ code, in: true, ...lastRoom(), ...patch, at: Date.now() })); } catch { /* egal */ }
}
export const forgetRoom = () => { keptAt = 0; localStorage.removeItem(KEY); };
/** War dieses Handy eben noch dabei? Dann nach dem Neuladen sofort zurück. */
export function autoReturn() {
  const x = lastRoom();
  if (!x || !x.in || Date.now() - x.at > SOON || !me().name.trim()) return false;
  rejoin(x.code);
  return true;
}
/** Zurück in eine Runde, ohne den Code einzutippen. */
export function rejoin(c) {
  if (!me().name.trim()) { app.show('join'); $('#joinCode').value = nice(c); return; }
  code = c;
  direct = true;
  app.show('join');
  enter(c);
}
let direct = false;    // openJoin soll nichts vorbereiten, es geht gleich weiter
let replaced = false;  // eben war dieses Handy noch Gastgeber
/** Ein anderes Handy ist Gastgeber geworden: hier als Gast weiterspielen */
export function followUp(c) { replaced = true; rejoin(c); }
/** Code aus der Adresse, wenn jemand den QR-Code gescannt hat */
export const codeFromLink = () => cleanCode((/[#&]spiel=([^&]+)/.exec(location.hash) || [])[1]);

const profile = () => ({ id: me().id, name: me().name.trim(), face: resolveFace(me().face, true) });

export function initJoin(opts) {
  app = opts;
  const input = $('#joinCode');
  input.addEventListener('input', () => { const c = cleanCode(input.value); if (c) input.value = `${c.slice(0, 3)} ${c.slice(3)}`; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  const name = $('#joinName');
  let typing = 0;
  name.addEventListener('input', () => {
    saveMe({ name: name.value });
    drawMe();
    clearTimeout(typing);
    if (guest.isJoined()) typing = setTimeout(() => guest.setProfile(profile()), 350);
  });
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
  $('#joinFace').addEventListener('click', async () => {
    const next = await chooseFace({ name: me().name, face: me().face || (spotifyFace() ? 'spotify' : 'abc'), color: myColor(), login: getSpotifyFace });
    if (next === null) return;
    saveMe({ face: next });
    drawMe();
    if (guest.isJoined()) guest.setProfile(profile());
  });
  $('#btnJoinGo').addEventListener('click', go);
  $('#btnJoinTake').addEventListener('click', () => takeOver('asked'));
  $('#btnJustWatch').addEventListener('click', () => closeSheet('sheet-seat'));
  onAccount(() => { drawMe(); if (guest.isJoined()) guest.setProfile(profile()); });
}

/** Zur Spotify-Anmeldung. Danach geht es mit demselben Code hier weiter. */
function connect(what) {
  const c = guest.roomCode() || cleanCode($('#joinCode').value);
  sp.login(c ? `#spiel=${c}` : '', what).catch((e) => toast(e.message));
}

async function getSpotifyFace() {
  saveMe({ face: 'spotify' });
  if (sp.isLoggedIn()) { loadAccount().then(() => spotifyFace() || toast('Dein Spotify-Konto hat kein Profilbild'), (e) => toast(sp.explainError(e))); return; }
  connect({ faceOnly: true });
}

export function openJoin() {
  if (direct) { direct = false; draw(); return; }
  const fromLink = codeFromLink();
  if (fromLink && guest.isJoined() && guest.roomCode() !== fromLink) guest.leave();
  $('#joinName').value = me().name;
  if (!guest.isJoined()) {
    code = fromLink || '';
    const known = lastRoom();
    $('#joinCode').value = nice(code);
    if (code && known && code === known.code && me().name.trim()) { enter(code); return; }
  }
  draw();
}

function go() {
  const c = cleanCode($('#joinCode').value);
  if (!c) { toast('Der Code hat sechs Zeichen, zum Beispiel ABC DEF.'); $('#joinCode').focus(); return; }
  if (!me().name.trim()) { toast('Wie heißt du?'); $('#joinName').focus(); return; }
  document.activeElement.blur();
  enter(c);
}

function enter(c) {
  code = c;
  app.leaveRoom(); // Gast und Gastgeber zugleich geht nicht
  localStorage.removeItem(KEY);
  seatAsked = '';
  keep({ in: true });
  if (codeFromLink() !== code) history.replaceState(history.state, '', `${location.pathname}#spiel=${code}`);
  guest.join(code, profile(), { onState, onLive: (l) => party.showLive(l), onStatus, onOut, onHeir: takeOver });
  keepAwake(true);
  draw();
}

/** Zurück oder verlassen. quiet: nicht nachfragen */
export async function leaveJoin(quiet = false) {
  if (guest.isJoined() && !quiet && !(await ask({ title: 'Runde verlassen?', text: 'Mit dem Code kommst du jederzeit wieder rein.', yes: 'Verlassen' }))) return;
  keep({ in: false }); // im Hauptmenü steht dann „Zurück in die Runde“
  guest.leave();
  away();
}
function away() {
  if (location.hash) history.replaceState(history.state, '', location.pathname);
  keepAwake(false);
  app.show('menu');
}

function onOut(why) {
  forgetRoom();
  away();
  toast({ kick: 'Du bist nicht mehr in dieser Runde.', full: 'Diese Runde ist schon voll.', bye: 'Der Gastgeber hat die Runde geschlossen.', version: 'Eure Apps sind verschieden alt. Ladet auf beiden Handys die Seite neu.' }[why] || 'Die Runde ist zu Ende.');
}

const hostName = () => { const s = guest.currentState(); const p = s && s.people.find((x) => x.id === s.host); return (p && p.name) || 'Gastgeber'; };
const face = (f) => (f && f[0] === '#' ? guest.faceBlob(f) || 'abc' : f);

// ---------------------------------------------------------------- Gastgeber ausgefallen

/** Dieses Handy macht als Gastgeber weiter. why: 'gone' von selbst, 'asked' auf Wunsch */
function takeOver(why) {
  const will = guest.heritage();
  if (!will) { toast('Auf diesem Handy fehlt noch ein Teil der Partie. Einen Moment, bitte.'); return; }
  const from = hostName();
  guest.leave(false);
  guest.dropBackup();
  forgetRoom();
  closeSheet('sheet-seat');
  if (location.hash) history.replaceState(history.state, '', location.pathname);
  app.becomeHost(will);
  toast(why === 'gone' ? `${from} ist weg. Du bist jetzt Gastgeber.` : 'Du bist jetzt Gastgeber.');
}

let seatAsked = '';
/** Läuft die Partie ohne mich, obwohl ein Platz frei ist? Dann war ich vielleicht vorher mit einem anderen Handy dabei. */
function offerSeat(s) {
  const free = s.g ? s.g.players.filter((p) => p.off && p.pid && s.people.some((q) => q.id === p.pid && q.kind === 'guest')) : [];
  const box = $('#sheet-seat');
  if (!s.g || s.g.players.some((p) => p.dev === me().id) || !free.length) { if (box.open) box.close(); return; }
  const key = free.map((p) => p.pid).join();
  if (seatAsked === key) return;
  seatAsked = key;
  $('#seatList').replaceChildren(...free.map((p) => h('button', { class: 'menu-item', type: 'button', onclick: () => { guest.takeSeat(p.pid); saveMe({ name: p.name }); guest.setProfile(profile()); closeSheet('sheet-seat'); } },
    h('span', { style: `--c:${p.color};flex:none` }, faceEl(face(p.f), p.name, 'face')), h('span', {}, h('b', { text: `Ich bin ${p.name}` }), h('small', { text: plural(p.cards.length, 'Karte', 'Karten') })))));
  openSheet('sheet-seat');
}

let ended = 0; // diese Siegerehrung ist schon zu sehen
function onState(s) {
  keep({ host: hostName() });
  if (replaced) { replaced = false; toast(`${hostName()} ist jetzt Gastgeber. Du spielst weiter mit.`); }
  const screen = app.screen();
  if (s.stage === 'game') {
    ended = 0;
    if (screen !== 'game') {
      app.show('game');
      party.openParty({ dev: me().id, host: false, act: guest.act, face, unlock() {}, hostName, take: () => takeOver('asked') });
      if (s.g && !s.g.n) setTimeout(fx, 250, 'start');
      if (s.g && !s.g.players.some((p) => p.dev === me().id)) toast('Du schaust zu. In der nächsten Partie spielst du mit.');
      onStatus(status);
    }
    party.showState(s);
    offerSeat(s);
  } else if (s.stage === 'end' && s.fin) {
    const key = s.fin.log.length + s.fin.round / 100;
    if (ended === key) return;
    ended = key;
    if (screen !== 'end') app.show('end');
    claim(s.fin, me().id);
    openFinale({ ...s.fin, players: s.fin.players.map((p) => ({ ...p, face: face(p.face) })) }, 0, { host: hostName() }).then((done) => { if (done) celebrate(); });
  } else {
    if (screen === 'game') { app.show('join'); sound('tap'); }
    draw();
  }
}

function onStatus(s) {
  status = s;
  if (app.screen() === 'game') party.setLost(s === 'lost' || s === 'connecting', s === 'lost' ? guest.outlook() : null, s === 'slow');
  drawStatus();
}

// ---------------------------------------------------------------- Anzeige

const myColor = () => { const s = guest.currentState(); const i = s ? s.people.findIndex((p) => p.id === me().id) : 0; return playerColor(Math.max(0, i)); };

function drawMe() {
  $('#joinFace').style.setProperty('--c', myColor());
  $('#joinFace').replaceChildren(faceEl(resolveFace(me().face, true), me().name, 'face big'));
}

function draw() {
  if (app.screen() !== 'join') return;
  drawMe();
  drawOffer($('#joinLike'), () => connect());
  const s = guest.currentState();
  const on = guest.isJoined();
  $('#joinCodeCard').hidden = on;
  $('#btnJoinGo').hidden = on;
  $('#joinTitle').textContent = s ? 'Du bist dabei' : 'Mitspielen';
  $('#joinRoom').hidden = !s;
  $('#joinCodeShow').hidden = !on;
  if (on) drawRoomCode($('#joinCodeShow'), guest.roomCode());
  if (s) {
    const c = s.cfg;
    $('#joinInfo').textContent = [c.mode === 'together' ? 'Alle gleichzeitig' : 'Reihum', plural(c.goal, 'Karte', 'Karten'), c.time ? `${c.time} s` : 'ohne Zeitlimit'].join(' · ');
    $('#joinPeople').replaceChildren(...s.people.map((p, i) => h('li', { class: `${p.off ? 'off' : ''} ${p.id === me().id ? 'me' : ''}`, style: `--c:${playerColor(i)}` },
      faceEl(face(p.f), p.name || `${i + 1}`), h('b', { text: p.name || `Spieler ${i + 1}` }), h('span', { class: 'badge' }, p.kind === 'host' ? icon('music') : null, p.kind === 'host' ? 'Gastgeber' : p.id === me().id ? 'du' : p.off ? 'weg' : ''))));
  }
  drawStatus();
}

function drawStatus() {
  const box = $('#joinState');
  const on = guest.isJoined();
  box.hidden = !on;
  $('#btnJoinTake').hidden = true;
  if (!on) return;
  const s = guest.currentState();
  box.textContent = { connecting: 'Verbindung wird aufgebaut …', waiting: 'Der Raum wird gesucht …', nobody: 'Zu diesem Code meldet sich niemand. Stimmt er? Ist das Handy des Gastgebers an?', lost: `Verbindung zu ${hostName()} wird gesucht …` }[status]
    || (s && s.stage === 'pause' ? `${hostName()} macht eine Pause. Gleich geht es weiter.` : `Warte, bis ${hostName()} das Spiel startet …`);
  box.classList.toggle('bad', status === 'nobody' || status === 'lost');
  // Hier liegt noch die Sicherung einer laufenden Partie: Auch ohne den Gastgeber kann es weitergehen
  const free = (status === 'nobody' || (status === 'lost' && s && s.stage !== 'lobby')) && !!guest.heritage();
  $('#btnJoinTake').hidden = !free;
}
