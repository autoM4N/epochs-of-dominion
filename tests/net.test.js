// Three clients over a slow, lossy link. The host leaves in the middle of the match.
let now = 0; globalThis.performance = { now: () => now }; globalThis.window = {}; globalThis.location = { protocol: 'file:' };
const { NetGame, TURN, cleanCfg } = await import('../public/js/net.js'); const { Sim } = await import('../public/js/sim.js');
let bad = 0; const ok = (c, m) => { print((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
function run(name, { loss, lag, leave, who, big }) {
  now = 0; const ids = ['aa', 'bb', 'cc'], seen = {}, state = {}, wire = []; let peak = 0; for (const a of ids) { seen[a] = {}; state[a] = {}; } const alive = new Set(ids);
  const link = me => ({ me, presence: p => { const s = state[me] = { ...state[me] }; for (const k in p) if (p[k] === null) delete s[k]; else s[k] = p[k]; const j = JSON.stringify(s); peak = Math.max(peak, j.length); for (const o of ids) if (o !== me && rnd() > loss) wire.push({ t: now + lag * (.5 + rnd()), n: now, me, o, j }); }, peers: () => [...alive].filter(p => p === me || seen[me][p]).map(p => p === me ? { id: p, d: state[p], me: true } : { id: p, d: seen[me][p].d }), leave() { } });
  const cfg = cleanCfg({ seed: 99, map: 'plains', size: 'small', players: ids.map((p, i) => ({ name: p, nation: 'romans', color: i, team: i, ai: 0, peer: p })) });
  const C = ids.map(id => { const S = new Sim(JSON.parse(JSON.stringify(cfg))); return { id, S, net: new NetGame(link(id), S, 'aa'), sub: 0, acc: 0 }; });
  const heart = {}; // presence is re-asserted now and then, as both transports do
  for (let f = 0; f < 60 * 150; f++) {
    now += 1000 / 60; if (leave && now > 60000 && alive.has(who)) alive.delete(who);
    for (let i = wire.length - 1; i >= 0; i--) if (wire[i].t <= now) { const w = wire.splice(i, 1)[0]; if (alive.has(w.me) && (seen[w.o][w.me]?.n ?? -1) < w.n) seen[w.o][w.me] = { n: w.n, d: JSON.parse(w.j) }; }
    for (const c of C) {
      if (!alive.has(c.id)) continue; if (f % 30 === 0) c.net.g.presence({}); c.net.update(1 / 60); c.acc += 1 / 60 * (1 + Math.max(0, c.net.ready() - 2) * .3);
      while (c.acc >= .1) { if (!c.sub) { if (!c.net.ready()) { c.acc = .1; break; } c.net.apply(); } c.S.step(); c.S.ev.length = 0; c.sub = (c.sub + 1) % TURN; c.acc -= .1; if (c.sub === 0 && c.net.done % 100 === 0) (c.h ??= {})[c.net.done] = c.S.hashState(); }
      const i = ids.indexOf(c.id), u = c.S.ents.filter(e => e.p === i && !e.b).map(e => e.id); if (rnd() < .05 && u.length) c.net.send(['m', big ? Array.from({ length: 200 }, (_, k) => u[k % u.length]) : u, 10 + Math.floor(rnd() * 90), 10 + Math.floor(rnd() * 90)]); if (rnd() < .01) { const b = c.S.ents.find(e => e.p === i && e.type === 'city'); if (b) c.net.send(['p', b.id, 'citizen', 1]); }
    }
  }
  const L = C.filter(c => alive.has(c.id)), turns = L.map(c => c.net.done), common = Object.keys(L[0].h).filter(k => L.every(c => c.h[k])); print(`${name}: turns ${turns}, checked ${common.length}, biggest state ${peak} bytes`);
  ok(common.length > 3 && common.every(k => L.every(c => c.h[k] === L[0].h[k])), 'worlds identical'); ok(Math.min(...turns) > (leave ? 550 : 650), 'keeps pace'); ok(peak < 4096, 'under 4 KiB'); ok(!L.some(c => c.net.desync), 'no false alarm'); if (leave) ok(L[0].S.players[ids.indexOf(who)].ai > 0, 'AI took over for ' + who);
}
run('good link', { loss: 0, lag: 60 }); run('bad link', { loss: .25, lag: 220 }); run('large orders', { loss: .1, lag: 120, big: true }); run('guest leaves', { loss: .05, lag: 100, leave: true, who: 'cc' }); run('host leaves', { loss: .05, lag: 100, leave: true, who: 'aa' });
print(bad ? bad + ' FAILED' : 'ALL PASSED');
