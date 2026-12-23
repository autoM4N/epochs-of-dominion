// Deterministic simulation. State changes only through cmd() and step().
// Rules for this file: no Math.random, no trigonometry, no Date, stable iteration order.
import { UNITS, PROF, FUEL, RANK_XP, bname, BUILDINGS, TECHS, NATIONS, RARES, AGE_COST, AGE_TIME, TIER, CAPS, VS, GOVS, GOV_AGE, GOV_COST, MISSILES, MISSILE_MAX, ALIAS, mname, cost } from './data.js';
import { genMap, rng, LAND, WATER, ROCK, WOOD } from './mapgen.js';
import { aiThink, aiDiplo } from './ai.js';

const DX = [1, 0, -1, 0, 1, -1, -1, 1], DY = [0, 1, 0, -1, 1, 1, -1, -1];
const BIG = 1e9, AI_RATE = [1, .7, 1, 1.15, 1.45];
const UC = {}, BC = {}; for (const k in UNITS) UC[k] = cost(UNITS[k].cost); for (const k in BUILDINGS) BC[k] = cost(BUILDINGS[k].cost);
export const MC = {}; for (const k in MISSILES) MC[k] = cost(MISSILES[k].cost);
const DETECT = { city: 7, tower: 7, fort: 7, palace: 7, radar: 16, scout: 6, spy: 6, recon: 11 }; // how near a hidden unit is noticed
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const clone = o => JSON.parse(JSON.stringify(o));

export class Sim {
  constructor(cfg, saved) {
    this.cfg = cfg; this.free = cfg.rich === 'max'; const m = this.map = genMap(cfg);
    this.N = m.N; const n2 = m.N * m.N; this.terr = m.terr;
    this.block = new Uint8Array(n2); this.occ = new Int32Array(n2); this.own = new Int8Array(n2).fill(-1); this.pm = new Uint8Array(n2);
    this.tick = 0; this.nid = 1; this.ents = []; this.ids = new Map(); this.hits = []; this.ev = []; this.arma = 10; this.over = null; this.timers = {};
    this.R = rng(cfg.seed); this.ruins = m.ruins.map(r => ({ x: r.x + .5, y: r.y + .5 })); this.rares = m.rares; this.oil = m.oil; this.fish = m.fish || []; this.offers = []; this.hill = cfg.vict === 'koth' ? { x: m.N / 2, y: m.N / 2 } : null;
    this.fields = new Map(); this.ver = 1; this.fb = 6; this.dist = new Int32Array(n2); this.bk = Array.from({ length: 64 }, () => []);
    this.hc = Math.ceil(m.N / 4); this.hash = Array.from({ length: this.hc * this.hc }, () => []); this.dirtyT = true;
    this.landCells = 0; for (let i = 0; i < n2; i++) if (m.terr[i] !== WATER) this.landCells++;
    if (saved) { this.load(saved); return; }
    this.players = cfg.players.map((p, i) => ({
      i, name: p.name, nation: p.nation, color: p.color, team: p.team ?? i, ai: p.ai || 0, dead: false, gov: [null, null, null], dip: cfg.players.map(() => 0),
      res: [250, 250, 150, 100, 0, 0], tech: { mil: 0, civ: 0, com: 0, sci: 0, farm: 0, wood: 0, ore: 0, atk: 0, def: 0 }, age: cfg.age || 0,
      inc: [0, 0, 0, 0, 0, 0], raw: [0, 0, 0, 0, 0, 0], pop: 0, cap: 25, cells: 0, rares: [], wonders: [], price: [100, 100, 100, 0, 100, 100], dock: 0, count: {}, m: null,
      st: { kills: 0, lost: 0, razed: 0, cities: 0, trained: 0, hist: [] }, mem: {}, cx: 0, cy: 0,
    }));
    const boost = [1, 2, 3, 4.5, 6, 8, 10, 13][cfg.age || 0];
    m.starts.forEach((s, i) => {
      const p = this.players[i]; p.cx = s[0]; p.cy = s[1]; p.res = p.res.map((r, k) => k < 4 ? Math.round(r * boost) : k === 4 && cfg.age ? 150 * boost : k === 5 && cfg.age > 4 ? 400 : 0);
      if (cfg.rich) p.res = p.res.map((r, k) => k < 4 ? r + 1200 : r + 300);
      for (const t of ['mil', 'civ', 'com', 'sci']) p.tech[t] = Math.max(0, Math.min(6, Math.floor((cfg.age || 0) / 2 + .5)));
      const c = this.addB('city', i, s[0] + .5, s[1] + .5, 1); c.capital = 1;
      this.addB('library', i, s[0] + 6, s[1] - 2, 1);
    });
    if (this.free) for (const p of this.players) p.res.fill(99999);
    this.territory(); for (const p of this.players) this.econ(p);
    m.starts.forEach((s, i) => {
      const c = this.ents.find(e => e.p === i && e.type === 'city'), b = cfg.players[i].bonus;
      for (let k = 0; k < 6 + (b === 'citizens' ? 2 : 0); k++) this.spawn('citizen', i, c);
      this.spawn('scout', i, c);
      if (b === 'inf') for (let k = 0; k < 3; k++) this.spawn('inf', i, c);
      if (b === 'siege') for (let k = 0; k < 2; k++) this.spawn('siege', i, c);
      if (b === 'res') for (let k = 0; k < 4; k++) this.players[i].res[k] += 100;
      const ex = cfg.players[i].extra; if (Array.isArray(ex)) for (let k = 0; k < 6; k++) this.players[i].res[k] += Math.max(0, +ex[k] || 0);
      for (let k = 0; k < Math.min(12, cfg.players[i].army | 0); k++) this.spawn(k % 3 === 2 ? 'arch' : 'inf', i, c);
    });
    this.rehash();
  }

  // ---------- save / load ----------
  save() { return JSON.stringify({ cfg: this.cfg, tick: this.tick, nid: this.nid, ents: this.ents, hits: this.hits, arma: this.arma, over: this.over, timers: this.timers, rs: this.R.s, ruins: this.ruins, players: this.players, offers: this.offers }); }
  load(s) {
    s = clone(s); this.tick = s.tick; this.nid = s.nid; this.hits = s.hits; this.arma = s.arma; this.over = s.over; this.timers = s.timers; this.R.s = s.rs; this.ruins = s.ruins; this.players = s.players; this.ents = s.ents; this.offers = s.offers || []; for (const p of this.players) { p.gov ??= [null, null, null]; p.dip ??= this.players.map(() => 0); }
    for (const e of this.ents) { this.ids.set(e.id, e); if (e.type === 'silo') e.mis ??= { nuke: e.ammo || 0 }; if (e.b) this.stamp(e, 1); }
    this.territory(); this.rehash();
  }
  hashState() { let h = this.R.s ^ this.tick; const mix = v => { h = Math.imul(h ^ (v | 0), 16777619); }; for (const e of this.ents) { mix(e.id); mix(e.x * 1024); mix(e.y * 1024); mix(e.hp * 16); mix(e.p); } for (const p of this.players) for (const r of p.res) mix(r * 16); return h >>> 0; }

