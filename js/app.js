// Start der App: Bildschirme wechseln, Hauptmenü, Einstellungen, Spotify-Anmeldung.
import { initNews, newsDue, menuNews } from './news.js?v=17'; // zuerst: sieht nach, ob die App hier schon in Gebrauch war
import { APP_NAME } from './config.js?v=17';
import * as sp from './spotify.js?v=17';
import * as lib from './library.js?v=17';
import * as G from './game.js?v=17';
import * as play from './play.js?v=17';
import { Player } from './player.js?v=17';
import { initMusic, openMusic } from './music.js?v=17';
import { initSetup, openSetup, drawRoom, peopleChanged, hostMany, wantsRoom } from './setup.js?v=17';
import * as host from './host.js?v=17';
import * as party from './party.js?v=17';
import { initStage } from './stage.js?v=17';
import { initJoin, openJoin, leaveJoin, codeFromLink, autoReturn, followUp, lastRoom, rejoin } from './join.js?v=17';
import { nice, drawRoomCode } from './room.js?v=17';
import * as guest from './guest.js?v=17';
import { initFaces, loadAccount, forgetAccount, spotifyFace, faceEl, me } from './faces.js?v=17';
import { openFinale, stopFinale } from './finale.js?v=17';
import { setSound, initSound, sound, restSound } from './sound.js?v=17';
import { t, initSkin, onSkin, currentSkin } from './skin.js?v=17';
import { initReward, claim, celebrate } from './reward.js?v=17';
import { initSkins, openSkins, newSkins } from './skins.js?v=17';
import { initLike, drawOffer } from './like.js?v=17';
import { initYearSheet } from './year-sheet.js?v=17';
import { wakeSources } from './years.js?v=17';
import { $, h, icon, toast, burst, fx, animate, onClosed, initSheets, openSheet, closeSheet, ask, fillDisc, plural, stir, mood, onRest, setSaver } from './ui.js?v=17';

// ---------------------------------------------------------------- Einstellungen

const SETTINGS_KEY = 'merryhits.settings';
const settings = { startMode: 'zero', device: 'browser', sound: true, saver: false, v: 5 };
let tidyRepeat = false; // Version 4 hat in Spotify „Song wiederholen“ eingeschaltet
try {
  const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  if (s.startMode === 'random') settings.startMode = 'random';
  if (s.sound === false) settings.sound = false;
  settings.saver = s.saver === true;
  // Ältere Versionen haben zum Wechsel auf die Spotify-App geraten. Damit fängt jeder wieder bei „Dieses Handy“ an.
  if (s.v === 5 && s.device) settings.device = s.device;
  tidyRepeat = s.v !== 5 || !!s.tidy;
} catch { /* Standard */ }
const saveSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
localStorage.removeItem('merryhits.game');        // Zähler und Karten der alten Version
localStorage.removeItem('merryhits.pendingCard');

const player = new Player({
  settings, saveSettings,
  onView: (v) => { play.drawPlayer(v); host.onView(v); if (v === 'playing') tidyUp(); },
  onError: (text, opts) => { if (host.isRunning()) party.showError(text, opts); else play.showPlayError(text, opts); },
  onNotice: toast,
  onStale: () => { if (screen === 'game' && (play.canRenew() || host.canRenew())) renew(player.position() * 1000, true); },
  onRenew: renew,
});

// „Song wiederholen“ einmal ausschalten, dann nie wieder anfassen
if (tidyRepeat) settings.tidy = true;
saveSettings();
function tidyUp() {
  if (!tidyRepeat) return;
  tidyRepeat = false;
  sp.api('/me/player/repeat', { method: 'PUT', query: { state: 'off' } }).then(() => { delete settings.tidy; saveSettings(); }, () => {});
}

// ---------------------------------------------------------------- Frisch laden
// Nur eine frisch geladene Seite hat sicher einen Player, den Spotify kennt. Die Partie geht danach genau dort weiter.

