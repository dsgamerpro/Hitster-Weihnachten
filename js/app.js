// Start der App: Bildschirme wechseln, Hauptmenü, Einstellungen, Spotify-Anmeldung.
import { APP_NAME } from './config.js?v=14';
import * as sp from './spotify.js?v=14';
import * as lib from './library.js?v=14';
import * as G from './game.js?v=14';
import * as play from './play.js?v=14';
import { Player } from './player.js?v=14';
import { initMusic, openMusic } from './music.js?v=14';
import { initSetup, openSetup, drawRoom, peopleChanged } from './setup.js?v=14';
import * as host from './host.js?v=14';
import * as party from './party.js?v=14';
import { initStage } from './stage.js?v=14';
import { initJoin, openJoin, leaveJoin, codeFromLink } from './join.js?v=14';
import * as guest from './guest.js?v=14';
import { initFaces, loadAccount, forgetAccount, spotifyFace, faceEl, me } from './faces.js?v=14';
import { openFinale, stopFinale } from './finale.js?v=14';
import { setSound, initSound, sound } from './sound.js?v=14';
import { t, initSkin, onSkin, SKINS, currentSkin, useSkin, isLocked } from './skin.js?v=14';
import { initReward, claim, celebrate, built, openShop, redeem } from './reward.js?v=14';
import { initLike, drawOffer } from './like.js?v=14';
import { $, h, icon, toast, burst, fx, animate, onClosed, initSheets, openSheet, closeSheet, ask, fillDisc, plural } from './ui.js?v=14';

// ---------------------------------------------------------------- Einstellungen

const SETTINGS_KEY = 'merryhits.settings';
const settings = { startMode: 'zero', device: 'browser', sound: true, v: 5 };
let tidyRepeat = false; // Version 4 hat in Spotify „Song wiederholen“ eingeschaltet
try {
  const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  if (s.startMode === 'random') settings.startMode = 'random';
  if (s.sound === false) settings.sound = false;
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

const SCREENS = ['menu', 'music', 'setup', 'settings', 'game', 'end', 'join'];
let screen = 'menu';
let backTo = 'menu'; // von der Musikauswahl zurück zum Menü oder zum Spielaufbau

function show(name) {
  const from = screen;
  if (name !== from) {
    if (from === 'game') { play.leaveGame(); party.closeParty(); if (name !== 'end') host.suspend(); }
    if (from === 'end') { stopFinale(); if (name !== 'game') host.toLobby(); }
  }
  screen = name;
  document.body.dataset.screen = name;
  SCREENS.forEach((s) => { $('#screen-' + s).hidden = s !== name; });
  window.scrollTo(0, 0);
  if (name === 'menu') { drawMenu(); setTimeout(() => { if (screen === 'menu') celebrate(); }, 700); } // falls die Feier noch aussteht
  if (name === 'music') openMusic();
  if (name === 'setup') openSetup();
  if (name === 'settings') openSettings();
  if (name === 'join') openJoin();
  // Damit die Zurück-Taste (Android) und Wischen in der App bleiben und sie nicht schließen
  if (name !== 'menu' && !(history.state && history.state.inside)) history.pushState({ inside: true }, '');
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
  $('#menuSpotify').textContent = ready ? 'Spotify ist verbunden' : 'Spotify ist nicht verbunden';
}

$('#btnStart').addEventListener('click', async () => {
  player.unlock();
  if (!sp.isLoggedIn()) { login(); return; }
  if (play.savedGame() && !(await ask({ title: 'Neues Spiel beginnen?', text: 'Die gespeicherte Partie wird gelöscht, sobald das neue Spiel losgeht.', yes: 'Neues Spiel' }))) return;
  if (!lib.selectedPlaylist()) { backTo = 'setup'; show('music'); toast('Such dir zuerst die Musik aus.'); return; }
  show('setup');
});
$('#btnResume').addEventListener('click', () => { player.unlock(); const saved = play.savedGame(); if (saved) startGame(saved); });
$('#btnMusic').addEventListener('click', () => { backTo = 'menu'; show('music'); });
$('#btnSettings').addEventListener('click', () => show('settings'));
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
  $('#leaveText').textContent = g ? 'Runde verlassen' : 'Zum Hauptmenü';
  $('#leaveInfo').textContent = g ? 'Mit dem Code kommst du wieder rein' : host.isRunning() ? 'Die Partie bleibt gespeichert, alle machen Pause' : 'Die Partie bleibt gespeichert';
  openSheet('sheet-pause');
}
$('#btnPause').addEventListener('click', openPause);
onClosed($('#sheet-pause'), () => { if (screen === 'game') { play.resumeFromMenu(); host.resumeFromMenu(); } });
$('#btnLeave').addEventListener('click', () => { if (guest.isJoined()) { closeSheet('sheet-pause'); leaveJoin(true); return; } show('menu'); closeSheet('sheet-pause'); });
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
  $('#codeForm').hidden = true;
  drawSkins();
  if (on) { drawDevices(); findDevices(); }
}

