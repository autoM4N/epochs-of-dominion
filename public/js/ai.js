// Computer players. They use the same commands as humans and only the simulation's own random source.
import { UNITS, BUILDINGS, TECHS, GOVS, GOV_AGE, GOV_COST, MISSILES, cost as price } from './data.js';
const CONV = Object.keys(MISSILES).filter(k => k !== 'nuke'), MC = {}; for (const k in MISSILES) MC[k] = price(MISSILES[k].cost);

const D = [null, { work: .6, army: .45, wave: 14, gap: 3400 }, { work: .85, army: .75, wave: 22, gap: 2300 }, { work: 1, army: 1, wave: 28, gap: 1500 }, { work: 1.1, army: 1, wave: 30, gap: 1000 }];

function spot(S, P, type, cx, cy, r0, r1) {
  // random probes around a point, nearest valid one wins
  let best = null, bd = 1e9;
  for (let k = 0; k < 46; k++) { const x = Math.round(cx + (S.R.next() * 2 - 1) * r1), y = Math.round(cy + (S.R.next() * 2 - 1) * r1), dx = x - cx, dy = y - cy, d = dx * dx + dy * dy; if (d < r0 * r0 || d >= bd) continue; if (!S.canPlace(P.i, type, x, y)) { bd = d; best = [x, y]; } }
  return best;
}
export function aiThink(S, P) {
  const L = D[P.ai], M = P.mem, me = P.i; const cities = [], workers = [], army = [], by = {}, sites = []; let slots = [0, 0, 0, 0, 0, 0], used = [0, 0, 0, 0, 0, 0], sup = 0, cars = 0, boats = 0; const spies = [];
  for (const e of S.ents) if (e.p === me && !e.dead) {
    if (e.b) { (by[e.type] ??= []).push(e); if (e.prog < 1) sites.push(e); else if (e.type === 'city') cities.push(e); const r = BUILDINGS[e.type].res; if (r !== undefined) { slots[r] += S.slots(e); used[r] += e.wk.length; } }
    else if (e.type === 'citizen') workers.push(e); else if (e.type === 'caravan') cars++; else if (e.type === 'fishboat') boats++; else if (e.type === 'spy') spies.push(e); else if (e.type !== 'scout') { army.push(e); if (e.type === 'supply') sup++; } else scout(S, P, e);
  }
  if (!cities.length) return; const home = cities.find(c => c.capital) || cities[0], pops = army.reduce((a, u) => a + UNITS[u.type].pop, 0);
  const go = c => S.cmd(me, c), ready = t => (by[t] || []).filter(b => b.prog >= 1), idle = t => ready(t).filter(b => b.q.length < 2);
  const build = (type, near, r0 = 0, r1 = 13) => {
    if (S.bblock(P, type)) return false; const k = S.bcost(P, type); if (!S.can(P, k)) return false; const at = near || cities[S.R.int(cities.length)], s = spot(S, P, type, at.x, at.y, r0, r1); if (!s) return false;
    const crew = workers.slice().sort((a, b) => cost(a, s) - cost(b, s) || a.id - b.id).slice(0, type === 'city' || BUILDINGS[type].wonder ? 5 : 2); go(['b', type, s[0], s[1], crew.map(u => u.id)]); return true;
  };
  const cost = (u, s) => (u.o && u.o.k === 'w' ? 900 : u.o ? 60 : 0) + (u.x - s[0]) * (u.x - s[0]) + (u.y - s[1]) * (u.y - s[1]);

  // citizens
  const free = S.free, want = free ? 18 : Math.round(Math.min(P.cap * .55, 14 + P.age * 9 + cities.length * 4) * L.work);
  if (workers.length < want) for (const c of cities) if (!c.q.length) { go(['p', c.id, 'citizen', 1]); if (workers.length < 14 && P.ai > 2) go(['p', c.id, 'citizen', 1]); }
  for (const s of sites) { let n = 0; for (const w of workers) if (w.o && w.o.t === s.id) n++; if (!n) { const w = workers.slice().sort((a, b) => cost(a, [s.x, s.y]) - cost(b, [s.x, s.y]) || a.id - b.id).slice(0, 2); go(['t', w.map(u => u.id), s.id]); } }
  if (sites.length > 2 + cities.length) return defend(S, P, L, army, cities, home, pops, go);

  // gather sites: keep a few free slots, favour what we earn least of
  const weight = [1.15, 1, P.age > 1 ? 1.05 : .85, 0, P.age ? .8 : 0, P.age > 4 ? .7 : 0], open = slots.reduce((a, b) => a + b, 0) - used.reduce((a, b) => a + b, 0) + sites.filter(s => BUILDINGS[s.type].slots).length * 3;
  if (open < 5 && !free) { const order = [0, 1, 2, 4, 5].filter(r => weight[r] > 0).sort((a, b) => (P.inc[a] + slots[a] * 6) / weight[a] - (P.inc[b] + slots[b] * 6) / weight[b]); for (const r of order) { const t = ['farm', 'camp', 'mine', 0, 'university', 'oilwell'][r]; if (r === 5) { if (well()) break; continue; } if (build(t, null, 3, 14)) break; } }
  function well() { if (S.bblock(P, 'oilwell') || !S.can(P, S.bcost(P, 'oilwell'))) return false; for (const o of S.oil) if (S.own[o.y * S.N + o.x] === me && !S.canPlace(me, 'oilwell', o.x + .5, o.y + .5)) { const w = workers.slice(0, 3).map(u => u.id); go(['b', 'oilwell', o.x + .5, o.y + .5, w]); return true; } return false; }
  for (let pass = 0; pass < P.ai; pass++) { // move citizens from plentiful to scarce resources
    let lo = -1, hi = -1; for (const r of [0, 1, 2, 4, 5]) { if (used[r] < slots[r] && (lo < 0 || P.res[r] < P.res[lo])) lo = r; if (used[r] > 2 && (hi < 0 || P.res[r] > P.res[hi])) hi = r; }
    if (lo >= 0 && hi >= 0 && P.res[hi] > P.res[lo] * 1.7 + 150 && lo !== hi) { const u = workers.find(w => w.wb && BUILDINGS[S.ent(w.wb).type].res === hi), b = S.ents.find(e => e.b && e.p === me && e.prog >= 1 && BUILDINGS[e.type].res === lo && e.wk.length < S.slots(e)); if (u && b) { go(['t', [u.id], b.id]); used[hi]--; used[lo]++; } }
  }
  // exchange
  if (ready('market').length && P.ai > 1 && !free) for (const r of [0, 1, 2, 4, 5]) { if (r === 4 && P.age < 1 || r === 5 && P.age < 5) continue; if (P.res[r] > 1500 + P.age * 500) go(['e', r, 0]); else if (P.res[r] < 220 + P.age * 60 && (r < 3 || slots[r] || (r === 5 && P.res[5] < 150)) && P.res[3] > 380 + P.age * 150 + (P.age === 0 ? 0 : 200)) go(['e', r, 1]); }

  // research: age first when possible
  const lib = ready('library')[0]; let save = null;
  if (!by.library) build('library', home, 4, 12);
  if (lib && !lib.q.length) {
    if (P.age < 7 && !S.tblock(P, 'age')) { save = S.tcost(P, 'age'); if (S.can(P, save)) { go(['r', lib.id, 'age']); save = null; } }
    else { const o = ['com', 'mil', 'civ', 'sci'].filter(t => !S.tblock(P, t)).sort((a, b) => P.tech[a] - P.tech[b] + pri(a) - pri(b)); for (const t of o) if (S.can(P, S.tcost(P, t))) { go(['r', lib.id, t]); break; } else { save = S.tcost(P, t); break; } }
  }
  for (let t = 0; t < 3; t++) if (!P.gov[t] && P.age >= GOV_AGE[t] && ready('palace').length && P.ai > 1) { const o = Object.keys(GOVS).filter(g => GOVS[g].tier === t), g = o[(me * 7 + P.nation.length) % o.length]; if (rich(GOV_COST[t], 1.2)) go(['gv', g]); break; }
  function pri(t) { return t === 'mil' && P.cap - P.pop < 8 ? -2 : t === 'civ' && cities.length >= S.limit(P, 'city') ? -1.5 : 0; }
  const g = ready('guild')[0]; if (g && !g.q.length && P.ai > 1) for (const t of ['farm', 'wood', 'ore', 'atk', 'def']) if (!S.tblock(P, t) && rich(S.tcost(P, t), 1.3)) { go(['r', g.id, t]); break; }
  if (save && P.ai > 1 && ready('market').length && P.res[3] > save[3] + 260) for (const r of [0, 1, 2, 4]) if (save[r] > P.res[r] && (r < 4 || P.age)) { go(['e', r, 1]); break; }
  function rich(c, k = 1) { for (let r = 0; r < 6; r++) if (c[r] && P.res[r] < c[r] * k + (save ? save[r] : 0)) return false; return true; }

  // infrastructure in rough order
  const n = t => (by[t] || []).length, T = S.tick;
  if (!n('barracks') && workers.length > 9) build('barracks', home, 4, 14);
  else if (n('city') < S.limit(P, 'city') && rich(S.bcost(P, 'city')) && T > (M.cityT || 0)) { if (!expand()) M.cityT = T + 300; }
  else if (!n('market') && workers.length > 11) build('market', home, 4, 14);
  else if (!free && P.age >= 1 && n('university') < Math.min(4, 1 + cities.length, P.age)) build('university', null, 4, 14);
  else if (P.age >= 1 && n('temple') < Math.min(3, cities.length)) build('temple', null, 4, 13);
  else if (P.age >= 1 && !n('guild')) build('guild', home, 4, 14);
  else if (n('granary') < cities.length && n('farm') >= 3 && workers.length > 13 && P.ai > 1) build('granary', null, 3, 12);
  else if (n('lumberyard') < cities.length && n('camp') && workers.length > 15 && P.ai > 1) build('lumberyard', null, 3, 12);
  else if (P.age >= 1 && n('smelter') < cities.length && n('mine') && workers.length > 18 && P.ai > 1) build('smelter', null, 3, 12);
  else if (P.age >= 1 && !n('palace') && rich(S.bcost(P, 'palace'))) build('palace', home, 5, 15);
  else if (!n('stable') && (P.age >= 1 || workers.length > 16)) build('stable', home, 4, 15);
  else if (P.age >= 1 && !n('siegeworks') && T > 3000) build('siegeworks', home, 4, 15);
  else if ((S.cfg.map === 'islands' || S.cfg.map === 'sea' || S.cfg.map === 'continents' || S.fish.length > 8) && n('dock') < (S.cfg.map === 'islands' ? 2 : 1) && T > 1200) build('dock', null, 5, 20);
  else if (P.age >= 1 && n('tower') < cities.length && P.ai > 1 && rich(S.bcost(P, 'tower'))) build('tower', cities[cities.length - 1], 6, 14);
  else if (P.age >= 2 && n('barracks') < 2 && P.ai > 1) build('barracks', null, 4, 15);
  else if (P.age >= 2 && n('fort') < Math.floor(cities.length / 2) && rich(S.bcost(P, 'fort'))) build('fort', cities[cities.length - 1], 6, 15);
  else if (free && P.age >= 1 && n('barracks') < 4) build('barracks', null, 4, 16);
  else if (free && P.age >= 1 && n('stable') < 2) build('stable', null, 4, 16);
  else if (free && P.age >= 2 && n('siegeworks') < 2) build('siegeworks', null, 4, 16);
  else if (P.age >= 6 && n('airbase') < (free ? 2 : 1)) build('airbase', home, 5, 18);
  else if (P.age >= 6 && !n('radar') && P.ai > 1 && rich(S.bcost(P, 'radar'))) build('radar', home, 5, 18);
  else if (P.age >= 6 && !n('silo') && P.ai > 2) build('silo', home, 5, 18);
  else if (P.ai > 1 && P.age >= 1) for (const w of ['pyramids', 'colosseum', 'sophia', 'taj', 'eiffel', 'space']) if (!S.bblock(P, w) && rich(S.bcost(P, w), 1.25)) { build(w, null, 5, 18); break; }
  function expand() {
    let best = null, bs = -1e9; for (let k = 0; k < 60; k++) { const x = 6 + S.R.int(S.N - 12), y = 6 + S.R.int(S.N - 12); if (S.canPlace(me, 'city', x, y)) continue; const c = nearest(cities, x, y), d = Math.sqrt(c[1]); if (d > 46) continue; if (S.cfg.map === 'islands' && !S.clear(c[0].x, c[0].y + 3.2, x, y, 1, 4) && d > 26) continue; let s = -d; for (const q of S.players) if (q.i !== me && !q.dead) { const ex = q.cx - x, ey = q.cy - y; if (ex * ex + ey * ey < 700) s -= 30; } for (const r of S.rares) if ((r.x - x) * (r.x - x) + (r.y - y) * (r.y - y) < 200) s += 5; for (const o of S.oil) if ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < 160) s += 3; if (s > bs) { bs = s; best = [x, y]; } }
    if (!best) return false; const crew = workers.slice().sort((a, b) => cost(a, best) - cost(b, best) || a.id - b.id).slice(0, 4); go(['b', 'city', best[0], best[1], crew.map(u => u.id)]); return true;
  }
  if (S.fish.length) for (const d of idle('dock')) if (boats < 3 * ready('dock').length && S.can(P, S.ucost(P, 'fishboat'))) { go(['p', d.id, 'fishboat', 1]); boats++; }
  if (cities.length > 1 && cars < cities.length * 2) for (const m of idle('market').slice(0, 1)) if (!m.q.length && rich(S.ucost(P, 'caravan'))) go(['p', m.id, 'caravan', 1]);

  // army
  const cap = (free ? P.cap - 25 : P.cap * (1 - .42 * Math.min(1, L.work))) * L.army * (P.age ? 1 : .6), hold = P.ai > 2 && !M.threat && pops > cap * .4 && n('radar') ? (!n('silo') ? S.bcost(P, 'silo') : T > (M.mis || 0) && ready('silo').length ? MC[M.want ??= CONV[0]] : null) : null, // now and then the army waits for a missile
    need = u => { const c = S.ucost(P, u); if (hold) for (let r = 0; r < 6; r++) if (c[r] && hold[r] && P.res[r] - c[r] < hold[r]) return false; return save && pops > 6 + P.age * 4 && !(M.threat && pops < cap * .55) ? rich(c) : S.can(P, c); };
  if (pops < cap) {
    const mix = { inf: 0, arch: 0, cav: 0, lcav: 0, aa: 0, siege: 0, ship: 0, fighter: 0, bomber: 0, gunship: 0, ucav: 0, ujet: 0, recon: 0, kamikaze: 0, ew: 0 }; for (const u of army) if (u.type in mix) mix[u.type]++;
    // answer what the nearest rival fields
    const foe = foeCity(S, P, home), seen = { inf: 0, arch: 0, cav: 0, armor: 0 }; if (foe && P.ai > 1) for (const e of S.ents) if (e.p === foe.p && !e.b && S.cls(e) in seen) seen[S.cls(e)]++; const all = seen.inf + seen.arch + seen.cav + seen.armor + 6, wi = 1.2 + (seen.cav + seen.armor * 1.5 - seen.inf * .5) / all * 1.6, wc = .5 + (seen.arch - seen.inf * .4) / all * .8;
    for (const b of idle('barracks')) { const u = mix.inf <= mix.arch * wi ? 'inf' : 'arch'; if (need(u)) { go(['p', b.id, u, P.age > 2 ? 2 : 1]); mix[u]++; } }
    for (const b of idle('stable')) { const u = mix.lcav * 1.7 < mix.cav + 1 ? 'lcav' : 'cav'; if (mix.cav + mix.lcav < (mix.inf + mix.arch) * wc + 1.5 && need(u)) { go(['p', b.id, u, 1]); mix[u]++; } }
    let air = 0, un = 0; if (P.age >= 5) for (const e of S.ents) if (!e.b && UNITS[e.type].dom === 3 && S.war(me, e.p)) { air++; if (UNITS[e.type].un) un++; }
    for (const b of idle('siegeworks')) { if (air && mix.aa < Math.min(6, 1 + air / 2) && need('aa')) { go(['p', b.id, 'aa', 1]); mix.aa++; continue; } if (P.age > 6 && un > 3 && !mix.ew && P.ai > 1 && need('ew')) { go(['p', b.id, 'ew', 1]); mix.ew++; continue; } if (P.age > 6 && sup && mix.siege > 1 && mix.kamikaze < 4 && T > (M.kam || 0) && need('kamikaze')) { M.kam = T + 500; go(['p', b.id, 'kamikaze', 2]); mix.kamikaze += 2; continue; } if (!sup && need('supply') && pops > 10) go(['p', b.id, 'supply', 1]); else if (mix.siege < 2 + pops / 14 && need('siege')) go(['p', b.id, 'siege', 1]); }
    if (pops > 12 && ready('fort').length && !S.ublock(P, 'general') && need('general') && !army.some(u => u.type === 'general')) { const f = idle('fort')[0]; if (f && !f.q.length) go(['p', f.id, 'general', 1]); }
    for (const b of idle('dock')) if (mix.ship < (S.cfg.map === 'islands' ? 6 : 3) && need('ship')) go(['p', b.id, 'ship', 1]);
    for (const b of idle('airbase')) { if (P.ai > 1 && !mix.recon && mix.fighter && T > (M.rec || 0) && need('recon')) { M.rec = T + 1500; go(['p', b.id, 'recon', 1]); mix.recon++; continue; } const u = ['ucav', 'fighter', 'gunship', 'bomber', ...(P.age > 6 ? ['ujet'] : [])].sort((x, y) => mix[x] - mix[y])[0]; if (mix[u] < 5 && need(u)) go(['p', b.id, u, 1]); }
  }
  if (P.ai > 2 && P.age >= 2 && !spies.length && !S.ublock(P, 'spy') && rich(S.ucost(P, 'spy'), 1.5) && !home.q.length) go(['p', home.id, 'spy', 1]);
  for (const s of spies) if (!s.o && (S.tick + s.id) % 30 === 0) {
    let best = null, bv = 0; for (const e of S.ents) if (!e.b && S.war(me, e.p) && e.type !== 'general' && UNITS[e.type].dmg) { const dx = e.x - s.x, dy = e.y - s.y, d = dx * dx + dy * dy, v = UNITS[e.type].pop * 100 - d; if (d < 900 && v > bv && S.bribe(e) < P.res[3] - 150) { bv = v; best = e; } }
    if (best) go(['sp', [s.id], best.id]); else if (army.length) { const a = army[S.R.int(army.length)]; go(['m', [s.id], a.x + 1, a.y + 1]); }
  }
  diplomacy(S, P, cities);
  for (const s of ready('silo')) {
    if (P.ai > 2 && !s.q.length) { if (P.age > 6 && !s.mis.nuke && S.arma > 3 && S.can(P, MC.nuke)) go(['k', s.id, 'nuke']); else if (S.tick > (M.mis || 0)) { const k = M.want ??= CONV[0]; if (S.can(P, MC[k])) { go(['k', s.id, k]); const l = CONV.filter(k => P.age >= MISSILES[k].age); M.want = l[S.R.int(l.length)]; M.mis = S.tick + 900; } } }
    if (s.mis.nuke && S.arma > 2) { const c = foeCity(S, P, home); if (c) go(['n', s.id, c.x, c.y, 'nuke']); }
    const k = CONV.find(k => s.mis[k]); if (k) { const t = strikeAt(S, me, s, MISSILES[k].range); if (t) go(['n', s.id, t.x, t.y, k]); }
  }
  defend(S, P, L, army, cities, home, pops, go);
}
function nearest(l, x, y) { let b = null, bd = 1e9; for (const e of l) { const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y); if (d < bd) { bd = d; b = e; } } return [b, bd]; }
// Best building for a conventional missile: air defense gaps matter less to a computer than what the building does
const WORTH = { silo: 60, airbase: 45, radar: 40, fort: 35, city: 30, siegeworks: 25, palace: 20, stable: 15 };
function strikeAt(S, me, s, R) { let b = null, bv = -1e9; for (const e of S.ents) if (e.b && !e.dead && e.hp > 0 && WORTH[e.type] && S.war(me, e.p)) { const d = Math.sqrt((e.x - s.x) * (e.x - s.x) + (e.y - s.y) * (e.y - s.y)); if (d > R) continue; const v = WORTH[e.type] + (1 - e.hp / e.mhp) * 30 - d * .3; if (v > bv) { bv = v; b = e; } } return b; }
function foeCity(S, P, from) { return nearest(S.ents.filter(e => e.b && e.type === 'city' && S.war(P.i, e.p)), from.x, from.y)[0]; }