const FRESH = 'merryhits.frisch'; // { from }: gleich nach dem Laden weiterspielen
const FRESH_AT = 'merryhits.frischUm';

/** Seite neu laden. force: auch kurz nach dem letzten Mal (App gewechselt oder „Nochmal versuchen“, das kann keine Schleife werden) */
async function renew(from = 0, force = false) {
  if (!play.savedGame()) return false;
  if (!force && Date.now() - Number(sessionStorage.getItem(FRESH_AT) || 0) < 20_000) return false; // hat eben schon nicht geholfen
  // Ohne Internet bliebe nur eine Fehlerseite übrig
  const online = await Promise.race([fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok, () => false), new Promise((r) => { setTimeout(r, 5000, false); })]);
  if (!online) return false;
  sp.note('Seite wird frisch geladen');
  sessionStorage.setItem(FRESH_AT, Date.now());
  sessionStorage.setItem(FRESH, JSON.stringify({ from: Math.floor(from) }));
  location.reload();
  return true;
}

// ---------------------------------------------------------------- Bildschirme

const SCREENS = ['menu', 'music', 'setup', 'skins', 'settings', 'game', 'end', 'join'];
let screen = 'menu';
let backTo = 'menu'; // von der Musikauswahl zurück zum Menü oder zum Spielaufbau

function show(name) {
  const from = screen;
  if (name !== from) {
    if (from === 'game') { play.leaveGame(); party.closeParty(); if (name !== 'end') host.suspend(); }
    if (from === 'end') { stopFinale(); if (name !== 'game') host.toLobby(); }
  }
  screen = name;
  remember();
  document.body.dataset.screen = name;
  if (name === 'menu') lib.resumeChecks();
  stir();
  mood();
  lib.checker.hush(name === 'game'); // im Spiel nur die Songs prüfen, die gerade gebraucht werden
  SCREENS.forEach((s) => { $('#screen-' + s).hidden = s !== name; });
  window.scrollTo(0, 0);
  if (name === 'menu') { drawMenu(); menuNews(); setTimeout(() => { if (screen === 'menu' && !newsDue()) celebrate(); }, 700); } // nach einem Update zuerst die Neuigkeiten, dann eine Feier, die noch aussteht
  if (name === 'music') openMusic();
  if (name === 'setup') openSetup();
  if (name === 'settings') openSettings();
  if (name === 'skins') openSkins();
  if (name === 'join') openJoin();
  // Damit die Zurück-Taste (Android) und Wischen in der App bleiben und sie nicht schließen
  if (name !== 'menu' && !(history.state && history.state.inside)) history.pushState({ inside: true }, '');
}

// iPhones werfen Seiten im Hintergrund gern weg und laden sie beim Zurückkommen neu. Wer mitten im Spiel war, soll dann
// wieder im Spiel sein und nicht im Hauptmenü. Gäste merken sich das in join.js.
const WHERE = 'merryhits.wo'; // { s: 'game' | 'setup', at }
const BACK_WITHIN = 45 * 60_000;
function remember() {
  const s = guest.isJoined() ? '' : screen === 'game' ? 'game' : screen === 'setup' && wantsRoom() ? 'setup' : '';
  if (s) localStorage.setItem(WHERE, JSON.stringify({ s, at: Date.now() })); else localStorage.removeItem(WHERE);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') remember(); });
/** Nach dem Neuladen dorthin zurück, wo dieses Handy eben noch war. */
function whereWasI() {
  try { const x = JSON.parse(localStorage.getItem(WHERE) || 'null'); return x && Date.now() - x.at < BACK_WITHIN ? x.s : ''; } catch { return ''; }
}

function goBack() {
  if (screen === 'music') show(backTo);
  else if (screen === 'join') leaveJoin();
  else show('menu');
}

window.addEventListener('popstate', () => {
  const open = [...document.querySelectorAll('dialog[open]')].pop();
  if (open) { open.close(); history.pushState({ inside: true }, ''); return; }
  if (screen === 'menu') return;
  if (screen === 'game') { history.pushState({ inside: true }, ''); openPause(); return; }
  if (screen === 'join') history.pushState({ inside: true }, ''); // dort wird erst gefragt
  goBack();
});

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-back]')) goBack();
  else if (e.target.closest('[data-login]')) login();
});

