// Gemeinsame Helfer.

// ---------- Spotify-Links ----------

const SP_ID = /^[A-Za-z0-9]{22}$/;

function spotifyIdOfType(input, type) {
  if (!input) return null;
  const s = String(input).trim();
  const uri = s.match(new RegExp(`^spotify:${type}:([A-Za-z0-9]{22})$`));
  if (uri) return uri[1];
  let u;
  try { u = new URL(s); } catch { return null; }
  if (!/(^|\.)spotify\.com$/.test(u.hostname)) return null;
  const parts = u.pathname.split('/').filter(Boolean);
  const i = parts.indexOf(type);
  if (i >= 0 && SP_ID.test(parts[i + 1] || '')) return parts[i + 1];
  return null;
}

/** Spotify-Track-ID aus Link, URI oder ID holen. */
export function extractSpotifyId(input) {
  const s = String(input || '').trim();
  if (SP_ID.test(s)) return s;
  return spotifyIdOfType(s, 'track');
}

export function extractSpotifyPlaylistId(input) {
  return spotifyIdOfType(input, 'playlist');
}

/** Kurzlinks aus der Spotify-App („spotify.link/…“) lassen sich im Browser nicht auflösen. */
export function isSpotifyShortLink(input) {
  return /^(https?:\/\/)?(spotify\.link|spoti\.fi|spotify\.app\.link)\//i.test(String(input || '').trim());
}

// ---------- Kleinkram ----------

export function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing && existing.dataset.loaded) return resolve();
    const s = existing || document.createElement('script');
    s.addEventListener('load', () => { s.dataset.loaded = '1'; resolve(); }, { once: true });
    s.addEventListener('error', () => { s.remove(); reject(new Error('Konnte ' + src + ' nicht laden')); }, { once: true });
    if (!existing) { s.src = src; s.async = true; document.head.append(s); }
  });
}

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