function drawSkins() {
  $('#skins').replaceChildren(...SKINS.map((s) => (isLocked(s) ? lockedTile(s) : h('label', { class: `tile skin ${s.lock ? `prize ${s.lock.look || ''}` : ''}` }, h('input', { type: 'radio', name: 'skin', value: s.id, checked: s === currentSkin() }),
    h('span', {}, h('img', { src: `${s.icons}/icon.svg`, alt: '', width: 56, height: 56 }), h('b', { text: s.label }), h('small', { text: s.about }))))));
}
/** Noch gesperrt: Schattenriss mit Schloss und dem Hinweis, wie man das Design bekommt. Mit einer Baustelle (Werkstatt, Leitung) geht es dorthin. */
function lockedTile(s) {
  const { how, look = '', shadow, parts, words } = s.lock;
  const got = parts ? built(s).length : 0;
  const state = parts ? `${got} von ${parts.length} ${words.many}` : '';
  return h('button', { type: 'button', class: `tile skin prize locked ${look}`, 'data-sound': parts ? 'tap' : 'pass', 'aria-label': `${s.label}, noch gesperrt. ${how}.${parts ? ` Bisher ${state}. ${words.open}` : ''}`, onclick: (e) => {
    if (parts) { openShop(s); return; }
    toast(`Noch gesperrt. ${how}.`);
    animate(e.currentTarget, [0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, fill: 'none' });
  } }, h('span', {}, h('img', { src: shadow, alt: '', width: 64, height: 64 }), h('b', { text: s.label }),
    h('small', {}, how, parts && h('em', { style: `--part:${got / parts.length}` }), parts && h('strong', { text: state })), icon('lock')));
}

// Geheimer Code: Fünfmal schnell auf „Design“ tippen, dann erscheint ein kleines Feld
let taps = 0;
let lastTap = 0;
$('#skinTitle').addEventListener('click', () => {
  taps = Date.now() - lastTap < 900 ? taps + 1 : 1;
  lastTap = Date.now();
  if (taps < 5) return;
  taps = 0;
  if (!SKINS.some(isLocked)) { toast('Hier ist schon alles freigeschaltet.'); return; }
  $('#codeText').value = '';
  $('#codeForm').hidden = false;
  $('#codeText').focus();
});
$('#codeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const field = $('#codeText');
  if (!field.value.trim()) return;
  const news = SKINS.filter(isLocked).map((s) => s.label);
  if (!(await redeem(field.value))) {
    toast('Der Code stimmt nicht.');
    animate(field, [0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, fill: 'none' });
    return;
  }
  field.blur();
  $('#codeForm').hidden = true;
  drawSkins();
  const prize = $('#skins .prize');
  prize.scrollIntoView({ block: 'center' });
  sound('unlock');
  burst(prize);
  toast(`Freigeschaltet: ${news.join(', ').replace(/, ([^,]*)$/, ' und $1')}`);
});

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
  else if (t.name === 'skin') { useSkin(t.value); sound('start'); fx('worn'); return; } // so klingt das neue Design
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
});
initMusic();
initSetup({ onGo: startGame, onMusic: () => { backTo = 'setup'; show('music'); }, login: () => login(), allowLike: () => login(TO_SETUP), home: sp.redirectUri });
initJoin({ show, screen: () => screen, leaveRoom: () => { if (host.isOpen()) host.closeRoom(); } });
lib.onLibraryChange(() => { if (screen === 'menu') drawMenu(); });
window.addEventListener('hashchange', () => { if (codeFromLink() && screen !== 'join') show('join'); });
// Handys erlauben Ton nur nach einer Berührung. Jeder Tipp zählt, auch wenn der Player erst später bereit ist.
document.addEventListener('click', () => player.unlock(), true);
window.addEventListener('online', () => lib.checker.resume());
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
  lib.resumeChecks();
})();