const TO_SETUP = '#aufbau'; // nach der Anmeldung zurück zum Spielaufbau statt ins Hauptmenü
function login(returnTo = '') {
  if (!sp.isConfigured()) { toast('Spotify ist nicht eingerichtet: In js/config.js fehlt die Client ID.'); return; }
  sp.login(returnTo).catch((e) => toast(e.message));
}

// ---------------------------------------------------------------- Hauptmenü

function drawMenu() {
  const saved = play.savedGame();
  const list = lib.selectedPlaylist();
  const ready = sp.isLoggedIn();
  $('#btnResume').hidden = !saved || !ready;
  if (saved) $('#resumeInfo').textContent = `Runde ${saved.round}, ${G.activePlayer(saved).name} ist dran${saved.room ? ' · mehrere Handys' : ''}`;
  $('#btnStart').classList.toggle('calm', !$('#btnResume').hidden);
  $('#btnStart span').textContent = !ready ? 'Mit Spotify verbinden' : 'Spiel starten';
  $('#menuMusic').textContent = list ? `${list.name} · ${plural(lib.listStats(list).on, 'Song', 'Songs')}` : 'Playlist hinzufügen';
  const room = lastRoom();
  $('#btnRejoin').hidden = !room;
  if (room) $('#rejoinInfo').textContent = `${room.host ? `Bei ${room.host} · ` : ''}${nice(room.code)}`;
  $('#menuSpotify').textContent = ready ? 'Mit Spotify' : 'Ohne Spotify';
  $('#menuSkin').textContent = currentSkin().label;
  $('#menuSkinPic').src = `${currentSkin().icons}/icon.svg`;
  $('#skinDot').hidden = !newSkins().length;
}

$('#btnStart').addEventListener('click', async () => {
  player.unlock();
  if (!sp.isLoggedIn()) { login(); return; }
  if (play.savedGame() && !(await ask({ title: 'Neues Spiel beginnen?', text: 'Die gespeicherte Partie wird gelöscht, sobald das neue Spiel losgeht.', yes: 'Neues Spiel' }))) return;
  if (!lib.selectedPlaylist()) { backTo = 'setup'; show('music'); toast('Such dir zuerst die Musik aus.'); return; }
  show('setup');
});
$('#btnResume').addEventListener('click', () => { player.unlock(); const saved = play.savedGame(); if (saved) startGame(saved); });
$('#btnRejoin').addEventListener('click', () => { player.unlock(); const room = lastRoom(); if (room) rejoin(room.code); });
$('#btnMusic').addEventListener('click', () => { backTo = 'menu'; show('music'); });
$('#btnSettings').addEventListener('click', () => show('settings'));
$('#btnSkins').addEventListener('click', () => show('skins'));
$('#btnJoin').addEventListener('click', () => show('join'));

// ---------------------------------------------------------------- Spiel und Siegerehrung

let starting = false;
async function startGame(game) {
  if (starting) return;
  player.unlock();
  // Beim Aussuchen der Musik war man oft in Spotify: lieber mit einem frischen Player anfangen
  if (player.playsHere && (player.stale || performance.now() > 60_000)) {
    starting = true;
    const wait = setTimeout(toast, 600, 'Einen Moment …');
    play.storeGame(game);
    const reloads = await renew(0, true);
    clearTimeout(wait);
    if (reloads) return;
    starting = false;
  }
  openGame(game);
}
function openGame(game, from) {
  if (!game.log.length && from === undefined) setTimeout(fx, 250, 'start');
  if (!game.room) { if (host.isOpen()) host.closeRoom(); show('game'); play.openGame(game, from); return; }
  host.openRoom(me(), game.room);
  show('game');
  party.openParty({ dev: me().id, host: true, act: (a) => host.act(me().id, a), face: (f) => host.faceBlob(f) || f, unlock: () => player.unlock(), hostName: () => 'dir' });
  host.openGame(game, from);
}

