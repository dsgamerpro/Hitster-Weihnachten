// Spotify-Anbindung ohne eigenen Server: Login per Authorization Code + PKCE,
// Web API für Wiedergabe und Playlists, Web Playback SDK für Musik direkt im Browser.
import { isLateAlbum, isOtherVersion, liveAlbum } from './years.js?v=18';
import { APP_NAME, SPOTIFY_CLIENT_ID } from './config.js?v=18';
import { loadScript, sleep } from './common.js?v=18';

// Eigener Präfix: Alle Seiten unter dsgamerpro.github.io teilen sich denselben localStorage.
const LS_TOKEN = 'merryhits.spotify.token';
const LS_PKCE = 'merryhits.spotify.pkce';
const LS_FRESH = 'merryhits.spotify.fresh'; // nach „Verbindung löschen“: nächste Anmeldung komplett neu
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';

const LIBRARY = ['user-library-read', 'user-library-modify']; // Lieblingssongs, erst seit Version 11 dabei
export const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
  ...LIBRARY,
].join(' ');

export class SpotifyError extends Error {
  constructor(message, { status = 0, reason = '' } = {}) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

/** Die Redirect-URI ist immer der App-Ordner, z. B. https://dsgamerpro.github.io/Hitster-Weihnachten/ */
export function redirectUri() {
  return location.origin + location.pathname.replace(/[^/]*$/, '');
}

export function getClientId() {
  return SPOTIFY_CLIENT_ID.trim();
}
export function isConfigured() {
  return /^[0-9a-f]{32}$/i.test(getClientId());
}

function loadToken() {
  try { return JSON.parse(localStorage.getItem(LS_TOKEN) || 'null'); } catch { return null; }
}
function saveToken(t) { localStorage.setItem(LS_TOKEN, JSON.stringify(t)); }

export function isLoggedIn() {
  const t = loadToken();
  return !!(t && t.refresh_token && t.client_id === getClientId());
}

/** Darf die App Songs im verbundenen Konto speichern? Ältere Anmeldungen haben dieses Recht noch nicht. */
export function canSave() {
  if (!isLoggedIn()) return false;
  const granted = String(loadToken().scope || '').split(' ');
  return LIBRARY.every((s) => granted.includes(s));
}

export function logout() {
  localStorage.removeItem(LS_TOKEN);
}

/**
 * Verbindung zum Spotify-Konto komplett löschen (z. B. falsches Konto verbunden).
 * Die nächste Anmeldung meldet Spotify im Browser erst ab und zeigt dann die
 * Anmeldung mit Kontoauswahl, damit niemand automatisch wieder im alten Konto landet.
 */
export function forgetConnection() {
  localStorage.removeItem(LS_TOKEN);
  localStorage.removeItem(LS_PKCE);
  localStorage.setItem(LS_FRESH, '1');
}

export function needsFreshLogin() {
  return localStorage.getItem(LS_FRESH) === '1';
}

function randomString(len) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

async function sha256Base64Url(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Zur Spotify-Anmeldung weiterleiten. Nach dem Login landet man wieder in der App.
 * returnTo: Anhang der Adresse, z. B. '#spiel=…'. faceOnly: nur Name und Bild, ohne weitere Rechte
 */
export async function login(returnTo = '', { faceOnly = false } = {}) {
  if (!isConfigured()) throw new SpotifyError('Spotify ist noch nicht eingerichtet.');
  const verifier = randomString(64);
  const state = randomString(16);
  localStorage.setItem(LS_PKCE, JSON.stringify({ verifier, state, returnTo, faceOnly, at: Date.now() }));
  const params = new URLSearchParams({
    client_id: getClientId(),
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: await sha256Base64Url(verifier),
    scope: SCOPES,
    state,
  });
  if (faceOnly) params.delete('scope');
  const authorizeUrl = 'https://accounts.spotify.com/authorize?' + params.toString();
  if (!needsFreshLogin()) { location.assign(authorizeUrl); return; }
  // Komplett neu: Spotify zeigt die Kontoauswahl, vorher wird Spotify in diesem Browser abgemeldet.
  params.set('show_dialog', 'true');
  const freshUrl = 'https://accounts.spotify.com/authorize?' + params.toString();
  location.assign('https://accounts.spotify.com/logout?continue=' + encodeURIComponent(freshUrl));
}

/**
 * Nach der Rückkehr von Spotify den Code gegen Tokens tauschen.
 * Gibt null zurück, wenn die Seite nicht von Spotify aufgerufen wurde.
 */
export async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return null;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LS_PKCE) || 'null'); } catch { /* egal */ }
  localStorage.removeItem(LS_PKCE);
  history.replaceState(null, '', location.pathname + location.hash);

  const returnTo = (saved && saved.returnTo) || '';
  if (q.get('error')) {
    return { returnTo, error: q.get('error') === 'access_denied' ? 'Anmeldung abgebrochen.' : 'Spotify-Fehler: ' + q.get('error') };
  }
  if (!saved || saved.state !== q.get('state')) return { error: 'Anmeldung abgelaufen. Bitte nochmal verbinden.' };

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: q.get('code'),
      redirect_uri: redirectUri(),
      client_id: getClientId(),
      code_verifier: saved.verifier,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { returnTo, error: 'Anmeldung fehlgeschlagen: ' + (data.error_description || data.error || res.status) };
  saveToken({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    granted_at: Date.now(),
    scope: data.scope || (saved.faceOnly ? '' : SCOPES),
    client_id: getClientId(),
  });
  localStorage.removeItem(LS_FRESH);
  return { ok: true, returnTo, faceOnly: !!saved.faceOnly };
}

