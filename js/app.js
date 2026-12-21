// Start der App: Bildschirme wechseln, Hauptmenü, Einstellungen, Spotify-Anmeldung.
import * as sp from './spotify.js?v=6';
import * as lib from './library.js?v=6';
import * as G from './game.js?v=6';
import * as play from './play.js?v=6';
import { Player } from './player.js?v=6';
import { initMusic, openMusic } from './music.js?v=6';
import { initSetup, openSetup } from './setup.js?v=6';
import { openFinale, stopFinale } from './finale.js?v=6';
import { setSound, initSound, sound } from './sound.js?v=6';
import { $, h, toast, snowburst, initSheets, openSheet, closeSheet, ask, fillDisc, plural } from './ui.js?v=6';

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
  onView: (v) => { play.drawPlayer(v); if (v === 'playing') tidyUp(); },
  onError: (text, opts) => play.showPlayError(text, opts),
  onNotice: toast,
  onStale: () => { if (screen === 'game' && play.canRenew()) renew(player.position() * 1000, true); },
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

const SCREENS = ['menu', 'music', 'setup', 'settings', 'game', 'end'];
let screen = 'menu';
let backTo = 'menu'; // von der Musikauswahl zurück zum Menü oder zum Spielaufbau

function show(name) {
  const from = screen;
  if (name !== from) {
    if (from === 'game') play.leaveGame();
    if (from === 'end') stopFinale();
  }
  screen = name;
  document.body.dataset.screen = name;
  SCREENS.forEach((s) => { $('#screen-' + s).hidden = s !== name; });
  window.scrollTo(0, 0);
  if (name === 'menu') drawMenu();
  if (name === 'music') openMusic();
  if (name === 'setup') openSetup();
  if (name === 'settings') openSettings();
  // Damit die Zurück-Taste (Android) und Wischen in der App bleiben und sie nicht schließen
  if (name !== 'menu' && !(history.state && history.state.inside)) history.pushState({ inside: true }, '');
}

function goBack() {
  if (screen === 'music') show(backTo);
  else show('menu');
}

window.addEventListener('popstate', () => {
  const open = [...document.querySelectorAll('dialog[open]')].pop();
  if (open) { open.close(); history.pushState({ inside: true }, ''); return; }
  if (screen === 'menu') return;
  if (screen === 'game') { history.pushState({ inside: true }, ''); openPause(); return; }
  goBack();
});

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-back]')) goBack();
  else if (e.target.closest('[data-login]')) login();
});

function login() {
  if (!sp.isConfigured()) { toast('Spotify ist nicht eingerichtet: In js/config.js fehlt die Client ID.'); return; }
  sp.login().catch((e) => toast(e.message));
}

// ---------------------------------------------------------------- Hauptmenü

function drawMenu() {
  const saved = play.savedGame();
  const list = lib.selectedPlaylist();
  const ready = sp.isLoggedIn();
  $('#btnResume').hidden = !saved || !ready;
  if (saved) $('#resumeInfo').textContent = `Runde ${saved.round}, ${G.activePlayer(saved).name} ist dran`;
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
  show('game');
  play.openGame(game, from);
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
  openFinale(game, G.freshSongCount(game, songsFor(game)));
}
function again(make) {
  try { startGame(make(finished, songsFor(finished))); } catch (e) { toast(e.message); }
}
$('#btnAgain').addEventListener('click', () => again(G.restartSame));
$('#btnFresh').addEventListener('click', () => again(G.restartFresh));
$('#btnHome').addEventListener('click', () => show('menu'));

function openPause() { play.pauseForMenu(); openSheet('sheet-pause'); }
$('#btnPause').addEventListener('click', openPause);
$('#sheet-pause').addEventListener('close', () => { if (screen === 'game') play.resumeFromMenu(); });
$('#btnLeave').addEventListener('click', () => { show('menu'); closeSheet('sheet-pause'); });
$('#btnFinish').addEventListener('click', async () => {
  if (!(await ask({ title: 'Partie jetzt beenden?', text: 'Es gewinnt, wer gerade die meisten Karten hat.', yes: 'Beenden' }))) return;
  play.finishNow();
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
  $('#deviceField').hidden = !on;
  drawSpotify();
  if (on) { drawDevices(); findDevices(); }
}

function drawSpotify() {
  const name = profile && (profile.display_name || profile.id);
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
    if (!profile) profile = await sp.api('/me');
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

$('#btnProtocol').addEventListener('click', async () => {
  const text = `Merry Hits, ${navigator.userAgent}\nGerät: ${settings.device === 'browser' ? 'dieses Handy' : settings.device.name}\n${sp.protocol() || 'noch leer'}`;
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
  settings.device = 'browser';
  saveSettings();
  sessionStorage.setItem('merryhits.toast', 'Spotify-Verbindung gelöscht. Melde dich jetzt neu an.');
  location.reload();
});

// ---------------------------------------------------------------- Start

initSheets();
initSound();
document.querySelectorAll('.menu-disc [data-disc]').forEach((d) => fillDisc(d, 'Ho ho'));
play.initPlay({ player, onEnd: finish });
initMusic();
initSetup({ onGo: startGame, onMusic: () => { backTo = 'setup'; show('music'); } });
lib.onLibraryChange(() => { if (screen === 'menu') drawMenu(); });
// Handys erlauben Ton nur nach einer Berührung. Jeder Tipp zählt, auch wenn der Player erst später bereit ist.
document.addEventListener('click', () => player.unlock(), true);
window.addEventListener('online', () => lib.checker.resume());
setInterval(() => lib.checker.resume(), 30_000); // nach einer Störung von selbst weiterprüfen

(async function boot() {
  history.replaceState(null, '', location.href);
  sessionStorage.removeItem('merryhits.retry');
  show('menu');
  const r = await sp.handleRedirect().catch((e) => ({ error: e.message }));
  if (r) {
    drawMenu();
    if (r.error) toast(r.error);
    else { toast('Ho ho ho! Spotify ist verbunden.'); snowburst($('.menu-disc'), 70); }
  }
  const note = sessionStorage.getItem('merryhits.toast');
  if (note) { sessionStorage.removeItem('merryhits.toast'); toast(note); }
  if (sp.isLoggedIn()) player.warmUp();
  const fresh = sessionStorage.getItem(FRESH);
  sessionStorage.removeItem(FRESH);
  const saved = fresh && sp.isLoggedIn() && play.savedGame();
  if (saved) openGame(saved, JSON.parse(fresh).from);
  lib.resumeChecks();
})();