/** Der bisherige Gastgeber ist weg, ab jetzt läuft die Runde auf diesem Handy. will: heritage() aus guest.js */
function becomeHost(will) {
  hostMany();
  host.inherit(me(), will);
  if (!will.game) { show('setup'); return; }
  will.game.room = will.code;
  openGame(will.game, will.from);
  if (!sp.isLoggedIn()) party.showError('Du bist jetzt Gastgeber. Damit die Musik weiterläuft, verbinde dieses Handy mit Spotify (Premium).', { login: true });
}

/** Songs für den Neustart: aktuelle Auswahl der Playlist, sonst die Songs aus der Partie selbst. */
function songsFor(game) {
  const list = lib.getPlaylist(game.playlist.id);
  return list ? lib.playableSongs(list) : Object.entries(game.songs).map(([id, s]) => ({ id, ...s }));
}

let finished = null;
function finish(game) {
  finished = game;
  show('end');
  claim(game, game.room ? me().id : '');
  openFinale(game, G.freshSongCount(game, songsFor(game))).then((done) => { if (done) celebrate(); });
}
function again(make) {
  try {
    if (!finished.room) { startGame(make(finished, songsFor(finished))); return; }
    // Bei mehreren Handys spielt mit, wer jetzt da ist
    const now = host.playersForGame();
    const solo = now.filter((p) => p.dev === me().id).length;
    if (!now.length) { toast('Gerade ist niemand verbunden.'); return; }
    const next = make({ ...finished, players: now, mode: solo > 1 ? 'turns' : finished.mode }, songsFor(finished));
    next.room = finished.room;
    startGame(next);
  } catch (e) { toast(e.message); }
}
$('#btnAgain').addEventListener('click', () => again(G.restartSame));
$('#btnFresh').addEventListener('click', () => again(G.restartFresh));
$('#btnHome').addEventListener('click', () => show(guest.isJoined() ? 'join' : 'menu'));

function openPause() {
  const g = guest.isJoined();
  play.pauseForMenu();
  host.pauseForMenu();
  $('#btnFinish').hidden = g;
  const code = g ? guest.roomCode() : host.isRunning() ? host.roomCode() : '';
  $('#pauseCode').hidden = !code;
  if (code) drawRoomCode($('#pauseCode'), code);
  const heir = !g && host.isRunning() && host.nextHost();
  $('#btnHandOver').hidden = !heir;
  if (heir) $('#handOverText').textContent = `${heir.name || 'Ein anderes Handy'} zum Gastgeber machen`;
  $('#leaveText').textContent = g ? 'Runde verlassen' : 'Zum Hauptmenü';
  $('#leaveInfo').textContent = g ? 'Mit dem Code kommst du wieder rein' : host.isRunning() ? 'Alle warten, nichts geht verloren' : 'Die Partie bleibt gespeichert';
  openSheet('sheet-pause');
}
$('#btnPause').addEventListener('click', openPause);
onClosed($('#sheet-pause'), () => { if (screen === 'game') { play.resumeFromMenu(); host.resumeFromMenu(); } });
$('#btnLeave').addEventListener('click', () => { if (guest.isJoined()) { closeSheet('sheet-pause'); leaveJoin(true); return; } show('menu'); closeSheet('sheet-pause'); });
$('#btnHandOver').addEventListener('click', async () => {
  const heir = host.nextHost();
  if (!heir) { toast('Gerade kann niemand übernehmen.'); return; }
  if (!(await ask({ title: 'Runde übergeben?', text: `${heir.name || 'Das andere Handy'} wird Gastgeber, dort läuft dann die Musik.${heir.sp ? '' : ' Dafür muss sich das Handy noch mit Spotify verbinden.'} Du spielst weiter mit.`, yes: 'Übergeben' }))) return;
  closeSheet('sheet-pause');
  if (!(await host.handOver())) toast('Das andere Handy hat sich nicht gemeldet. Du bleibst Gastgeber.');
});
$('#alertLogin').addEventListener('click', () => login());
$('#btnFinish').addEventListener('click', async () => {
  if (!(await ask({ title: 'Partie jetzt beenden?', text: 'Es gewinnt, wer gerade die meisten Karten hat.', yes: 'Beenden' }))) return;
  play.finishNow();
  host.finishNow();
  closeSheet('sheet-pause');
});