function defend(S, P, L, army, cities, home, pops, go) {
  const M = P.mem, me = P.i, land = army.filter(u => !UNITS[u.type].dom || UNITS[u.type].dom === 3), ships = army.filter(u => u.type === 'ship'); let threat = null, bd = 1e9;
  for (const e of S.ents) if (!e.b && S.war(me, e.p) && !S.hidden(e, me) && UNITS[e.type].dmg && e.type !== 'scout' && e.type !== 'citizen') { const o = S.own[Math.floor(e.y) * S.N + Math.floor(e.x)]; if (o === me) { const [, d] = nearest(cities, e.x, e.y); if (d < bd) { bd = d; threat = e; } } }
  M.threat = !!threat; const ids = l => l.map(u => u.id), free = l => l.filter(u => !u.tgt && !(u.o && u.o.k === 'a'));
  if (ships.length > 2 && S.tick > (M.sail || 0)) { M.sail = S.tick + 700; const t = nearest(S.ents.filter(e => S.war(me, e.p) && (e.type === 'ship' || e.type === 'dock' || e.type === 'city')), ships[0].x, ships[0].y)[0]; if (t) go(['a', ids(ships), t.x, t.y]); }
  if (threat && (M.mode !== 'atk' || pops < 10)) { const f = free(land); if (f.length) go(['a', ids(f), threat.x, threat.y]); return; }
  if (M.mode === 'atk') {
    const t = S.ent(M.goal), n = land.length; if (!t || !S.war(me, t.p)) { const c = foeCity(S, P, land[0] || home); if (c && pops > L.wave * .5) { M.goal = c.id; go(['a', ids(land), c.x, c.y + c.s / 2 + 1.5]); } else M.mode = ''; return; }
    if (pops < M.str * .33 || !n) { M.mode = ''; M.next = S.tick + L.gap * .6; if (n) go(['m', ids(land), home.x + 5, home.y + 5]); return; }
    if (P.ai > 2) { const weak = land.filter(u => u.hp < u.mhp * .25 && S.tick - u.last < 40 && UNITS[u.type].cls !== 'siege' && !(u.o && u.o.k === 'm')); if (weak.length) go(['m', ids(weak), home.x + 4, home.y + 5]); }
    const lead = land.find(u => u.type === 'general'); if (lead && !(lead.abt > S.tick) && lead.o && P.ai > 1) go(['ab', [lead.id]]);
    if (S.tick > (M.re || 0)) { M.re = S.tick + 80; const f = free(land).filter(u => u.hp > u.mhp * .6); if (f.length) go(['a', ids(f), t.x + (S.R.next() - .5) * 5, t.y + t.s / 2 + 1.5]); } return;
  }
  M.next ??= L.gap * 2.2 + S.R.int(600); const size = L.wave + P.age * 5;
  if (S.tick > M.next && (pops >= Math.min(size, P.cap * .42))) { const c = foeCity(S, P, home); if (c) { const same = S.cfg.map !== 'islands' || P.dock; if (!same) { M.next = S.tick + 300; return; } M.mode = 'atk'; M.goal = c.id; M.str = pops; M.next = S.tick + L.gap; go(['a', ids(land), c.x, c.y + c.s / 2 + 1.5]); } }
  else if (S.tick > (M.gath || 0)) { M.gath = S.tick + 250; const f = cities[cities.length - 1], e = foeCity(S, P, f) || f, dx = e.x - f.x, dy = e.y - f.y, l = Math.sqrt(dx * dx + dy * dy) || 1; const x = f.x + dx / l * 7, y = f.y + dy / l * 7, far = free(land).filter(u => !u.o && (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) > 60); if (far.length) go(['m', ids(far), x, y]); }
}
function scout(S, P, u) { if (u.o) return; const r = nearest(S.ruins, u.x, u.y)[0]; if (r && S.R.next() < .8) S.cmd(P.i, ['m', [u.id], r.x, r.y]); else S.cmd(P.i, ['m', [u.id], 5 + S.R.int(S.N - 10), 5 + S.R.int(S.N - 10)]); }

