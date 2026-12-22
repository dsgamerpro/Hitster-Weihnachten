// QR-Code selbst zeichnen, damit der Raumcode an keinen fremden Dienst geht.
// Nur was hier gebraucht wird: Bytes, Fehlerkorrektur M, Größe 1 bis 10 (bis 213 Zeichen).

const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];  // Korrekturbytes je Block
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];         // Blöcke
const RAW = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346]; // Bytes insgesamt

// Rechnen im Zahlenkörper GF(256)
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function remainder(data, degree) {
  let gen = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(gen.length + 1).fill(0);
    gen.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= mul(g, EXP[i]); });
    gen = next;
  }
  const rest = new Array(degree).fill(0);
  for (const b of data) {
    const f = b ^ rest.shift();
    rest.push(0);
    for (let j = 0; j < degree; j++) rest[j] ^= mul(gen[j + 1], f);
  }
  return rest;
}

/** Liefert ein Feld aus Zeilen mit true (dunkel) und false. */
export function qrMatrix(text) {
  const bytes = new TextEncoder().encode(text);
  let v = 1;
  while (v <= 10 && bytes.length + (v < 10 ? 2 : 3) > RAW[v] - ECC[v] * BLOCKS[v]) v++;
  if (v > 10) throw new Error('Text zu lang für den QR-Code');
  const room = RAW[v] - ECC[v] * BLOCKS[v];

  // Daten als Bits, aufgefüllt
  const bits = [];
  const put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push((value >> i) & 1); };
  put(4, 4);
  put(bytes.length, v < 10 ? 8 : 16);
  bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, room * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);

  // Blöcke mit Fehlerkorrektur, verschachtelt
  const n = BLOCKS[v];
  const short = Math.floor(room / n);
  const longFrom = n - (room % n);
  const blocks = [];
  for (let i = 0, at = 0; i < n; i++) { const len = short + (i >= longFrom ? 1 : 0); blocks.push(data.slice(at, at + len)); at += len; }
  const ecc = blocks.map((b) => remainder(b, ECC[v]));
  const all = [];
  for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.length) all.push(b[i]);
  for (let i = 0; i < ECC[v]; i++) for (const e of ecc) all.push(e[i]);

  // Feste Muster
  const size = 17 + v * 4;
  const m = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = !!on; fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  }
  if (v > 1) {
    const last = size - 7;
    const spots = v < 7 ? [6, last] : [6, (6 + last) / 2, last];
    for (const x of spots) for (const y of spots) {
      if ((x === 6 && y === 6) || (x === 6 && y === last) || (x === last && y === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    const info = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3); const b = Math.floor(i / 3); set(a, b, (info >> i) & 1); set(b, a, (info >> i) & 1); }
  }
  const format = (mask) => {
    let r = mask; // Fehlerkorrektur M hat die Kennung 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((mask << 10) | r) ^ 0x5412;
    const bit = (i) => (f >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);

  // Daten im Zickzack von rechts unten
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j;
      const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
      if (!fixed[y][x] && i < all.length * 8) { m[y][x] = !!((all[i >> 3] >> (7 - (i & 7))) & 1); i++; }
    }
  }

  // Maske mit den wenigsten störenden Mustern nehmen
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const flip = (k) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[k](x, y) === 0) m[y][x] = !m[y][x]; };
  let best = 0;
  let least = Infinity;
  for (let k = 0; k < 8; k++) { flip(k); format(k); const p = penalty(m, size); if (p < least) { least = p; best = k; } flip(k); }
  flip(best);
  format(best);
  return m;
}

function penalty(m, size) {
  let sum = 0;
  let dark = 0;
  const line = (get) => {
    let run = 0;
    let prev = null;
    let s = '';
    for (let i = 0; i < size; i++) {
      const c = get(i);
      s += c ? '1' : '0';
      if (c === prev) { run++; if (run === 5) sum += 3; else if (run > 5) sum++; } else { run = 1; prev = c; }
    }
    for (const p of ['10111010000', '00001011101']) for (let at = s.indexOf(p); at >= 0; at = s.indexOf(p, at + 1)) sum += 40;
  };
  for (let a = 0; a < size; a++) { line((i) => m[a][i]); line((i) => m[i][a]); }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (m[y][x]) dark++;
    if (x < size - 1 && y < size - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) sum += 3;
  }
  return sum + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
}

/** QR-Code als SVG-Text, mit dem vorgeschriebenen weißen Rand. */
export function qrSvg(text) {
  const m = qrMatrix(text);
  const n = m.length + 8;
  let d = '';
  m.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x]) { let w = 1; while (row[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR-Code zum Mitspielen"><path d="M0 0h${n}v${n}H0z" fill="#fff" stroke="none"/><path d="${d}" fill="#1b1512" stroke="none"/></svg>`;
}