// Gerät wählen, wenn die Wiedergabe hakt: Partie ist gespeichert, danach geht es im Menü weiter
$('#alertDevices').addEventListener('click', () => { show('settings'); $('#deviceField').scrollIntoView({ block: 'start' }); });

// ---------------------------------------------------------------- Einstellungen: Spotify und Gerät

let profile = null;
let devices = [];
const DEVICE_TYPES = { Smartphone: 'Handy', Computer: 'Computer', Speaker: 'Lautsprecher', TV: 'Fernseher', Tablet: 'Tablet', CastAudio: 'Cast-Lautsprecher', CastVideo: 'Chromecast', AVR: 'Receiver', STB: 'TV-Box', GameConsole: 'Spielkonsole', Automobile: 'Auto' };

function openSettings() {
  $(`input[name=startMode][value="${settings.startMode}"]`).checked = true;
  const on = sp.isLoggedIn();
  $('#spConnect').hidden = on;
  $('#spForget').hidden = !on;
  $('#spLike').hidden = drawOffer($('#spLike'), () => login()) || !on;
  $('#deviceField').hidden = !on;
  drawSpotify();
  if (on) { drawDevices(); findDevices(); }
}

const spLogo = $('#spLogo').cloneNode(true);
function drawSpotify() {
  const name = profile && (profile.display_name || profile.id);
  const face = sp.isLoggedIn() && spotifyFace();
  $('#spLogo').replaceChildren(...(face ? [faceEl(face.url, face.name)] : spLogo.cloneNode(true).childNodes));
  $('#spStatus').textContent = sp.isLoggedIn() ? (name ? `Verbunden als ${name}` : 'Verbunden') : sp.needsFreshLogin() ? 'Verbindung gelöscht, bitte neu anmelden' : 'Nicht verbunden';
}

function drawDevices() {
  const pref = settings.device;
  const prefId = pref && pref !== 'browser' ? pref.id : 'browser';
  const rows = [{ id: 'browser', name: 'Dieses Handy', sub: sp.sdkProblem || 'Der Song läuft direkt hier in der App' }];
  for (const d of devices) {
    rows.push({ id: d.id, name: d.name, sub: (DEVICE_TYPES[d.type] || d.type) + (d.is_active ? ' · gerade aktiv' : '') });
  }
  if (!rows.some((r) => r.id === prefId)) rows.push({ id: prefId, name: pref.name, sub: 'gerade nicht erreichbar' });
  $('#deviceList').replaceChildren(...rows.map((r) => h('label', { class: 'opt' },
    h('input', { type: 'radio', name: 'device', value: r.id, 'data-name': r.name, checked: r.id === prefId }), h('span', {}, r.name, h('small', { text: r.sub })))));
}

async function findDevices() {
  const btn = $('#btnDevices');
  btn.disabled = true;
  btn.textContent = 'Suche …';
  try {
    if (!profile) profile = await loadAccount();
    devices = await player.getDevices();
  } catch (e) { toast(sp.explainError(e)); }
  btn.disabled = false;
  btn.textContent = 'Geräte suchen';
  drawSpotify();
  if (sp.isLoggedIn()) drawDevices(); else openSettings();
}
$('#btnDevices').addEventListener('click', findDevices);