  // ---------- helpers ----------
  ent(id) { return this.ids.get(id); }
  // Relations: 2 allied (same team or a pact), 1 ceasefire (also everyone during peace time), 0 war
  rel(a, b) { if (a === b) return 2; if (a < 0 || b < 0) return 0; const A = this.players[a], B = this.players[b]; if (!A || !B) return 0; if (A.team === B.team) return 2; const d = A.dip?.[b] | 0; return this.tick < (this.cfg.peace | 0) * 600 ? Math.max(1, d) : d; }
  ally(a, b) { return this.rel(a, b) === 2; }
  war(a, b) { return this.rel(a, b) === 0; }
  gm(P, k) { let v = 1; for (const g of P.gov || []) { const f = g && GOVS[g]?.fx[k]; if (f) v *= f; } return v; } // government multiplier
  ga(P, k) { let v = 0; for (const g of P.gov || []) v += (g && GOVS[g]?.fx[k]) || 0; return v; } // government bonus
  // A stealthy unit is seen only near a rival's detector: scouts, spies, recon drones, radars, towers, forts, palaces and cities
  seenBy(u, pi) { let s = false; this.near(u.x, u.y, 16, e => { const r = DETECT[e.type]; if (s || !r || e.dead || (e.b && e.prog < 1) || !this.ally(e.p, pi)) return; const dx = e.x - u.x, dy = e.y - u.y; if (dx * dx + dy * dy < r * r) s = true; }); return s; }
  radarAt(x, y, pi) { let s = false; this.near(x, y, 16, e => { if (s || e.type !== 'radar' || e.prog < 1 || !this.ally(e.p, pi)) return; const dx = e.x - x, dy = e.y - y; if (dx * dx + dy * dy < 256) s = true; }); return s; }
  // Low-observable jets shorten the reach of everything that fires from the ground, unless a radar watches
  reach(u, t) { return !t.b && UNITS[t.type].low && (u.b || UNITS[u.type].dom !== 3) && !this.radarAt(t.x, t.y, u.p) ? .6 : 1; }
  hidden(e, pi) { return !e.b && !!UNITS[e.type].stealth && !this.ally(e.p, pi) && !this.seenBy(e, pi); }
  xprice(P, r, buy) { const m = this.ga(P, 'market'); return Math.round(P.price[r] * (buy ? 1.2 - m * .1 : .7 + m * .1)); }
  bribe(t) { const c = this.ucost(this.players[t.p], t.type); return Math.round((c[0] + c[1] + c[2] + c[3] + c[4] + c[5]) * .9 + 40); }
  def(e) { return e.b ? BUILDINGS[e.type] : PROF[e.type][this.players[e.p].age]; }
  cls(e) { return e.b ? 'bld' : PROF[e.type][this.players[e.p].age].cls; }
  uname(type, age, nation) { const a = ALIAS[nation]?.[type]?.[age]; if (a) return a; const n = UNITS[type].names; return n[Math.min(age, n.length - 1)] || n[n.length - 1]; }
  edist(u, e) { if (e.b) { const h = e.s / 2, dx = Math.max(0, Math.abs(u.x - e.x) - h), dy = Math.max(0, Math.abs(u.y - e.y) - h); return Math.sqrt(dx * dx + dy * dy); } const dx = u.x - e.x, dy = u.y - e.y; return Math.max(0, Math.sqrt(dx * dx + dy * dy) - this.def(e).r * .5); }
  sight(e) { const p = this.players[e.p]; return ((this.def(e).sight || (e.b ? 7 : 9)) + p.tech.sci * .35); }
  ucost(p, type) { const n = NATIONS[p.nation], r = p.rares.length * .01, k = (n.cost?.[type] || 1) * (1 + .1 * Math.max(0, p.age - UNITS[type].age)) * (1 - r) * (UNITS[type].dmg && type !== 'citizen' ? this.gm(p, 'ucost') : 1), c = UC[type].map(c => Math.round(c * k)), f = FUEL[type]; if (f && p.age >= f[0]) c[5] += f[1]; return c; }
  ublock(p, type) { const d = UNITS[type]; if (!d.limit) return null; let n = 0; for (const e of this.ents) if (e.p === p.i && !e.dead) { if (e.type === type) n++; else if (e.b) for (const q of e.q) if (q.id === type) n++; } return n >= d.limit ? `You can have ${d.limit} at a time` : null; }
  bcost(p, type) { const n = NATIONS[p.nation], d = BUILDINGS[type], have = p.count[type] || 0; let k = d.wonder ? (n.wonder || 1) : type === 'city' ? .55 + have * .45 : type === 'farm' ? 1 + have * .04 : 1 + have * .14; k *= this.gm(p, 'bcost'); return BC[type].map(c => Math.round(c * k)); }
  tcost(p, t) {
    const n = NATIONS[p.nation], k = (n.research || 1) * this.gm(p, 'research') * (1 - .07 * p.tech.sci * (t === 'sci' ? 0 : 1));
    if (t === 'age') return p.age < 7 ? AGE_COST[p.age + 1].map(c => Math.round(c * k)) : null;
    const d = TECHS[t], L = p.tech[t]; if (L >= d.max) return null;
    const g = [1, 1.6, 2.4, 3.5, 5, 7, 9.5][L] * d.base * (d.lib ? 1 : 1.6), c = [0, 0, 0, 0, 0, 0];
    c['ftmwko'.indexOf(d.res[0])] = g; c['ftmwko'.indexOf(d.res[1])] = g * .6; if (d.lib && L >= 2) c[4] += g * .35; return c.map(v => Math.round(v * k));
  }
  ttime(p, t) { return (t === 'age' ? AGE_TIME[p.age + 1] : 14 + p.tech[t] * 6) * 10; }
  // Reason a research is unavailable, or null
  tblock(p, t) {
    if (t === 'age') { if (p.age >= 7) return 'You have reached the final age'; const need = (p.age + 1) * 2, have = this.libCount(p); return have < need ? `Needs ${need} Library studies, you have ${have}` : null; }
    const d = TECHS[t], L = p.tech[t]; if (L >= d.max) return 'Fully researched';
    const need = d.lib ? L : L * 2 + 1; return p.age < need ? `Needs the ${['Ancient', 'Classical', 'Medieval', 'Gunpowder', 'Enlightenment', 'Industrial', 'Modern', 'Information'][need]} age` : null;
  }
  libCount(p) { return p.tech.mil + p.tech.civ + p.tech.com + p.tech.sci; }
  limit(p, type) { const d = BUILDINGS[type]; if (type === 'city') return 1 + p.tech.civ; if (type === 'farm') return 4 * Math.max(1, p.count.city || 0); if (d.per) return Math.max(1, p.count.city || 0); return d.wonder ? 1 : d.limit || 99; }
  bblock(p, type) {
    const d = BUILDINGS[type]; if (this.free && d.wonder) return 'No wonders with unlimited resources'; if (p.age < d.age) return 'Needs a later age'; if ((p.count[type] || 0) >= this.limit(p, type)) return type === 'city' ? 'Research Civic for another city' : type === 'farm' ? 'Build another city for more farms' : 'Limit reached';
    if (d.wonder && this.players.some(q => q.count[type])) return 'Already built somewhere'; return null;
  }
  can(p, c) { for (let i = 0; i < 6; i++) if (p.res[i] < c[i]) return false; return true; }
  pay(p, c, k = 1) { for (let i = 0; i < 6; i++) p.res[i] -= c[i] * k; }

