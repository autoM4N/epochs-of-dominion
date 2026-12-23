// Static game data. Costs are strings such as "f60 m30":
// f food, t timber, m metal, w wealth, k knowledge, o oil.
export const TICK = 10; // simulation ticks per second at normal speed
export const RES = ['Food', 'Timber', 'Metal', 'Wealth', 'Knowledge', 'Oil'];
const RK = 'ftmwko';
export const cost = s => { const c = [0, 0, 0, 0, 0, 0]; if (s) for (const p of s.split(' ')) c[RK.indexOf(p[0])] = +p.slice(1); return c; };

export const AGES = ['Ancient', 'Classical', 'Medieval', 'Gunpowder', 'Enlightenment', 'Industrial', 'Modern', 'Information'];
export const TIER = [1, 1.35, 1.8, 2.4, 3.1, 4, 5.1, 6.4];
export const AGE_COST = ['', 'f250 t150', 'f450 w250 m100', 'f650 w400 k200', 'f900 w550 k400', 'f1200 w700 k650', 'f1500 w900 k900 o150', 'f1900 w1150 k1200 o350'].map(cost);
export const AGE_TIME = [0, 30, 35, 40, 45, 50, 55, 60];

// cls: damage table row. dom: 0 land, 1 sea, 3 air
export const UNITS = {
  citizen: { names: ['Citizen'], cls: 'worker', cost: 'f45', hp: 45, dmg: 3, range: .8, rof: 12, spd: 2.1, time: 8, age: 0, from: 'city', pop: 1, r: .28, desc: 'Builds, repairs and gathers. Idle citizens look for work by themselves.' },
  scout: { names: ['Scout', 'Scout', 'Outrider', 'Explorer', 'Explorer', 'Scout Car', 'Recon Buggy', 'Recon Drone Car'], cls: 'cav', cost: 'f60 t20', hp: 70, dmg: 4, range: .9, rof: 12, spd: 4.2, time: 10, age: 0, from: 'city', pop: 1, r: .4, sight: 14, desc: 'Fast and far-sighted. Collects treasure from ruins.' },
  inf: { names: ['Hoplites', 'Legionaries', 'Pikemen', 'Musketeers', 'Fusiliers', 'Riflemen', 'Assault Infantry', 'Exo Infantry'], cls: 'inf', cost: 'f50 m35', hp: 130, dmg: 12, range: 1, rof: 11, spd: 1.9, time: 11, age: 0, from: 'barracks', pop: 1, r: .5, desc: 'Backbone of the army.' },
  arch: { names: ['Bowmen', 'Archers', 'Crossbowmen', 'Arquebusiers', 'Skirmishers', 'Machine Gunners', 'Heavy Gunners', 'Smart Gunners'], cls: 'arch', cost: 'f40 t45', hp: 80, dmg: 10, range: 6, rof: 13, spd: 1.95, time: 11, age: 0, from: 'barracks', pop: 1, r: .5, aa: 1, desc: 'Ranged support. Strong against heavy infantry, can hit aircraft.' },
  cav: { names: ['Chariots', 'Heavy Horse', 'Knights', 'Cuirassiers', 'Dragoons', 'Light Tank', 'Battle Tank', 'Main Battle Tank'], cls: 'cav', cost: 'f75 m55', hp: 185, dmg: 16, range: 1.1, rof: 12, spd: 3.4, time: 15, age: 0, from: 'stable', pop: 2, r: .6, desc: 'Fast shock troops. Run down archers, siege and citizens.' },
  siege: { names: ['', 'Catapult', 'Trebuchet', 'Bombard', 'Field Cannon', 'Howitzer', 'Rocket Artillery', 'Guided Artillery'], cls: 'siege', cost: 't110 m80', hp: 95, dmg: 34, range: 9, rof: 32, spd: 1.4, time: 22, age: 1, from: 'siegeworks', pop: 3, r: .6, splash: 1.6, minr: 2, desc: 'Breaks cities, towers and forts. Needs an escort.' },
  supply: { names: ['', 'Supply Wagon', 'Supply Wagon', 'Supply Wagon', 'Supply Wagon', 'Supply Truck', 'Supply Truck', 'Supply Truck'], cls: 'support', cost: 't90 w40', hp: 140, dmg: 0, range: 0, rof: 10, spd: 1.8, time: 16, age: 1, from: 'siegeworks', pop: 1, r: .6, desc: 'Shields nearby troops from attrition in enemy lands and heals them.' },
  caravan: { names: ['Caravan', 'Caravan', 'Caravan', 'Caravan', 'Caravan', 'Trade Truck', 'Trade Truck', 'Trade Truck'], cls: 'support', cost: 't60 f30', hp: 80, dmg: 0, range: 0, rof: 10, spd: 2.4, time: 12, age: 0, from: 'market', pop: 1, r: .5, desc: 'Trades between two of your cities. Longer routes pay more wealth.' },
  ship: { names: ['Galley', 'Trireme', 'War Cog', 'Carrack', 'Frigate', 'Ironclad', 'Destroyer', 'Missile Cruiser'], cls: 'ship', cost: 't100 m50', hp: 260, dmg: 20, range: 7, rof: 16, spd: 2.7, time: 18, age: 0, from: 'dock', pop: 2, r: .9, dom: 1, aa: 1, mob: 1, desc: 'Rules the seas, sinks transports and shells the coast.' },
  fighter: { names: ['', '', '', '', '', '', 'Fighter', 'Jet Fighter'], cls: 'fighter', cost: 'm120 o90 w40', hp: 60, dmg: 9, range: 3.5, rof: 6, spd: 7, time: 18, age: 6, from: 'airbase', pop: 2, r: .7, dom: 3, aa: 1, sight: 13, desc: 'Clears the skies and harasses troops on the ground.' },
  bomber: { names: ['', '', '', '', '', '', 'Bomber', 'Stealth Bomber'], cls: 'bomber', cost: 'm180 o140 w80', hp: 90, dmg: 42, range: 1.5, rof: 26, spd: 5, time: 26, age: 6, from: 'airbase', pop: 3, r: 1, dom: 3, splash: 2.2, desc: 'Flattens buildings and massed troops. Defenseless against fighters.' },
  gunship: { names: ['', '', '', '', '', '', 'Gunship', 'Attack Helicopter'], cls: 'heli', cost: 'm140 o110 w50', hp: 85, dmg: 15, range: 5.5, rof: 10, spd: 4.2, time: 20, age: 6, from: 'airbase', pop: 2, r: .8, dom: 3, desc: 'Hovers over the field and fires rockets.' },
  lcav: { names: ['Horse Archers', 'Horse Archers', 'Mounted Archers', 'Carabineers', 'Hussars', 'Armored Car', 'Fighting Vehicle', 'Assault Vehicle'], cls: 'lcav', cost: 'f55 w45', hp: 105, dmg: 8, range: 4.5, rof: 12, spd: 3.8, time: 13, age: 0, from: 'stable', pop: 1, r: .58, sight: 11, desc: 'Fast mounted archers. Raid citizens, wagons and siege engines, and stay away from spears.' },
  aa: { names: ['', '', '', '', '', 'AA Gun', 'Mobile SAM', 'Laser Air Defense'], cls: 'aa', cost: 'm90 w60', hp: 130, dmg: 15, range: 8.5, rof: 9, spd: 1.9, time: 16, age: 5, from: 'siegeworks', pop: 2, r: .62, aa: 1, air: 1, mech: 1, turret: 1, sight: 13, desc: 'Shoots down aircraft from long range. Cannot fire at ground targets.' },
  spy: { names: ['', 'Spy', 'Spy', 'Spy', 'Spy', 'Agent', 'Agent', 'Agent'], cls: 'support', cost: 'w90 k40', hp: 60, dmg: 0, range: 0, rof: 10, spd: 2.7, time: 14, age: 1, from: 'city', pop: 1, r: .32, sight: 12, stealth: 1, limit: 4, desc: 'Invisible to rivals unless near their scouts, spies, towers, forts or cities. Bribes enemy units over to your side.' },
  fishboat: { names: ['Fishing Boat', 'Fishing Boat', 'Fishing Boat', 'Fishing Boat', 'Fishing Boat', 'Trawler', 'Trawler', 'Trawler'], cls: 'support', cost: 't55', hp: 90, dmg: 0, range: 0, rof: 10, spd: 2.3, time: 10, age: 0, from: 'dock', pop: 1, r: .6, dom: 1, desc: 'Fishes at schools of fish for food. Finds work by itself. Defenseless.' },
  general: { names: ['', '', 'Warlord', 'Marshal', 'Field Marshal', 'General', 'General', 'Supreme Commander'], cls: 'support', cost: 'f150 w150', hp: 190, dmg: 0, range: 0, rof: 10, spd: 3, time: 28, age: 2, from: 'fort', pop: 1, r: .5, limit: 2, desc: 'Nearby troops deal 15% more damage and take 10% less. Can order a forced march.' },
  // un: no crew, can be jammed. low: ground defenses notice it late. once: destroyed by its own attack
  ucav: { names: ['', '', '', '', '', '', 'Strike Drone', 'Heavy Strike Drone'], cls: 'drone', cost: 'm80 o50 w60', hp: 50, dmg: 22, range: 6.5, rof: 18, spd: 3.4, time: 17, age: 6, from: 'airbase', pop: 2, r: .8, dom: 3, sight: 13, un: 1, desc: 'Circles high above and hunts tanks and artillery with guided munitions. Helpless against air defense and fighters.' },
  ujet: { names: ['', '', '', '', '', '', '', 'Unmanned Fighter'], cls: 'ujet', cost: 'm150 o120 w120 k40', hp: 75, dmg: 13, range: 5, rof: 7, spd: 7.5, time: 24, age: 7, from: 'airbase', pop: 2, r: .8, dom: 3, aa: 1, sight: 13, un: 1, low: 1, desc: 'A jet without a pilot. Strikes aircraft and ground targets. Ground defenses notice it late unless a radar station is near.' },
  recon: { names: ['', '', '', '', '', '', 'Recon Drone', 'Recon Drone'], cls: 'drone', cost: 'm60 o30 w40', hp: 45, dmg: 0, range: 0, rof: 10, spd: 4.5, time: 14, age: 6, from: 'airbase', pop: 1, r: .7, dom: 3, sight: 19, un: 1, limit: 3, desc: 'Unarmed eyes in the sky. Sees very far and reveals spies.' },
  kamikaze: { names: ['', '', '', '', '', '', '', 'Kamikaze Drone'], cls: 'loiter', cost: 'm45 o15 w30', hp: 22, dmg: 60, range: 1.5, rof: 10, spd: 5.5, time: 8, age: 7, from: 'siegeworks', pop: 1, r: .4, dom: 3, splash: 1.3, un: 1, once: 1, desc: 'Dives into its target and explodes. Cheap and used only once.' },
  ew: { names: ['', '', '', '', '', '', '', 'Electronic Warfare Vehicle'], cls: 'support', cost: 'm120 w120 k60', hp: 150, dmg: 0, range: 0, rof: 10, spd: 2.5, time: 20, age: 7, from: 'siegeworks', pop: 1, r: .65, mech: 1, sight: 12, limit: 3, desc: 'Jams enemy drones nearby: they fly 40% slower and deal half damage.' },
};
// Missiles from the silo. range in tiles (0 = whole map), dmg grows with the age, stop: chance that one air defense unit shoots it down,
// fly: flight time per tile. Real missile ranges are scaled to the map: under 1000 km, cruise, 1000-3500 km, hypersonic, over 5500 km.
export const MISSILES = {
  srbm: { name: 'Short-Range Ballistic Missile', age: 6, cost: 'm220 w150 o80', time: 20, range: 45, dmg: 220, r: 3, stop: .35, fly: .6, arc: 14, desc: 'Cheap and quick to build. Hits troops and buildings near your border.' },
  cruise: { name: 'Cruise Missile', age: 6, cost: 'm200 w220 o100 k60', time: 22, range: 75, dmg: 300, r: 2, stop: .55, fly: 1.6, arc: 2.5, desc: 'Flies low and hits one spot very hard. Slow, so air defense often stops it.' },
  mrbm: { name: 'Medium-Range Ballistic Missile', age: 7, cost: 'm350 w300 o180 k150', time: 30, range: 120, dmg: 380, r: 3.5, stop: .25, fly: .7, arc: 20, desc: 'Reaches far behind the front with a heavy warhead.' },
  hyper: { name: 'Hypersonic Missile', age: 7, cost: 'm450 w450 o200 k350', time: 35, range: 90, dmg: 450, r: 3, stop: .08, fly: .25, arc: 8, desc: 'So fast that air defense almost never stops it.' },
  nuke: { name: 'Intercontinental Nuclear Missile', age: 7, cost: 'm800 w800 k600 o400', time: 50, range: 0, dmg: 0, r: 8.5, stop: 0, fly: .8, arc: 26, desc: 'Reaches any place on the map and destroys everything near the target. Cannot be stopped.' },
};
export const MISSILE_MAX = 3; // of each kind in one silo
// Real equipment names by nation and age. Only the name changes, never the strength.
export const ALIAS = {
  ottomans: { ucav: { 6: 'Bayraktar TB2', 7: 'Bayraktar Akıncı' }, ujet: { 7: 'Bayraktar Kızılelma' }, recon: { 6: 'TUSAŞ Anka', 7: 'TUSAŞ Anka' }, kamikaze: { 7: 'STM Kargu' }, ew: { 7: 'Aselsan KORAL' }, fighter: { 7: 'TUSAŞ KAAN' }, gunship: { 6: 'T129 ATAK', 7: 'T129 ATAK' }, cav: { 7: 'Altay' }, lcav: { 7: 'Tulpar' }, aa: { 6: 'HİSAR', 7: 'SİPER' } },
  americans: { ucav: { 6: 'MQ-1 Predator', 7: 'MQ-9 Reaper' }, recon: { 6: 'RQ-4 Global Hawk', 7: 'RQ-4 Global Hawk' }, kamikaze: { 7: 'Switchblade' }, fighter: { 7: 'F-35 Lightning II' }, bomber: { 7: 'B-2 Spirit' }, gunship: { 7: 'AH-64 Apache' }, cav: { 7: 'M1 Abrams' } },
  russians: { ucav: { 6: 'Orion', 7: 'Orion' }, ujet: { 7: 'S-70 Okhotnik' }, kamikaze: { 7: 'Lancet' }, ew: { 7: 'Krasukha-4' }, fighter: { 7: 'Su-57' }, gunship: { 7: 'Ka-52' }, cav: { 7: 'T-90' } },
  chinese: { ucav: { 7: 'Wing Loong II' }, ujet: { 7: 'GJ-11' }, fighter: { 7: 'J-20' }, gunship: { 7: 'Z-10' } },
  germans: { cav: { 7: 'Leopard 2' } }, french: { cav: { 7: 'Leclerc' }, fighter: { 7: 'Rafale' } }, british: { cav: { 7: 'Challenger 2' } },
};
export const MISSILE_ALIAS = {
  ottomans: { srbm: 'Bora', cruise: 'SOM', mrbm: 'Cenk', hyper: 'Tayfun Block 4', nuke: 'Yıldırımhan' }, americans: { srbm: 'PrSM', cruise: 'Tomahawk', hyper: 'Dark Eagle', nuke: 'Minuteman III' },
  russians: { srbm: 'Iskander-M', cruise: 'Kalibr', mrbm: 'Oreshnik', hyper: 'Kinzhal', nuke: 'RS-28 Sarmat' }, chinese: { mrbm: 'DF-21', hyper: 'DF-17', nuke: 'DF-41' },
  persians: { srbm: 'Zolfaghar', mrbm: 'Shahab-3', hyper: 'Fattah-1' }, british: { cruise: 'Storm Shadow', nuke: 'Trident II D5' }, french: { cruise: 'SCALP', nuke: 'M51' }, germans: { cruise: 'Taurus KEPD 350' },
};
export const mname = (k, nation) => MISSILE_ALIAS[nation]?.[k] || MISSILES[k].name;
// What an age changes beyond strength. Each entry adds to the ones before it, so a unit fights the way it looks.
export const EVO = {
  scout: { 5: { range: 4, rof: 7, spd: 4.8, mech: 1, desc: 'A fast car with a light gun. Sees far and collects treasure from ruins.' } },
  inf: {
    3: { range: 4, rof: 14, dmg: 13, desc: 'Fires volleys at medium range.' }, 4: { range: 4.5 },
    5: { range: 5, rof: 11, dmg: 10.5, desc: 'Riflemen with grenades.' }, 6: { range: 5.5, rof: 8, dmg: 8, desc: 'Assault troops with anti-tank rockets.' }, 7: { range: 6, spd: 2.3 },
  },
  arch: { 5: { range: 6.5, rof: 6, dmg: 5.4, desc: 'Rapid fire that can hit aircraft. Nearly useless against tanks.' }, 6: { range: 7 }, 7: { range: 7.5 } },
  cav: {
    5: { cls: 'armor', range: 6, rof: 21, dmg: 30, spd: 2.9, r: .68, splash: .8, mob: 1, turret: 1, mech: 1, sight: 10, desc: 'Fires its cannon on the move. The armor is thin at the back.' },
    6: { range: 6.5, spd: 3.1 }, 7: { range: 7.5, spd: 3.4, rof: 19 },
  },
  siege: {
    2: { range: 10 }, 4: { range: 10.5 }, 5: { range: 12, spd: 1.6, minr: 3, sight: 11, desc: 'Shells targets from far beyond their reach. Helpless up close.' },
    6: { range: 13, spd: 2.3, splash: 2.1, rof: 38, dmg: 38, mech: 1, sight: 12, desc: 'Rocket salvos that blanket an area. Helpless up close.' }, 7: { range: 14 },
  },
  supply: { 5: { spd: 2.8, mech: 1 } }, caravan: { 5: { spd: 3.3, mech: 1 } }, general: { 5: { spd: 3.6, mech: 1 } },
  lcav: { 3: { range: 5, dmg: 9, desc: 'Mounted gunmen. Raid citizens, wagons and artillery.' }, 5: { range: 5.5, rof: 8, dmg: 7.5, spd: 4.3, mob: 1, mech: 1, turret: 1, r: .62, desc: 'A fast armored car with a turret gun. Fires on the move and hunts artillery.' }, 6: { range: 6, spd: 4.5 }, 7: { range: 6.5 } },
  aa: { 6: { range: 10, rof: 14, dmg: 26, spd: 2.6, desc: 'Guided missiles that bring down aircraft from far away. Cannot fire at ground targets.' }, 7: { range: 11.5 } },
  fishboat: { 5: { spd: 2.8, mech: 1 } }, spy: { 5: { spd: 3.2 } },
  ship: { 5: { range: 8.5, turret: 1, desc: 'Steel warship with turning guns. Sinks transports and shells the coast.' }, 6: { range: 9.5, spd: 2.9 }, 7: { range: 11 } },
  ucav: { 7: { range: 7.5, dmg: 26, spd: 3.7, r: .95, desc: 'A large twin-engine drone with heavy guided bombs. Helpless against air defense and fighters.' } }, recon: { 7: { sight: 22 } },
};
export const PROF = {}; for (const t in UNITS) { let p = UNITS[t]; PROF[t] = []; for (let a = 0; a < 8; a++) PROF[t].push(p = { ...p, ...EVO[t]?.[a] }); }
// Engines need fuel: extra oil per unit from the given age
export const FUEL = { cav: [5, 25], ship: [5, 25], siege: [6, 25], lcav: [5, 15], aa: [6, 20] };
const MODERN = {
  stable: ['Tank Factory', 'Builds tanks and armored cars.'], granary: ['Food Processing Plant'], smelter: ['Steel Mill'], lumberyard: ['Sawmill'], siegeworks: ['Artillery Works', 'Builds artillery, air defense, supply trucks, electronic warfare vehicles and kamikaze drones.'], dock: ['Naval Yard'], camp: ['Lumber Mill'], guild: ['Industrial Works'], tower: ['Gun Turret'], market: ['Trade Center', 'Earns wealth, sends out trade trucks and exchanges resources.'],
};
export const bname = (t, age) => age > 4 && MODERN[t]?.[0] || BUILDINGS[t].name, bdesc = (t, age) => age > 4 && MODERN[t]?.[1] || BUILDINGS[t].desc;
export const CLASS = { worker: 'citizens', inf: 'infantry', arch: 'ranged infantry', cav: 'cavalry', lcav: 'light cavalry', aa: 'anti-aircraft', armor: 'tanks', siege: 'artillery', ship: 'ships', fighter: 'fighters', bomber: 'bombers', heli: 'helicopters', drone: 'drones', ujet: 'unmanned jets', loiter: 'kamikaze drones', bld: 'buildings', support: 'wagons' };
export const RANKS = ['Recruit', 'Veteran', 'Elite', 'Legendary'], RANK_XP = [0, 3, 8, 16];
// attacker class -> defender class multiplier
export const VS = {
  worker: { bld: .15 },
  inf: { cav: 1.9, lcav: 1.6, arch: .8, siege: 1.3, bld: .13, armor: 1.45, aa: 1.3 },
  arch: { inf: 1.5, lcav: .8, cav: .65, siege: .6, bld: .06, fighter: 1.4, bomber: 1.8, armor: .4, heli: 1.4, drone: 1.5, ujet: 1.2, loiter: 1.8 },
  cav: { arch: 1.9, lcav: 1.5, siege: 2.4, worker: 1.6, support: 1.6, inf: .75, bld: .1, armor: .6, aa: 1.6 },
  lcav: { siege: 1.9, worker: 1.9, support: 1.9, arch: 1.25, aa: 1.6, inf: .7, cav: .7, bld: .08, armor: .5 },
  aa: { fighter: 3, bomber: 3.4, heli: 3, drone: 3, ujet: 2.6, loiter: 3 },
  armor: { arch: 1.5, lcav: 1.4, siege: 2, worker: 1.4, support: 1.5, cav: 1.3, inf: .85, bld: .45, ship: .7, aa: 1.8 },
  heli: { armor: 2.2, lcav: 1.6, aa: .5, siege: 1.6, ship: 1.2, support: 1.4, arch: .75, bld: .35 },
  siege: { bld: 2.9, inf: .8, cav: .5, ship: 1.2, armor: .7 },
  ship: { bld: 1.1, inf: .8, arch: .8, cav: .8 },
  fighter: { fighter: 2, bomber: 3.2, heli: 2.8, drone: 3, ujet: 1.4, loiter: 2, bld: .1, inf: .8, armor: .6 },
  bomber: { bld: 2.6, siege: 1.5, ship: 1.4, armor: 1.4, aa: 1.2 },
  drone: { armor: 1.9, siege: 1.8, lcav: 1.5, support: 1.4, worker: .8, inf: .75, arch: .6, aa: .5, bld: .4 },
  ujet: { fighter: 1.4, bomber: 2.6, heli: 2.4, drone: 2.6, ujet: 1.3, loiter: 2, armor: 1.3, siege: 1.4, aa: .8, inf: .8, bld: .25 },
  loiter: { armor: 1.8, siege: 1.7, aa: 1.6, lcav: 1.4, support: 1.4, inf: .8, arch: .8, bld: .7 },
  bld: { siege: .6, ship: .8 }, support: {},
};

