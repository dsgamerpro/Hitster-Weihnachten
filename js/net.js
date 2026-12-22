// Verbindung zwischen mehreren Handys, ohne eigenen Server.
//
// Browser können sich im WLAN nicht gegenseitig finden. Deshalb läuft jede Nachricht über öffentliche
// Vermittler im Internet (MQTT über WebSocket), und zwar über alle in der Liste gleichzeitig. Doppelt
// Angekommenes wird aussortiert. Fällt einer aus, merkt es niemand.
//
// Mitlesen kann dort keiner: Alles ist verschlüsselt (AES-GCM). Schlüssel und Adresse des Raums entstehen
// aus dem Code, und den kennt nur, wer den QR-Code gescannt oder den Code eingetippt hat.
//
// Nachrichten können verloren gehen. Wer sendet, muss damit umgehen, siehe host.js und guest.js.

const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const PING = 20_000;       // so oft ein Lebenszeichen
const PONG = 6000;         // so lange auf die Antwort warten
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne I, O, 0 und 1, die verwechselt man
export const CODE_LENGTH = 6;

export function newCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)), (b) => LETTERS[b % 32]).join('');
}
/** Eingabe säubern: Kleinbuchstaben, Leerzeichen und Striche sind erlaubt. Liefert '' bei ungültigem Code. */
export function cleanCode(text) {
  const c = String(text || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, 'Q').replace(/0/g, 'Q').replace(/[I1]/g, 'J');
  return c.length === CODE_LENGTH && [...c].every((x) => LETTERS.includes(x)) ? c : '';
}
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

const utf8 = new TextEncoder();
const text = new TextDecoder();
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** Aus dem Code werden der Schlüssel und die Adresse des Raums. */
async function derive(code) {
  const base = await crypto.subtle.importKey('raw', utf8.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8.encode('merryhits-raum-1'), iterations: 200_000 }, base, 384));
  return {
    key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']),
    topic: 'mh/' + hex(bits.slice(32)),
  };
}

// ---------------------------------------------------------------- Ein Vermittler (kleinster nötiger Teil von MQTT 3.1.1)

const str = (s) => { const b = utf8.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, ...parts) {
  const size = parts.reduce((n, p) => n + p.length, 0);
  const len = [];
  let n = size;
  do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; len.push(b); } while (n);
  const out = new Uint8Array(1 + len.length + size);
  out.set([type, ...len]);
  let at = 1 + len.length;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

class Relay {
  constructor(url, inbox, onPayload, onChange) {
    Object.assign(this, { url, inbox, onPayload, onChange, ready: false, closed: false, fails: 0, buffer: new Uint8Array(0) });
    this.open();
  }

  open() {
    clearTimeout(this.retry);
    if (this.closed) return;
    this.buffer = new Uint8Array(0);
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch { this.again(); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    this.expect(10_000);
    ws.onopen = () => ws.send(packet(0x10, str('MQTT'), [4, 2, 0, 60], str('mh-' + newId())));
    ws.onmessage = (e) => { if (ws === this.ws) this.feed(new Uint8Array(e.data)); };
    ws.onclose = () => { if (ws === this.ws) this.drop(); };
  }

  /** Kommt in dieser Zeit nichts zurück, ist die Leitung tot, auch wenn der Browser sie noch für offen hält. */
  expect(ms) { clearTimeout(this.dead); this.dead = setTimeout(() => this.drop(), ms); }

  drop() {
    const ws = this.ws;
    this.ws = null;
    clearTimeout(this.dead);
    clearInterval(this.beat);
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch { /* schon zu */ } }
    if (this.ready) { this.ready = false; this.onChange(); }
    this.again();
  }

