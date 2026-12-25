// Verbindung zwischen mehreren Handys, ohne eigenen Server.
//
// Browser können sich im WLAN nicht gegenseitig finden. Deshalb läuft jede Nachricht über öffentliche
// Vermittler im Internet (MQTT über WebSocket), und zwar über zwei gleichzeitig. Doppelt Angekommenes wird
// aussortiert. Fällt einer aus, merkt es niemand. Hakt es länger, springt ein dritter ein (spare).
// Jeder Vermittler hat, wo es geht, zwei Adressen: Klappt die eine nicht, kommt die andere dran.
//
// Mitlesen kann dort keiner: Alles ist verschlüsselt (AES-GCM). Schlüssel und Adresse des Raums entstehen
// aus dem Code, und den kennt nur, wer den QR-Code gescannt oder den Code eingetippt hat.
//
// Nachrichten können verloren gehen. Wer sendet, muss damit umgehen, siehe host.js und guest.js.

const RELAYS = [
  { urls: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker-cn.emqx.io:8084/mqtt'] },
  { urls: ['wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt-dashboard.com:8884/mqtt'] },
  { urls: ['wss://public.cloud.shiftr.io/mqtt'], user: 'public', spare: true }, // Name und Passwort „public“ sind dort für alle gedacht
];
const PING = 20_000;       // so lange still: nachsehen, ob die Leitung noch steht
const PONG = 6000;         // so lange auf die Antwort warten
const SPARE = 5000;        // so lange fehlt schon einer der beiden: den dritten dazunehmen
const BIG = 700;           // ab dieser Länge lohnt sich Zusammenpressen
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

/** Kann dieses Handy zusammengepresste Nachrichten lesen und schreiben? iPhones ab iOS 16.4 können es. */
export const canZip = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Aus dem Code werden der Schlüssel und die Adresse des Raums. Das Rechnen dauert, deshalb nur einmal je Code. */
const derived = new Map();
function derive(code) {
  if (!derived.has(code)) derived.set(code, compute(code));
  return derived.get(code);
}
async function compute(code) {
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
  constructor({ urls, user = '' }, inbox, onPayload, onChange) {
    Object.assign(this, { urls, user, inbox, onPayload, onChange, ready: false, closed: false, fails: 0, tries: 0, lastIn: 0, lastOut: 0, buffer: new Uint8Array(0) });
    this.open();
  }

  open() {
    clearTimeout(this.retry);
    if (this.closed) return;
    this.buffer = new Uint8Array(0);
    let ws;
    try { ws = new WebSocket(this.urls[this.tries % this.urls.length], 'mqtt'); } catch { this.again(); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    this.expect(10_000);
    ws.onopen = () => ws.send(this.user ? packet(0x10, str('MQTT'), [4, 0xc2, 0, 60], str('mh-' + newId()), str(this.user), str(this.user)) : packet(0x10, str('MQTT'), [4, 2, 0, 60], str('mh-' + newId())));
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
    this.tries += 1;
  }

  feed(bytes) {
    clearTimeout(this.dead);
    this.lastIn = Date.now();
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
      // Kommt sowieso laufend Post an, ist die Leitung in Ordnung. Dann muss das Handy nicht extra nachfragen
      this.beat = setInterval(() => { if (Date.now() - this.lastIn > PING * 0.8 || Date.now() - this.lastOut > 40_000) this.ping(); }, PING);
      this.onChange();
    } else if (type >> 4 === 3) {
      this.onPayload(body.slice(2 + (body[0] << 8) + body[1]));
    }
  }

  ping(wait = PONG) { if (this.ready) { this.put(packet(0xc0)); this.expect(wait); } }

  send(outbox, payload) { if (this.ready) this.put(packet(0x30, str(outbox), payload)); }
  put(bytes) { this.lastOut = Date.now(); try { this.ws.send(bytes); } catch { this.drop(); } }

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
    this.zip = false; // erst wenn feststeht, dass alle im Raum es lesen können
    this.poked = 0;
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
    this.inbox = inbox;
    this.relays = RELAYS.filter((r) => !r.spare).map((r) => this.relay(r));
    this.guard = setInterval(() => this.watch(), 1000);
  }

  relay(r) { return new Relay(r, this.inbox, (p) => this.receive(p), () => this.changed()); }

  /** Steht eine der beiden Leitungen länger nicht, kommt der Ersatz-Vermittler dazu und bleibt bis zum Ende. */
  watch() {
    const whole = this.relays.filter((r) => r.ready).length >= 2;
    if (whole) this.short = 0; else this.short = this.short || Date.now();
    if (this.short && Date.now() - this.short > SPARE) this.reinforce();
  }
  /** Ersatz-Vermittler jetzt dazunehmen */
  reinforce() {
    if (this.closed || !this.inbox || this.relays.length === RELAYS.length) return;
    this.relays.push(...RELAYS.filter((r) => r.spare).map((r) => this.relay(r)));
  }
  /** Es müsste längst Post da sein: Leitungen prüfen, statt auf die nächste Nachfrage zu warten. */
  poke() {
    if (Date.now() - this.poked < 5000) return;
    this.poked = Date.now();
    this.relays.forEach((r) => r.wake());
  }

  changed() {
    const online = this.relays.some((r) => r.ready);
    if (this.closed) return;
    const first = online && !this.online;
    this.online = online;
    if (!online) this.relays.forEach((r) => r.wake()); // keiner mehr da: nicht erst die Wartezeit abwarten
    if (first || !online) this.onLink(online);
  }

  /** aside: an alle Gäste statt an den Gastgeber (nur für Gäste, um sich abzusprechen) */
  async send(msg, aside = false) {
    if (!this.online || this.closed) return false;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    let plain = utf8.encode(JSON.stringify(msg));
    // Zusammengepresst steht eine 1 davor. Sonst beginnt der Text mit „{“
    if (this.zip && canZip && plain.length > BIG) {
      const small = await through(plain, new CompressionStream('deflate')).catch(() => null);
      if (small && small.length < plain.length) { plain = new Uint8Array(small.length + 1); plain[0] = 1; plain.set(small, 1); }
    }
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, plain));
    const payload = new Uint8Array(12 + sealed.length);
    payload.set(iv);
    payload.set(sealed, 12);
    this.relays.forEach((r) => r.send(aside ? this.inbox : this.outbox, payload));
    return true;
  }

  async receive(payload) {
    const id = hex(payload.subarray(0, 12));
    if (this.seen.has(id)) return; // kam schon über den anderen Vermittler
    this.seen.add(id);
    if (this.seen.size > 600) this.seen = new Set([...this.seen].slice(-300));
    let msg;
    try {
      let plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: payload.subarray(0, 12) }, this.key, payload.subarray(12)));
      if (plain[0] === 1) plain = await through(plain.subarray(1), new DecompressionStream('deflate'));
      msg = JSON.parse(text.decode(plain));
    } catch { return; } // nicht von uns
    if (!this.closed && msg && typeof msg === 'object') this.onMessage(msg);
  }

  close() {
    this.closed = true;
    clearInterval(this.guard);
    document.removeEventListener('visibilitychange', this.wake);
    window.removeEventListener('online', this.wake);
    window.removeEventListener('pageshow', this.wake);
    this.relays.forEach((r) => r.close());
    this.relays = [];
  }
}