export const BUILDINGS = {
  city: { name: 'City', size: 5, cost: 'f120 t220', hp: 2100, time: 45, age: 0, atk: 1, dmg: 19, range: 8, rof: 9, sight: 14, border: 17, desc: 'Claims land, trains citizens and defends itself. Cities are captured, never destroyed. Civic research allows more cities.' },
  library: { name: 'Library', size: 4, cost: 't120', hp: 700, time: 22, age: 0, limit: 1, desc: 'Research Military, Civic, Commerce and Science, then advance through the ages.' },
  farm: { name: 'Farm', size: 3, cost: 't50', hp: 220, time: 9, age: 0, slots: 3, res: 0, flat: 1, desc: 'Three citizens grow food here. Four farms per city.' },
  camp: { name: 'Woodcutter Camp', size: 2, cost: 'f50', hp: 300, time: 10, age: 0, slots: 5, res: 1, near: 3, desc: 'Place beside a forest. More trees in reach means more work slots.' },
  mine: { name: 'Mine', size: 2, cost: 't70', hp: 350, time: 12, age: 0, slots: 5, res: 2, near: 2, desc: 'Place beside a mountain. More rock in reach means more work slots.' },
  market: { name: 'Market', size: 3, cost: 't100', hp: 500, time: 18, age: 0, limit: 3, desc: 'Earns wealth, trains caravans and exchanges resources.' },
  barracks: { name: 'Barracks', size: 3, cost: 't130', hp: 700, time: 20, age: 0, desc: 'Trains heavy infantry and ranged infantry.' },
  stable: { name: 'Stable', size: 3, cost: 't130 m30', hp: 700, time: 20, age: 0, desc: 'Trains cavalry. Produces tanks from the Industrial age.' },
  tower: { name: 'Tower', size: 2, cost: 't60 m80', hp: 650, time: 18, age: 0, atk: 1, dmg: 13, range: 8, rof: 10, sight: 12, border: 3, desc: 'Fires on enemies in range and nudges the border outward.' },
  dock: { name: 'Dock', size: 3, cost: 't130', hp: 600, time: 20, age: 0, desc: 'Builds ships, brings in fish and lets your land armies cross water on transports.' },
  temple: { name: 'Temple', size: 3, cost: 't120 w80', hp: 600, time: 24, age: 1, limit: 3, border: 14, desc: 'Pushes your national border outward and raises tax income.' },
  university: { name: 'University', size: 4, cost: 't140 w100', hp: 650, time: 26, age: 1, slots: 6, res: 4, limit: 4, desc: 'Scholars working here produce knowledge.' },
  guild: { name: 'Guildhall', size: 3, cost: 't120 m60', hp: 600, time: 22, age: 1, limit: 1, desc: 'Improves farming, logging, mining and your army\'s weapons and armor.' },
  siegeworks: { name: 'Siege Works', size: 4, cost: 't170 m60', hp: 750, time: 26, age: 1, desc: 'Builds siege engines and supply wagons.' },
  fort: { name: 'Fort', size: 4, cost: 't150 m260', hp: 2200, time: 42, age: 2, atk: 1, dmg: 20, range: 9, rof: 8, sight: 14, border: 13, limit: 4, desc: 'A stronghold that trains generals, extends the border and worsens attrition.' },
  granary: { name: 'Granary', size: 3, cost: 't90 w20', hp: 500, time: 18, age: 0, per: 1, boost: 0, desc: 'Food gathering +10%. One per city.' },
  lumberyard: { name: 'Lumber Yard', size: 3, cost: 'f80 w20', hp: 500, time: 18, age: 0, per: 1, boost: 1, desc: 'Timber gathering +10%. One per city.' },
  smelter: { name: 'Smelter', size: 3, cost: 't120 w40', hp: 550, time: 20, age: 1, per: 1, boost: 2, desc: 'Metal gathering +10%. One per city.' },
  palace: { name: 'Palace', size: 4, cost: 't220 m120 w150', hp: 1800, time: 40, age: 1, limit: 1, atk: 1, dmg: 15, range: 8, rof: 10, sight: 13, border: 15, desc: 'Seat of government. Earns taxes, defends itself, extends borders and lets you choose a form of government.' },
  oilwell: { name: 'Oil Derrick', size: 2, cost: 't150 m120', hp: 450, time: 18, age: 5, slots: 3, res: 5, desc: 'Pumps oil. Must be placed on an oil seep.' },
  airbase: { name: 'Airbase', size: 5, cost: 't250 m300', hp: 900, time: 36, age: 6, desc: 'Launches fighters, bombers, helicopters and drones.' },
  radar: { name: 'Radar Station', size: 3, cost: 't120 m200 w120', hp: 800, time: 26, age: 6, limit: 3, sight: 24, desc: 'Watches a wide area, reveals spies and low-observable jets, and helps air defense stop missiles.' },
  silo: { name: 'Missile Silo', size: 3, cost: 'm500 w500 o300', hp: 900, time: 45, age: 6, limit: 2, desc: 'Builds missiles from short range to intercontinental. Every nuclear launch moves the Armageddon Clock.' },
  pyramids: { name: 'The Pyramids', wonder: 1, size: 5, cost: 't350 m250', hp: 2500, time: 80, age: 0, desc: 'Wonder. Food and wealth income +20%.' },
  colosseum: { name: 'The Colosseum', wonder: 1, size: 5, cost: 't600 m450 w250', hp: 2800, time: 90, age: 1, desc: 'Wonder. Population limit +20 and attrition +50%.' },
  sophia: { name: 'Hagia Sophia', wonder: 1, size: 5, cost: 't800 m600 w500', hp: 3000, time: 100, age: 2, desc: 'Wonder. Knowledge +25% and borders +3.' },
  taj: { name: 'Taj Mahal', wonder: 1, size: 5, cost: 't1100 m800 w900', hp: 3200, time: 110, age: 4, desc: 'Wonder. Wealth +40% and commerce limits +15%.' },
  eiffel: { name: 'Eiffel Tower', wonder: 1, size: 5, cost: 't900 m1600 w1200', hp: 3400, time: 120, age: 5, desc: 'Wonder. Oil +50% and borders +5.' },
  space: { name: 'Space Program', wonder: 1, size: 5, cost: 'm2200 w2000 k1500 o600', hp: 3400, time: 130, age: 7, desc: 'Wonder. Reveals the whole map and doubles training speed.' },
};
export const WONDERS = Object.keys(BUILDINGS).filter(k => BUILDINGS[k].wonder);