  again() {
    if (this.closed) return;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.open(), Math.min(8000, 400 * 2 ** this.fails) * (0.75 + Math.random() / 2));
    this.fails += 1;
  }

  feed(bytes) {
    clearTimeout(this.dead);
    const all = new Uint8Array(this.buffer.length + bytes.length);
    all.set(this.buffer);
    all.set(bytes, this.buffer.length);
    let at = 0;
    while (at + 2 <= all.length) {
      let size = 0;
      let shift = 1;
      let i = at + 1;
      let b;
      do { if (i >= all.length) { this.buffer = all.slice(at); return; } b = all[i++]; size += (b & 127) * shift; shift *= 128; } while (b & 128);
      if (i + size > all.length) break;
      this.handle(all[at], all.subarray(i, i + size));
      at = i + size;
    }
    this.buffer = all.slice(at);
  }

  handle(type, body) {
    if (type === 0x20) { // angenommen: Posteingang abonnieren
      if (body[1] !== 0) { this.drop(); return; }
      this.ws.send(packet(0x82, [0, 1], str(this.inbox), [0]));
      this.expect(PONG);
    } else if (type === 0x90) {
      this.ready = true;
      this.fails = 0;
      clearInterval(this.beat);
      this.beat = setInterval(() => this.ping(), PING);
      this.onChange();
    } else if (type >> 4 === 3) {
      this.onPayload(body.slice(2 + (body[0] << 8) + body[1]));
    }
  }

  ping(wait = PONG) { if (this.ready) { this.ws.send(packet(0xc0)); this.expect(wait); } }

  send(outbox, payload) { if (this.ready) this.ws.send(packet(0x30, str(outbox), payload)); }

  /** Handy wieder wach oder wieder online: sofort nachsehen statt abzuwarten. */
  wake() {
    if (this.ready) this.ping(2500);
    else { this.fails = 0; if (!this.ws || this.ws.readyState > 1) this.open(); }
  }

  close() {
    this.closed = true;
    clearTimeout(this.retry);
    clearTimeout(this.dead);
    clearInterval(this.beat);
    const ws = this.ws;
    this.ws = null;
    this.ready = false;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { if (ws.readyState === 1) ws.send(packet(0xe0)); ws.close(); } catch { /* egal */ } }
  }
}

// ---------------------------------------------------------------- Der Raum

/**
 * Raum betreten. host: Gastgeber (hört alle Gäste), sonst Gast (hört nur den Gastgeber)
 * onMessage(objekt), onLink(online): Verbindung zu mindestens einem Vermittler steht oder ist weg
 */
export class Room {
  constructor({ code, host, onMessage, onLink }) {
    Object.assign(this, { code, host, onMessage, onLink, relays: [], seen: new Set(), online: false, closed: false });
    this.wake = () => { if (document.visibilityState === 'visible') this.relays.forEach((r) => r.wake()); };
    document.addEventListener('visibilitychange', this.wake);
    window.addEventListener('online', this.wake);
    window.addEventListener('pageshow', this.wake);
    this.start();
  }

  async start() {
    const { key, topic } = await derive(this.code);
    if (this.closed) return;
    this.key = key;
    this.outbox = `${topic}/${this.host ? 'h' : 'g'}`;
    const inbox = `${topic}/${this.host ? 'g' : 'h'}`;
    this.relays = RELAYS.map((url) => new Relay(url, inbox, (p) => this.receive(p), () => this.changed()));
  }

  changed() {
    const online = this.relays.some((r) => r.ready);
    if (this.closed) return;
    const first = online && !this.online;
    this.online = online;
    if (!online) this.relays.forEach((r) => r.wake()); // keiner mehr da: nicht erst die Wartezeit abwarten
    if (first || !online) this.onLink(online);
  }

  async send(msg) {
    if (!this.online || this.closed) return false;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, utf8.encode(JSON.stringify(msg))));
    const payload = new Uint8Array(12 + sealed.length);
    payload.set(iv);
    payload.set(sealed, 12);
    this.relays.forEach((r) => r.send(this.outbox, payload));
    return true;
  }

  async receive(payload) {
    const id = hex(payload.subarray(0, 12));
    if (this.seen.has(id)) return; // kam schon über den anderen Vermittler
    this.seen.add(id);
    if (this.seen.size > 600) this.seen = new Set([...this.seen].slice(-300));
    let msg;
    try { msg = JSON.parse(text.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: payload.subarray(0, 12) }, this.key, payload.subarray(12)))); } catch { return; } // nicht von uns
    if (!this.closed && msg && typeof msg === 'object') this.onMessage(msg);
  }

  close() {
    this.closed = true;
    document.removeEventListener('visibilitychange', this.wake);
    window.removeEventListener('online', this.wake);
    window.removeEventListener('pageshow', this.wake);
    this.relays.forEach((r) => r.close());
    this.relays = [];
  }
}