$('#screen-settings').addEventListener('change', (e) => {
  const t = e.target;
  if (t.name === 'startMode') settings.startMode = t.value;
  else if (t.name === 'device') settings.device = t.value === 'browser' ? 'browser' : { id: t.value, name: t.dataset.name };
  else return;
  saveSettings();
});

// Toneffekte: ein Schalter hier und einer im Spielmenü
const sfx = [...document.querySelectorAll('[data-sfx]')];
function useSound() { setSound(settings.sound); sfx.forEach((x) => { x.checked = settings.sound; }); }
sfx.forEach((x) => x.addEventListener('change', () => {
  settings.sound = x.checked;
  saveSettings();
  useSound();
  sound('right'); // Hörprobe, wenn sie gerade eingeschaltet wurden
}));
useSound();

// „Akku sparen“: fast keine Bewegung mehr. Wirkt sofort und nur auf diesem Handy.
const saver = $('#saver');
saver.checked = settings.saver;
setSaver(settings.saver);
saver.addEventListener('change', () => { settings.saver = saver.checked; saveSettings(); setSaver(settings.saver); });
// Läuft hier gerade Musik, ist der Tonausgang sowieso an. Dann bleibt er in Ruhe
onRest((on) => { if (on && player.view !== 'playing' && player.view !== 'loading') restSound(); });

$('#btnProtocol').addEventListener('click', async () => {
  const text = `${APP_NAME}, ${navigator.userAgent}\nGerät: ${settings.device === 'browser' ? 'dieses Handy' : settings.device.name}\n${sp.protocol() || 'noch leer'}`;
  $('#protocolText').textContent = text;
  $('#protocolText').hidden = false;
  try { await navigator.clipboard.writeText(text); toast('Protokoll kopiert'); } catch { toast('Mach ein Foto vom Protokoll'); }
});

/** Verbindung zum Spotify-Konto löschen, danach komplett neue Anmeldung mit Kontoauswahl. */
$('#btnForget').addEventListener('click', async () => {
  const who = profile && (profile.display_name || profile.id);
  if (!(await ask({ title: 'Spotify-Verbindung löschen?', text: `${who ? `Verbunden ist „${who}“. ` : ''}Danach meldest du dich bei Spotify neu an und kannst ein anderes Konto wählen. Playlists und Jahre bleiben gespeichert.`, yes: 'Löschen' }))) return;
  try { if (sp.sdkPlayer) sp.sdkPlayer.disconnect(); } catch { /* egal */ }
  sp.forgetConnection();
  forgetAccount();
  settings.device = 'browser';
  saveSettings();
  sessionStorage.setItem('merryhits.toast', 'Spotify-Verbindung gelöscht. Melde dich jetzt neu an.');
  location.reload();
});

// ---------------------------------------------------------------- Start