export const TECHS = {
  mil: { name: 'Military', max: 7, at: 'library', res: 'fm', base: 75, lib: 1, desc: 'Population limit +25.', icon: 'sword' },
  civ: { name: 'Civic', max: 7, at: 'library', res: 'tf', base: 75, lib: 1, desc: 'One more city, wider borders and stronger attrition.', icon: 'pillar' },
  com: { name: 'Commerce', max: 7, at: 'library', res: 'tw', base: 70, lib: 1, desc: 'Raises the income limit of every resource.', icon: 'scales' },
  sci: { name: 'Science', max: 7, at: 'library', res: 'fw', base: 80, lib: 1, desc: 'Research costs 7% less, everyone sees farther, all gathering +4%.', icon: 'atom' },
  farm: { name: 'Agriculture', max: 3, at: 'guild', res: 'tw', base: 130, desc: 'Food gathering +20%.', icon: 'food' },
  wood: { name: 'Carpentry', max: 3, at: 'guild', res: 'fm', base: 130, desc: 'Timber gathering +20%.', icon: 'timber' },
  ore: { name: 'Metallurgy', max: 3, at: 'guild', res: 'tw', base: 130, desc: 'Metal gathering +20%.', icon: 'metal' },
  atk: { name: 'Weaponry', max: 3, at: 'guild', res: 'mk', base: 170, desc: 'All units deal +10% damage.', icon: 'sword' },
  def: { name: 'Armor', max: 3, at: 'guild', res: 'mw', base: 170, desc: 'All units take 9% less damage.', icon: 'shield' },
};
export const CAPS = [170, 240, 320, 410, 510, 620, 740, 900];

