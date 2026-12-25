// Bildschirm „Mitspielen“: Code eingeben, Name und Bild wählen, warten, bis der Gastgeber startet.
// Verteilt danach, was vom Gastgeber kommt: Warteraum, Partie oder Siegerehrung.
import * as guest from './guest.js?v=13';
import * as party from './party.js?v=13';
import * as sp from './spotify.js?v=13';
import { openFinale } from './finale.js?v=13';
import { claim, celebrate } from './reward.js?v=13';
import { cleanCode } from './net.js?v=13';
import { chooseFace, faceEl, resolveFace, loadAccount, spotifyFace, onAccount, me, saveMe } from './faces.js?v=13';
import { playerColor } from './game.js?v=13';
import { drawOffer } from './like.js?v=13';
import { sound } from './sound.js?v=13';
import { $, fx, h, icon, toast, ask, keepAwake, plural } from './ui.js?v=13';

const KEY = 'merryhits.gast'; // { code, at }: Nach einem Neuladen geht es ohne Nachfrage weiter

let app;
let code = '';
let status = '';

const last = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && Date.now() - x.at < 12 * 3600_000 ? x.code : ''; } catch { return ''; } };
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
  const fromLink = codeFromLink();
  if (fromLink && guest.isJoined() && guest.roomCode() !== fromLink) guest.leave();
  $('#joinName').value = me().name;
  if (!guest.isJoined()) {
    code = fromLink || '';
    $('#joinCode').value = code ? `${code.slice(0, 3)} ${code.slice(3)}` : '';
    if (code && code === last() && me().name.trim()) { enter(code); return; }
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
  localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  if (codeFromLink() !== code) history.replaceState(history.state, '', `${location.pathname}#spiel=${code}`);
  guest.join(code, profile(), { onState, onLive: (l) => party.showLive(l), onStatus, onOut });
  keepAwake(true);
  draw();
}

/** Zurück oder verlassen. quiet: nicht nachfragen */
export async function leaveJoin(quiet = false) {
  if (guest.isJoined() && !quiet && !(await ask({ title: 'Runde verlassen?', text: 'Mit dem Code kommst du jederzeit wieder rein.', yes: 'Verlassen' }))) return;
  guest.leave();
  away();
}
function away() {
  localStorage.removeItem(KEY);
  if (location.hash) history.replaceState(history.state, '', location.pathname);
  keepAwake(false);
  app.show('menu');
}

function onOut(why) {
  away();
  toast({ kick: 'Du bist nicht mehr in dieser Runde.', full: 'Diese Runde ist schon voll.', bye: 'Der Gastgeber hat die Runde geschlossen.', version: 'Eure Apps sind verschieden alt. Ladet auf beiden Handys die Seite neu.' }[why] || 'Die Runde ist zu Ende.');
}

const hostName = () => { const s = guest.currentState(); const p = s && s.people.find((x) => x.id === s.host); return (p && p.name) || 'Gastgeber'; };
const face = (f) => (f && f[0] === '#' ? guest.faceBlob(f) || 'abc' : f);

let ended = 0; // diese Siegerehrung ist schon zu sehen
function onState(s) {
  const screen = app.screen();
  if (s.stage === 'game') {
    ended = 0;
    if (screen !== 'game') {
      app.show('game');
      party.openParty({ dev: me().id, host: false, act: guest.act, face, unlock() {}, hostName });
      if (s.g && !s.g.n) setTimeout(fx, 250, 'start');
      if (s.g && !s.g.players.some((p) => p.dev === me().id)) toast('Du schaust zu. In der nächsten Partie spielst du mit.');
    }
    party.showState(s);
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
  if (app.screen() === 'game') party.setLost(s === 'lost' || s === 'connecting');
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
  if (!on) return;
  const s = guest.currentState();
  box.textContent = { connecting: 'Verbindung wird aufgebaut …', waiting: 'Der Raum wird gesucht …', nobody: 'Zu diesem Code meldet sich niemand. Stimmt er? Ist das Handy des Gastgebers an?', lost: `Verbindung zu ${hostName()} wird gesucht …` }[status]
    || (s && s.stage === 'pause' ? `${hostName()} macht eine Pause. Gleich geht es weiter.` : `Warte, bis ${hostName()} das Spiel startet …`);
  box.classList.toggle('bad', status === 'nobody' || status === 'lost');
}