let refreshing = null;
async function refreshToken(t) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: getClientId() }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.error === 'invalid_grant' || res.status === 400) logout();
    throw new SpotifyError('Spotify-Anmeldung abgelaufen. Bitte neu verbinden.', { status: 401, reason: 'LOGIN_EXPIRED' });
  }
  const next = {
    ...t,
    access_token: data.access_token,
    refresh_token: data.refresh_token || t.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    scope: data.scope || t.scope || '',
  };
  saveToken(next);
  return next.access_token;
}

export async function getAccessToken({ force = false } = {}) {
  const t = loadToken();
  if (!t || !isLoggedIn()) throw new SpotifyError('Nicht mit Spotify verbunden.', { status: 401, reason: 'NOT_LOGGED_IN' });
  if (!force && t.expires_at - 60_000 > Date.now()) return t.access_token;
  if (!refreshing) refreshing = refreshToken(t).finally(() => { refreshing = null; });
  return refreshing;
}

/** Spotify Web API aufrufen. Gibt JSON oder null (bei leerer Antwort) zurück. */
// Technik-Protokoll: die letzten Schritte der Wiedergabe, damit sich ein Fehler vom Handy nachvollziehen lässt.
// Liegt nur auf diesem Gerät und enthält keine Zugangsdaten.
const LS_LOG = 'merryhits.protokoll';
let steps = [];
try { steps = JSON.parse(localStorage.getItem(LS_LOG)) || []; } catch { /* leer anfangen */ }
export function note(text) {
  steps.push(`${new Date().toTimeString().slice(0, 8)} ${text}`);
  steps = steps.slice(-120);
  try { localStorage.setItem(LS_LOG, JSON.stringify(steps)); } catch { /* egal */ }
}
export const protocol = () => steps.join('\n');