export const NATIONS = {
  romans: { name: 'Romans', leader: 'Augustus', blurb: 'Discipline and roads', desc: 'Heavy infantry 15% cheaper and tougher. Borders +2.', cost: { inf: .85 }, hp: { inf: 1.12 }, border: 2 },
  ottomans: { name: 'Ottomans', leader: 'Mehmed II', blurb: 'The great bombards', desc: 'Siege 20% cheaper with 20% more damage. Captured cities recover instantly. Drones 15% cheaper.', cost: { siege: .8, ucav: .85, ujet: .85, recon: .85, kamikaze: .85 }, dmg: { siege: 1.2 }, capture: 1 },
  egyptians: { name: 'Egyptians', leader: 'Hatshepsut', blurb: 'Gift of the river', desc: 'Food income +20%. Wonders cost 25% less.', gather: [.2, 0, 0, 0, 0, 0], wonder: .75 },
  mongols: { name: 'Mongols', leader: 'Genghis Khan', blurb: 'The endless steppe', desc: 'Cavalry and tanks 15% cheaper and 12% faster. Immune to half of attrition.', cost: { cav: .85 }, spd: { cav: 1.12 }, tough: .5 },
  british: { name: 'British', leader: 'Elizabeth I', blurb: 'Empire of trade', desc: 'Commerce limits +20%. Ranged infantry and ships deal +12% damage.', cap: 1.2, dmg: { arch: 1.12, ship: 1.12 } },
  japanese: { name: 'Japanese', leader: 'Tokugawa', blurb: 'The way of the warrior', desc: 'Infantry damage +15%. Barracks train 20% faster.', dmg: { inf: 1.15 }, time: { barracks: .8 } },
  chinese: { name: 'Chinese', leader: 'Qin Shi Huang', blurb: 'The middle kingdom', desc: 'Citizens train twice as fast. Buildings +20% hitpoints.', time: { citizen: .5 }, bhp: 1.2 },
  persians: { name: 'Persians', leader: 'Cyrus', blurb: 'The royal road', desc: 'Cavalry +15% hitpoints. Caravans and markets earn 25% more wealth.', hp: { cav: 1.15, lcav: 1.15 }, trade: 1.25 },
  greeks: { name: 'Greeks', leader: 'Pericles', blurb: 'Cradle of philosophy', desc: 'Knowledge +25%. Library research 10% cheaper. Borders +1.', gather: [0, 0, 0, 0, .25, 0], research: .9, border: 1 },
  french: { name: 'French', leader: 'Napoleon', blurb: 'The grand army', desc: 'Artillery and supply wagons 20% cheaper. Generals train twice as fast.', cost: { siege: .8, supply: .8 }, time: { general: .5 } },
  russians: { name: 'Russians', leader: 'Peter the Great', blurb: 'The endless winter', desc: 'Attrition against you is halved. Heavy infantry 10% cheaper. Buildings +15% hitpoints.', tough: .5, cost: { inf: .9 }, bhp: 1.15 },
  germans: { name: 'Germans', leader: 'Frederick', blurb: 'Iron and order', desc: 'Metal income +20%. Barracks and stables train 15% faster.', gather: [0, 0, .2, 0, 0, 0], time: { barracks: .85, stable: .85 } },
  aztecs: { name: 'Aztecs', leader: 'Montezuma', blurb: 'The flower wars', desc: 'Infantry +10% damage. Every kill brings 10 wealth. Citizens train 30% faster.', dmg: { inf: 1.1 }, bounty: 10, time: { citizen: .7 } },
  americans: { name: 'Americans', leader: 'Lincoln', blurb: 'Innovation', desc: 'Research 15% cheaper. Aircraft 20% cheaper. Knowledge +15%.', research: .85, cost: { fighter: .8, bomber: .8 }, gather: [0, 0, 0, 0, .15, 0] },
};