// A computer's answer to a proposal. Uses only the simulation's random source.
export function aiDiplo(S, Q, P, k) {
  const a = S.score(Q), b = S.score(P), foes = S.players.filter(o => !o.dead && o !== Q && o !== P && S.war(Q.i, o.i));
  if (k === 'peace') return a < b * .9 || (foes.length > 0 && S.R.next() < .6) || S.R.next() < (Q.ai === 1 ? .6 : .2);
  const common = foes.some(o => S.war(P.i, o.i)); return common && a < b * 2.4 && b < a * 2.6 && S.R.next() < (Q.ai === 1 ? .9 : .7);
}
// Every few minutes a computer looks at its neighbours: sues for peace when losing, seeks allies against a strong rival, breaks a truce when far ahead.
function diplomacy(S, P, cities) {
  const M = P.mem, me = P.i; if (S.tick < (S.cfg.peace | 0) * 600 || S.tick < (M.dip ?? 2400 + me * 300)) return; M.dip = S.tick + 1500 + S.R.int(900);
  const mine = S.score(P); for (const Q of S.players) {
    if (Q === P || Q.dead || Q.team === P.team) continue; const r = S.rel(me, Q.i), th = S.score(Q);
    if (r === 0 && (th > mine * 1.6 || (cities.length < (Q.count.city || 0) && P.st.lost > P.st.kills * 1.3))) { S.cmd(me, ['dp', Q.i, 'peace']); return; }
    if (r === 1) {
      const foe = S.players.find(o => !o.dead && o !== P && o !== Q && S.war(me, o.i) && S.war(Q.i, o.i) && S.score(o) > mine * .8); if (foe) { S.cmd(me, ['dp', Q.i, 'ally']); return; }
      const cf = M.cf ??= {}; cf[Q.i] ??= S.tick;
      if ((P.ai > 2 && mine > th * 2 && S.R.next() < .35) || (P.ai > 1 && S.tick - cf[Q.i] > 6000 && mine > th * .9 && S.R.next() < .3)) { delete cf[Q.i]; S.cmd(me, ['dp', Q.i, 'war']); return; }
    } else if (M.cf) delete M.cf[Q.i];
  }
}
