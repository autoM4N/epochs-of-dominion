// Prints the pace of computer players over time
import { Sim } from '../public/js/sim.js';
for (const [ai, n, map, size] of [[2, 2, 'plains', 'small'], [3, 4, 'highlands', 'medium'], [4, 2, 'islands', 'small'], [1, 2, 'plains', 'small']]) {
  const S = new Sim({ seed: 21, size, map, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, nation: ['romans', 'ottomans', 'chinese', 'americans'][i], color: i, team: i, ai })) });
  print(`== ai ${ai} ${map}`); let ages = {};
  while (S.tick < 36000 && !S.over) { S.step(); for (const e of S.ev) if (e.k === 'age') (ages[e.p] ??= []).push((S.tick / 600).toFixed(1)); S.ev.length = 0;
    if (S.tick % 3600 === 0) for (const p of S.players) if (!p.dead) { const w = S.ents.filter(e => e.p === p.i && e.type === 'citizen'); print(`${S.tick / 600}m ${p.i} age${p.age} L${S.libCount(p)} pop${p.pop}/${p.cap} wk${w.length} idle${w.filter(u => !u.o).length} city${p.count.city} res ${p.res.map(v => v | 0)} inc ${p.inc.map(v => v | 0)}/${p.lim} k${p.st.kills} ${Object.entries(p.count).filter(c => c[1]).map(c => c[0].slice(0, 4) + c[1]).join(' ')}`); } }
  print(JSON.stringify(S.over), (S.tick / 600).toFixed(1), JSON.stringify(ages));
}