export const RARES = [
  { name: 'Salt', add: [45, 0, 0, 0, 0, 0], c: 0xf3efe6 }, { name: 'Cedar', add: [0, 45, 0, 0, 0, 0], c: 0x8a4b2a },
  { name: 'Obsidian', add: [0, 0, 45, 0, 0, 0], c: 0x2b2438 }, { name: 'Amber', add: [0, 0, 0, 45, 0, 0], c: 0xf0a020 },
  { name: 'Papyrus', add: [0, 0, 0, 0, 35, 0], c: 0xd9c27a }, { name: 'Gems', add: [0, 0, 0, 60, 0, 0], c: 0x2fc4b2 },
  { name: 'Spices', add: [25, 0, 0, 25, 0, 0], c: 0xc8452c }, { name: 'Marble', add: [0, 25, 25, 0, 0, 0], c: 0xdfe6ea },
];

export const COLORS = [0x2f7de1, 0xd8352a, 0x2fae4e, 0xf0b51f, 0x9a4bd1, 0xf07d22, 0x1fb8b8, 0xe86fa8];
export const COLOR_NAMES = ['Blue', 'Red', 'Green', 'Gold', 'Purple', 'Orange', 'Teal', 'Pink'];
export const MAPS = {
  plains: { name: 'Great Plains', desc: 'Open grassland with scattered woods and hills. Armies collide early.' },
  sea: { name: 'Inland Sea', desc: 'A central sea with land all around it. Hold the coast, cross the water.' },
  highlands: { name: 'Highlands', desc: 'Mountain walls and narrow passes. Easy to defend, rich in metal.' },
  islands: { name: 'Archipelago', desc: 'Every nation has its own island. Build docks to reach your rivals.' },
  desert: { name: 'Red Desert', desc: 'Dry land, few forests, many rare resources.' },
  rivers: { name: 'Twin Rivers', desc: 'Two great rivers cut the land. Hold the fords and the fertile banks.' },
  continents: { name: 'Two Continents', desc: 'Two landmasses joined by narrow land bridges. Fleets decide the long game.' },
  lakes: { name: 'Lake Country', desc: 'Many lakes full of fish. Docks feed whole cities.' },
  tundra: { name: 'Frozen North', desc: 'Snow and pine forests. Timber is plentiful, open ground is not.' },
  jungle: { name: 'Jungle', desc: 'Thick rainforest with narrow clearings. Armies move along the rivers and paths.' },
};
export const SIZES = { small: 112, medium: 144, large: 176, huge: 208 };
export const MODES = {
  standard: { name: 'Standard', desc: 'Win by conquest, by holding most of the land, or by holding three wonders.' },
  conquest: { name: 'Conquest', desc: 'Only taking every rival city wins.' },
  capital: { name: 'Capitals', desc: 'A nation that loses its capital is out of the game.' },
  koth: { name: 'King of the Hill', desc: 'Hold the hill in the middle of the map alone for five minutes.' },
};
// Forms of government, one per tier. fx: ucost, bcost, research multiply costs; gather adds; hp, dmg, cap multiply; pop, border add; tough multiplies attrition.
export const GOVS = {
  despotism: { tier: 0, name: 'Despotism', desc: 'Military units 10% cheaper and +10% hitpoints.', fx: { ucost: .9, hp: 1.1 } },
  republic: { tier: 0, name: 'Republic', desc: 'Wealth and knowledge +15%.', fx: { gather: [0, 0, 0, .15, .15, 0] } },
  monarchy: { tier: 1, name: 'Monarchy', desc: 'Buildings 15% cheaper, borders +3.', fx: { bcost: .85, border: 3 } },
  democracy: { tier: 1, name: 'Democracy', desc: 'Research 15% cheaper, income limits +15%.', fx: { research: .85, cap: 1.15 } },
  socialism: { tier: 2, name: 'Socialism', desc: 'Population limit +30. Food and timber +10%.', fx: { pop: 30, gather: [.1, .1, 0, 0, 0, 0] } },
  capitalism: { tier: 2, name: 'Capitalism', desc: 'Wealth +30% and better market prices.', fx: { gather: [0, 0, 0, .3, 0, 0], market: 1 } },
  totalitarianism: { tier: 2, name: 'Totalitarianism', desc: 'Units deal +10% damage. Attrition against you is halved.', fx: { dmg: 1.1, tough: .5 } },
};
export const GOV_AGE = [1, 3, 5], GOV_COST = ['f200 w200', 'w500 k300', 'w900 k700 o100'].map(cost);
export const AI_NAMES = ['', 'Easy', 'Normal', 'Hard', 'Ruthless'];

