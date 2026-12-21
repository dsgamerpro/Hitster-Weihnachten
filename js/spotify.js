// Spotify-Anbindung ohne eigenen Server: Login per Authorization Code + PKCE,
// Web API für Wiedergabe und Playlists, Web Playback SDK für Musik direkt im Browser.
import { SPOTIFY_CLIENT_ID } from './config.js?v=4';
import { loadScript, sleep } from './common.js?v=4';

// Eigener Präfix: Alle Seiten unter dsgamerpro.github.io teilen sich denselben localStorage.
const LS_TOKEN = 'merryhits.spotify.token';
const LS_PKCE = 'merryhits.spotify.pkce';
const LS_FRESH = 'merryhits.spotify.fresh'; // nach „Verbindung löschen“: nächste Anmeldung komplett neu
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';

export const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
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

/** Zur Spotify-Anmeldung weiterleiten. Nach dem Login landet man wieder in der App. */
export async function login(returnTo = '') {
  if (!isConfigured()) throw new SpotifyError('Spotify ist noch nicht eingerichtet.');
  const verifier = randomString(64);
  const state = randomString(16);
  localStorage.setItem(LS_PKCE, JSON.stringify({ verifier, state, returnTo, at: Date.now() }));
  const params = new URLSearchParams({
    client_id: getClientId(),
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: await sha256Base64Url(verifier),
    scope: SCOPES,
    state,
  });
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

  if (q.get('error')) {
    return { error: q.get('error') === 'access_denied' ? 'Anmeldung abgebrochen.' : 'Spotify-Fehler: ' + q.get('error') };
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
  if (!res.ok) return { error: 'Anmeldung fehlgeschlagen: ' + (data.error_description || data.error || res.status) };
  saveToken({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    granted_at: Date.now(),
    client_id: getClientId(),
  });
  localStorage.removeItem(LS_FRESH);
  return { ok: true, returnTo: saved.returnTo || '' };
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
  if (reason === 'NO_ACTIVE_DEVICE' || status === 404) return 'Kein Spotify-Gerät gefunden. Öffne Spotify auf dem Gerät und versuch es nochmal.';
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

export const PLAYER_NAME = 'Merry Hits';
export let sdkPlayer = null;
export let sdkProblem = '';
/**
 * Geräte-ID des Browser-Players. Leer, solange er nicht bei Spotify angemeldet ist.
 * Achtung: Legt ein Handy die Seite schlafen (App-Wechsel, Bildschirmsperre), vergisst Spotify den Player.
 * Nach dem Neuverbinden kann er eine andere ID haben, deshalb nie eine Kopie davon aufheben.
 */
export let sdkId = '';
let handlers = {};
let scriptPromise = null;
let connecting = null; // laufende Anmeldung des Players
let waiter = null;     // wartet auf „ready“

const within = (promise, ms, text) => {
  let timer;
  return Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(new SpotifyError(text)), ms); })]).finally(() => clearTimeout(timer));
};

function loadSdk() {
  if (window.Spotify && window.Spotify.Player) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = resolve;
      loadScript(SDK_URL).catch(() => reject(new SpotifyError('Spotify-Player konnte nicht geladen werden.')));
    });
    scriptPromise.catch(() => { scriptPromise = null; });
  }
  return scriptPromise;
}

function createPlayer() {
  document.querySelectorAll('iframe[src*="sdk.scdn.co/embedded"]').forEach((f) => f.remove()); // Rest eines alten Players
  const player = new window.Spotify.Player({
    name: PLAYER_NAME,
    volume: 1,
    getOAuthToken: (cb) => { getAccessToken().then(cb, () => {}); },
  });
  sdkPlayer = player;
  // Meldungen eines ersetzten Players zählen nicht mehr
  const on = (event, fn) => player.addListener(event, (x) => { if (player === sdkPlayer) fn(x); });
  // final: Neuverbinden hilft nicht. account: ein anderes Gerät auch nicht
  const fail = (text, account = false) => { note('Browser-Player: ' + text); sdkProblem = text; if (waiter) waiter.reject(Object.assign(new SpotifyError(text), { final: true, account })); };
  on('ready', ({ device_id }) => { note('Browser-Player bereit'); sdkId = device_id; sdkProblem = ''; if (waiter) waiter.resolve(device_id); });
  on('not_ready', () => { note('Browser-Player weg'); sdkId = ''; sdkProblem = 'Spotify-Player im Browser ist offline.'; });
  on('initialization_error', ({ message }) => fail('Dieser Browser kann Spotify nicht direkt abspielen. (' + message + ')'));
  on('authentication_error', () => fail('Spotify-Anmeldung abgelaufen. Bitte neu verbinden.', true));
  on('account_error', () => fail('Zum Abspielen im Browser braucht das Spotify-Konto Premium.', true));
  on('playback_error', ({ message }) => { note('Abspielfehler: ' + message); });
  on('autoplay_failed', () => { note('Ton braucht einen Tipp'); handlers.onAutoplayFailed && handlers.onAutoplayFailed(); });
  on('player_state_changed', (st) => { handlers.onState && handlers.onState(st); });
}

