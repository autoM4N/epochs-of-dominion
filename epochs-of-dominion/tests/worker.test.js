// The Cloudflare Worker against a small stand-in for Cloudflare, driven by the game's real network code.
let bad = 0; const ok = (c, m) => { print((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
globalThis.URL ??= class { constructor(u) { const m = /^(\w+:)\/\/([^/?]+)([^?]*)(?:\?(.*))?$/.exec(u); if (!m) throw new TypeError('bad url'); this.host = m[2]; this.pathname = m[3] || '/'; const q = Object.fromEntries((m[4] || '').split('&').map(p => p.split('=').map(decodeURIComponent))); this.searchParams = { get: k => q[k] ?? null }; } };
globalThis.Response = class { constructor(b, o = {}) { this.body = b; this.status = o.status ?? 200; this.webSocket = o.webSocket; } };
globalThis.crypto ??= {}; let uid = 0; crypto.randomUUID ??= () => `${(++uid).toString(16).padStart(8, '0')}-${Math.floor(Math.random() * 65536).toString(16).padStart(4, '0')}-0000-0000-000000000000`;
{ const real = setTimeout, off = new Set(); let n = 0; // jsc has setTimeout only
  globalThis.setTimeout = (f, ms) => { const id = ++n; real(() => { if (!off.delete(id)) f(); }, ms); return id; }; globalThis.clearTimeout = id => { if (id) off.add(id); };
  globalThis.setInterval = (f, ms) => { const id = ++n, go = () => real(() => { if (off.delete(id)) return; f(); go(); }, ms); go(); return id; }; globalThis.clearInterval = clearTimeout; }
class End { // one side of a socket; delivery is asynchronous, attachments are copied and limited like the real ones
  constructor() { this.open = true; } send(t) { if (!this.open) throw new Error('closed'); if (typeof t !== 'string') throw new Error('type'); const o = this.other; setTimeout(() => { if (o.open) o.onmsg?.(t); }, 0); }
  close(c) { if (c !== undefined && c !== 1000 && !(c >= 1001 && c < 1015 && c !== 1005 && c !== 1006)) throw new Error('bad code'); if (!this.open) return; this.open = false; const o = this.other; setTimeout(() => { if (o.open) { o.open = false; o.onend?.(); } }, 0); }
  serializeAttachment(v) { const s = JSON.stringify(v); if (s.length > 16384) throw new Error('attachment too large'); this.att = s; } deserializeAttachment() { return this.att === undefined ? null : JSON.parse(this.att); }
}
globalThis.WebSocketPair = class { constructor() { const a = new End(), b = new End(); a.other = b; b.other = a; this[0] = a; this[1] = b; } };
const { default: worker, Room } = await import('../src/worker.js');
const rooms = new Map(), env = { ASSETS: { fetch: async () => new Response('file') }, ROOMS: { idFromName: n => n, get: n => ({ fetch: r => { let ctx = rooms.get(n); if (!ctx) { const l = []; rooms.set(n, ctx = { l, getWebSockets: () => l.filter(w => w.open), acceptWebSocket: w => { l.push(w); w.onmsg = t => new Room(ctx, env).webSocketMessage(w, t); w.onend = () => new Room(ctx, env).webSocketClose(w, 1005, '', false); } }); } return new Room(ctx, env).fetch(r); } }) } }; // a new Room each time: sleeps between any two events
const ask = (url, h) => worker.fetch({ url, headers: { get: k => h[k] ?? null } }, env), good = { Upgrade: 'websocket', Origin: 'https://game.test' }, W = 'https://game.test/ws?room=';
ok((await ask('https://game.test/nothing', {})).body === 'file', 'other paths go to the static files'); ok((await ask(W + 'probe', { Origin: good.Origin })).status === 426, 'plain requests are refused'); ok((await ask(W + 'probe', { ...good, Origin: 'https://evil.test' })).status === 403, 'foreign sites are refused'); ok((await ask(W + 'probe', { Upgrade: 'websocket' })).status === 403, 'missing origin is refused'); ok((await ask(W + 'other', good)).status === 400, 'unknown rooms are refused');
for (let i = 0; i < 16; i++) await ask(W + 'eod-full', good); ok((await ask(W + 'eod-full', good)).status === 503, 'a full room is refused');

// browser side
globalThis.window = {}; globalThis.location = { protocol: 'https:', host: 'game.test' };
globalThis.WebSocket = class { constructor(u) { this.readyState = 0; ask(u.replace(/^wss/, 'https'), good).then(r => { if (r.status !== 101) { this.readyState = 3; return this.onerror?.(); } const s = this.s = r.webSocket; this.readyState = 1; s.onmsg = t => this.onmessage?.({ data: t }); s.onend = () => { this.readyState = 3; this.onclose?.(); }; }); } send(t) { this.s.send(t); } close() { if (this.readyState > 1) return; this.readyState = 3; this.s?.close(); this.onclose?.(); } };
const t0 = Date.now(); globalThis.performance ??= { now: () => Date.now() - t0 }; const wait = ms => new Promise(r => setTimeout(r, ms));
const { connect, Lobby, NetGame, TURN } = await import('../public/js/net.js'), { Sim } = await import('../public/js/sim.js');
const tr = await connect(); ok(tr?.kind === 'server', 'the game finds the server'); const A = new Lobby(tr, 'Ada'), B = new Lobby(tr, 'Bo'), C = new Lobby(tr, 'Cy'); await A.browse(); await B.browse(); await C.browse(); await A.host(); await wait(200);
ok(B.games()[0]?.code === A.code, 'an open match is listed'); await B.join(A.code); await C.join(A.code); await wait(200); ok([A, B, C].every(l => l.people().length === 3), 'everyone sees three players');
const cfg = A.start(); await wait(200); const st = B.started(); ok(st && JSON.stringify(st.cfg) === JSON.stringify(cfg), 'guests receive the match');
const game = [A, B, C].map(l => { const S = new Sim(JSON.parse(JSON.stringify(cfg))); return { l, S, i: cfg.players.findIndex(p => p.peer === l.g.me), net: new NetGame(l.g, S, st.host), acc: 0, sub: 0, h: {}, on: true }; }); let last = performance.now(), left = false; const start = last;
while (performance.now() - start < 24000) {
  await wait(15); const now = performance.now(), dt = (now - last) / 1000; last = now; if (!left && now - start > 9000) { left = true; game[0].on = false; game[0].net.leave(); }
  for (const c of game) { if (!c.on) continue; c.net.update(dt); c.acc += dt * (1 + Math.max(0, c.net.ready() - 2) * .3); while (c.acc >= .1) { if (!c.sub) { if (!c.net.ready()) { c.acc = .1; break; } c.net.apply(); } c.S.step(); c.S.ev.length = 0; c.acc -= .1; c.sub = (c.sub + 1) % TURN; if (!c.sub && c.net.done % 10 === 0) c.h[c.net.done] = c.S.hashState(); } if (Math.random() < .05) c.net.send(['m', c.S.ents.filter(e => e.p === c.i && !e.b).map(e => e.id), 10 + Math.floor(Math.random() * 90), 10 + Math.floor(Math.random() * 90)]); }
}
const [, b, c] = game, k = Object.keys(b.h).filter(n => c.h[n] !== undefined); print(`turns ${game.map(g => g.net.done)}, compared ${k.length}`); ok(k.length > 6 && k.every(n => b.h[n] === c.h[n]), 'worlds identical'); ok(Math.min(b.net.done, c.net.done) > 75, 'the match goes on after the host leaves'); ok(b.S.players[game[0].i].ai > 0 && c.S.players[game[0].i].ai > 0, 'an AI replaced the host'); ok(!b.net.desync && !c.net.desync, 'no false alarm');
print(bad ? bad + ' FAILED' : 'ALL PASSED'); quit();