export const CAMPAIGN = [
  { name: 'The First City', map: 'plains', size: 'small', foes: [['egyptians', 1]], age: 0, text: 'A young tribe settles by the plains. One rival watches. Learn to grow, then take their capital.', bonus: 'start with 100 more of each basic resource' },
  { name: 'Steppe Riders', map: 'desert', size: 'small', foes: [['mongols', 2]], age: 0, text: 'Horsemen gather in the red dunes. Pikes will hold them if your walls do.', bonus: 'start with two extra citizens' },
  { name: 'Across the Water', map: 'sea', size: 'medium', foes: [['british', 2]], age: 1, text: 'The rival across the sea grows rich on trade. March the long shore or build a fleet.', bonus: 'start with three units of heavy infantry' },
  { name: 'The Mountain Gate', map: 'highlands', size: 'medium', foes: [['romans', 2], ['chinese', 1]], age: 1, text: 'Two empires share one pass. Whoever holds it chooses the war.', bonus: 'start with 100 more of each basic resource' },
  { name: 'The Great Bombards', map: 'plains', size: 'medium', foes: [['ottomans', 3]], age: 2, text: 'No wall has survived their guns. Meet them in the open field.', bonus: 'start with two catapults' },
  { name: 'Islands of Steel', map: 'islands', size: 'medium', foes: [['japanese', 2], ['british', 2]], age: 3, text: 'Command the sea and the islands fall one by one.', bonus: 'start with two extra citizens' },
  { name: 'Age of Smoke', map: 'highlands', size: 'large', foes: [['romans', 3], ['americans', 2]], age: 5, text: 'Coal, iron and oil decide everything now.', bonus: 'start with 100 more of each basic resource' },
  { name: 'The Last Hour', map: 'plains', size: 'large', foes: [['chinese', 3], ['ottomans', 3], ['americans', 3]], age: 6, text: 'Three great powers, one clock counting down. Win before it reaches zero.', bonus: 'you rule the world' },
];

