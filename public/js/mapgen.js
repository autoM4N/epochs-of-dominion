// Deterministic map generation. No Math.sin/pow here: every client must get the same bits.
import { SIZES } from './data.js';
export const LAND = 0, WATER = 1, ROCK = 2, WOOD = 3;

export function rng(seed) { // mulberry32 on an object so it can be saved
  const r = { s: seed >>> 0 };
  r.next = () => { r.s = (r.s + 0x6D2B79F5) >>> 0; let t = r.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = n => Math.floor(r.next() * n);
  return r;
}
const PI = 3.141592653589793;
export function dsin(a) { a -= Math.floor((a + PI) / (2 * PI)) * 2 * PI; if (a > PI / 2) a = PI - a; if (a < -PI / 2) a = -PI - a; const b = a * a; return a * (1 - b / 6 * (1 - b / 20 * (1 - b / 42 * (1 - b / 72)))); }
export const dcos = a => dsin(a + PI / 2);

function noise(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const f = t => t * t * (3 - 2 * t);
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = f(x - i), v = f(y - j); const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  return (x, y) => (n2(x, y) * 4 + n2(x * 2 + 9, y * 2 + 5) * 2 + n2(x * 4 + 3, y * 4 + 17)) / 7;
}

export function genMap(cfg) {
  const N = SIZES[cfg.size] || 128, R = rng(cfg.seed ^ 0x5bd1e995), P = cfg.players.length, type = cfg.map;
  const terr = new Uint8Array(N * N), n1 = noise(cfg.seed), n2 = noise(cfg.seed + 77), n3 = noise(cfg.seed + 191);
  const c = N / 2, starts = [], off = R.next() * 6.28, rad = N * (type === 'islands' ? .33 : .35);
  for (let i = 0; i < P; i++) { const a = off + i * 2 * PI / P; starts.push([Math.round(c + dcos(a) * rad), Math.round(c + dsin(a) * rad)]); }
  const lake = { plains: .27, highlands: .24, desert: .2, sea: .24, islands: .3 }[type], rock = { plains: .7, highlands: .6, desert: .68, sea: .69, islands: .71 }[type], wood = { plains: .6, highlands: .6, desert: .7, sea: .59, islands: .58 }[type];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = x - c, dy = y - c, d = Math.sqrt(dx * dx + dy * dy), a = n1(x / 22, y / 22), b = n2(x / 15, y / 15), w = n3(x / 9, y / 9);
    let t = LAND;
    if (a < lake) t = WATER; else if (b > rock) t = ROCK; else if (w > wood) t = WOOD;
    if (type === 'sea' && d < N * .17 + (a - .5) * N * .16) t = WATER;
    if (type === 'islands') {
      let m = 1e9; for (const s of starts) { const ex = x - s[0], ey = y - s[1]; m = Math.min(m, Math.sqrt(ex * ex + ey * ey)); }
      const isle = Math.min(m - N * (P > 4 ? .12 : .165), d - N * .07) + (a - .5) * 14;
      if (isle > 0) t = WATER; else if (t === WATER) t = LAND;
    }
    const e = Math.min(x, y, N - 1 - x, N - 1 - y); if (e < 3) t = type === 'islands' || type === 'sea' ? WATER : e < 2 ? ROCK : t === LAND ? WOOD : t;
    terr[i] = t;
  }
  const disc = (cx, cy, r, t, only) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x > 2 && y > 2 && x < N - 3 && y < N - 3 && (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) { const i = y * N + x; if (only === undefined || terr[i] === only) terr[i] = t; } };
  // Land corridors between neighbouring starts keep land maps connected
  if (type !== 'islands') for (let i = 0; i < P; i++) { const a0 = off + i * 2 * PI / P; for (let k = 0; k <= 60; k++) { const a = a0 + k / 60 * 2 * PI / P, w = 1 + .12 * dsin(k / 60 * PI * 3); disc(c + dcos(a) * rad * w, c + dsin(a) * rad * w, 2.6, LAND); } }
  // Fair starting resources
  for (const s of starts) {
    disc(s[0], s[1], 13, LAND);
    const a = R.next() * 6.28;
    for (let k = 0; k < 2; k++) { const f = a + k * 2.9; for (let q = -2; q <= 2; q++) disc(s[0] + dcos(f + q * .13) * 11.5, s[1] + dsin(f + q * .13) * 11.5, 1.8, WOOD); }
    for (let k = 0; k < 2; k++) { const g = a + 1.45 + k * 3; for (let q = -1; q <= 1; q++) disc(s[0] + dcos(g + q * .16) * 11.5, s[1] + dsin(g + q * .16) * 11.5, 1.7, ROCK); }
  }
  const free = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (terr[(y + j) * N + x + i] !== LAND) return false; return true; };
  const far = (list, x, y, d) => list.every(o => (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) > d * d);
  const oil = [], rares = [], ruins = [];
  const scatter = (list, count, gap, sgap, make) => { for (let k = 0; k < count * 40 && list.length < count; k++) { const x = 6 + R.int(N - 12), y = 6 + R.int(N - 12); if (free(x, y, 1) && far(list, x, y, gap) && far(starts.map(s => ({ x: s[0], y: s[1] })), x, y, sgap)) list.push(make(x, y)); } };
  for (const s of starts) for (let k = 0; k < 60; k++) { const a = R.next() * 6.28, d = 9 + R.next() * 7, x = Math.round(s[0] + dcos(a) * d), y = Math.round(s[1] + dsin(a) * d); if (x > 5 && y > 5 && x < N - 6 && y < N - 6 && free(x, y, 1) && far(oil, x, y, 6)) { oil.push({ x, y }); break; } }
  scatter(oil, P + Math.round(N / 14), 12, 17, (x, y) => ({ x, y }));
  scatter(rares, Math.round(N / (type === 'desert' ? 9 : 14)), 13, 15, (x, y) => ({ x, y, t: R.int(8) }));
  scatter(ruins, Math.round(N / 11), 11, 18, (x, y) => ({ x, y }));
  // Heights at cell corners, purely cosmetic
  const M = N + 1, H = new Float32Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    let wat = 0, roc = 0, n = 0;
    for (let j = -2; j <= 1; j++) for (let i = -2; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; n++; const t = terr[Y * N + X]; if (t === WATER) wat++; else if (t === ROCK) roc++; }
    const roll = .35 + (n1(x / 13 + 40, y / 13) - .5) * 1.3; wat /= n; roc /= n;
    H[y * M + x] = Math.max(.12, roll) * (1 - wat) - wat * 1.15 + roc * roc * (1.6 + n3(x / 3, y / 3) * 3.4);
  }
  return { N, terr, H, starts, oil, rares, ruins };
}