function connect({ fresh = false } = {}) {
  const again = !!sdkPlayer;
  sdkId = '';
  const job = (async () => {
    await within(loadSdk(), 20000, 'Der Spotify-Player im Browser startet nicht.');
    if (again) {
      try { sdkPlayer.disconnect(); } catch { /* war schon getrennt */ }
      await sleep(250);
    }
    if (fresh || !sdkPlayer) createPlayer();
    const ready = new Promise((resolve, reject) => { waiter = { resolve, reject }; });
    ready.catch(() => {});
    Promise.resolve(sdkPlayer.connect()).then((ok) => { if (!ok && waiter) waiter.reject(new SpotifyError('Spotify-Player konnte sich nicht verbinden.')); }, () => {});
    return within(ready, again && !fresh ? 7000 : 12000, 'Der Spotify-Player im Browser startet nicht.');
  })().catch((e) => { sdkProblem = e.message; throw e; }).finally(() => { waiter = null; if (connecting === job) connecting = null; });
  connecting = job;
  job.catch(() => { /* Fehler wird beim Abspielen gemeldet */ });
  return job;
}

/**
 * Browser-Player anmelden, falls er es nicht schon ist. Liefert seine Geräte-ID.
 * onState bekommt jede Zustandsänderung, onAutoplayFailed meldet blockierten Ton.
 */
export function initSdk(newHandlers) {
  if (newHandlers) handlers = newHandlers;
  if (sdkId) return Promise.resolve(sdkId);
  return connecting || connect();
}

/** Player neu anmelden, weil Spotify ihn nicht mehr kennt. fresh: ganz neuen Player anlegen. */
export async function reconnectSdk({ fresh = false } = {}) {
  if (connecting) { try { return await connecting; } catch { /* dann eben jetzt neu */ } }
  return connect({ fresh });
}

/** Browser-Player abmelden, weil die Spotify-App übernimmt. Zwei Player nebeneinander nehmen sich auf dem iPhone den Ton weg. */
export function dropSdk() {
  sdkId = '';
  try { if (sdkPlayer) sdkPlayer.disconnect(); } catch { /* war schon getrennt */ }
}

/** Zustand des Browser-Players. Ein eingeschlafener Player antwortet manchmal nie, deshalb mit Frist. */
export function sdkState() {
  if (!sdkPlayer) return Promise.resolve(null);
  return Promise.race([sdkPlayer.getCurrentState(), sleep(1500).then(() => null)]);
}

/** Gerät bei Spotify zum aktiven machen, ohne etwas abzuspielen. */
export const makeActive = (id) => api('/me/player', { method: 'PUT', body: { device_ids: [id], play: false } });

/** Muss direkt in einem Tipp/Klick aufgerufen werden, damit Handys Ton erlauben. */
export function activateSdkElement() {
  try { sdkPlayer && sdkPlayer.activateElement && sdkPlayer.activateElement(); } catch { /* egal */ }
}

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

export function toSong(track) {
  const images = (track.album && track.album.images) || [];
  const mid = images.find((i) => i.width && i.width <= 320) || images[1] || images[0];
  return {
    id: track.id,
    t: String(track.name || '').replace(REMASTER, '') || 'Ohne Titel',
    a: (track.artists || []).map((a) => a.name).filter(Boolean).join(', '),
    s: parseInt(track.album && track.album.release_date, 10) || 0,
    d: track.duration_ms || 0,
    c: (mid && mid.url) || '',
  };
}