export const CITY_NAMES = {
  romans: ['Roma', 'Ravenna', 'Capua', 'Ostia', 'Aquileia', 'Neapolis', 'Mediolanum', 'Tarentum'], ottomans: ['Istanbul', 'Bursa', 'Edirne', 'Konya', 'Izmir', 'Trabzon', 'Amasya', 'Manisa'],
  egyptians: ['Memphis', 'Thebes', 'Alexandria', 'Giza', 'Luxor', 'Aswan', 'Abydos', 'Tanis'], mongols: ['Karakorum', 'Sarai', 'Khanbaliq', 'Shangdu', 'Almaliq', 'Tabriz', 'Urga', 'Avarga'],
  british: ['London', 'York', 'Bath', 'Bristol', 'Oxford', 'Dover', 'Leeds', 'Exeter'], japanese: ['Kyoto', 'Edo', 'Osaka', 'Nara', 'Sendai', 'Kamakura', 'Nagoya', 'Hiroshima'],
  persians: ['Persepolis', 'Pasargadae', 'Susa', 'Ecbatana', 'Babylon', 'Sardis', 'Bactra', 'Isfahan'], greeks: ['Athens', 'Sparta', 'Corinth', 'Thebes', 'Argos', 'Delphi', 'Rhodes', 'Syracuse'],
  french: ['Paris', 'Lyon', 'Marseille', 'Bordeaux', 'Orléans', 'Rouen', 'Toulouse', 'Nantes'], russians: ['Moscow', 'Novgorod', 'Kiev', 'Vladimir', 'Kazan', 'Tver', 'Smolensk', 'Pskov'],
  germans: ['Berlin', 'Aachen', 'Cologne', 'Hamburg', 'Munich', 'Dresden', 'Nuremberg', 'Lübeck'], aztecs: ['Tenochtitlan', 'Texcoco', 'Tlacopan', 'Tula', 'Cholula', 'Xochimilco', 'Coyoacan', 'Tlatelolco'],
  chinese: ['Xianyang', 'Luoyang', 'Chengdu', 'Hangzhou', 'Nanjing', 'Kaifeng', 'Suzhou', 'Yangzhou'], americans: ['Washington', 'Boston', 'New York', 'Philadelphia', 'Chicago', 'Denver', 'Austin', 'Seattle'],
};