export async function api(path, { method = 'GET', query, body } = {}, _retry = 0) {
  const token = await getAccessToken({ force: _retry === 1 });
  const url = 'https://api.spotify.com/v1' + path + (query ? '?' + new URLSearchParams(query).toString() : '');
  const res = await fetch(url, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (method !== 'GET' && path.startsWith('/me/player')) note(`${path.slice(10) || '/transfer'} → ${res.status}`);
  if (res.status === 401 && _retry === 0) return api(path, { method, query, body }, 1);
  if (res.status === 429 && _retry < 2) {
    const wait = Math.min(10, parseInt(res.headers.get('Retry-After') || '2', 10) || 2);
    await sleep(wait * 1000);
    return api(path, { method, query, body }, 2);
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const msg = (data && data.error && (data.error.message || data.error)) || res.statusText || 'Fehler';
    throw new SpotifyError(String(msg), { status: res.status, reason: (data && data.error && data.error.reason) || '' });
  }
  return data;
}

/** Verständliche deutsche Fehlermeldung für die Oberfläche. */
export function explainError(e) {
  const status = e && e.status;
  const reason = (e && e.reason) || '';
  const msg = String((e && e.message) || '');
  if (reason === 'PREMIUM_REQUIRED' || /premium/i.test(msg)) return 'Zum Abspielen braucht das Spotify-Konto Premium.';
  if (reason === 'NO_ACTIVE_DEVICE' || status === 404) return 'Spotify hat den Player gerade nicht gefunden. Tipp auf „Nochmal versuchen“.';
  if (status === 403 && /registered|developer dashboard|not.*allow/i.test(msg)) {
    return 'Dieses Spotify-Konto ist für die App nicht freigeschaltet. Trag es im Spotify-Developer-Dashboard unter „User Management“ ein.';
  }
  if (status === 403) return 'Spotify hat die Aktion abgelehnt (403). Ist das Konto im Developer-Dashboard freigeschaltet und hat Premium?';
  if (status === 401) return msg || 'Bitte neu mit Spotify verbinden.';
  if (status === 429) return 'Spotify bremst gerade (zu viele Anfragen). Kurz warten.';
  if (!status) return 'Keine Verbindung zu Spotify. Bist du online?';
  return 'Spotify-Fehler: ' + msg;
}

// ---------------------------------------------------------------- Web Playback SDK

export const PLAYER_NAME = APP_NAME;
export let sdkPlayer = null;
export let sdkProblem = '';
export let sdkId = ''; // Geräte-ID. Nach einem Verbindungsabbruch kann Spotify eine neue vergeben, deshalb nie eine Kopie aufheben.
let sdkPromise = null;
let handlers = {};

/**
 * Startet den Spotify-Player im Browser, einmal pro Seite. Liefert die Geräte-ID, sobald er bereit ist.
 * onState bekommt jede Zustandsänderung, onAutoplayFailed meldet blockierten Ton.
 * Fehler mit lost: Eine frisch geladene Seite hilft. Ohne lost liegt es am Browser oder am Konto.
 */
export function initSdk(newHandlers) {
  if (newHandlers) handlers = newHandlers;
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      let timer;
      const fail = (text, lost = false) => {
        clearTimeout(timer);
        note('Browser-Player: ' + text);
        sdkProblem = text;
        reject(Object.assign(new SpotifyError(text), { lost }));
      };
      timer = setTimeout(() => fail('Der Spotify-Player startet nicht.', true), 15000);
      window.onSpotifyWebPlaybackSDKReady = () => {
        const player = new window.Spotify.Player({
          name: PLAYER_NAME,
          volume: 1,
          getOAuthToken: (cb) => { getAccessToken().then(cb, () => {}); },
        });
        sdkPlayer = player;
        player.addListener('ready', ({ device_id }) => { clearTimeout(timer); note('Browser-Player bereit'); sdkId = device_id; sdkProblem = ''; resolve(); });
        player.addListener('not_ready', () => { note('Browser-Player weg'); sdkProblem = 'Spotify-Player im Browser ist offline.'; });
        player.addListener('initialization_error', ({ message }) => fail('Dieser Browser kann Spotify nicht direkt abspielen. (' + message + ')'));
        player.addListener('authentication_error', () => fail('Spotify-Anmeldung abgelaufen. Bitte neu verbinden.'));
        player.addListener('account_error', () => fail('Zum Abspielen im Browser braucht das Spotify-Konto Premium.'));
        player.addListener('playback_error', ({ message }) => { note('Abspielfehler: ' + message); });
        player.addListener('autoplay_failed', () => { note('Ton braucht einen Tipp'); handlers.onAutoplayFailed && handlers.onAutoplayFailed(); });
        player.addListener('player_state_changed', (st) => { handlers.onState && handlers.onState(st); });
        player.connect().then((ok) => { if (!ok) fail('Spotify-Player konnte sich nicht verbinden.', true); });
      };
      loadScript(SDK_URL).catch(() => fail('Spotify-Player konnte nicht geladen werden.', true));
    });
    sdkPromise.catch(() => { /* Fehler wird beim Abspielen gemeldet */ });
  }
  return sdkPromise.then(() => sdkId);
}

/** Zustand des Browser-Players. Ein eingeschlafener Player antwortet manchmal nie, deshalb mit Frist. */
export function sdkState() {
  if (!sdkPlayer) return Promise.resolve(null);
  return Promise.race([sdkPlayer.getCurrentState(), sleep(1500).then(() => null)]);
}

/** Muss direkt in einem Tipp/Klick aufgerufen werden, damit Handys Ton erlauben. */
export function activateSdkElement() {
  try { sdkPlayer && sdkPlayer.activateElement && sdkPlayer.activateElement(); } catch { /* egal */ }
}

// ---------------------------------------------------------------- Lieblingssongs

const asUri = (id) => ({ uris: `spotify:track:${id}` });
export async function isTrackSaved(id) { const r = await api('/me/library/contains', { query: asUri(id) }); return !!(r && r[0]); }
export const saveTrack = (id) => api('/me/library', { method: 'PUT', query: asUri(id) });
export const unsaveTrack = (id) => api('/me/library', { method: 'DELETE', query: asUri(id) });

// ---------------------------------------------------------------- Playlists

const NOT_YOURS = 'PLAYLIST_NOT_YOURS';

