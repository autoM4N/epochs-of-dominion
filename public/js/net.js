// Multiplayer. Lockstep: only commands travel, every client computes the same world.
// Each peer keeps one small state object the others can see ("presence"). All data in it is
// absolute and repeated until acknowledged, so a lost update never matters.
// One peer is the referee: it orders commands into turns. If it leaves, the best-informed peer takes over.
import { NATIONS, MAPS, SIZES, MODES } from './data.js';
export const TURN = 2; // ticks per turn
const LIMIT = 3300; // presence is capped at 4 KiB on claude.ai

// ---------- transports: join(name) -> { me, presence(patch), peers(), leave() } ----------
export async function connect() {
  if (window.claude?.use) { const room = await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(() => r(null), 9000))]); if (room) return { kind: 'claude', join: async n => { const r = await room.join(n); let me = null; const get = () => r.peers().map(p => { if (p.sameTab) me = p.peer; return { id: p.peer, d: p.presence, me: p.sameTab }; }); for (let i = 0; i < 60 && !me; i++) { get(); if (!me) await new Promise(q => setTimeout(q, 100)); } if (!me) throw new Error('No answer from the room'); return { me, presence: p => { r.presence(p).catch(() => { }); }, peers: get, leave: () => r.leave().catch(() => { }) }; } }; }
  if (!/^http/.test(location.protocol)) return null;
  const open = name => new Promise((res, rej) => {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?room=${encodeURIComponent(name)}`), P = new Map(); let mine = {}, dirty = false, me, timer; const to = setTimeout(() => { ws.close(); rej(new Error('No game server')); }, 4000);
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.you) { me = m.you; clearTimeout(to); timer = setInterval(() => { if (dirty && ws.readyState === 1) { dirty = false; ws.send(JSON.stringify(mine)); } }, 40); res({ me, presence: p => { mine = { ...mine }; for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; dirty = true; }, peers: () => [{ id: me, d: mine, me: true }, ...[...P].map(([id, d]) => ({ id, d }))], leave: () => { clearInterval(timer); ws.close(); }, closed: () => ws.readyState > 1 }); } else if (m.gone) P.delete(m.gone); else if (m.id) P.set(m.id, m.d || {}); };
    ws.onerror = () => { clearTimeout(to); rej(new Error('No game server')); }; ws.onclose = () => { clearInterval(timer); P.clear(); };
  });
  try { const t = await open('probe'); t.leave(); return { kind: 'server', join: open }; } catch { return null; }
}
const str = (v, n = 20) => String(v ?? '').replace(/[^\p{L}\p{N} _.'-]/gu, '').slice(0, n), int = (v, a, b) => Math.max(a, Math.min(b, v | 0));
export function cleanCfg(c) {
  if (!c || !Array.isArray(c.players) || c.players.length < 2 || c.players.length > 8) return null;
  return { seed: c.seed >>> 0, map: c.map in MAPS ? c.map : 'plains', size: c.size in SIZES ? c.size : 'medium', age: int(c.age, 0, 7), rich: c.rich === 'max' ? 'max' : !!c.rich, vict: c.vict in MODES ? c.vict : 'standard', peace: int(c.peace, 0, 30), players: c.players.map(p => ({ name: str(p.name) || 'Player', nation: Object.keys(NATIONS).includes(p.nation) ? p.nation : 'romans', color: int(p.color, 0, 7), team: int(p.team, 0, 7), ai: int(p.ai, 0, 4), peer: str(p.peer, 60) })) };
}

export class Lobby {
  constructor(tr, name) { this.tr = tr; this.name = str(name) || 'Player'; }
  async browse() { this.hall = await this.tr.join('eod-hall'); }
  games() { return this.hall ? this.hall.peers().filter(p => p.d.open && !p.me).map(p => ({ code: str(p.d.open.code, 8), host: str(p.d.open.host), n: int(p.d.open.n, 0, 8), map: MAPS[p.d.open.map]?.name || 'Map' })).filter(g => /^[A-Z0-9]{4}$/.test(g.code)) : []; }
  async host() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; await this.enter(Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('')); this.isHost = true; this.conf = { map: 'plains', size: 'medium', age: 0, rich: false, ai: 0, aiLevel: 2, coop: false, vict: 'standard', peace: 0 }; this.push(); }
  async join(code) { await this.enter(code.toUpperCase()); this.isHost = false; }
  async enter(code) { this.code = code; this.g = await this.tr.join('eod-' + code.toLowerCase()); this.mine = { name: this.name, nation: Object.keys(NATIONS)[Math.floor(Math.random() * 8)], at: Date.now() }; this.g.presence({ me: this.mine }); }
  set(p) { Object.assign(this.mine, p); this.g.presence({ me: { ...this.mine } }); }
  push() { this.g.presence({ conf: { ...this.conf } }); this.hall?.presence({ open: { code: this.code, host: this.name, n: this.people().length, map: this.conf.map } }); }
  people() { const l = this.g.peers().filter(p => p.d.me).map(p => ({ id: p.id, name: str(p.d.me.name) || 'Player', nation: p.d.me.nation in NATIONS ? p.d.me.nation : 'romans', team: int(p.d.me.team, 0, 4), at: +p.d.me.at || 0, host: !!p.d.conf, me: p.me })); return l.sort((a, b) => b.host - a.host || a.at - b.at || (a.id < b.id ? -1 : 1)).slice(0, 8); }
  config() { return this.isHost ? this.conf : this.g.peers().find(p => p.d.conf)?.d.conf || null; }
  start() {
    const l = this.people(), c = this.conf, players = l.map((p, i) => ({ name: p.name, nation: p.nation, color: i, team: c.coop ? 0 : p.team ? 7 - p.team + 0 : i, ai: 0, peer: p.id })); const names = Object.keys(NATIONS).filter(n => !l.some(p => p.nation === n));
    for (let i = 0; i < c.ai && players.length < 8; i++) { const n = names[i % names.length] || 'romans'; players.push({ name: NATIONS[n].leader, nation: n, color: players.length, team: c.coop ? 1 : players.length, ai: c.aiLevel, peer: '' }); }
    // Teams chosen in the lobby share a number that no solo player uses
    if (!c.coop) { const used = {}; l.forEach((p, i) => { if (p.team) { used[p.team] ??= i; players[i].team = used[p.team]; } else players[i].team = i; }); }
    const cfg = cleanCfg({ seed: Math.floor(Math.random() * 4e9), map: c.map, size: c.size, age: c.age, rich: c.rich, vict: c.vict, peace: c.peace, players }); if (!cfg) return null; this.g.presence({ go: cfg, conf: null }); this.hall?.presence({ open: null }); return cfg;
  }
  started() { const h = this.g?.peers().find(p => p.d.go); return h ? { cfg: cleanCfg(h.d.go), host: h.id } : null; }
  leave() { this.g?.leave(); this.hall?.leave(); this.g = this.hall = null; }
}

export class NetGame {
  constructor(link, sim, host) {
    this.g = link; this.S = sim; this.host = host; this.ref = host === link.me; this.epoch = 0; this.log = []; this.done = 0; this.seq = 0; this.out = []; this.own = []; this.last = {}; this.acc = 0; this.gone = {}; this.dropped = {}; this.chatId = 0; this.heard = {}; this.chat = []; this.hashes = {}; this.desync = false; this.wait = ''; this.t0 = performance.now(); this.lag = {};
    this.meIdx = sim.cfg.players.findIndex(p => p.peer === link.me); sim.cfg.players.forEach((p, i) => { this.last[i] = 0; });
  }
  send(c) { const L = c[0] !== 'b' && Array.isArray(c[1]) && c[1].length > 70; if (L) { for (let i = 0; i < c[1].length; i += 70) this.send([c[0], c[1].slice(i, i + 70), ...c.slice(2)]); return; } this.out.push([++this.seq, c]); }
  say(t) { this.g.presence({ m: [++this.chatId, String(t).slice(0, 160)] }); this.chat.push({ p: this.meIdx, t: String(t).slice(0, 160) }); }
  // Call every frame. Returns how many ticks to run now; each is preceded by apply().
  update(dt) {
    const now = performance.now(), peers = this.g.peers(), by = new Map(peers.map(p => [p.id, p])), pl = this.S.cfg.players; let h = by.get(this.host);
    for (const p of peers) { const i = pl.findIndex(q => q.peer === p.id), m = p.d.m; if (i >= 0 && !p.me && Array.isArray(m) && m[0] > (this.heard[i] || 0)) { this.heard[i] = m[0]; this.chat.push({ p: i, t: String(m[1]).slice(0, 160) }); } if (p.d.H > this.epoch && i >= 0) { this.epoch = p.d.H; this.host = p.id; this.ref = !!p.me; h = p; } }
    pl.forEach((p, i) => { if (!p.peer || p.peer === this.g.me) return; if (by.has(p.peer)) this.gone[i] = 0; else this.gone[i] ||= now; });
    if (!this.ref) {
      const T = h?.d.T; if (T && Array.isArray(T.l)) T.l.forEach((t, k) => { const n = T.b + k; if (n === this.log.length) this.take(t || []); });
      const hi = pl.findIndex(p => p.peer === this.host); if (hi >= 0 && this.gone[hi] && now - this.gone[hi] > 4000) this.elect(by, pl);
    } else {
      this.acc += dt; if (this.acc > .6) this.acc = .6; let min = this.log.length; this.wait = '';
      pl.forEach((p, i) => { if (!p.peer || p.peer === this.g.me || this.dropped[i]) return; const q = by.get(p.peer), a = q ? +q.d.a || 0 : this.lag[i]?.a || 0; if (!q && this.gone[i] && now - this.gone[i] > 6000) { this.dropped[i] = 1; this.own.push([i, 0, ['drop']]); return; } const L = this.lag[i] ??= { a: -1, t: now }; if (a > L.a) { L.a = a; L.t = now; } if (a < this.log.length && now - L.t > 25000 && now - this.t0 > 45000) { this.dropped[i] = 1; this.own.push([i, 0, ['drop']]); return; } if (a < min) { min = a; if (this.log.length - a > 9) this.wait = p.name; } });
      while (this.acc >= TURN / 10) {
        if (this.log.length - min > 11) break; const turn = this.own.splice(0); pl.forEach((p, i) => { if (!p.peer || this.dropped[i]) return; const src = p.peer === this.g.me ? this.out : by.get(p.peer)?.d.c; if (Array.isArray(src)) for (const c of src) if (Array.isArray(c) && c[0] === this.last[i] + 1 && JSON.stringify(turn).length < 1500) { this.last[i] = c[0]; turn.push([i, c[0], c[1]]); } });
        this.acc -= TURN / 10; this.log.push(turn); this.out = this.out.filter(c => c[0] > this.last[this.meIdx]); if (JSON.stringify(this.log.slice(min)).length > LIMIT - 900) break;
      }
      // Send the longest run after the slowest peer's position that fits
      const l = []; let size = 0; for (let n = min; n < this.log.length; n++) { const t = this.log[n].length ? this.log[n] : 0, s = JSON.stringify(t).length + 1; if (size + s > LIMIT && l.length) break; size += s; l.push(t); } const sig = min + ':' + l.length + ':' + this.log.length; if (sig !== this.sig) { this.sig = sig; this.g.presence({ T: { b: min, l }, H: this.epoch || null, a: this.log.length }); }
      for (const p of peers) if (!p.me && Array.isArray(p.d.h) && this.hashes[p.d.h[0]] !== undefined && this.hashes[p.d.h[0]] !== p.d.h[1]) this.desync = true;
    }
    if (!this.ref) { const c = []; let n = 0; for (const o of this.out) { n += JSON.stringify(o).length + 1; if (n > 2600) break; c.push(o); } const sig = this.log.length + ':' + (c[0]?.[0] || 0) + ':' + c.length; if (sig !== this.sig) { this.sig = sig; this.g.presence({ a: this.log.length, c }); } const D = h?.d.h; if (Array.isArray(D) && this.hashes[D[0]] !== undefined && this.hashes[D[0]] !== D[1]) this.desync = true; this.wait = this.log.length === this.done && now - (this.lastTurn || now) > 1500 ? 'the host' : ''; }
  }
  take(t) { if (!Array.isArray(t)) t = []; this.log.push(t); this.lastTurn = performance.now(); for (const e of t) if (Array.isArray(e) && e[1]) this.last[e[0]] = Math.max(this.last[e[0]] || 0, e[1]); this.out = this.out.filter(c => c[0] > this.last[this.meIdx]); }
  elect(by, pl) { let best = null, ba = -1; pl.forEach((p, i) => { const q = by.get(p.peer); if (!p.peer || !q || p.peer === this.host) return; const a = p.peer === this.g.me ? this.log.length : +q.d.a || 0; if (a > ba) { ba = a; best = p.peer; } }); if (best === this.g.me) { const old = this.host; this.ref = true; this.host = best; this.epoch++; this.acc = 0; pl.forEach((p, i) => { this.lag[i] = { a: -1, t: performance.now() }; if (p.peer === old) { this.dropped[i] = 1; this.own.push([i, 0, ['drop']]); } }); this.sig = ''; } }
  ready() { return this.log.length - this.done; }
  // Applies the next turn's commands; the caller then steps the simulation TURN times.
  apply() { const n = this.done++; for (const e of this.log[n]) if (Array.isArray(e) && Number.isInteger(e[0])) this.S.cmd(e[0], e[2]); if (n % 40 === 0) { const h = this.S.hashState(); this.hashes[n] = h; this.g.presence({ h: [n, h] }); } }
  leave() { this.g.leave(); }
}
