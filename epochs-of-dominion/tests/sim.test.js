// Headless checks. Run: /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/sim.test.js
import { Sim } from '../public/js/sim.js';
import { MAPS, NATIONS, UNITS, PROF } from '../public/js/data.js';
// Optional: `-- 2/6` runs the second of six parts, so parts can run side by side (see run.sh)
const [part, parts] = (globalThis.arguments?.[0] || '1/1').split('/').map(Number); let job = 0; const mine = () => job++ % parts === part - 1;
const nat = Object.keys(NATIONS); let bad = 0; const ok = (c, m) => { if (!c) { bad++; print('  FAIL ' + m); } };
const cfg = (map, n, ai, seed, size = 'small', extra = {}) => ({ seed, size, map, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, nation: nat[(seed + i) % 8], color: i, team: i, ai })), ...extra });
const valid = S => { for (const e of S.ents) { if (e.dead) continue; if (!isFinite(e.x + e.y + e.hp)) return 'NaN ' + e.type; if (e.x < 0 || e.y < 0 || e.x > S.N || e.y > S.N) return 'outside ' + e.type; } for (const p of S.players) { const c = {}; let pop = 0; for (const e of S.ents) if (e.p === p.i && !e.dead) { if (e.b) c[e.type] = (c[e.type] || 0) + 1; else pop += UNITS[e.type].pop; } if (pop !== p.pop) return `pop ${pop} vs ${p.pop}`; for (const k in p.count) if (p.count[k] !== (c[k] || 0)) return 'count ' + k; } return null; };

for (const map in MAPS) {
  if (!mine()) continue;
  const S = new Sim(cfg(map, 2, 3, 11, 'small')); let worst = 0; const t0 = preciseTime();
  while (S.tick < 24000 && !S.over) { const a = preciseTime(); S.step(); S.ev.length = 0; worst = Math.max(worst, preciseTime() - a); }
  const v = valid(S); ok(!v, `${map}: ${v}`); const mean = (preciseTime() - t0) / S.tick * 1000;
  print(`${map}: ${(S.tick / 600).toFixed(1)} min, mean ${mean.toFixed(2)} ms, worst ${(worst * 1000).toFixed(0)} ms, over=${JSON.stringify(S.over)}`);
  for (const p of S.players) print(`   ${p.name} ${p.nation} age ${p.age} pop ${p.pop}/${p.cap} cities ${p.count.city} kills ${p.st.kills} res ${p.res.map(Math.round)} inc ${p.inc.map(Math.round)}/${p.lim} dead=${p.dead}`);
}
for (let k = 0; k < 24; k++) { // many short random games
  if (!mine()) continue;
  const S = new Sim(cfg(Object.keys(MAPS)[k % 5], 2 + k % 7, 1 + k % 4, 1000 + k * 37, k % 7 > 3 ? 'large' : 'medium', { age: k % 8, rich: k % 2 === 1 })); let v = null; while (S.tick < 9000 && !S.over && !v) { S.step(); S.ev.length = 0; if (S.tick % 50 === 0) v = valid(S); } ok(!v, `game ${k} tick ${S.tick}: ${v}`);
}
if (mine()) { // identical runs, and a saved game continues in a valid way
  const c = cfg('sea', 4, 2, 5, 'medium'), a = new Sim(c), b = new Sim(c); for (let i = 0; i < 4000; i++) { a.step(); b.step(); } ok(a.hashState() === b.hashState(), 'determinism');
  const s = new Sim(c, JSON.parse(a.save())); ok(s.hashState() === a.hashState(), 'save/load'); for (let i = 0; i < 500; i++) s.step(); ok(!valid(s), 'after load ' + valid(s));
}
if (mine()) { // garbage from the network must never throw
  const S = new Sim(cfg('plains', 2, 0, 3)); for (const c of [null, 1, [], ['m'], ['m', 'x', 1, 2], ['b', '__proto__', 5, 5, []], ['b', 'constructor', 5, 5], ['p', 1, 'toString'], ['r', 2, 'constructor'], ['e', NaN, 1], ['g', 9, 0], ['n', 1, 1e9, 2], ['d', 'zz'], ['y', 1, null, 2], ['t', [1], {}], ['c', 1, -1], ['h', null, 1], ['pa', [1, 9, 12], 5], ['pa', [9, 10, 11, 12], 50, 50], ['ex', 4], ['ab', [9]], ['au', 1, '__proto__'], ['au', 1, 'constructor'], ['au', 1], [['m'], 1], [{}, []]]) try { S.cmd(0, c); S.step(); } catch (e) { ok(false, 'cmd ' + JSON.stringify(c) + ' threw ' + e); }
}
print(bad ? bad + ' FAILED' : 'ALL PASSED');