initSheets();
initSound();
initSkin();
const menuDisc = () => document.querySelectorAll('.menu-disc [data-disc]').forEach((d) => fillDisc(d, t('disc')));
menuDisc();
onSkin(menuDisc);
initStage();
initFaces();
initReward();
initSkins();
initNews(() => { if (screen === 'menu') celebrate(); });
initLike();
play.initPlay({ player, onEnd: finish });
host.initHost({
  player,
  onState: (s) => { if (screen === 'game') party.showState(s); },
  onLive: (l) => party.showLive(l),
  onPeople: peopleChanged,
  onJoin: (p) => { sound('join'); toast(`${p.name || 'Ein Handy'} ist dabei`); },
  onLink: (on) => { drawRoom(); if (screen === 'game') party.setLost(!on); },
  onEnd: finish,
  onYear: ({ who, song, y }) => ask({ title: 'Jahr berichtigen?', text: `${who} meint, „${song.t}“ ist nicht von ${song.y}, sondern von ${y}.`, yes: `Ja, ${y}`, no: 'Nein' }),
  onReplaced: (code) => { closeSheet('sheet-pause'); followUp(code); },
});
initYearSheet();
initMusic();
initSetup({ onGo: startGame, onMusic: () => { backTo = 'setup'; show('music'); }, login: () => login(), allowLike: () => login(TO_SETUP) });
initJoin({ show, screen: () => screen, becomeHost, leaveRoom: () => { if (host.isOpen()) host.closeRoom(); } });
lib.onLibraryChange(() => { if (screen === 'menu') drawMenu(); });
window.addEventListener('hashchange', () => { if (codeFromLink() && screen !== 'join') show('join'); });
// Handys erlauben Ton nur nach einer Berührung. Jeder Tipp zählt, auch wenn der Player erst später bereit ist.
document.addEventListener('click', () => player.unlock(), true);
window.addEventListener('online', () => { wakeSources(); lib.checker.resume(); });
setInterval(() => lib.checker.resume(), 30_000); // nach einer Störung von selbst weiterprüfen

/** Ein Gast hat sich nur für sein Bild angemeldet: Bild holen und die Anmeldung gleich wieder wegwerfen. */
async function fetchFace() {
  try {
    await loadAccount();
    toast(spotifyFace() ? 'Spotify-Bild übernommen' : 'Dein Spotify-Konto hat kein Profilbild');
  } catch (e) {
    toast(e.status === 403 ? 'Dieses Spotify-Konto ist für die App nicht freigeschaltet. Nimm ein Foto oder eine Figur.' : 'Das Bild ließ sich nicht holen. Nimm ein Foto oder eine Figur.');
  }
  sp.logout();
}

/** Gerade angemeldet: Ist das Konto für die App freigeschaltet? Sonst gilt es nicht als verbunden. */
async function welcome(asGuest) {
  try { profile = await loadAccount(); } catch (e) {
    if (e.status === 403) {
      sp.logout();
      toast(asGuest ? 'Dieses Spotify-Konto ist für die App nicht freigeschaltet. Mitspielen geht trotzdem, nur Songs speichern nicht.' : sp.explainError(e));
      return;
    }
  }
  toast(t('connected'));
  burst($('.menu-disc'), 70);
}

(async function boot() {
  const was = whereWasI(); // gleich merken, show() überschreibt es
  history.replaceState(null, '', location.href);
  sessionStorage.removeItem('merryhits.retry');
  show('menu');
  const r = await sp.handleRedirect().catch((e) => ({ error: e.message }));
  const toSetup = !!r && r.returnTo === TO_SETUP;
  if (r && r.returnTo && !toSetup) history.replaceState(null, '', location.pathname + r.returnTo);
  if (r) {
    if (r.error) toast(r.error);
    else if (r.faceOnly) await fetchFace();
    else await welcome(!!codeFromLink());
    drawMenu();
  }
  const note = sessionStorage.getItem('merryhits.toast');
  if (note) { sessionStorage.removeItem('merryhits.toast'); toast(note); }
  if (codeFromLink()) { show('join'); lib.resumeChecks(); return; }
  if (sp.isLoggedIn()) { player.warmUp(); if (!profile) loadAccount().then((x) => { profile = x; }, () => {}); }
  if (toSetup && sp.isLoggedIn()) { show('setup'); lib.resumeChecks(); return; }
  const fresh = sessionStorage.getItem(FRESH);
  sessionStorage.removeItem(FRESH);
  const saved = fresh && sp.isLoggedIn() && play.savedGame();
  if (saved) openGame(saved, JSON.parse(fresh).from);
  else if (!autoReturn()) {
    const running = was === 'game' && play.savedGame();
    if (running && (sp.isLoggedIn() || running.room)) openGame(running);
    else if (was === 'setup' && sp.isLoggedIn()) show('setup');
  }
  lib.resumeChecks();
})();