/** Name, Bild und Besitzer einer Playlist. */
export function getPlaylistMeta(playlistId) {
  return api(`/playlists/${playlistId}`, { query: { fields: 'id,name,images,snapshot_id,collaborative,owner(id,display_name)' } });
}

/** Alle Songs einer Playlist holen. Spotify gibt nur eigene und gemeinsame Playlists heraus. */
export async function getPlaylistTracks(playlistId, onProgress) {
  const out = [];
  let offset = 0;
  for (let page = 0; page < 40; page++) {
    const data = await api(`/playlists/${playlistId}/items`, { query: { limit: '50', offset: String(offset) } });
    if (!data || !Array.isArray(data.items)) throw new SpotifyError('Diese Playlist gehört dir nicht.', { status: 403, reason: NOT_YOURS });
    for (const it of data.items) {
      const tr = it && (it.item || it.track);
      if (tr && tr.type === 'track' && tr.id && !tr.is_local && tr.is_playable !== false) out.push(tr);
    }
    offset += data.items.length;
    onProgress && onProgress(offset, data.total || offset);
    if (!data.next || !data.items.length) break;
  }
  return out;
}

/** Playlists des angemeldeten Kontos, deren Songs Spotify herausgibt. */
export async function getMyPlaylists() {
  const me = await api('/me');
  const out = [];
  let offset = 0;
  for (let page = 0; page < 10; page++) {
    const data = await api('/me/playlists', { query: { limit: '50', offset: String(offset) } });
    const items = (data && data.items) || [];
    for (const p of items) {
      if (!p || !p.id || !(p.collaborative || (p.owner && me && p.owner.id === me.id))) continue;
      const count = (p.items && p.items.total) ?? (p.tracks && p.tracks.total) ?? null;
      out.push({ id: p.id, name: p.name || 'Ohne Namen', img: (p.images && p.images[0] && p.images[0].url) || '', count });
    }
    offset += items.length;
    if (!data || !data.next || !items.length) break;
  }
  return out;
}

/** Fehlermeldung beim Laden einer Playlist (404 heißt hier etwas anderes als beim Abspielen). */
export function explainPlaylistError(e) {
  const status = e && e.status;
  const msg = String((e && e.message) || '');
  if (e && e.reason === NOT_YOURS) {
    return 'Spotify gibt nur Playlists heraus, die dir gehören. Öffne die Playlist in Spotify, tippe auf „…“ → „Zu anderer Playlist hinzufügen“ → „Neue Playlist“ und füge den Link der neuen Playlist hier ein.';
  }
  if (status === 404) return 'Diese Playlist hat Spotify nicht gefunden. Playlists von Spotify selbst lassen sich nicht laden. Kopier die Songs in eine eigene Playlist und nimm deren Link.';
  if (status === 403 && !/registered|developer dashboard|not.*allow/i.test(msg)) return explainPlaylistError({ reason: NOT_YOURS });
  return explainError(e);
}

/** Song aus der Spotify-Antwort in das Format der App bringen. */
/** „Song - Remastered 2011“, „Song (2009 Remaster)“ → „Song“: Der Zusatz stört auf den Karten nur. */
const REMASTER = /\s*(?:[-–—]\s*|[([]\s*)(?:\d{4}\s+)?(?:digital(?:ly)?\s+)?remaster(?:ed)?(?:\s+(?:version|\d{4}))*\s*[)\]]?\s*$/i;

/** Im Katalog suchen, z. B. track:"…" artist:"…" year:1900-1990 */
export async function searchTracks(q) {
  const r = await api('/search', { query: { q, type: 'track', limit: '10' } });
  return (r && r.tracks && r.tracks.items) || [];
}

export function toSong(track) {
  const images = (track.album && track.album.images) || [];
  const mid = images.find((i) => i.width && i.width <= 320) || images[1] || images[0];
  const name = String(track.name || '').replace(REMASTER, '') || 'Ohne Titel';
  const live = isOtherVersion(name) ? '' : liveAlbum(track.album, track.artists && track.artists[0] && track.artists[0].name);
  return {
    id: track.id,
    t: live ? `${name} - ${live}` : name, // eine andere Aufnahme als das Original, also auch ein anderes Jahr
    a: (track.artists || []).map((a) => a.name).filter(Boolean).join(', '),
    s: parseInt(track.album && track.album.release_date, 10) || 0,
    d: track.duration_ms || 0,
    ...(track.external_ids && track.external_ids.isrc ? { i: track.external_ids.isrc } : {}), // verrät oft das Jahr der Aufnahme, siehe years.js
    ...(isLateAlbum(track.album) ? { k: 1 } : {}), // Sampler oder Best-of: Das Albumjahr sagt nichts
    c: (mid && mid.url) || '',
  };
}