  // ---------- entities ----------
  origin(type, x, y) { const s = BUILDINGS[type].size; return [Math.round(x - s / 2), Math.round(y - s / 2), s]; }
  addB(type, p, x, y, done) {
    const d = BUILDINGS[type], [x0, y0, s] = this.origin(type, x, y), P = this.players[p], tier = this.btier(P), mhp = Math.round(d.hp * tier * (NATIONS[P.nation].bhp || 1));
    const e = { id: this.nid++, b: 1, type, p, x: x0 + s / 2, y: y0 + s / 2, s, hp: done ? mhp : mhp * .05, mhp, prog: done ? 1 : 0, q: [], cd: 0, ral: null, wk: [], tgt: 0, last: -999, bn: 0, nb: 0 };
    if (d.near) e.sp = this.workSpots(x0, y0, s, d.near); if (type === 'silo') e.mis = {};
    this.ents.push(e); this.ids.set(e.id, e); this.stamp(e, 1); P.count[type] = (P.count[type] || 0) + 1; this.dirtyT = true; return e;
  }
  btier(P) { return 1 + P.age * .28; }
  stamp(e, on) {
    const x0 = e.x - e.s / 2, y0 = e.y - e.s / 2, flat = BUILDINGS[e.type].flat;
    for (let j = 0; j < e.s; j++) for (let i = 0; i < e.s; i++) { const c = (y0 + j) * this.N + x0 + i; this.occ[c] = on ? e.id : 0; if (!flat) this.block[c] = on; }
    this.ver++; this.pmDirty = true;
  }
  passMap() { for (let i = 0; i < this.pm.length; i++) { const t = this.terr[i]; this.pm[i] = this.block[i] ? 0 : t === LAND ? 5 : t === WATER ? 6 : 0; } this.pmDirty = false; } // bits: 1 land, 2 sea, 4 both
  workSpots(x0, y0, s, kind) {
    const N = this.N, out = [], cx = x0 + s / 2, cy = y0 + s / 2, list = [];
    for (let y = Math.max(1, y0 - 4); y < Math.min(N - 1, y0 + s + 4); y++) for (let x = Math.max(1, x0 - 4); x < Math.min(N - 1, x0 + s + 4); x++) {
      const c = y * N + x; if (this.terr[c] !== LAND || (this.block[c]) || (x >= x0 && x < x0 + s && y >= y0 && y < y0 + s)) continue;
      let hit = -1; for (let d = 0; d < 4; d++) if (this.terr[c + DX[d] + DY[d] * N] === kind) { hit = d; break; }
      if (hit >= 0) list.push([(x + .5 - cx) * (x + .5 - cx) + (y + .5 - cy) * (y + .5 - cy), x + .5 + DX[hit] * .25, y + .5 + DY[hit] * .25, DX[hit], DY[hit]]);
    }
    list.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]); for (const l of list) if (out.length < 5) out.push(l.slice(1)); return out;
  }
  slots(e) { const d = BUILDINGS[e.type]; return e.sp ? e.sp.length : d.slots || 0; }
  canPlace(pi, type, x, y) {
    const d = BUILDINGS[type], N = this.N, P = this.players[pi]; let [x0, y0, s] = this.origin(type, x, y);
    if (x0 < 3 || y0 < 3 || x0 + s > N - 3 || y0 + s > N - 3) return 'Too close to the map edge';
    let wat = 0;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const c = (y0 + j) * N + x0 + i, t = this.terr[c], o = this.own[c];
      if (t === WATER) wat++; if (t === ROCK || t === WOOD || (t === WATER && type !== 'dock')) return 'Needs open ground';
      if (this.occ[c]) return 'Something is in the way';
      if (o >= 0 ? o !== pi : type !== 'city') return o >= 0 ? 'This is foreign territory' : 'Must be inside your borders';
    }
    if (type === 'dock' && (wat < 2 || wat > 7)) return 'Place it on the shoreline';
    if (!d.flat) for (let j = -1; j <= s; j++) for (let i = -1; i <= s; i++) { const c = (y0 + j) * N + x0 + i; if (this.block[c]) return 'Leave a gap between buildings'; }
    if (type === 'city') for (const e of this.ents) if (e.b && e.type === 'city') { const dx = e.x - x, dy = e.y - y; if (dx * dx + dy * dy < 400) return 'Too close to another city'; }
    const oilAt = this.oil.some(o => Math.abs(o.x + .5 - (x0 + s / 2)) < s / 2 + .6 && Math.abs(o.y + .5 - (y0 + s / 2)) < s / 2 + .6);
    if (type === 'oilwell' ? !oilAt : P.age >= 4 && oilAt) return type === 'oilwell' ? 'Place it on an oil seep' : 'Keep the oil seep free';
    if (d.near && this.workSpots(x0, y0, s, d.near).length < 2) return d.near === WOOD ? 'Place it beside a forest' : 'Place it beside a mountain';
    return null;
  }
  spawn(type, p, b) {
    const d = UNITS[type], P = this.players[p]; let x = b.x, y = b.y;
    if (d.dom !== 3) { const c = this.freeCell(b.x, b.y + b.s / 2 + 1, d.dom === 1 ? 2 : 1, 16); if (!c) return null; x = c[0] + .3 + this.R.next() * .4; y = c[1] + .3 + this.R.next() * .4; }
    const mhp = this.uhp(P, type), u = { id: this.nid++, type, p, x, y, px: x, py: y, hp: mhp, mhp, o: null, oq: [], cd: 0, tgt: 0, fx: 0, fy: 1, hx: x, hy: y, idle: 0, last: -999, sea: 0, stk: 0, act: 0 };
    this.ents.push(u); this.ids.set(u.id, u); P.pop += d.pop; P.st.trained++; return u;
  }
  uhp(P, type, rk = 0) { const d = UNITS[type]; return Math.round(d.hp * TIER[P.age] * (NATIONS[P.nation].hp?.[type] || 1) * (type !== 'citizen' ? this.gm(P, 'hp') : 1) * (1 + .1 * rk)); }
  freeCell(x, y, bit, R = 12, comp) {
    const N = this.N, cx = Math.floor(x), cy = Math.floor(y); if (this.pmDirty) this.passMap();
    for (let r = 0; r <= R; r++) { let best = null, bd = BIG; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const X = cx + i, Y = cy + j; if (X < 1 || Y < 1 || X >= N - 1 || Y >= N - 1) continue; if (this.pm[Y * N + X] & bit) { const d = i * i + j * j; if (d < bd) { bd = d; best = [X, Y]; } } } if (best) return best; } return null;
  }
  remove(e) {
    e.dead = 1; this.ids.delete(e.id); const P = this.players[e.p];
    if (e.b) { this.stamp(e, 0); P.count[e.type]--; this.dirtyT = true; for (const w of e.wk) { const u = this.ent(w); if (u) { u.o = null; u.act = 0; u.wb = 0; } } } else { P.pop -= UNITS[e.type].pop; this.unassign(e); }
    this.sweep = true;
  }
  unassign(u) { if (u.wb) { const b = this.ent(u.wb); if (b) { const i = b.wk.indexOf(u.id); if (i >= 0) b.wk.splice(i, 1); } u.wb = 0; } u.act = 0; }

  // ---------- pathfinding: shared flow fields ----------
  field(tx, ty, s, bit) {
    const key = ((ty * this.N + tx) * 8 + s) * 8 + bit; let f = this.fields.get(key);
    if (f) { f.used = this.tick; if (f.ver !== this.ver && this.fb > 0) { this.fb--; this.flood(f, tx, ty, s, bit); } return f.dir; }
    if (this.fb <= 0) return null; this.fb--; f = { used: this.tick, ver: 0, dir: new Int8Array(this.N * this.N) }; this.fields.set(key, f); this.flood(f, tx, ty, s, bit); return f.dir;
  }
  flood(f, tx, ty, s, bit) {
    const N = this.N, dist = this.dist, dir = f.dir, bk = this.bk, pm = this.pm, terr = this.terr; dist.fill(BIG); dir.fill(-1); f.ver = this.ver; let left = 0;
    for (let j = 0; j < Math.max(1, s); j++) for (let i = 0; i < Math.max(1, s); i++) { const c = (ty + j) * N + tx + i; dist[c] = 0; bk[0].push(c); left++; }
    for (let d = 0; left > 0; d++) {
      const b = bk[d & 63];
      for (let k = 0; k < b.length; k++) {
        const c = b[k]; left--; if (dist[c] !== d) continue; const x = c % N, y = (c - x) / N, w0 = terr[c] === WATER;
        for (let q = 0; q < 8; q++) {
          const X = x + DX[q], Y = y + DY[q]; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const n = Y * N + X; if (!(pm[n] & bit)) continue;
          if (q > 3 && (!(pm[y * N + X] & bit) || !(pm[Y * N + x] & bit))) continue;
          let w = q > 3 ? 14 : 10; if (bit === 4) { const w1 = terr[n] === WATER; if (w1) w = w * 3 >> 1; if (w1 !== w0) w += 40; }
          if (d + w < dist[n]) { dist[n] = d + w; dir[n] = (q < 4 ? (q + 2) & 3 : 4 + ((q - 4 + 2) & 3)); bk[(d + w) & 63].push(n); left++; }
        }
      }
      b.length = 0;
    }
  }
  bit(u) { const d = UNITS[u.type].dom; return d === 1 ? 2 : d === 3 ? 8 : this.players[u.p].dock ? 4 : 1; }
  pass(x, y, bit) { const X = Math.floor(x), Y = Math.floor(y); return X >= 1 && Y >= 1 && X < this.N - 1 && Y < this.N - 1 && (this.pm[Y * this.N + X] & bit) !== 0; }
  clear(x0, y0, x1, y1, bit, cut) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy); if (L < .01) return true; const n = Math.ceil((L - cut) * 2), ux = dx / L, uy = dy / L; let wat = -1;
    for (let i = 1; i <= n; i++) { const X = x0 + ux * i * .5, Y = y0 + uy * i * .5; if (!this.pass(X - uy * .3, Y + ux * .3, bit) || !this.pass(X + uy * .3, Y - ux * .3, bit)) return false; if (bit === 4) { const w = this.terr[Math.floor(Y) * this.N + Math.floor(X)] === WATER ? 1 : 0; if (wat >= 0 && w !== wat) return false; wat = w; } }
    return true;
  }
  // Moves one tick toward a point or footprint; true on arrival. (fx, fy) is the shared field goal.
  go(u, tx, ty, s, stop, fx, fy) {
    const d = this.def(u), h = s / 2; let dx = tx - u.x, dy = ty - u.y, L = Math.sqrt(dx * dx + dy * dy);
    const e = s ? Math.sqrt(Math.pow2(Math.max(0, Math.abs(dx) - h)) + Math.pow2(Math.max(0, Math.abs(dy) - h))) : L; if (e <= stop) return true;
    let sp = d.spd / 10 * (NATIONS[this.players[u.p].nation].spd?.[u.type] || 1); if (u.lim && sp > u.lim) sp = u.lim; if (u.mar > this.tick) sp *= 1.35; if (u.jam > this.tick) sp *= .6; const bit = this.bit(u);
    if (bit === 8) { if (sp > L) sp = L; u.x += dx / L * sp; u.y += dy / L * sp; u.fx = dx / L; u.fy = dy / L; u.mv = 1; return false; }
    if (u.sea) sp = .2;
    let vx = dx / L, vy = dy / L, straight = L < 15 && this.clear(u.x, u.y, tx, ty, bit, s ? s * .75 : 0);
    if (!straight) {
      const N = this.N, cx = Math.floor(u.x), cy = Math.floor(u.y); let gx, gy, gs = 0;
      if (s) { gx = Math.round(tx - h); gy = Math.round(ty - h); gs = s; } else { gx = Math.floor(fx ?? tx); gy = Math.floor(fy ?? ty); }
      if (!(this.pm[cy * N + cx] & bit)) { const c = this.freeCell(u.x, u.y, bit, 6); if (c) { vx = c[0] + .5 - u.x; vy = c[1] + .5 - u.y; const l = Math.sqrt(vx * vx + vy * vy) || 1; u.x += vx / l * Math.min(l, .3); u.y += vy / l * Math.min(l, .3); u.mv = 1; } return false; }
      const f = this.field(gx, gy, gs, bit); if (!f) return false; const q = f[cy * N + cx];
      if (q >= 0) { let ax = cx + DX[q], ay = cy + DY[q]; const q2 = f[ay * N + ax]; if (q2 >= 0) { const bx = ax + DX[q2], by = ay + DY[q2]; if (this.clear(u.x, u.y, bx + .5, by + .5, bit, 0)) { ax = bx; ay = by; } } vx = ax + .5 - u.x; vy = ay + .5 - u.y; const l = Math.sqrt(vx * vx + vy * vy) || 1; vx /= l; vy /= l; }
      else if (cx !== gx || cy !== gy) { u.stk += 4; if (u.stk > 40) { u.stk = 0; return true; } return false; }
    } else if (sp > L) sp = L;
    const nx = u.x + vx * sp, ny = u.y + vy * sp; u.mv = 1; u.fx = u.fx * .6 + vx * .4; u.fy = u.fy * .6 + vy * .4;
    if (this.pass(nx, ny, bit)) { u.x = nx; u.y = ny; } else if (this.pass(nx, u.y, bit)) u.x = nx; else if (this.pass(u.x, ny, bit)) u.y = ny; else u.stk += 2;
    if (this.tick % 10 === 0) { const ex = u.x - (u.lx ?? 0), ey = u.y - (u.ly ?? 0); if (ex * ex + ey * ey < .12) { u.stk += 10; if (u.stk > (L < 5 ? 20 : 90)) { u.stk = 0; return true; } } else u.stk = 0; u.lx = u.x; u.ly = u.y; }
    return false;
  }
  rehash() { for (const h of this.hash) h.length = 0; for (const e of this.ents) { const X = Math.min(this.hc - 1, Math.max(0, e.x >> 2)), Y = Math.min(this.hc - 1, Math.max(0, e.y >> 2)); this.hash[Y * this.hc + X].push(e); } }
  near(x, y, r, fn) { const h = this.hc, x0 = Math.max(0, (x - r) >> 2), x1 = Math.min(h - 1, (x + r) >> 2), y0 = Math.max(0, (y - r) >> 2), y1 = Math.min(h - 1, (y + r) >> 2); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const l = this.hash[j * h + i]; for (let k = 0; k < l.length; k++) if (!l[k].dead) fn(l[k]); } }

  // ---------- commands ----------
  cmd(pi, c) {
    const P = this.players[pi]; if (!P || !Array.isArray(c)) return; if (P.dead && c[0] !== 'drop') return;
    const num = v => typeof v === 'number' && isFinite(v), pt = (x, y) => num(x) && num(y) && x >= 0 && y >= 0 && x < this.N && y < this.N;
    const units = a => Array.isArray(a) ? a.slice(0, 250).map(i => this.ent(i)).filter(u => u && !u.b && u.p === pi) : [];
    const mine = id => { const b = this.ent(id); return b && b.b && b.p === pi ? b : null; };
    if ('mats'.includes(c[0])) for (const u of units(c[1])) u.ex = 0;
    switch (c[0]) {
      case 'm': case 'a': { if (pt(c[2], c[3])) this.formation(units(c[1]), c[2], c[3], c[0], c[4]); break; }
      case 't': { const t = this.ent(c[2]); if (t) for (const u of units(c[1])) this.target(u, t, c[3]); break; }
      case 's': for (const u of units(c[1])) { this.unassign(u); u.o = null; u.oq = []; u.tgt = 0; u.hx = u.x; u.hy = u.y; u.idle = -300; } break;
      case 'h': for (const u of units(c[1])) { u.hold = c[2] ? 1 : 0; u.hx = u.x; u.hy = u.y; if (u.hold) u.tgt = 0; } break; // stand ground
      case 'pa': if (pt(c[2], c[3])) { const l = units(c[1]).filter(u => UNITS[u.type].dmg && u.type !== 'citizen'), from = l.map(u => [u.x, u.y]); this.formation(l, c[2], c[3], 'a'); l.forEach((u, i) => { if (u.o) u.o.pt = from[i]; }); } break; // patrol
      case 'ex': for (const u of units(c[1])) if (u.type === 'scout') { this.start(u, null); u.oq = []; u.ex = 1; } break;
      case 'ab': for (const u of units(c[1])) if (u.type === 'general' && !(u.abt > this.tick)) { u.abt = this.tick + 600; this.near(u.x, u.y, 9, v => { if (!v.b && this.ally(v.p, u.p)) v.mar = this.tick + 120; }); this.ev.push({ k: 'march', p: pi, x: u.x, y: u.y }); } break;
      case 'au': { const b = mine(c[1]), d = has(UNITS, c[2]) && UNITS[c[2]]; if (b) b.rep = d && d.from === b.type && !d.limit && b.rep !== c[2] ? c[2] : ''; break; } // train without end
      case 'b': {
        const [, type, x, y, ids, q] = c, d = has(BUILDINGS, type); if (!d || !pt(x, y) || this.bblock(P, type) || this.canPlace(pi, type, x, y)) { this.say(pi, 'bad', 'Cannot build there'); break; }
        const k = this.bcost(P, type); if (!this.can(P, k)) { this.say(pi, 'bad', 'Not enough resources'); break; }
        this.pay(P, k); const b = this.addB(type, pi, x, y, 0); b.paid = k; for (const u of units(ids)) if (u.type === 'citizen') this.order(u, { k: 'w', t: b.id }, q); this.ev.push({ k: 'place', p: pi, x: b.x, y: b.y }); break;
      }
      case 'p': { const b = mine(c[1]), d = has(UNITS, c[2]) && UNITS[c[2]]; if (!b || b.prog < 1 || !d || d.from !== b.type || P.age < d.age) break; const lim = this.ublock(P, c[2]); if (lim) { this.say(pi, 'bad', lim); break; } if (d.limit) c = [c[0], c[1], c[2], 1]; for (let n = Math.min(10, c[3] || 1); n > 0; n--) { const k = this.ucost(P, c[2]); if (b.q.length >= 12) break; if (!this.can(P, k)) { this.say(pi, 'bad', 'Not enough resources'); break; } this.pay(P, k); b.q.push({ k: 'u', id: c[2], t: 0, T: Math.round(d.time * 10 * (NATIONS[P.nation].time?.[c[2]] || 1) * (NATIONS[P.nation].time?.[b.type] || 1)), c: k }); } break; }
      case 'r': { const b = mine(c[1]), t = c[2]; if (!b || b.prog < 1 || !(t === 'age' ? b.type === 'library' : has(TECHS, t) && TECHS[t].at === b.type)) break; if (this.tblock(P, t) || this.ents.some(e => e.b && e.p === pi && e.q.some(q => q.k === 't' && q.id === t))) break; const k = this.tcost(P, t); if (!this.can(P, k)) { this.say(pi, 'bad', 'Not enough resources'); break; } this.pay(P, k); b.q.push({ k: 't', id: t, t: 0, T: this.ttime(P, t), c: k }); break; }
      case 'k': { const b = mine(c[1]); if (!b || b.type !== 'silo' || b.prog < 1) break; const t = c[2] === undefined ? 'nuke' : c[2]; if (!has(MISSILES, t) || P.age < MISSILES[t].age || (b.mis[t] || 0) + b.q.filter(q => q.id === t).length >= MISSILE_MAX) break; const k = MC[t]; if (!this.can(P, k)) { this.say(pi, 'bad', 'Not enough resources'); break; } this.pay(P, k); b.q.push({ k: 'n', id: t, t: 0, T: MISSILES[t].time * 10, c: k }); break; }
      case 'n': { const b = mine(c[1]); const m = c[4] === undefined ? 'nuke' : c[4]; if (!b || b.type !== 'silo' || !has(MISSILES, m) || !(b.mis[m] > 0) || !pt(c[2], c[3])) break; const M = MISSILES[m], dx = c[2] - b.x, dy = c[3] - b.y, L = Math.sqrt(dx * dx + dy * dy); if (M.range && L > M.range) { this.say(pi, 'bad', 'Out of range'); break; } b.mis[m]--; const T = (m === 'nuke' ? 40 : 20) + Math.round(L * M.fly); if (m === 'nuke') { this.arma--; this.hits.push({ t: this.tick + T, nuke: 1, x: c[2], y: c[3], p: pi }); } else this.hits.push({ t: this.tick + T, mis: m, v: M.dmg * TIER[P.age], x: c[2], y: c[3], p: pi }); this.ev.push({ k: 'launch', p: pi, m, x: b.x, y: b.y, tx: c[2], ty: c[3], T }); break; }
      case 'c': { const b = mine(c[1]); if (!b) break; const q = b.q[c[2] | 0]; if (q) { this.pay(P, q.c, -1); b.q.splice(c[2] | 0, 1); } break; }
      case 'y': { const b = mine(c[1]); if (b && pt(c[2], c[3])) b.ral = [c[2], c[3], c[4] | 0]; break; }
      case 'd': for (const i of (Array.isArray(c[1]) ? c[1].slice(0, 60) : [])) { const e = this.ent(i); if (!e || e.p !== pi || e.type === 'city') continue; if (e.b && e.prog < 1 && e.paid) this.pay(P, e.paid, -.75); this.ev.push({ k: e.b ? 'fall' : 'die', x: e.x, y: e.y, type: e.type, p: e.p, s: e.s, fx: e.fx, fy: e.fy }); this.remove(e); } break;
      case 'e': { const r = c[1] | 0, buy = c[2] ? 1 : 0; if (r === 3 || r < 0 || r > 5 || !P.count.market || (r === 4 && P.age < 1) || (r === 5 && P.age < 5)) break; const pr = P.price[r]; if (buy) { const w = this.xprice(P, r, 1); if (P.res[3] >= w) { P.res[3] -= w; P.res[r] += 100; P.price[r] = Math.min(300, pr + 6); } } else if (P.res[r] >= 100) { P.res[r] -= 100; P.res[3] += this.xprice(P, r, 0); P.price[r] = Math.max(25, pr - 6); } break; }
      case 'g': { const q = this.players[c[1] | 0], r = c[2] | 0; if (q && q !== P && !q.dead && r >= 0 && r < 6 && P.res[r] >= 100) { P.res[r] -= 100; q.res[r] += 100; this.say(q.i, 'info', `${P.name} sent you a gift`); } break; }
      case 'gv': { const g = c[1], d = has(GOVS, g) && GOVS[g]; if (!d || P.gov[d.tier] || P.age < GOV_AGE[d.tier] || !this.ents.some(e => e.b && e.p === pi && e.type === 'palace' && e.prog >= 1)) break; const k = GOV_COST[d.tier]; if (!this.can(P, k)) { this.say(pi, 'bad', 'Not enough resources'); break; } this.pay(P, k); P.gov[d.tier] = g; this.retier(P); this.dirtyT = true; this.econ(P); this.ev.push({ k: 'msg', p: -1, s: 'info', m: `${P.name} adopted ${d.name}` }); break; }
      case 'dp': { const Q = this.players[c[1] | 0]; if (Q && Q !== P && !Q.dead && Q.team !== P.team && typeof c[2] === 'string') this.diplo(P, Q, c[2]); break; }
      case 'sp': { const t = this.ent(c[2]); if (!t || t.b || !this.war(pi, t.p) || t.type === 'general') break; for (const u of units(c[1])) if (u.type === 'spy') this.order(u, { k: 'br', t: t.id }, c[3]); break; }
      case 'x': this.defeat(P, 'resigned'); break;
      case 'drop': if (!P.dead && !P.ai) { P.ai = 2; P.left = 1; this.ev.push({ k: 'msg', p: -1, s: 'info', m: `${P.name} left. An AI governor takes over.` }); } break;
    }
  }
  say(p, s, m) { this.ev.push({ k: 'msg', p, s, m }); }
  // Diplomacy: proposals to computers are answered at once, proposals to people wait for an answer
  diplo(P, Q, k) {
    const r = this.rel(P.i, Q.i), peace = this.tick < (this.cfg.peace | 0) * 600, drop = () => { this.offers = this.offers.filter(o => !((o.f === P.i && o.t === Q.i) || (o.f === Q.i && o.t === P.i))); };
    if (k === 'war') { if (r === 0 || peace) return; drop(); this.setRel(P, Q, 0); this.ev.push({ k: 'msg', p: -1, s: 'bad', m: `${P.name} declared war on ${Q.name}` }); return; }
    if (k === 'accept' || k === 'decline') {
      const o = this.offers.find(o => o.f === Q.i && o.t === P.i); if (!o) return; drop();
      if (k === 'decline') { this.say(Q.i, 'bad', `${P.name} declined your proposal`); return; }
      this.setRel(P, Q, o.k === 'ally' ? 2 : 1); this.ev.push({ k: 'msg', p: -1, s: 'info', m: o.k === 'ally' ? `${P.name} and ${Q.name} formed an alliance` : `${P.name} and ${Q.name} agreed to a ceasefire` }); return;
    }
    if (k !== 'peace' && k !== 'ally') return; if (r >= (k === 'ally' ? 2 : 1) && !(peace && k === 'ally')) return;
    if (Q.ai) { if (aiDiplo(this, Q, P, k)) { drop(); this.setRel(P, Q, k === 'ally' ? 2 : 1); this.ev.push({ k: 'msg', p: -1, s: 'info', m: k === 'ally' ? `${P.name} and ${Q.name} formed an alliance` : `${P.name} and ${Q.name} agreed to a ceasefire` }); } else this.say(P.i, 'bad', `${Q.name} refused your proposal`); return; }
    if (this.offers.some(o => o.f === P.i && o.t === Q.i && o.k === k)) return; drop(); this.offers.push({ f: P.i, t: Q.i, k, at: this.tick });
    this.ev.push({ k: 'offer', p: Q.i, f: P.i, o: k, m: k === 'ally' ? `${P.name} proposes an alliance` : `${P.name} proposes a ceasefire` }); this.say(P.i, 'info', `Proposal sent to ${Q.name}`);
  }
  setRel(P, Q, v) { P.dip[Q.i] = v; Q.dip[P.i] = v; if (v) for (const e of this.ents) if (!e.b && (e.p === P.i || e.p === Q.i)) { const t = e.tgt && this.ent(e.tgt); if (t && !this.war(e.p, t.p)) e.tgt = 0; } this.dirtyT = true; this.checkWin(); }
  order(u, o, q) { if (q && (u.o || u.oq.length)) { if (u.oq.length < 20) u.oq.push(o); return; } u.oq = []; this.start(u, o); }
  start(u, o) {
    this.unassign(u); u.o = o; u.tgt = 0; u.stk = 0; u.idle = 0;
    if (o && o.k === 'w') { const b = this.ent(o.t); if (!b) { u.o = null; return; } if (b.prog >= 1 && b.hp >= b.mhp && this.slots(b)) { if (b.wk.length < this.slots(b)) { b.wk.push(u.id); u.wb = b.id; o.k = 'g'; } else { const n = this.findWork(u, BUILDINGS[b.type].res); if (n) { n.wk.push(u.id); u.wb = n.id; u.o = { k: 'g', t: n.id }; } else u.o = { k: 'm', x: b.x, y: b.y + b.s / 2 + 1 }; } } }
  }
  findWork(u, res, R = 34) { let best = null, bd = R * R; for (const b of this.ents) { if (!b.b || b.p !== u.p || b.prog < 1 || b.dead) continue; const s = this.slots(b); if (!s || b.wk.length >= s) continue; const dx = b.x - u.x, dy = b.y - u.y; let d = dx * dx + dy * dy; if (res !== undefined && BUILDINGS[b.type].res !== res) d += 700; if (d < bd) { bd = d; best = b; } } return best; }
  target(u, t, q) {
    if (this.ally(u.p, t.p)) {
      if (u.type === 'citizen' && t.b && t.p === u.p) return this.order(u, { k: 'w', t: t.id }, q);
      if (u.type === 'caravan' && t.type === 'city' && t.p === u.p) return this.order(u, { k: 'tr', a: t.id, b: 0, g: 0 }, q);
      return this.formation([u], t.x, t.y + (t.s || 0) / 2 + .6, 'm', q);
    }
    if (UNITS[u.type].dmg && this.canHit(u, t)) this.order(u, { k: 't', t: t.id }, q); else this.formation([u], t.x, t.y, 'm', q);
  }
  formation(us, x, y, k, q) {
    if (!us.length) return; let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } cx /= us.length; cy /= us.length;
    let dx = x - cx, dy = y - cy, L = Math.sqrt(dx * dx + dy * dy); if (L < .5) { dx = 0; dy = 1; L = 1; } dx /= L; dy /= L;
    const rank = { cavalry: 0, cav: 0, armor: 0, inf: 0, worker: 1, arch: 1, support: 2, siege: 2 }, s = us.slice().sort((a, b) => (rank[this.cls(a)] ?? 1) - (rank[this.cls(b)] ?? 1) || a.id - b.id);
    const W = Math.max(1, Math.ceil(Math.sqrt(us.length * 1.8))), gap = us.some(u => this.def(u).r > .65) ? 1.45 : 1.15; const fc = {}, vs = {};
    if (us.length > 1) for (const u of us) { const b = this.bit(u), v = this.def(u).spd / 10 * (NATIONS[this.players[u.p].nation].spd?.[u.type] || 1); if (!(vs[b] <= v)) vs[b] = v; } // a group keeps the pace of its slowest unit
    s.forEach((u, i) => {
      const r = Math.floor(i / W), n = Math.min(W, s.length - r * W), a = (i % W - (n - 1) / 2) * gap, b = -r * gap, bit = this.bit(u); let X = x - dy * a + dx * b, Y = y + dx * a + dy * b;
      if (bit !== 8) { const f = fc[bit] ??= (this.freeCell(x, y, bit, 14) || [Math.floor(x), Math.floor(y)]); if (!this.pass(X, Y, bit) || !this.clear(f[0] + .5, f[1] + .5, X, Y, bit, 0)) { const c = this.freeCell((X + f[0] + .5) / 2, (Y + f[1] + .5) / 2, bit, 5); X = (c ? c[0] : f[0]) + .5; Y = (c ? c[1] : f[1]) + .5; } this.order(u, { k, x: X, y: Y, fx: f[0], fy: f[1], v: vs[bit] || 0 }, q); }
      else this.order(u, { k, x: Math.min(this.N - 2, Math.max(1, X)), y: Math.min(this.N - 2, Math.max(1, Y)), v: vs[bit] || 0 }, q);
    });
  }

  // ---------- combat ----------
  canHit(u, t) { const d = this.def(u), td = this.def(t); if (u.b) return true; if (!d.dmg) return false; if (d.air) return !t.b && td.dom === 3; if (!t.b && td.dom === 3) return !!d.aa; if (!t.b && (td.dom === 1 || t.sea) && d.range < 2 && d.dom !== 3) return false; return true; }
  enemy(u, t) { return !this.ally(u.p, t.p) && !this.players[t.p].dead; }
  acquire(u, R, blds) {
    let best = null, bs = BIG; const c = this.cls(u), sg = c === 'siege' || c === 'bomber', mr = (!u.b && this.def(u).minr || 0) * .6;
    this.near(u.x, u.y, R + 3, t => {
      if (!this.enemy(u, t) || (t.b && (!blds || t.hp <= 0)) || !this.canHit(u, t) || (!t.b && UNITS[t.type].stealth && !this.seenBy(t, u.p))) return; const d = this.edist(u, t); if (d > R * this.reach(u, t) || (!t.b && d < mr)) return;
      const tc = this.cls(t); let s = d - (VS[c][tc] || 1) * 1.5; if (t.b) s += sg ? -4 : BUILDINGS[t.type].atk ? 3 : 7; else if (tc === 'worker' || tc === 'support') s += 3; if (s < bs || (s === bs && t.id < best.id)) { bs = s; best = t; }
    }); return best;
  }
  power(u, t) {
    const P = this.players[u.p], d = this.def(u); const k = t && VS[this.cls(u)][this.cls(t)] || 1;
    let v = d.dmg * k * (u.b ? this.btier(P) * (1 + P.age * .2) : TIER[P.age] * (1 + .1 * P.tech.atk) * (NATIONS[P.nation].dmg?.[u.type] || 1));
    if (!u.b) { if (u.rk) v *= 1 + .1 * u.rk; if (u.led > this.tick) v *= 1.15; if (u.jam > this.tick) v *= .5; v *= this.gm(P, 'dmg'); } if (P.ai === 4) v *= 1.1; if (P.ai === 1) v *= .8; return v;
  }
  hurt(t, v, p, src) {
    if (t.dead || (t.b && t.hp <= 0)) return; const P = this.players[t.p]; if (!t.b) { v *= 1 - .09 * P.tech.def; if (t.led > this.tick) v *= .9; } if (t.b && t.prog < 1) v *= 1.5; t.hp -= v; t.last = this.tick;
    if (this.tick - (P.alarm || -999) > 120 && (src || (p >= 0 && p !== t.p))) { P.alarm = this.tick; this.ev.push({ k: 'alarm', p: t.p, x: t.x, y: t.y, m: t.b ? `${bname(t.type, P.age)} under attack` : 'Your forces are under attack' }); }
    if (!t.b && src && !t.tgt && (!t.o || t.o.k === 'a') && UNITS[t.type].dmg && t.type !== 'citizen' && t.type !== 'scout' && this.canHit(t, src)) t.tgt = src.id;
    if (t.hp <= 0) {
      if (t.b && t.type === 'city' && t.prog >= 1) { t.hp = 0; t.by = p; this.ev.push({ k: 'cityfall', x: t.x, y: t.y, p: t.p }); return; }
      this.ev.push({ k: t.b ? 'fall' : 'die', x: t.x, y: t.y, type: t.type, p: t.p, s: t.s, fx: t.fx, fy: t.fy, sea: t.sea }); P.st.lost++; if (p >= 0) { const K = this.players[p]; if (t.b) K.st.razed++; else K.st.kills++; if (src && !src.b && !src.dead) this.gain(src, t.b ? 2 : UNITS[t.type].pop); if (t.b) for (let r = 0; r < 4; r++) K.res[r] += Math.round(BC[t.type][r] * .15); else if (NATIONS[K.nation].bounty) K.res[3] += NATIONS[K.nation].bounty; }
      this.remove(t);
    }
  }
  gain(u, n) { // experience from kills
    if (!UNITS[u.type].dmg || u.type === 'citizen') return; u.xp = (u.xp || 0) + n; const r = u.rk || 0; if (r > 2 || u.xp < RANK_XP[r + 1]) return;
    u.rk = r + 1; const m = this.uhp(this.players[u.p], u.type, u.rk); u.hp = Math.min(m, u.hp + m * .25); u.mhp = m; this.ev.push({ k: 'rank', p: u.p, x: u.x, y: u.y, r: u.rk, type: u.type });
  }
  fire(u, t) {
    const d = this.def(u), dist = this.edist(u, t); let v = this.power(u, t); u.cd = d.rof; u.ft = this.tick;
    if (!u.b) {
      const dx = t.x - u.x, dy = t.y - u.y, L = Math.sqrt(dx * dx + dy * dy) || 1; if (d.turret) { u.ax = dx / L; u.ay = dy / L; } else if (!d.mob || !u.mv) { u.fx = dx / L; u.fy = dy / L; }
      if (!t.b && UNITS[t.type].dom !== 3 && t.fx * dx / L + t.fy * dy / L > .5) v *= this.cls(t) === 'armor' ? 1.5 : 1.25; // hit from behind
    }
    if (d.once) { this.ev.push({ k: 'shot', x: u.x, y: u.y, type: u.type, p: u.p, a: this.players[u.p].age, tx: t.x, ty: t.y, T: 2, id: u.id }); this.hits.push({ t: this.tick + 2, id: t.id, v, p: u.p, s: 0, x: t.x, y: t.y, sp: d.splash, c: this.cls(u) }); this.remove(u); return; }
    if (d.range < 2 && !d.splash) { this.ev.push({ k: 'melee', x: u.x, y: u.y, type: u.type, p: u.p, a: this.players[u.p].age, tx: t.x, ty: t.y }); this.hurt(t, v, u.p, u); return; }
    const sp = d.cls === 'siege' ? 1.1 : 2.2, T = Math.max(1, Math.round(dist / sp)); this.ev.push({ k: 'shot', x: u.x, y: u.y, type: u.type, b: u.b, p: u.p, a: this.players[u.p].age, tx: t.x, ty: t.y, T, air: !t.b && UNITS[t.type].dom === 3, id: u.id });
    this.hits.push({ t: this.tick + T, id: t.id, v, p: u.p, s: u.id, x: t.x, y: t.y, sp: d.splash || 0, c: this.cls(u) });
  }
  land(h) {
    if (h.nuke) {
      this.ev.push({ k: 'nuke', x: h.x, y: h.y, p: h.p }); const l = []; this.near(h.x, h.y, 10, e => { const d = this.edist({ x: h.x, y: h.y }, e); if (d < 8.5) l.push([e, d]); });
      for (const [e, d] of l) this.hurt(e, e.b ? e.mhp * (d < 4 ? .95 : .55) : e.mhp * (d < 6 ? 2 : .8), h.p, null);
      if (this.arma <= 0 && !this.over) { this.over = { win: -1, why: 'The Armageddon Clock reached zero. Nobody won.' }; this.ev.push({ k: 'over' }); } return;
    }
    if (h.mis) {
      const M = MISSILES[h.mis], l = []; if (this.shield(h, M)) { this.ev.push({ k: 'intercept', x: h.x, y: h.y, p: h.p, m: h.mis }); return; }
      this.ev.push({ k: 'strike', x: h.x, y: h.y, r: M.r, p: h.p }); this.near(h.x, h.y, M.r + 3, e => { if (!this.war(h.p, e.p) || (!e.b && UNITS[e.type].dom === 3)) return; const d = this.edist({ x: h.x, y: h.y }, e); if (d < M.r) l.push([e, d]); });
      for (const [e, d] of l) this.hurt(e, h.v * (1 - .6 * d / M.r), h.p, null); return;
    }
    const src = this.ent(h.s), t = this.ent(h.id);
    if (h.sp) { const l = []; this.near(h.x, h.y, h.sp + 3, e => { if (this.war(h.p, e.p) && (e.b || UNITS[e.type].dom !== 3)) { const d = this.edist({ x: h.x, y: h.y }, e); if (d < h.sp || (e === t && h.c === 'armor' && d < h.sp + 1.5)) l.push(e); } }); for (const e of l) { const k = (VS[h.c][this.cls(e)] || 1) / (t && !t.dead ? VS[h.c][this.cls(t)] || 1 : 1); this.hurt(e, h.v * k * (e === t ? 1 : .5), h.p, src); } this.ev.push({ k: 'boom', x: h.x, y: h.y, r: h.sp }); }
    else if (t) this.hurt(t, h.v, h.p, src);
  }
  // Air defense around the target tries to stop a missile, one attempt per unit every six seconds
  shield(h, M) {
    const l = []; this.near(h.x, h.y, 10, e => { if (e.type !== 'aa' || this.players[e.p].age < 6 || !this.war(h.p, e.p) || e.icd > this.tick) return; const dx = e.x - h.x, dy = e.y - h.y; if (dx * dx + dy * dy < 100) l.push(e); }); l.sort((a, b) => a.id - b.id);
    for (const e of l) { e.icd = this.tick + 60; if (this.R.next() < M.stop * (this.radarAt(h.x, h.y, e.p) ? 1.4 : 1)) return true; } return false;
  }
  fight(u, t) {
    const d = this.def(u), e = this.edist(u, t), r = d.range * this.reach(u, t) + (t.b ? .15 : 0);
    if (d.minr && !t.b && e < d.minr * .6) { const dx = u.x - t.x, dy = u.y - t.y, L = Math.sqrt(dx * dx + dy * dy) || 1, X = u.x + dx / L * 3, Y = u.y + dy / L * 3; if (!u.hold && this.pass(X, Y, this.bit(u))) this.go(u, X, Y, 0, .1); return; }
    if (e <= r) { if (d.dom === 3) { u.orb = 1; } if (u.cd <= 0) this.fire(u, t); return; } if (u.hold && !u.o) { u.tgt = 0; return; }
    this.go(u, t.x, t.y, t.b ? t.s : 0, r * .92, Math.floor(t.x), Math.floor(t.y)); }

  // ---------- units ----------
  updU(u) {
    const d = this.def(u); if (u.cd > 0) u.cd--; u.mv = 0; const N = this.N, cell = Math.floor(u.y) * N + Math.floor(u.x), P = this.players[u.p]; u.sea = d.dom ? 0 : this.terr[cell] === WATER && !this.block[cell] ? 1 : 0;
    if ((this.tick + u.id) % 10 === 0) {
      const o = this.own[cell], foe = o >= 0 && this.war(o, u.p);
      if (foe && d.dom !== 3 && d.dom !== 1 && u.type !== 'supply' && u.type !== 'scout') { let safe = false; this.near(u.x, u.y, 8, s => { if (s.type === 'supply' && s.p === u.p) safe = true; }); const O = this.players[o]; if (safe) { if (this.tick - u.last > 50 && u.hp < u.mhp) u.hp = Math.min(u.mhp, u.hp + u.mhp * .01); u.att = 0; } else { u.att = 1; const a = u.mhp * (.0025 + .0012 * O.tech.civ + (O.count.fort ? .0015 : 0)) * (O.wonders.includes('colosseum') ? 1.5 : 1) * (NATIONS[P.nation].tough || 1) * this.gm(P, 'tough'); u.hp -= a; if (u.hp <= 0) { this.ev.push({ k: 'die', x: u.x, y: u.y, type: u.type, p: u.p, fx: u.fx, fy: u.fy }); P.st.lost++; this.remove(u); return; } } }
      else { u.att = 0; if (u.hp < u.mhp && this.tick - u.last > 80) u.hp = Math.min(u.mhp, u.hp + u.mhp * (o === u.p ? .012 : .004)); }
      if (this.ruins.length && u.type !== 'caravan') for (let i = 0; i < this.ruins.length; i++) { const r = this.ruins[i], dx = r.x - u.x, dy = r.y - u.y; if (dx * dx + dy * dy < 3) { const k = this.R.int(4), v = 60 + this.R.int(5) * 10 + P.age * 40; P.res[k] += v; this.ruins.splice(i, 1); this.ev.push({ k: 'ruin', p: u.p, x: r.x, y: r.y, m: `Ruins searched: +${v} ${['food', 'timber', 'metal', 'wealth'][k]}` }); break; } }
    }
    if (u.type === 'general' && (this.tick + u.id) % 5 === 0) this.near(u.x, u.y, 7, v => { if (!v.b && v !== u && this.ally(v.p, u.p)) v.led = this.tick + 8; });
    if (u.type === 'ew' && (this.tick + u.id) % 5 === 0) this.near(u.x, u.y, 9, v => { if (v.b || !UNITS[v.type].un || !this.war(u.p, v.p)) return; const dx = v.x - u.x, dy = v.y - u.y; if (dx * dx + dy * dy < 81) v.jam = this.tick + 8; });
    const o = u.o, mil = d.dmg && u.type !== 'citizen' && u.type !== 'scout';
    if (!o) {
      if (u.oq.length) { this.start(u, u.oq.shift()); return; }
      if (u.type === 'citizen') { u.act = 0; if (++u.idle > 50 && (this.tick + u.id) % 20 === 0) { const s = this.nearSite(u) || this.findWork(u); if (s) this.start(u, { k: 'w', t: s.id }); } return; }
      if (u.ex && (this.tick + u.id) % 10 === 0) { const x = 4 + this.R.int(N - 8), y = 4 + this.R.int(N - 8); if (this.pass(x, y, this.bit(u))) u.o = { k: 'm', x: x + .5, y: y + .5 }; return; }
      if (u.type === 'caravan') { if ((this.tick + u.id) % 20 === 0) this.tradeRoute(u); return; }
      if (u.type === 'fishboat') { u.act = 0; if ((this.tick + u.id) % 20 === 0) this.goFish(u); return; }
      if (!mil || u.sea) return;
      let t = u.tgt && this.ent(u.tgt); if (t && (!this.enemy(u, t) || t.hp <= 0)) t = null;
      if (t) { const hx = u.x - u.hx, hy = u.y - u.hy; if (hx * hx + hy * hy > 110) { u.tgt = 0; u.o = { k: 'm', x: u.hx, y: u.hy }; return; } this.fight(u, t); }
      else { u.tgt = 0; if ((this.tick + u.id) % 5 === 0) { const f = this.acquire(u, u.hold ? d.range : Math.max(d.range + .5, 7.5), false); if (f) u.tgt = f.id; else { const hx = u.x - u.hx, hy = u.y - u.hy; if (hx * hx + hy * hy > 9) u.o = { k: 'm', x: u.hx, y: u.hy }; } } }
      return;
    }
    switch (o.k) {
      case 'm': u.lim = o.v; if (d.mob && u.cd <= 0 && (this.tick + u.id) % 4 === 0) { const f = this.acquire(u, d.range, false); if (f) this.fire(u, f); } if (this.go(u, o.x, o.y, 0, .15, o.fx, o.fy)) this.done(u); u.lim = 0; break;
      case 'a': {
        if (mil && !u.sea) { let t = u.tgt && this.ent(u.tgt); if (t && (!this.enemy(u, t) || t.hp <= 0)) t = null; if ((!t || t.b) && (this.tick + u.id) % 5 === 0) { const f = this.acquire(u, Math.max(d.range + 1, 8.5), true); if (f) t = f; } u.tgt = t ? t.id : 0; if (t) { this.fight(u, t); return; } }
        u.lim = o.v; if (this.go(u, o.x, o.y, 0, .3, o.fx, o.fy)) { if (o.pt) { u.stk = 0; u.o = { k: 'a', x: o.pt[0], y: o.pt[1], v: o.v, pt: [o.x, o.y] }; } else this.done(u); } u.lim = 0; break;
      }
      case 't': { const t = this.ent(o.t); if (!t || !this.enemy(u, t) || (t.b && t.hp <= 0)) { if (t && t.b) { u.o = { k: 'm', x: t.x, y: t.y + t.s / 2 + .8, fx: Math.floor(t.x), fy: Math.floor(t.y + t.s / 2 + .8) }; } else this.done(u); break; } if (u.sea) this.go(u, t.x, t.y, t.b ? t.s : 0, d.range); else { u.tgt = t.id; this.fight(u, t); } break; }
      case 'w': {
        const b = this.ent(o.t); if (!b || b.p !== u.p) { this.done(u); break; } if (b.prog >= 1 && b.hp >= b.mhp) { if (this.slots(b)) this.start(u, { k: 'w', t: b.id }); else this.done(u); break; }
        const flat = BUILDINGS[b.type].flat; if (!this.go(u, b.x, b.y, b.s, flat ? .3 : .75)) { u.act = 0; break; } u.act = 1; this.face(u, b.x, b.y);
        if (b.prog < 1) { const k = 1 / (BUILDINGS[b.type].time * 10) / (1 + b.bn * .35) * (P.ai > 3 ? 1.3 : 1) * (this.free ? 2 : 1); b.nb = (b.nb || 0) + 1; b.prog += k; b.hp = Math.min(b.mhp, b.hp + b.mhp * k * .96); if (b.prog >= 1) { b.prog = 1; b.hp = Math.max(b.hp, b.mhp * .98); this.dirtyT = true; this.ev.push({ k: 'built', p: b.p, x: b.x, y: b.y, type: b.type }); if (BUILDINGS[b.type].wonder) this.ev.push({ k: 'msg', p: -1, s: 'big', m: `${P.name} completed ${BUILDINGS[b.type].name}` }); if (!this.slots(b)) b.hp = b.mhp; else b.hp = b.mhp; } }
        else { const c = b.mhp * .0012; if (this.tick - b.last > 20) { b.hp = Math.min(b.mhp, b.hp + c); P.res[1] -= Math.min(P.res[1], c * .02); } } break;
      }
      case 'g': {
        const b = this.ent(o.t), i = b ? b.wk.indexOf(u.id) : -1; if (i < 0) { this.done(u); break; }
        let x, y, fx, fy; if (b.sp) { const s = b.sp[i]; if (!s) { this.done(u); break; } [x, y] = s; fx = s[2]; fy = s[3]; } else if (b.type === 'farm') { const w = Math.floor((this.tick + u.id * 37) / 120) % 4; x = b.x + [-.8, .8, .8, -.8][(w + i) % 4]; y = b.y + (i - 1) * .9; } else { x = b.x + (i % 3 - 1) * 1.1; y = b.y + (i < 3 ? 1 : -1) * (b.s / 2 + .45); fy = i < 3 ? -1 : 1; fx = 0; }
        const dx = x - u.x, dy = y - u.y; if (dx * dx + dy * dy < .06 || (b.type === 'farm' && dx * dx + dy * dy < 9 && u.act)) { if (b.type === 'farm') { const L = Math.sqrt(dx * dx + dy * dy); if (L > .1) { u.x += dx / L * .05; u.y += dy / L * .05; u.fx = dx / L; u.fy = dy / L; } } u.act = 2 + BUILDINGS[b.type].res; if (fx !== undefined) { u.fx = fx; u.fy = fy; } } else { u.act = 0; if (this.go(u, x, y, 0, .2)) { u.x = x; u.y = y; } } break;
      }
      case 'fs': { const f = this.fish[o.f]; if (!f) { this.done(u); break; } if (this.go(u, f.x, f.y, 0, 1.1)) { const dx = f.x - u.x, dy = f.y - u.y; if (dx * dx + dy * dy < 5) { u.act = 2; this.face(u, f.x, f.y); } else { u.bad = o.f + 1; this.done(u); } } else u.act = 0; break; }
      case 'br': {
        const t = this.ent(o.t); if (!t || t.dead || t.b || !this.war(u.p, t.p)) { this.done(u); break; } if (!this.go(u, t.x, t.y, 0, 1.6) || u.brt > this.tick) break; if (this.free) u.brt = this.tick + 300; // money is no limit here, time is
        const k = this.bribe(t); if (P.res[3] < k) { this.say(u.p, 'bad', 'Not enough wealth to bribe'); this.done(u); break; }
        P.res[3] -= k; const O = this.players[t.p], nm = this.uname(t.type, O.age, O.nation); this.convert(t, u.p); this.say(u.p, 'good', `${nm} bribed to your side`); this.say(O.i, 'bad', `A spy bribed your ${nm}`); this.ev.push({ k: 'bribe', x: t.x, y: t.y, p: u.p }); this.done(u); break;
      }
      case 'tr': {
        const a = this.ent(o.g ? o.b : o.a), b0 = this.ent(o.g ? o.a : o.b); if (!a || a.p !== u.p || (!b0 && !o.b)) { u.o = null; break; }
        if (this.go(u, a.x, a.y, a.s, .9)) { if (b0) { const dx = a.x - b0.x, dy = a.y - b0.y, L = Math.sqrt(dx * dx + dy * dy), v = Math.round(L * (.75 + P.tech.com * .06) * (NATIONS[P.nation].trade || 1)); if (u.ld) { P.res[3] += v; this.ev.push({ k: 'trade', p: u.p, x: u.x, y: u.y, v }); } } u.ld = 1; o.g = o.g ? 0 : 1; if (!o.b) u.o = null; } break;
      }
    }
  }
  goFish(u) {
    const n = new Int32Array(this.fish.length); for (const e of this.ents) if (e.type === 'fishboat' && !e.dead && e !== u && e.o && e.o.k === 'fs') n[e.o.f]++;
    let best = -1, bd = 2200; this.fish.forEach((f, i) => { if (n[i] >= 2 || u.bad === i + 1) return; const o = this.own[Math.floor(f.y) * this.N + Math.floor(f.x)]; if (o >= 0 && this.war(o, u.p)) return; const dx = f.x - u.x, dy = f.y - u.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } });
    if (best >= 0) u.o = { k: 'fs', f: best }; else u.bad = 0;
  }
  convert(t, np) {
    const O = this.players[t.p], P = this.players[np], d = UNITS[t.type]; this.unassign(t); O.pop -= d.pop; O.st.lost++; P.pop += d.pop; t.p = np; t.o = null; t.oq = []; t.tgt = 0; t.hx = t.x; t.hy = t.y; t.hold = 0; t.ex = 0;
    const f = t.hp / t.mhp; t.mhp = this.uhp(P, t.type, t.rk); t.hp = t.mhp * f;
  }
  face(u, x, y) { const dx = x - u.x, dy = y - u.y, L = Math.sqrt(dx * dx + dy * dy) || 1; u.fx = dx / L; u.fy = dy / L; }
  done(u) { this.unassign(u); u.o = null; u.tgt = 0; u.hx = u.x; u.hy = u.y; u.idle = 0; if (u.oq.length) this.start(u, u.oq.shift()); else if (u.type === 'citizen') { u.idle = 30; const s = this.nearSite(u); if (s) this.start(u, { k: 'w', t: s.id }); } }
  nearSite(u) { let r = null, bd = 144; for (const b of this.ents) if (b.b && b.p === u.p && b.prog < 1 && !b.dead) { const dx = b.x - u.x, dy = b.y - u.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; r = b; } } return r; }
  tradeRoute(u) {
    const cs = this.ents.filter(e => e.b && e.type === 'city' && e.p === u.p && e.prog >= 1); if (cs.length < 2) return; let n = 0; for (const e of this.ents) if (e.type === 'caravan' && e.p === u.p && e.id < u.id) n++;
    const a = cs[n % cs.length]; let b = null, bd = 0; for (const c of cs) { const dx = c.x - a.x, dy = c.y - a.y, d = dx * dx + dy * dy; if (d > bd) { bd = d; b = c; } } u.o = { k: 'tr', a: a.id, b: b.id, g: 0 }; u.ld = 0;
  }
  separate(u) {
    const d = this.def(u); if (u.act || (u.o && u.o.k === 'g')) return; let px = 0, py = 0; const air = d.dom === 3, busy = u.o || u.tgt;
    this.near(u.x, u.y, 1.8, v => { if (v === u || v.b || v.act || (UNITS[v.type].dom === 3) !== air) return; const dx = u.x - v.x, dy = u.y - v.y, r = d.r + this.def(v).r, q = dx * dx + dy * dy; if (q >= r * r) return; const L = Math.sqrt(q); if (L < .01) { px += (u.id % 2 ? .05 : -.05); py += (u.id % 3 ? .05 : -.05); return; } const k = (r - L) / L * (busy && !(v.o || v.tgt) ? .12 : .28); px += dx * k; py += dy * k; });
    if (px || py) { const L = Math.sqrt(px * px + py * py), m = .16; if (L > m) { px *= m / L; py *= m / L; } const bit = this.bit(u); if (bit === 8 ? (u.x + px > 1 && u.y + py > 1 && u.x + px < this.N - 1 && u.y + py < this.N - 1) : this.pass(u.x + px, u.y + py, bit)) { u.x += px; u.y += py; } }
  }

  // ---------- buildings ----------
  updB(b) {
    const d = BUILDINGS[b.type], P = this.players[b.p]; b.bn = b.nb || 0; b.nb = 0; if (b.prog < 1) return; if (b.cd > 0) b.cd--;
    const rg = d.atk ? d.range + P.age * .3 : 0; if (d.atk && b.hp > 0 && b.cd <= 0) { let t = b.tgt && this.ent(b.tgt); if (t && (t.dead || !this.enemy(b, t) || this.edist(t, b) > rg * this.reach(b, t))) t = null; if (!t && (this.tick + b.id) % 4 === 0) { let bd = BIG; this.near(b.x, b.y, rg + 4, e => { if (e.b || !this.enemy(b, e) || (UNITS[e.type].stealth && !this.seenBy(e, b.p))) return; const q = this.edist(e, b) + (UNITS[e.type].dmg ? 0 : 4); if (q < rg * this.reach(b, e) && q < bd) { bd = q; t = e; } }); } b.tgt = t ? t.id : 0; if (t) this.fire(b, t); }
    if (b.type === 'city') {
      if (b.hp <= 0 && this.tick % 5 === 0) { let g = null; this.near(b.x, b.y, 7, e => { if (!g && !e.b && this.enemy(b, e) && !UNITS[e.type].dom && UNITS[e.type].dmg && e.type !== 'citizen' && e.type !== 'scout' && !e.sea && this.edist(e, b) < 3.2) g = e; }); if (g) { this.capture(b, g.p); return; } if (this.tick - b.last > 200) b.hp = b.mhp * .1; }
      if (b.hp > 0 && this.tick - b.last > 150 && b.hp < b.mhp) b.hp = Math.min(b.mhp, b.hp + b.mhp * .0008);
    }
    if (b.rep && !b.q.length && (this.tick + b.id) % 10 === 0 && P.pop + UNITS[b.rep].pop <= P.cap && this.can(P, this.ucost(P, b.rep))) this.cmd(b.p, ['p', b.id, b.rep, 1]);
    const q = b.q[0]; if (!q || (b.type === 'city' && b.hp <= 0)) return;
    if (q.k === 'u' && P.pop + UNITS[q.id].pop > P.cap) { q.w = 1; return; } q.w = 0;
    q.t += (q.k === 'u' && P.wonders.includes('space') ? 2 : 1) * (this.free ? 2 : 1); if (q.t < q.T) return; b.q.shift();
    if (q.k === 'u') { const u = this.spawn(q.id, b.p, b); if (!u) { this.pay(P, q.c, -1); return; } this.ev.push({ k: 'train', p: b.p, x: u.x, y: u.y, type: u.type }); if (b.ral) { const t = b.ral[2] && this.ent(b.ral[2]); if (t) this.target(u, t); else this.formation([u], b.ral[0], b.ral[1], 'm'); } }
    else if (q.k === 'n') { b.mis[q.id] = (b.mis[q.id] || 0) + 1; this.say(b.p, 'info', `${mname(q.id, P.nation)} ready`); }
    else if (q.id === 'age') { P.age++; this.retier(P); this.ev.push({ k: 'age', p: b.p, a: P.age }); }
    else { P.tech[q.id]++; this.dirtyT = true; this.ev.push({ k: 'tech', p: b.p, m: `${TECHS[q.id].name} ${P.tech[q.id]} researched` }); }
  }
  retier(P) { for (const e of this.ents) if (e.p === P.i) { const m = e.b ? Math.round(BUILDINGS[e.type].hp * this.btier(P) * (NATIONS[P.nation].bhp || 1)) : this.uhp(P, e.type, e.rk), f = e.hp / e.mhp; e.mhp = m; e.hp = m * f; } }
  capture(b, np) {
    const O = this.players[b.p], P = this.players[np], op = b.p; const flip = e => { this.players[e.p].count[e.type]--; P.count[e.type] = (P.count[e.type] || 0) + 1; e.p = np; e.q = []; e.rep = ''; e.ral = null; e.tgt = 0; for (const w of e.wk) { const u = this.ent(w); if (u) { u.wb = 0; u.o = null; u.act = 0; } } e.wk = []; const f = e.hp / e.mhp; e.mhp = Math.round(BUILDINGS[e.type].hp * this.btier(P) * (NATIONS[P.nation].bhp || 1)); e.hp = e.mhp * f; };
    flip(b); b.hp = b.mhp * (NATIONS[P.nation].capture ? 1 : .35); b.last = this.tick; P.st.cities++; const loot = [150, 150, 100, 150].map(v => v * (1 + O.age * .5)); loot.forEach((v, r) => { P.res[r] += v; });
    for (const e of this.ents) if (e.b && !e.dead && e !== b && e.p === op && e.type !== 'city' && !BUILDINGS[e.type].atk && !BUILDINGS[e.type].wonder && e.type !== 'library') { const dx = e.x - b.x, dy = e.y - b.y; if (dx * dx + dy * dy < 150) flip(e); }
    this.dirtyT = true; this.ev.push({ k: 'capture', p: np, o: op, x: b.x, y: b.y, m: `${P.name} captured a city from ${O.name}` });
    const left = this.ents.filter(e => e.b && !e.dead && e.type === 'city' && e.p === op); if (!left.length || (b.capital && this.cfg.vict === 'capital')) this.defeat(O, `conquered by ${P.name}`); else if (b.capital) { b.capital = 0; left[0].capital = 1; O.cx = left[0].x; O.cy = left[0].y; } b.capital = 0;
  }
  defeat(P, why) {
    if (P.dead) return; P.dead = true; this.ev.push({ k: 'defeat', p: P.i, m: `${P.name} was ${why === 'resigned' ? 'defeated by resignation' : why}` });
    for (const e of this.ents.slice()) if (e.p === P.i && !e.dead) { this.ev.push({ k: e.b ? 'fall' : 'die', x: e.x, y: e.y, type: e.type, p: e.p, s: e.s, fx: 0, fy: 1 }); this.remove(e); }
    this.checkWin();
  }
  checkWin() { if (this.over) return; const A = this.players.filter(p => !p.dead); if (A.every(a => A.every(b => this.ally(a.i, b.i)))) this.win(A[0]?.team ?? -1, 'Conquest: every rival has fallen.', A.map(p => p.i)); }
  win(team, why, ps) { if (this.over) return; this.over = { win: team, why, ps: ps || this.players.filter(p => p.team === team).map(p => p.i) }; this.ev.push({ k: 'over' }); }

  // ---------- territory and economy ----------
  territory() {
    const N = this.N, own = this.own, best = this._best ??= new Float32Array(N * N); best.fill(0); own.fill(-1); this.dirtyT = false; this.tver = (this.tver || 0) + 1;
    for (const b of this.ents) {
      const d = BUILDINGS[b.type]; if (!b.b || !d.border || b.prog < 1 || b.dead) continue; const P = this.players[b.p]; const R = d.border + (b.type === 'tower' ? 0 : P.tech.civ * .9 + (NATIONS[P.nation].border || 0) + (P.wonders.includes('sophia') ? 3 : 0) + (P.wonders.includes('eiffel') ? 5 : 0) + this.ga(P, 'border'));
      const x0 = Math.max(0, Math.floor(b.x - R)), x1 = Math.min(N - 1, Math.ceil(b.x + R)), y0 = Math.max(0, Math.floor(b.y - R)), y1 = Math.min(N - 1, Math.ceil(b.y + R));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = x + .5 - b.x, dy = y + .5 - b.y, v = 1 - Math.sqrt(dx * dx + dy * dy) / R; if (v > best[y * N + x]) { best[y * N + x] = v; own[y * N + x] = b.p; } }
    }
    for (const p of this.players) p.cells = 0; for (let i = 0; i < own.length; i++) if (own[i] >= 0 && this.terr[i] !== WATER) this.players[own[i]].cells++;
    for (const p of this.players) p.rares = []; this.rares.forEach((r, i) => { const o = own[r.y * N + r.x]; if (o >= 0) this.players[o].rares.push(i); });
  }
  econ(P) {
    const n = NATIONS[P.nation], W = P.wonders, raw = [70, 70, 25, 40, 0, 0], sci = 1 + .04 * P.tech.sci, k = [1 + .2 * P.tech.farm + (W.includes('pyramids') ? .2 : 0), 1 + .2 * P.tech.wood, 1 + .2 * P.tech.ore, 1 + (W.includes('pyramids') ? .2 : 0) + (W.includes('taj') ? .4 : 0), 1 + (W.includes('sophia') ? .25 : 0), 1 + (W.includes('eiffel') ? .5 : 0)];
    let docks = 0; const bo = [0, 0, 0];
    for (const b of this.ents) { if (!b.b || b.p !== P.i || b.prog < 1 || b.dead) continue; const d = BUILDINGS[b.type]; if (d.slots) { let c = 0; for (const w of b.wk) { const u = this.ent(w); if (u && u.act > 1) c++; } raw[d.res] += c * [36, 36, 33, 0, 26, 36][d.res] * (.86 + P.age * .1); } else if (b.type === 'city' && !b.capital) { raw[0] += 25; raw[1] += 25; raw[3] += 25; } else if (b.type === 'market') raw[3] += 45 * (n.trade || 1); else if (b.type === 'palace') raw[3] += 35; else if (d.boost !== undefined) bo[d.boost]++; else if (b.type === 'temple') raw[3] += 15 + P.cells * .012; else if (b.type === 'dock') { docks++; if (docks < 4) raw[0] += 40; } }
    for (let r = 0; r < 3; r++) k[r] += .1 * Math.min(bo[r], P.count.city || 0); for (const g of P.gov) if (g) GOVS[g].fx.gather?.forEach((v, r) => { k[r] += v; });
    for (const u of this.ents) if (u.type === 'fishboat' && u.p === P.i && u.act > 1 && !u.dead) raw[0] += 24 * (.86 + P.age * .1);
    raw[3] += P.cells * .02; for (const i of P.rares) RARES[this.rares[i].t].add.forEach((v, r) => { raw[r] += v; });
    const cap = CAPS[P.tech.com] * (n.cap || 1) * (W.includes('taj') ? 1.15 : 1) * this.gm(P, 'cap'); P.lim = Math.round(cap);
    for (let r = 0; r < 6; r++) { raw[r] *= k[r] * sci * (1 + (n.gather?.[r] || 0)); P.raw[r] = Math.round(raw[r]); P.inc[r] = Math.round(Math.min(cap, raw[r]) * (P.left ? 1 : AI_RATE[P.ai])); }
    P.dock = docks; const gp = this.ga(P, 'pop'); P.cap = Math.min(225 + gp, 25 + P.tech.mil * 25 + (P.count.city || 0) * 5 + (W.includes('colosseum') ? 20 : 0) + gp); if (this.free) P.cap = 225 + gp;
  }
  step() {
    this.tick++; this.fb = 6; if (this.pmDirty) this.passMap();
    this.rehash(); const E = this.ents, n = E.length;
    if (this.hits.length) { const l = []; const due = []; for (const h of this.hits) (h.t <= this.tick ? due : l).push(h); this.hits = l; for (const h of due) this.land(h); }
    for (let i = 0; i < n; i++) { const e = E[i]; if (e.dead) continue; if (e.b) this.updB(e); else { e.px = e.x; e.py = e.y; this.updU(e); if (!e.dead) this.separate(e); } }
    if (this.sweep) { this.ents = this.ents.filter(e => !e.dead); this.sweep = false; }
    if (this.dirtyT) { for (const P of this.players) P.wonders = this.ents.filter(b => b.b && b.p === P.i && b.prog >= 1 && BUILDINGS[b.type].wonder).map(b => b.type); this.territory(); }
    for (const P of this.players) { if (P.dead) continue; if ((this.tick + P.i) % 10 === 0) this.econ(P); for (let r = 0; r < 6; r++) P.res[r] = this.free ? 99999 : P.res[r] + P.inc[r] / 600; if (P.ai && (this.tick + P.i * 5) % [99, 30, 18, 12, 8][P.ai] === 0) aiThink(this, P); }
    if (this.tick % 100 === 0) { this.offers = this.offers.filter(o => this.tick - o.at < 1200 && !this.players[o.f].dead && !this.players[o.t].dead); for (const [k, f] of this.fields) if (f.used < this.tick - 150) this.fields.delete(k); this.victory(); }
    if (this.tick % 150 === 0) for (const P of this.players) P.st.hist.push(this.score(P));
    if (this.pmDirty) this.passMap();
  }
  score(P) { if (P.dead) return 0; let s = P.cells * .25 + P.pop * 6 + P.age * 120 + this.libCount(P) * 25 + P.wonders.length * 150; for (const b of this.ents) if (b.b && b.p === P.i) s += 12; return Math.round(s + P.st.kills * 2); }
  victory() {
    if (this.over) return; const T = {}; for (const P of this.players) if (!P.dead) { const t = T[P.team] ??= { c: 0, w: 0, who: P.name }; t.c += P.cells; t.w += P.wonders.length; } const multi = Object.keys(T).length > 1; if (!multi) return;
    const run = (key, ok, need, warn, why) => { for (const t in T) { const k = key + t; if (ok(T[t])) { this.timers[k] ??= this.tick; const left = need - (this.tick - this.timers[k]); if (this.tick === this.timers[k]) this.ev.push({ k: 'msg', p: -1, s: 'big', m: warn(T[t]) }); if (left <= 0) this.win(+t, why); } else delete this.timers[k]; } };
    const V = this.cfg.vict || 'standard';
    if (this.hill) { const H = new Set(), h = this.hill; this.near(h.x, h.y, 9, e => { if (e.dead || this.players[e.p].dead || (!e.b && (!UNITS[e.type].dmg || UNITS[e.type].dom === 3))) return; const dx = e.x - h.x, dy = e.y - h.y; if (dx * dx + dy * dy < 64) H.add(this.players[e.p].team); }); for (const t in T) T[t].h = H.size === 1 && H.has(+t); run('hill', t => t.h, 3000, t => `${t.who} holds the hill. Drive them off within 5 minutes!`, 'Hill victory: the hill was held for five minutes.'); }
    if (V !== 'standard') return;
    run('land', t => t.c / this.landCells > .62, 1500, t => `${t.who} controls most of the world. Break their borders within 150 seconds!`, 'Territorial victory: most of the world held for 150 seconds.');
    run('wond', t => t.w >= 3, 3000, t => `${t.who} holds three wonders. Capture or destroy one within 5 minutes!`, 'Wonder victory: three wonders held for five minutes.');
  }
}
Math.pow2 = x => x * x;
