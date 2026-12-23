// Every model is built from primitives in code. Units face +z and stand on y = 0.
// Vertex attributes: color, aT (1 = tinted with the player's color), aP (animated part, pivot height).
import * as THREE from './three.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
class B {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.a = []; this.off = [0, 0, 0]; this.k = 1; this.ry = 0; }
  add(g, x, y, z, col, o = {}) {
    g = g.index ? g.toNonIndexed() : g; E.set(o.rx || 0, o.ry || 0, o.rz || 0); M4.compose(V.set(x, y, z), Q.setFromEuler(E), S1); g.applyMatrix4(M4);
    if (this.k !== 1 || this.ry || this.off.some(Boolean)) { E.set(0, this.ry, 0); M4.compose(V.set(...this.off), Q.setFromEuler(E), new THREE.Vector3(this.k, this.k, this.k)); g.applyMatrix4(M4); }
    g.computeVertexNormals(); const P = g.attributes.position.array, N = g.attributes.normal.array; C.set(col);
    for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); } for (let i = 0; i < P.length / 3; i++) { this.c.push(C.r, C.g, C.b); this.t.push(o.t || 0); this.a.push(o.p || 0, (o.pv || 0) * this.k + this.off[1]); } return this;
  }
  box(x, y, z, w, h, d, col, o) { return this.add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, col, o); }
  cyl(x, y, z, r, h, col, o = {}) { return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 8, 1), x, y + h / 2, z, col, o); }
  rod(x, y, z, r, h, col, o = {}) { return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 5, 1), x, y, z, col, o); } // centred
  cone(x, y, z, r, h, col, o = {}) { return this.cyl(x, y, z, r, h, col, { ...o, r2: 0 }); }
  ball(x, y, z, r, col, o = {}) { const g = o.ico !== undefined ? new THREE.IcosahedronGeometry(r, o.ico) : new THREE.SphereGeometry(r, o.seg || 8, 6, 0, 6.284, 0, o.half ? 1.571 : 3.1416); if (o.sy) g.scale(1, o.sy, 1); if (o.sz) g.scale(1, 1, o.sz); return this.add(g, x, y, z, col, o); }
  gable(x, y, z, w, h, d, col, o = {}) { const s = new THREE.BufferGeometry(), a = w / 2, b = d / 2; const v = [-a, 0, b, a, 0, b, 0, h, b, a, 0, -b, -a, 0, -b, 0, h, -b, a, 0, b, a, 0, -b, 0, h, -b, a, 0, b, 0, h, -b, 0, h, b, -a, 0, -b, -a, 0, b, 0, h, b, -a, 0, -b, 0, h, b, 0, h, -b]; s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return this.add(s, x, y, z, col, o); }
  hip(x, y, z, w, h, d, col, o = {}) { const g = new THREE.CylinderGeometry(o.top ?? 0, .7071, h, 4, 1); g.rotateY(Math.PI / 4); g.scale(w, 1, d); return this.add(g, x, y + h / 2, z, col, o); }
  at(x, y, z, k, ry, fn) { const s = [this.off, this.k, this.ry]; this.off = [x, y, z]; this.k = k; this.ry = ry; fn(this); [this.off, this.k, this.ry] = s; return this; }
  geo() { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aT', this.t, 1); f('aP', this.a, 2); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
const T = { t: 1 }, W = 0xf2f2f2; // team tint multiplies white
const skin = 0xd9a47a, iron = 0x9aa3ab, dark = 0x3a3d42, wood = 0x7a4f2c, bronze = 0xb98a3c, leather = 0x5e3d22;

// ---------- people ----------
function body(b, x, z, o = {}) {
  const { pants = 0x5a4632, head = skin, k = 1 } = o, L = { p: 1, pv: .2 }, R = { p: 2, pv: .2 };
  b.box(x - .05 * k, 0, z, .07 * k, .2, .08 * k, pants, L).box(x + .05 * k, 0, z, .07 * k, .2, .08 * k, pants, R);
  b.box(x, .19, z, .2 * k, .2, .13 * k, o.coat || W, o.coat ? {} : T).ball(x, .46, z, .075, head, { seg: 6 });
}
const arm = { p: 3, pv: .34 };
function human(kind, tier) {
  const b = new B();
  if (kind === 'citizen') {
    body(b, 0, 0, { pants: tier > 2 ? 0x34404e : 0x7b6243 }); if (tier < 2) b.cone(0, .49, 0, .13, .07, 0xd8b863, { seg: 7 }); else if (tier < 3) b.cyl(0, .5, 0, .12, .02, 0x4a3524).cyl(0, .5, 0, .07, .07, 0x4a3524); else b.ball(0, .48, 0, .085, 0xf0b51f, { half: 1, seg: 7 });
    b.box(.13, .2, .05, .05, .17, .06, skin, arm).rod(.13, .3, .16, .014, .3, wood, { ...arm, rx: 1.2 }).box(.13, .33, .29, .05, .07, .09, iron, arm);
  } else if (kind === 'inf') {
    if (tier === 0) { body(b, 0, 0, { pants: skin }); b.ball(0, .47, 0, .088, bronze, { half: 1, seg: 7 }).box(0, .52, -.02, .03, .1, .16, W, T); b.cyl(-.14, .3, .09, .13, .03, W, { ...T, rx: 1.57, seg: 9 }).cyl(-.14, .3, .105, .05, .03, bronze, { rx: 1.57 }); b.rod(.13, .38, .12, .012, .95, wood, { ...arm, rx: .25 }).cone(.13, .82, .23, .028, .1, iron, { ...arm, rx: .25, seg: 4 }); }
    else if (tier === 1) { body(b, 0, 0, { pants: dark }); b.box(0, .2, 0, .21, .1, .14, iron).ball(0, .47, 0, .088, iron, { half: 1, seg: 7 }).cyl(0, .455, 0, .115, .02, iron); b.box(-.14, .2, .07, .04, .22, .16, W, T); b.rod(.13, .5, .12, .012, 1.3, wood, { ...arm, rx: .2 }).cone(.13, 1.1, .25, .03, .13, iron, { ...arm, rx: .2, seg: 4 }); }
    else if (tier === 2) { body(b, 0, 0, { pants: 0xe8e0cc }); b.box(0, .2, .068, .05, .19, .01, 0xf4efe0); b.hip(0, .5, 0, .24, .09, .2, 0x20232a); b.rod(.1, .3, .16, .014, .62, wood, { ...arm, rx: 1.35 }).rod(.1, .33, .5, .008, .2, iron, { ...arm, rx: 1.4 }); }
    else if (tier === 3) { body(b, 0, 0, { pants: 0x55583f }); b.box(0, .21, -.09, .16, .15, .07, 0x55583f).ball(0, .475, 0, .095, 0x5d6148, { half: 1, seg: 7 }); b.rod(.09, .3, .17, .014, .5, wood, { ...arm, rx: 1.4 }).rod(.09, .32, .43, .009, .2, dark, { ...arm, rx: 1.4 }); }
    else { body(b, 0, 0, { pants: 0x49504a, k: 1.1 }); b.box(0, .2, 0, .24, .15, .17, 0x3f4640).box(0, .22, -.11, .17, .17, .08, dark).ball(0, .475, 0, .1, 0x49504a, { half: 1, seg: 7 }).box(0, .44, .06, .11, .04, .04, 0x58d0e8); b.box(.09, .27, .17, .04, .07, .38, dark, arm).box(.09, .2, .14, .03, .08, .05, dark, arm); }
  } else if (kind === 'arch') {
    if (tier < 2) { body(b, 0, 0, { pants: tier ? 0x4d3b2a : skin }); if (tier) b.cone(0, .47, -.01, .1, .14, W, { ...T, seg: 6 }); else b.box(0, .47, 0, .16, .025, .16, W, T); b.cyl(-.03, .25, -.1, .04, .22, leather, { rz: .4 }); if (tier) b.rod(.02, .33, .17, .02, .34, wood, { ...arm, rx: 1.57 }).rod(.02, .34, .3, .012, .34, iron, { ...arm, rz: 1.57 }); else { b.rod(.12, .42, .17, .012, .3, wood, { ...arm, rx: -.4 }).rod(.12, .17, .17, .012, .3, wood, { ...arm, rx: .4 }); } }
    else if (tier === 2) { body(b, 0, 0, { pants: 0x6a5136 }); b.cyl(0, .5, 0, .13, .02, 0x3b2c1f).cyl(0, .51, 0, .07, .07, 0x3b2c1f).cone(.07, .53, -.03, .02, .15, 0xffffff, { rz: -.6, seg: 4 }); b.rod(.09, .32, .18, .018, .6, wood, { ...arm, rx: 1.45 }).box(0, .22, .068, .2, .03, .01, leather, { rz: .6 }); }
    else { const c = tier === 3 ? 0x55583f : 0x49504a; body(b, 0, 0, { pants: c }); b.ball(0, .475, 0, .095, c, { half: 1, seg: 7 }); b.rod(.08, .28, .24, .03, .45, dark, { ...arm, rx: 1.57 }).rod(.08, .28, .5, .014, .2, dark, { ...arm, rx: 1.57 }).rod(.02, .12, .4, .01, .3, dark, { rz: .4 }).rod(.14, .12, .4, .01, .3, dark, { rz: -.4 }).box(-.03, .22, .2, .09, .09, .07, 0x6b7040); if (tier > 3) b.box(0, .22, -.11, .15, .18, .09, dark).rod(.05, .5, -.12, .006, .24, dark); }
  }
  return b.geo();
}
function horse(b, z = 0, col = 0x6b4426, k = 1) {
  const L = { p: 1, pv: .3 * k }, R = { p: 2, pv: .3 * k };
  b.box(0, .27 * k, z, .19 * k, .2 * k, .56 * k, col).box(0, .4 * k, z + .32 * k, .1 * k, .26 * k, .14 * k, col, { rx: .5 }).box(0, .6 * k, z + .45 * k, .09 * k, .1 * k, .23 * k, col, { rx: .35 }).box(0, .5 * k, z + .25 * k, .03 * k, .2 * k, .07 * k, 0x2a1a10, { rx: .5 }).box(0, .2 * k, z - .31 * k, .05 * k, .24 * k, .05 * k, 0x2a1a10, { rx: -.25 });
  b.box(-.07 * k, 0, z + .2 * k, .055 * k, .3 * k, .06 * k, col, L).box(.07 * k, 0, z + .2 * k, .055 * k, .3 * k, .06 * k, col, R).box(-.07 * k, 0, z - .2 * k, .055 * k, .3 * k, .06 * k, col, R).box(.07 * k, 0, z - .2 * k, .055 * k, .3 * k, .06 * k, col, L);
}
function rider(b, y, z, o = {}) { b.box(0, y, z, .19, .21, .13, o.coat || W, o.coat ? {} : T).ball(0, y + .28, z, .075, skin, { seg: 6 }).box(-.11, y - .12, z + .03, .06, .18, .09, o.pants || 0x4d3b2a).box(.11, y - .12, z + .03, .06, .18, .09, o.pants || 0x4d3b2a); }
const wheel = (b, x, y, z, r, col = 0x4c321d, w = .05) => { b.cyl(x, y - w / 2, z, r, w, col, { rz: 1.57, seg: 10 }); b.cyl(x, y - w / 2 - .005, z, r * .35, w + .03, 0x2b2b2b, { rz: 1.57, seg: 6 }); };
// parts 8 and 9 turn with the turret (9 also recoils), 10 is a rotor; pv is the pivot's z
function tank(b, k, tier) {
  const c = [0x777a5a, 0x68705d, 0x5d6660][tier - 3], L = [.8, .95, 1.02][tier - 3] * k, n = tier === 3 ? 4 : 6, pz = -.05 * k, U = { p: 8, pv: pz }, G = { p: 9, pv: pz };
  for (const x of [-.27, .27]) { b.box(x * k, .02, 0, .15 * k, .16 * k, L, 0x2c2e2a).box(x * k, .17 * k, 0, .17 * k, .035 * k, L * 1.02, c); for (let i = 0; i < n; i++) wheel(b, x * 1.05 * k, .1 * k, ((i + .5) / n - .5) * L * .92, .08 * k, 0x4a4d44, .17 * k); }
  b.box(0, .12 * k, 0, .42 * k, .15 * k, L * .94, c).box(0, .14 * k, L * .42, .42 * k, .1 * k, .2 * k, c, { rx: -.6 }).box(0, .27 * k, -L * .36, .34 * k, .03 * k, L * .2, 0x33362f).box(0, .262 * k, L * .2, .3 * k, .015 * k, .14 * k, W, T);
  if (tier === 3) b.cyl(0, .27 * k, pz, .17 * k, .15 * k, c, { ...U, r2: .13 * k, seg: 9 }).cyl(0, .42 * k, pz - .03 * k, .07 * k, .04 * k, W, { ...U, ...T }).rod(0, .35 * k, pz + .36 * k, .026 * k, .5 * k, dark, { ...G, rx: 1.57 });
  else if (tier === 4) b.box(0, .28 * k, pz - .02 * k, .36 * k, .15 * k, .42 * k, c, U).box(0, .3 * k, pz + .2 * k, .26 * k, .1 * k, .12 * k, c, { ...U, rx: .4 }).cyl(.09 * k, .43 * k, pz - .06 * k, .06 * k, .05 * k, dark, U).box(0, .432 * k, pz - .16 * k, .28 * k, .015 * k, .14 * k, W, { ...U, ...T }).rod(0, .36 * k, pz + .5 * k, .03 * k, .7 * k, dark, { ...G, rx: 1.57 }).box(0, .33 * k, pz + .82 * k, .07 * k, .06 * k, .09 * k, dark, G);
  else { for (const x of [-.29, .29]) b.box(x * k, .1 * k, .06 * k, .16 * k, .1 * k, L * .8, 0x4c544f); b.box(0, .28 * k, pz - .05 * k, .46 * k, .13 * k, .5 * k, c, U).box(-.11 * k, .29 * k, pz + .23 * k, .22 * k, .11 * k, .2 * k, c, { ...U, ry: .45 }).box(.11 * k, .29 * k, pz + .23 * k, .22 * k, .11 * k, .2 * k, c, { ...U, ry: -.45 }).box(0, .28 * k, pz - .36 * k, .4 * k, .11 * k, .14 * k, 0x4c544f, U).box(0, .411 * k, pz - .12 * k, .34 * k, .015 * k, .2 * k, W, { ...U, ...T }).box(.12 * k, .41 * k, pz + .06 * k, .08 * k, .09 * k, .1 * k, dark, U).box(-.13 * k, .41 * k, pz + .06 * k, .07 * k, .05 * k, .08 * k, 0x58d0e8, U).rod(0, .35 * k, pz + .62 * k, .032 * k, .86 * k, dark, { ...G, rx: 1.57 }).rod(0, .35 * k, pz + .58 * k, .045 * k, .14 * k, dark, { ...G, rx: 1.57 }).rod(-.18 * k, .6 * k, pz - .3 * k, .006, .42 * k, dark, U); }
}
function gunship(age) {
  const b = new B(), c = age < 7 ? 0x5f6b52 : 0x39434a;
  b.box(0, -.1, .08, .26, .26, .62, c).box(0, -.04, .44, .2, .17, .2, 0x7fb6c8, { rx: .25 }).box(0, -.13, .5, .17, .09, .14, c).rod(0, .05, -.55, .055, .8, c, { rx: 1.57, r2: .03 }).box(0, .03, -.93, .03, .3, .16, W, T).box(0, .06, -.86, .34, .025, .1, c).box(0, .16, .02, .16, .1, .34, c).rod(0, .3, .02, .025, .12, dark);
  b.box(0, -.06, .02, .82, .03, .17, W, T); for (const x of [-.36, .36]) b.rod(x, -.1, .04, .055, .3, dark, { rx: 1.57, seg: 7 }); for (const x of [-.14, .14]) b.rod(x, -.21, .06, .014, .6, dark, { rx: 1.57 }); b.rod(0, -.16, .56, .02, .22, dark, { rx: 1.57 });
  b.box(0, .36, 0, 1.7, .015, .075, 0x22262a, { p: 10, pv: 0 }).box(0, .36, 0, .075, .015, 1.7, 0x22262a, { p: 10, pv: 0 }); return b.geo();
}
function general(tier) {
  const b = new B(); if (tier > 2) { b.box(0, .15, 0, .36, .13, .74, 0x5b6350).box(0, .28, .2, .32, .08, .24, 0x5b6350).box(0, .33, .06, .3, .12, .02, 0x9fd0e0, { rx: -.35 }).box(0, .28, -.2, .32, .05, .3, W, T); for (const x of [-.2, .2]) for (const z of [-.24, .26]) wheel(b, x, .12, z, .12, 0x222222, .08); b.at(-.07, .24, -.12, .9, 0, () => body(b, 0, 0, { coat: 0x46503c })); }
  else { horse(b, 0, 0xe9e4da); b.box(0, .24, 0, .23, .16, .4, 0xc7962f); rider(b, .47, -.03, { coat: tier < 2 ? iron : 0x25304a }); b.box(0, .44, -.16, .22, .28, .03, W, { ...T, rx: .25 }).ball(0, .77, -.03, .09, 0xe3b04b, { half: 1, seg: 7 }).cone(0, .84, -.03, .035, .16, W, { ...T, seg: 5 }); }
  b.rod(.16, .8, -.24, .014, 1.2, 0xe3b04b).box(.36, 1.08, -.24, .38, .28, .02, W, { ...T, p: 7 }).ball(.16, 1.42, -.24, .035, 0xe3b04b, { seg: 5 }); return b.geo();
}
function mounted(kind, tier) {
  const b = new B();
  if (kind === 'scout') { if (tier > 2) { b.box(0, .16, 0, .34, .14, .7, 0x6c7258).box(0, .3, -.08, .3, .14, .3, W, T).box(0, .3, .1, .28, .1, .02, 0x9fd0e0, { rx: -.4 }); for (const x of [-.2, .2]) for (const z of [-.24, .25]) wheel(b, x, .12, z, .12, 0x222222, .08); b.rod(.1, .62, -.2, .006, .4, dark); } else { horse(b, 0, 0xb98d5b); rider(b, .47, -.03); b.box(0, .45, -.14, .16, .2, .02, W, { ...T, rx: -.35 }).cone(0, .8, -.03, .1, .07, leather, { seg: 7 }); } return b.geo(); }
    if (tier === 0) { horse(b, .3, 0x5d3a20, .92); b.box(0, .2, -.42, .4, .05, .36, wood).box(0, .25, -.25, .4, .22, .03, W, T).box(-.19, .25, -.4, .03, .16, .32, W, T).box(.19, .25, -.4, .03, .16, .32, W, T).rod(0, .28, -.05, .015, .6, wood, { rx: 1.4 }); wheel(b, -.24, .18, -.42, .18); wheel(b, .24, .18, -.42, .18); b.at(0, .24, -.42, 1, 0, () => body(b, 0, 0, { pants: skin })); b.rod(.13, .75, -.3, .012, .8, wood, { ...arm, rx: .5 }); }
  else if (tier === 1) { horse(b, 0, 0x4a4a50); b.box(0, .24, 0, .23, .2, .5, W, T); rider(b, .47, -.03, { coat: iron, pants: iron }); b.cyl(0, .7, -.03, .085, .15, iron, { seg: 7 }).cone(0, .84, -.05, .03, .14, W, { ...T, rx: -.5, seg: 5 }).box(-.14, .5, .02, .03, .2, .15, W, T); b.rod(.13, .6, .3, .016, 1.25, wood, { ...arm, rx: 1.35, pv: .55 }); }
  else { horse(b, 0, 0x3d2616); rider(b, .47, -.03, { pants: 0xe8e0cc }); b.box(0, .5, .02, .17, .15, .1, 0xc7ccd1).ball(0, .77, -.03, .085, 0xc7a24a, { half: 1, seg: 7 }).box(0, .82, -.06, .025, .07, .17, 0x1c1c1c); b.box(.14, .55, .16, .015, .035, .42, 0xdde3e8, { ...arm, rx: -.7, pv: .6 }); }
  return b.geo();
}
function siege(tier, age) {
  const b = new B(), R = { p: 6 };
  if (age === 1) { b.box(-.18, .14, 0, .06, .07, .85, wood).box(.18, .14, 0, .06, .07, .85, wood).box(0, .14, .35, .36, .07, .07, wood).box(0, .14, -.35, .36, .07, .07, wood).box(-.18, .2, .05, .05, .32, .06, wood).box(.18, .2, .05, .05, .32, .06, wood).box(0, .48, .05, .44, .05, .06, wood); b.rod(0, .35, -.12, .025, .75, wood, { rx: -1, p: 3, pv: .22 }).ball(0, .56, -.42, .09, 0x555555, { p: 3, pv: .22, seg: 6 }); b.box(0, .2, .2, .28, .05, .1, W, T); for (const z of [-.28, .28]) { wheel(b, -.25, .13, z, .13); wheel(b, .25, .13, z, .13); } }
  else if (age === 2) { b.box(-.2, .1, 0, .06, .07, 1, wood).box(.2, .1, 0, .06, .07, 1, wood); for (const x of [-.2, .2]) b.rod(x, .45, .15, .025, .75, wood, { rx: .4 }).rod(x, .45, -.13, .025, .75, wood, { rx: -.4 }); b.rod(0, .78, .01, .025, .46, wood, { rz: 1.57 }); b.rod(0, .85, -.2, .025, 1.25, wood, { rx: -1.15, p: 3, pv: .78 }).box(0, .82, .28, .22, .24, .2, 0x64574a, { p: 3, pv: .78 }); b.box(0, .17, .3, .34, .06, .16, W, T); for (const z of [-.35, .35]) { wheel(b, -.27, .12, z, .12); wheel(b, .27, .12, z, .12); } }
  else if (tier === 2) { const big = age === 3; wheel(b, -.2, .19, 0, .19); wheel(b, .2, .19, 0, .19); b.box(0, .14, -.24, .12, .08, .6, wood, { rx: -.15 }).box(0, .2, -.05, .26, .07, .22, W, T); b.rod(0, .32, .18, big ? .11 : .075, big ? .75 : .85, big ? 0x8b6b2e : 0x44464a, { ...R, rx: 1.4, r2: big ? .13 : .06, seg: 9 }).ball(0, .27, -.24, big ? .11 : .075, big ? 0x8b6b2e : 0x44464a, { ...R, seg: 7 }); }
  else if (tier === 3) { wheel(b, -.24, .19, 0, .19, 0x33352f, .08); wheel(b, .24, .19, 0, .19, 0x33352f, .08); b.box(0, .2, 0, .34, .1, .3, 0x6c7258).box(0, .24, .14, .52, .34, .03, W, { ...T, rx: -.15 }).box(-.1, .1, -.42, .05, .06, .6, 0x6c7258, { ry: .15 }).box(.1, .1, -.42, .05, .06, .6, 0x6c7258, { ry: -.15 }); b.rod(0, .5, .4, .045, 1, dark, { ...R, rx: 1.1, seg: 8 }); }
  else { b.box(0, .14, 0, .44, .14, 1.05, 0x5b6350).box(0, .26, .38, .42, .24, .27, 0x5b6350).box(0, .36, .52, .36, .1, .02, 0x9fd0e0); for (const x of [-.22, .22]) for (const z of [-.36, -.08, .36]) wheel(b, x, .12, z, .12, 0x222222, .08); b.box(0, .42, -.18, .42, .22, .62, 0x4d5445, { rx: .45, p: 6 }).box(0, .27, -.18, .4, .03, .3, W, T); for (const x of [-.12, 0, .12]) for (const y of [.62, .72]) b.rod(x, y, .1, .04, .05, 0x1a1a1a, { rx: 1.12 }); }
  return b.geo();
}
function cart(kind, tier) {
  const b = new B();
  if (tier >= 3) { b.box(0, .15, 0, .42, .1, 1, dark).box(0, .25, .36, .4, .3, .26, W, T).box(0, .38, .5, .34, .12, .02, 0x9fd0e0); if (kind === 'supply') b.box(0, .25, -.16, .42, .36, .66, 0x7d8060).box(0, .4, -.16, .43, .1, .1, 0xe8e8e8).box(0, .33, -.16, .43, .24, .08, 0xc0392b); else b.box(0, .25, -.16, .4, .12, .66, wood).box(-.08, .37, -.3, .2, .2, .22, 0xb5793f).box(.06, .37, .02, .22, .16, .2, 0x8c5a2c); for (const x of [-.21, .21]) for (const z of [-.32, .34]) wheel(b, x, .12, z, .12, 0x1e1e1e, .08); }
  else { horse(b, .42, kind === 'caravan' ? 0xc49a62 : 0x6b4426, .85); b.box(0, .2, -.32, .36, .06, .62, wood); wheel(b, -.22, .16, -.32, .16); wheel(b, .22, .16, -.32, .16); b.rod(-.12, .26, .15, .014, .5, wood, { rx: 1.5 }).rod(.12, .26, .15, .014, .5, wood, { rx: 1.5 }); if (kind === 'supply') b.cyl(0, .23, -.32, .2, .58, 0xe9e0c8, { rx: 1.57, seg: 9 }).box(0, .4, -.32, .42, .05, .16, W, T); else b.box(-.07, .26, -.4, .18, .16, .2, W, T).box(.08, .26, -.18, .16, .2, .18, 0xb5793f).ball(-.06, .5, -.4, .08, 0xd8a13a, { seg: 6 }); }
  return b.geo();
}
function hull(b, L, w, h, col, y = 0) { b.box(0, y, 0, w, h, L * .62, col).add(new THREE.CylinderGeometry(w * .5, w * .32, h, 3, 1), 0, y + h / 2, L * .36, col, { ry: 0 }).box(0, y, -L * .36, w * .8, h * 1.25, L * .2, col); b.box(0, y + h * .8, L * .28, w * .55, h * .4, L * .3, col); }
function sail(b, z, y, w, h) { b.rod(0, y + h * .5, z, .025, h + .3, wood).box(0, y + .1, z + .05, w, h * .8, .03, 0xf1ead8).box(0, y + .1 + h * .28, z + .07, w * .98, h * .24, .02, W, T).rod(0, y + h * .92, z + .03, .016, w * 1.15, wood, { rz: 1.57 }); }
function ship(age) {
  const b = new B(), R = { p: 6 };
  if (age < 2) { hull(b, 2, .5, .24, 0x7a4a24); for (const x of [-1, 1]) for (let i = -2; i < 4; i++) b.rod(x * .42, .08, i * .19, .012, .5, 0xa87a48, { rz: x * 1.1, p: 1 + (i & 1) * 0, pv: .2 }); sail(b, .05, .2, .8, .8); b.cone(0, .1, .98, .07, .3, bronze, { rx: 1.57 }); }
  else if (age === 2) { hull(b, 1.9, .62, .34, 0x6b4323); b.box(0, .35, -.65, .55, .2, .35, 0x5a371c).box(0, .55, -.65, .6, .07, .4, W, T); sail(b, .05, .3, 1, 1.1); }
  else if (age < 5) { hull(b, 2.2, .66, .42, 0x5e3a1e); b.box(0, .24, 0, .69, .09, 1.5, 0xe4d4a8); b.box(0, .5, -.75, .58, .22, .4, 0x5e3a1e); sail(b, .5, .4, .8, .9); sail(b, -.05, .4, 1, 1.15); sail(b, -.6, .5, .75, .8); for (const x of [-.34, .34]) for (let i = -2; i < 3; i++) b.rod(x, .28, i * .24, .03, .1, 0x222, { rz: 1.57 }); }
  else { const g = age === 5 ? 0x5b5f63 : 0x8a949c; hull(b, 2.6, .6, .3, g); b.box(0, .02, 0, .61, .07, 1.7, 0x7a2f28).box(0, .3, -.1, .4, .22, .75, g).box(0, .52, 0, .32, .2, .35, 0xdfe3e6).box(0, .72, .02, .26, .04, .28, W, T); b.cyl(0, .5, -.35, .09, .35, age === 5 ? 0x2a2a2a : g).rod(0, .95, -.05, .014, .6, dark); if (age === 7) b.box(0, .3, .62, .3, .08, .34, 0x444c52).box(0, .3, -.85, .3, .14, .3, 0x444c52, { rx: .3 }); b.cyl(0, .3, .72, .13, .12, g, { p: 8, pv: .72 }).rod(-.04, .38, .95, .025, .5, dark, { p: 9, pv: .72, rx: 1.5 }).rod(.04, .38, .95, .025, .5, dark, { p: 9, pv: .72, rx: 1.5 }).cyl(0, .3, -.75, .12, .12, g).rod(0, .4, -.98, .03, .45, dark, { rx: -1.45 }); }
  return b.geo();
}
function transport(age) { const b = new B(); if (age < 5) { hull(b, 1.5, .55, .22, 0x8a5b30); sail(b, 0, .2, .75, .75); } else { hull(b, 1.7, .6, .28, 0x77807a); b.box(0, .28, -.45, .4, .25, .35, 0xc9cfcc).box(0, .53, -.45, .36, .03, .3, W, T).box(0, .26, .25, .45, .1, .7, 0x5a6358); } return b.geo(); }
function plane(kind, age) {
  const b = new B();
  if (kind === 'fighter' && age < 7) { b.rod(0, 0, 0, .1, 1, W, { ...T, rx: 1.57, r2: .06, seg: 8 }).cone(0, -.09, .49, .1, .16, 0x333333, { rx: 1.57 }).box(0, -.05, .12, 1.3, .035, .28, 0x8b9399).box(0, 0, -.45, .46, .03, .16, 0x8b9399).box(0, 0, -.46, .03, .24, .18, W, T).ball(0, .08, .08, .08, 0x9fd8ea, { seg: 6 }).box(0, -.3, .6, .5, .6, .015, 0x5a5a5a, { rz: .5 }); }
  else if (kind === 'fighter') { b.rod(0, 0, 0, .09, 1.2, 0x7b858d, { rx: 1.57, r2: .03, seg: 6 }).box(0, -.03, -.12, .9, .03, .32, 0x7b858d).box(-.36, -.03, .02, .3, .03, .3, 0x7b858d, { ry: -.7 }).box(.36, -.03, .02, .3, .03, .3, 0x7b858d, { ry: .7 }).box(-.13, 0, -.45, .03, .24, .2, W, { ...T, rz: .3 }).box(.13, 0, -.45, .03, .24, .2, W, { ...T, rz: -.3 }).ball(0, .06, .25, .07, 0x2d3a44, { seg: 6 }).rod(-.06, 0, -.6, .05, .1, 0xff9a3c, { rx: 1.57 }).rod(.06, 0, -.6, .05, .1, 0xff9a3c, { rx: 1.57 }); }
  else if (age < 7) { b.rod(0, 0, 0, .15, 1.6, 0x6f7a6c, { rx: 1.57, r2: .11, seg: 8 }).box(0, .02, .15, 2.3, .05, .38, 0x6f7a6c).box(-.95, .05, .15, .3, .03, .3, W, T).box(.95, .05, .15, .3, .03, .3, W, T).box(0, 0, -.7, .8, .04, .24, 0x6f7a6c).box(0, 0, -.72, .04, .38, .26, W, T); for (const x of [-.75, -.4, .4, .75]) b.rod(x, 0, .35, .06, .3, 0x3a3f3a, { rx: 1.57 }); b.ball(0, .04, .78, .13, 0x9fd8ea, { seg: 6 }); }
  else { for (const s of [-1, 1]) b.box(s * .5, 0, -.08, 1.15, .07, .38, 0x2f353b, { ry: s * .55 }).box(s * .3, .045, -.02, .22, .02, .22, W, { ...T, ry: s * .55 }); b.box(0, -.02, .1, .42, .15, .7, 0x2f353b).box(0, .1, .3, .2, .05, .16, 0x4a6a78); }
  return b.geo();
}

// Drones: slim wings, no cockpit, a sensor ball under the nose
function drone(kind, age) {
  const b = new B(), c = 0xb9c0c4, g = 0x7f8a90, eye = 0x1c2329;
  if (kind === 'ucav' && age < 7) {
    b.rod(0, 0, .12, .085, .8, c, { rx: 1.57, r2: .07, seg: 8 }).ball(0, .02, .52, .1, c, { seg: 8, sz: 1.3 }).ball(0, -.1, .4, .06, eye, { seg: 6 }).box(0, .04, .05, 2.3, .03, .2, c).box(-.95, .05, .05, .3, .03, .21, W, T).box(.95, .05, .05, .3, .03, .21, W, T);
    for (const s of [-1, 1]) b.rod(s * .27, .03, -.4, .02, .85, g, { rx: 1.57 }).box(s * .14, .1, -.8, .03, .4, .16, W, { ...T, rz: s * .8 }).rod(s * .45, -.06, .08, .03, .3, dark, { rx: 1.57 });
    b.rod(0, 0, -.33, .05, .1, dark, { rx: 1.57 }).cyl(0, 0, -.4, .2, .01, 0x4a5055, { rx: 1.57, seg: 12 });
  } else if (kind === 'ucav') {
    b.rod(0, 0, .05, .13, 1.4, c, { rx: 1.57, r2: .07, seg: 9 }).ball(0, .04, .72, .14, c, { seg: 9, sz: 1.4 }).ball(0, -.13, .6, .07, eye, { seg: 6 });
    for (const s of [-1, 1]) { b.box(s * .42, .09, .1, .75, .04, .3, c, { rz: s * .16 }).box(s * 1.15, .15, .06, .85, .035, .24, c).box(s * 1.45, .17, .06, .22, .035, .25, W, T).rod(s * .6, .1, .24, .075, .45, g, { rx: 1.57 }).cyl(s * .6, .1, .48, .19, .01, 0x4a5055, { rx: 1.57, seg: 12 }).box(s * .16, .16, -.62, .035, .46, .22, W, { ...T, rz: -s * .7 }); for (const x of [.35, .8, 1.05]) b.rod(s * x, -.02, .08, .035, .34, dark, { rx: 1.57 }); }
  } else if (kind === 'ujet') {
    const m = 0x5a646c; b.box(0, -.02, -.02, .3, .14, .95, m).cone(0, -.23, .62, .16, .46, m, { rx: 1.57, seg: 6 }).box(0, .06, .1, .16, .07, .5, m).box(0, .1, .02, .2, .05, .14, eye);
    for (const s of [-1, 1]) b.box(s * .42, -.01, -.2, .72, .03, .34, m, { ry: s * .5 }).box(s * .24, .02, .4, .26, .025, .13, m, { ry: s * .4 }).box(s * .17, .16, -.45, .03, .32, .24, W, { ...T, rz: -s * .45 }).box(s * .5, .015, -.24, .2, .02, .2, W, { ...T, ry: s * .5 });
    b.rod(0, .04, -.53, .075, .1, 0xff9a3c, { rx: 1.57 });
  } else if (kind === 'recon') {
    b.rod(0, 0, 0, .07, 1, 0xdfe4e6, { rx: 1.57, r2: .05, seg: 8 }).ball(0, .05, .44, .12, 0xdfe4e6, { seg: 8, sz: 1.3 }).ball(0, -.11, .3, .08, eye, { seg: 7 }).box(0, .05, 0, 2.5, .025, .15, 0xdfe4e6).box(-1.1, .06, 0, .25, .025, .16, W, T).box(1.1, .06, 0, .25, .025, .16, W, T);
    for (const s of [-1, 1]) b.box(s * .11, .1, -.46, .025, .32, .14, W, { ...T, rz: -s * .7 }); b.cyl(0, 0, -.55, .16, .01, 0x4a5055, { rx: 1.57, seg: 12 });
  } else {
    b.box(0, -.02, 0, .2, .09, .3, 0x3d4449).box(0, .07, 0, .12, .03, .18, W, T).rod(0, -.07, .1, .045, .3, 0x8a3b2c, { rx: 1.57 }).ball(0, -.02, .19, .045, eye, { seg: 6 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod(x * .16, .04, z * .16, .014, .32, dark, { rx: 1.57, ry: x * z * .785 }).cyl(x * .27, .05, z * .27, .02, .06, dark).cyl(x * .27, .11, z * .27, .15, .008, 0x6a7277, { seg: 12 });
  }
  return b.geo();
}
function jammer() {
  const b = new B(), c = 0x5b6350; b.box(0, .15, 0, .48, .14, 1.15, c).box(0, .29, .4, .44, .27, .3, c).box(0, .4, .555, .38, .11, .02, 0x9fd0e0).box(0, .29, -.18, .46, .22, .7, 0x4d5445).box(0, .51, -.42, .3, .02, .16, W, T);
  for (const x of [-.24, .24]) for (const z of [-.42, -.16, .16, .42]) wheel(b, x, .12, z, .12, 0x1e1e1e, .08);
  b.cyl(0, .51, -.08, .06, .16, dark).box(0, .63, -.06, .5, .34, .07, 0x39434a, { rx: -.25 }); for (const x of [-.16, 0, .16]) for (const y of [.72, .86]) b.box(x, y, -.02, .11, .09, .05, 0x58d0e8, { rx: -.25 }); b.rod(.18, .8, -.42, .008, .6, dark).rod(-.18, .8, -.42, .008, .6, dark); return b.geo();
}
function lightcav(age) {
  const b = new B();
  if (age < 5) {
    horse(b, 0, age < 2 ? 0x8a5a32 : age < 3 ? 0x6b4a2e : 0x4a3020, .95); b.box(0, .23, 0, .21, .08, .42, W, T); rider(b, .47, -.03, { pants: age < 3 ? 0x6a5136 : 0x2f3a55, coat: age > 2 ? 0x2f3a55 : undefined });
    if (age < 3) { b.cone(0, .78, -.03, .09, .13, age < 2 ? leather : iron, { seg: 6 }); b.rod(.17, .55, .06, .012, .55, wood, { ...arm, rz: .25 }).rod(.14, .55, .06, .004, .5, 0xeeeeee, { ...arm, rz: .25 }); b.cyl(-.05, .38, -.2, .045, .24, leather, { rz: .35 }); }
    else { b.cyl(0, .75, -.03, .08, .1, 0x1c1c1c, { seg: 7 }).box(0, .82, -.03, .18, .025, .18, 0x1c1c1c).box(-.13, .46, -.02, .03, .2, .12, 0xd8c07a); b.rod(.13, .58, .22, .012, .48, dark, { ...arm, rx: 1.3 }); }
  } else {
    const c = age === 5 ? 0x6f7458 : age === 6 ? 0x5d6660 : 0x4c5560, k = age === 7 ? 1.08 : 1, U = { p: 8, pv: -.05 }, G = { p: 9, pv: -.05 };
    b.box(0, .14, 0, .44 * k, .18, .9 * k, c).box(0, .32, -.05, .38 * k, .12, .62 * k, c).box(0, .33, .3 * k, .3, .1, .02, 0x9fd0e0, { rx: -.5 }).box(0, .385, -.27, .3, .015, .2, W, T);
    for (const x of [-.24, .24]) for (const z of (age > 5 ? [-.3, 0, .3] : [-.28, .28])) wheel(b, x * k, .13, z * k, .13, 0x1e1e1e, .08);
    b.cyl(0, .38, -.05, .12, .09, c, { ...U, seg: 8 }).box(0, .47, -.08, .1, .03, .1, W, { ...U, ...T }).rod(0, .43, .24, .02, .52, dark, { ...G, rx: 1.57 }); if (age === 7) b.box(.1, .48, -.12, .06, .08, .06, 0x58d0e8, U);
  }
  return b.geo();
}
function aaGun(age) {
  const b = new B(), c = age === 5 ? 0x6c7258 : 0x5b6350, U = { p: 8, pv: 0 }, G = { p: 9, pv: 0 };
  if (age === 5) { for (const x of [-.24, .24]) wheel(b, x, .16, -.18, .16, 0x222222, .07); b.box(0, .1, 0, .5, .08, .9, c).box(-.45, .05, .05, .5, .04, .06, c).box(.45, .05, .05, .5, .04, .06, c).box(0, .18, 0, .4, .1, .4, c).cyl(0, .28, 0, .18, .12, c, { ...U, seg: 8 }).box(0, .38, -.06, .3, .22, .12, W, { ...U, ...T }); for (const x of [-.07, .07]) b.rod(x, .6, .2, .025, .78, dark, { ...G, rx: .75 }); }
  else { b.box(0, .15, 0, .46, .14, 1, c).box(0, .3, .34, .42, .26, .28, c).box(0, .4, .48, .36, .1, .02, 0x9fd0e0); for (const x of [-.23, .23]) for (const z of [-.33, 0, .33]) wheel(b, x, .12, z, .12, 0x1e1e1e, .08); b.cyl(0, .3, -.2, .15, .08, c, { ...U, seg: 8 }).box(0, .5, -.2, .38, .24, .46, age === 7 ? 0x39434a : 0x4d5445, { ...G, rx: -.55 }).box(0, .64, -.2, .36, .02, .2, W, { ...U, ...T }); for (const x of [-.1, .1]) for (const y of [.55, .64]) b.cyl(x, y, .02, .04, .02, 0x1a1a1a, { ...G, rx: 1.02 }); if (age === 7) b.ball(0, .75, -.05, .07, 0x58d0e8, G); }
  return b.geo();
}
function spyGeo(age) {
  const b = new B(), coat = age > 4 ? 0x2b2f36 : 0x3a2f28; body(b, 0, 0, { pants: 0x26272b, coat });
  b.box(0, .02, -.02, .23, .32, .16, coat).cyl(0, .52, 0, .13, .02, 0x1c1c1c, { seg: 9 }).cyl(0, .53, 0, .08, .08, 0x1c1c1c, { seg: 8 }).box(.06, .36, .075, .05, .05, .02, W, T).box(.13, .2, .03, .05, .15, .06, coat, arm); return b.geo();
}
function fishboat(age) {
  const b = new B();
  if (age < 5) { hull(b, 1.1, .42, .18, 0x8a5b30); b.rod(0, .62, -.05, .02, .95, wood).box(0, .56, .02, .42, .5, .02, 0xf1ead8).box(0, .66, .04, .4, .12, .02, W, T); b.rod(.24, .35, .36, .012, .75, wood, { rx: .9 }); b.box(.12, .2, -.3, .2, .06, .2, 0x6a7a50).ball(-.1, .24, -.25, .09, 0xc9b27a, { seg: 5 }); }
  else { hull(b, 1.3, .5, .24, 0x4f6f86); b.box(0, .26, -.25, .34, .22, .3, 0xe8e8e8).box(0, .49, -.25, .3, .03, .26, W, T).rod(0, .62, .22, .02, .8, dark).rod(.2, .62, .34, .015, .62, dark, { rz: .7 }).box(0, .24, .3, .3, .06, .3, 0xd84c2e); }
  return b.geo();
}
export const tierOf = a => a < 2 ? 0 : a === 2 ? 1 : a < 5 ? 2 : a === 5 ? 3 : 4;
export function unitGeo(type, age) {
  const t = tierOf(age); if (type === 'cav' && age > 4) { const b = new B(); tank(b, [1, 1.12, 1.18][age - 5], age - 2); return b.geo(); }
  switch (type) { case 'citizen': case 'inf': case 'arch': return human(type, t); case 'scout': case 'cav': return mounted(type, t); case 'siege': return siege(t, Math.max(1, age)); case 'supply': case 'caravan': return cart(type, t); case 'ship': return ship(age); case 'fighter': case 'bomber': return plane(type, age); case 'transport': return transport(age); case 'gunship': return gunship(age); case 'general': return general(t); case 'lcav': return lightcav(age); case 'aa': return aaGun(age); case 'spy': return spyGeo(age); case 'fishboat': return fishboat(age); case 'ucav': case 'ujet': case 'recon': case 'kamikaze': return drone(type, age); case 'ew': return jammer(); }
}
export const unitKey = (type, age) => type + (type === 'lcav' || type === 'aa' || type === 'fishboat' || type === 'spy' || type === 'ucav' || (type === 'cav' && age > 4) || type === 'siege' || type === 'ship' || type === 'fighter' || type === 'bomber' ? 'a' + age : type === 'transport' ? 't' + (age < 5 ? 0 : 1) : 't' + tierOf(age));

// ---------- buildings: three eras (0 ancient, 1 medieval, 2 industrial) ----------
const ERA = [{ wall: 0xe2c79a, wall2: 0xcfae7d, roof: 0xb5603a, trim: 0x8a5a32, stone: 0xcdbb98 }, { wall: 0xeee2c8, wall2: 0xb9b2a4, roof: 0x8f3f2c, trim: 0x5b3a22, stone: 0xa9a598 }, { wall: 0xb9674a, wall2: 0xc9ccc9, roof: 0x4c545c, trim: 0x33383d, stone: 0x9aa0a2 }];
export const eraOf = a => a < 2 ? 0 : a < 5 ? 1 : 2;
function house(b, x, z, w, d, h, e, ry = 0, tall) {
  const s = ERA[e]; b.at(x, 0, z, 1, ry, () => {
    if (e === 0) { b.box(0, -.5, 0, w, h + .5, d, s.wall).box(0, h, 0, w * 1.06, .07, d * 1.06, s.wall2).box(w * .2, h + .05, 0, w * .4, h * .4, d * .5, s.wall).box(0, 0, d / 2, w * .22, h * .55, .03, s.trim).box(-w * .3, h * .5, d / 2, .09, .1, .03, s.trim); }
    else if (e === 1) { b.box(0, -.5, 0, w, h + .5, d, s.wall).gable(0, h, 0, w * 1.15, h * .75, d * 1.12, s.roof).box(0, 0, d / 2, w * .22, h * .6, .03, s.trim).box(w * .28, h * .45, d / 2, .1, .12, .03, 0x3d4a55).box(-w * .28, h * .45, d / 2, .1, .12, .03, 0x3d4a55).box(0, h * .92, d / 2 + .01, w, .04, .03, s.trim).box(w * .25, h * 1.1, -d * .2, .1, h * .6, .1, s.wall2); }
    else { const H = tall ? h * 2.1 : h * 1.25; b.box(0, -.5, 0, w, H + .5, d, tall ? s.wall2 : s.wall).box(0, H, 0, w * 1.05, .06, d * 1.05, s.trim).box(w * .15, H + .05, -d * .1, w * .25, .14, d * .25, 0x7d858a); for (let y = .18; y < H - .15; y += .3) { b.box(0, y, d / 2, w * .78, .13, .02, 0xffe2a0).box(w / 2, y, 0, .02, .13, d * .78, 0x8fc6dc); } }
  });
}
function flag(b, x, y, z, h = .9) { b.rod(x, y + h / 2, z, .02, h, 0x4a3a2a).box(x + .19, y + h - .27, z, .36, .24, .02, W, { ...T, p: 7 }); }
function battlement(b, w, y, d, col, n = 4) { for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5; b.box(t * w, y, d / 2, w / n * .55, .13, .1, col).box(t * w, y, -d / 2, w / n * .55, .13, .1, col).box(w / 2, y, t * d, .1, .13, d / n * .55, col).box(-w / 2, y, t * d, .1, .13, d / n * .55, col); } }
function columns(b, w, d, y, h, col, nx = 5, nz = 4, r = .08) { for (let i = 0; i < nx; i++) for (const s of [-1, 1]) b.cyl((i / (nx - 1) - .5) * w, y, s * d / 2, r, h, col); for (let i = 1; i < nz - 1; i++) for (const s of [-1, 1]) b.cyl(s * w / 2, y, (i / (nz - 1) - .5) * d, r, h, col); }

function buildingModel(type, age) {
  const e = eraOf(age), s = ERA[e], b = new B(), pad = (w, d = w, col = s.stone, h = .1) => b.box(0, -.6, 0, w, .6 + h, d, col);
  switch (type) {
    case 'city': {
      pad(4.9, 4.9, 0xb7a27c, .06); const k = 1 + age * .05;
      if (e === 0) { b.box(0, 0, 0, 1.9, .35, 1.9, s.stone).box(0, .35, 0, 1.45, .75 * k, 1.45, s.wall).hip(0, .35 + .75 * k, 0, 1.75, .6, 1.75, s.roof); columns(b, 1.6, 1.6, .35, .75 * k, 0xf2e8d2, 4, 4, .07); }
      else if (e === 1) { b.box(0, 0, 0, 1.8, 1.3, 1.5, s.wall2).gable(0, 1.3, 0, 2, .75, 1.6, s.roof).box(.75, 0, .6, .6, 2.1, .6, s.wall2).hip(.75, 2.1, .6, .75, .85, .75, s.roof).box(0, .45, .76, .3, .4, .03, 0x3d4a55).box(-.55, .45, .76, .22, .4, .03, 0x3d4a55); }
      else { b.box(0, 0, 0, 1.7, 2.1, 1.5, 0xd4d2c6).box(0, 2.1, 0, 1.1, .8, .95, 0xd4d2c6).hip(0, 2.9, 0, 1.1, .5, .95, 0x5d8a78).rod(0, 3.6, 0, .02, .6, dark); for (let y = .3; y < 2; y += .4) b.box(0, y, .76, 1.4, .2, .02, 0xffe2a0).box(.86, y, 0, .02, .2, 1.2, 0x8fc6dc); }
      const H = [[-1.75, -1.7, .8, .7], [-.7, -1.95, .7, .6], [.5, -1.9, .75, .7], [1.75, -1.7, .75, .8], [-1.9, -.5, .65, .8], [1.9, -.45, .65, .75], [-1.85, .75, .7, .75], [1.9, .85, .7, .7], [-1.7, 1.85, .8, .65], [1.7, 1.9, .8, .65], [-.75, 1.9, .55, .5], [.8, 1.95, .55, .5]];
      [0, 8, 3, 9, 5, 6, 1, 11, 2, 7, 10, 4].map(i => H[i]).slice(0, 6 + age).forEach(([x, z, w, d], i) => house(b, x, z, w, d, .5 + (i % 3) * .12, e, (i % 2) * .12, i % 2 === 0 && age > 5)); flag(b, -.75, e === 2 ? 2.1 : e === 1 ? 1.3 : 1.2 * k, 0, 1.3); break;
    }
    case 'farm': { b.box(0, -.5, 0, 2.95, .54, 2.95, 0x7a5a34); for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) { const z = -1.2 + i * .48; if (i < 2 && j < 2) continue; b.box(-1.25 + j * .42, .04, z, .34, .2 + ((i * 7 + j * 3) % 4) * .03, .16, i % 2 ? 0xe0b83e : 0xc9a234); } house(b, -1, -1, .75, .7, .42, e); b.box(1.42, 0, 0, .04, .16, 2.8, wood).box(0, 0, 1.42, 2.8, .16, .04, wood); flag(b, -.55, 0, -1.25, .75); break; }
    case 'camp': house(b, -.4, -.4, .95, .95, .5, e); for (let i = 0; i < 3; i++) b.rod(.45, .12 + (i === 2 ? .17 : 0), .25 + (i % 2) * .24 + (i === 2 ? .12 : 0), .1, .95, 0x8a5a30, { rz: 1.57, seg: 7 }); b.cyl(-.5, 0, .55, .14, .16, 0x9c6b3c).box(-.5, .16, .55, .03, .2, .03, wood, { rz: .5 }); flag(b, .75, 0, -.75, .9); break;
    case 'mine': b.box(0, -.5, 0, 1.8, .56, 1.8, 0x6f675c).box(-.35, 0, -.3, .9, .62, .8, 0x544b41).box(-.35, 0, .11, .45, .45, .04, 0x17130f).box(-.6, 0, .13, .07, .55, .07, wood).box(-.1, 0, .13, .07, .55, .07, wood).box(-.35, .5, .13, .65, .07, .07, wood); if (e === 2) b.rod(.45, .6, -.4, .03, 1.3, dark, { rz: .2 }).rod(.8, .6, -.4, .03, 1.3, dark, { rz: -.2 }).cyl(.62, 1.1, -.4, .2, .05, dark, { rx: 1.57 }); b.box(.45, .1, .45, .38, .2, .5, 0x4a3524).ball(.45, .32, .45, .17, 0x8d97a0, { ico: 0 }); flag(b, .78, 0, -.75, .9); break;
    case 'library': pad(3.8, 3.8, s.stone, .16); if (e === 2) { b.box(0, .16, 0, 3, 1.2, 2.2, 0xd9d5c8).box(0, 1.36, 0, 3.15, .1, 2.35, s.trim).cyl(0, 1.4, 0, .8, .35, 0xd9d5c8, { seg: 12 }).ball(0, 1.75, 0, .8, 0x5d8a78, { half: 1, seg: 12 }); for (let i = -3; i < 4; i++) b.box(i * .4, .4, 1.11, .2, .65, .02, 0x8fc6dc); } else { b.box(0, .16, -.1, 2.7, 1, 1.9, s.wall).gable(0, 1.24, 0, 2.6, .6, 3.2, e ? s.roof : 0xb5603a, { ry: 1.57 }).box(0, 1.14, 0, 3.2, .1, 2.6, 0xf2e8d2); } columns(b, 3, 2.5, .16, 1, 0xf4ecd8, 7, 2, .08); b.box(0, -.1, 1.65, 1.4, .18, .5, 0xe4d9c0).box(0, .16, 1, .45, .75, .05, s.trim); flag(b, 1.6, .1, 1.6, 1.2); break;
    case 'market': pad(2.9, 2.9, 0xc4ab7e, .05); [[-.85, -.8, 0], [.8, -.85, 1], [-.8, .75, 1], [.85, .8, 0]].forEach(([x, z, t]) => { for (const i of [-.4, .4]) for (const j of [-.35, .35]) b.rod(x + i, .35, z + j, .025, .7, wood); b.hip(x, .68, z, 1.05, .28, .95, t ? W : 0xf4ead2, t ? T : {}); b.box(x, .05, z, .75, .25, .5, 0x9c6b3c).ball(x - .2, .34, z, .1, 0xd84c2e, { seg: 5 }).ball(x, .34, z + .05, .1, 0xe5a52a, { seg: 5 }).ball(x + .2, .34, z, .1, 0x6fa23a, { seg: 5 }); }); if (e) house(b, 0, 0, .8, .8, .85, e); else b.cyl(0, 0, 0, .3, .3, s.stone).cyl(0, .28, 0, .22, .03, 0x4aa3c4); break;
    case 'barracks': pad(2.9, 2.9, 0xa68e66, .05); b.box(0, 0, -.8, 2.6, .8, 1, s.wall); if (e < 2) b.gable(0, .8, -.8, 1.15, .5, 2.75, s.roof, { ry: 1.57 }); else b.box(0, .8, -.8, 2.7, .08, 1.1, s.roof).box(.7, .88, -.8, .6, .25, .6, s.wall2); b.box(-1.15, 0, .5, .3, .55, 1.6, s.wall2).box(1.15, 0, .5, .3, .55, 1.6, s.wall2).box(0, 0, -.29, .4, .55, .03, s.trim); for (let i = 0; i < 3; i++) b.rod(-.4 + i * .4, .3, .6, .02, .6, wood).box(-.4 + i * .4, .3, .62, .26, .26, .04, W, T); flag(b, 1.15, .55, 1.2, 1.1); flag(b, -1.15, .55, 1.2, 1.1); break;
    case 'stable': pad(2.9, 2.9, 0x9d8055, .05); if (e === 2) { b.box(0, 0, -.5, 2.6, 1, 1.6, 0x8f979b); b.cyl(0, .38, -.5, .82, 2.62, 0x6f7a80, { rz: 1.57, seg: 12 }).box(0, 0, .31, 1.4, .85, .04, 0x3a4045).box(0, .9, .33, 1.5, .1, .04, W, T); b.at(.75, .02, .95, .8, 1.2, () => tank(b, 1, 3)); } else { b.box(0, 0, -.7, 2.6, .7, 1.1, wood).gable(0, .7, -.7, 1.35, .55, 2.8, e ? s.roof : 0xc9a55a, { ry: 1.57 }); for (let i = -1; i < 2; i++) b.box(i * .8, 0, -.14, .5, .5, .03, 0x2e2015); for (const z of [.3, 1.3]) b.box(0, .25, z, 2.6, .05, .04, wood); for (let i = 0; i < 5; i++) b.box(-1.3 + i * .65, 0, 1.3, .06, .35, .06, wood); b.at(.5, .02, .8, .9, 1.9, () => horse(b, 0, 0x8d5a30)); } flag(b, -1.2, 0, .5, 1.3); break;
    case 'tower': pad(1.9, 1.9, s.stone, .08); if (e === 0) { b.box(0, 0, 0, 1.05, 1.7, 1.05, s.wall2).box(0, 1.7, 0, 1.35, .12, 1.35, wood); battlement(b, 1.3, 1.82, 1.3, wood, 3); b.hip(0, 2.3, 0, 1.4, .4, 1.4, s.roof); for (const x of [-.55, .55]) for (const z of [-.55, .55]) b.rod(x, 2.05, z, .03, .5, wood); } else if (e === 1) { b.cyl(0, 0, 0, .72, 2.1, s.wall2, { seg: 10, r2: .62 }).cyl(0, 2.1, 0, .8, .22, s.wall2, { seg: 10 }).cone(0, 2.45, 0, .82, .9, s.roof, { seg: 10 }).cyl(0, 2.3, 0, .55, .2, s.trim, { seg: 10 }); } else { b.cyl(0, 0, 0, .95, .85, 0x8d948f, { seg: 8, r2: .75 }).cyl(0, .85, 0, .8, .12, 0x79807b, { seg: 8 }).box(0, .5, .2, 1.3, .14, 1, 0x1c1f1e).cyl(0, .95, 0, .4, .25, 0x5e655f).rod(.1, 1.08, .45, .05, .9, dark, { rx: 1.45 }).rod(-.1, 1.08, .45, .05, .9, dark, { rx: 1.45 }); } flag(b, 0, e === 2 ? 1.2 : e ? 3.2 : 2.6, 0, .8); break;
    case 'fort': pad(3.95, 3.95, s.stone, .1); { const c = e === 2 ? 0x8d948f : s.wall2; for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) { b.cyl(x, 0, z, .55, 1.7, c, { seg: 8, r2: .48 }); if (e < 2) b.cone(x, 1.7, z, .6, .7, W, { ...T, seg: 8 }); else b.cyl(x, 1.7, z, .55, .12, 0x6a716c, { seg: 8 }).rod(x, 1.95, z + .3, .05, .8, dark, { rx: 1.4 }); } b.box(0, 0, 1.5, 2.6, 1.05, .35, c).box(0, 0, -1.5, 2.6, 1.05, .35, c).box(1.5, 0, 0, .35, 1.05, 2.6, c).box(-1.5, 0, 0, .35, 1.05, 2.6, c).box(0, 0, 1.69, .6, .75, .04, s.trim); for (let i = -2; i < 3; i++) b.box(i * .5, 1.05, 1.5, .26, .15, .36, c).box(i * .5, 1.05, -1.5, .26, .15, .36, c).box(1.5, 1.05, i * .5, .36, .15, .26, c).box(-1.5, 1.05, i * .5, .36, .15, .26, c); b.box(0, 0, 0, 1.4, 2.1, 1.4, c); battlement(b, 1.4, 2.1, 1.4, c, 4); flag(b, 0, 2.1, 0, 1.3); } break;
    case 'dock': b.box(0, .12, 0, 1.1, .1, 2.9, 0x8a6238).box(0, .12, 0, 2.9, .1, 1.1, 0x8a6238); for (const x of [-1.35, -.45, .45, 1.35]) for (const z of [-1.35, -.45, .45, 1.35]) if (Math.abs(x) < 1 || Math.abs(z) < 1) b.rod(x, -.4, z, .06, 1.3, 0x5a3d22); house(b, 0, 0, 1.05, .95, .6, e); b.rod(.95, .75, .3, .035, 1.2, wood).rod(1.05, 1.3, .55, .03, .8, wood, { rx: 1.1 }).box(.95, .2, -.25, .3, .25, .3, 0xb5793f).cyl(-1, .2, .2, .13, .26, 0x9c6b3c); b.at(-1, .02, -1, .55, .6, () => hull(b, 1.4, .5, .25, 0x7a4a24)); flag(b, 0, .85, -.4, 1.2); break;
    case 'temple': pad(2.9, 2.9, s.stone, .1); if (e === 0) { b.box(0, .1, 0, 2.6, .16, 2.6, 0xe9dfc8).box(0, .26, 0, 2.2, .16, 2.4, 0xe9dfc8).box(0, .42, -.05, 1.2, .95, 1.6, 0xe6d6b4); columns(b, 1.7, 2.05, .42, .95, 0xf7f0de, 4, 5, .08); b.box(0, 1.37, 0, 2, .12, 2.35, 0xf2e8d2).gable(0, 1.49, 0, 2, .45, 2.35, s.roof).box(0, .42, .77, .35, .6, .03, bronze); } else { b.box(0, .1, -.1, 1.2, 1.35, 2.3, s.wall2).gable(0, 1.45, -.1, 1.35, .75, 2.4, 0x5b6b78).box(0, .1, -.35, 2.3, 1, .75, s.wall2).gable(0, 1.1, -.35, .9, .5, 2.4, 0x5b6b78, { ry: 1.57 }).box(0, .1, 1.05, .75, 2.3, .6, s.wall2).hip(0, 2.4, 1.05, .8, 1.1, .7, 0x5b6b78).cyl(0, 1.5, 1.33, .2, .04, 0xe3b04b, { rx: 1.57, seg: 10 }); } flag(b, 1.25, .1, 1.25, 1.2); break;
    case 'university': pad(3.9, 3.9, 0x8fae5e, .06); if (e < 2) { b.box(-1.3, 0, 0, .9, .9, 3.2, s.wall).gable(-1.3, .9, 0, 1.05, .5, 3.3, s.roof).box(1.3, 0, 0, .9, .9, 3.2, s.wall).gable(1.3, .9, 0, 1.05, .5, 3.3, s.roof).box(0, 0, -1.2, 1.9, 1.1, .85, s.wall2).gable(0, 1.1, -1.2, 1, .55, 1.9, s.roof, { ry: 1.57 }).cyl(0, 1.1, -1.2, .35, 1.1, s.wall2).ball(0, 2.2, -1.2, .38, W, { ...T, half: 1 }); } else { b.box(0, 0, -.9, 3.3, 1.3, 1.2, 0xb9674a).box(0, 1.3, -.9, 3.4, .1, 1.3, s.trim).box(0, 0, -.6, .9, 2.2, 1, 0xd9d5c8).ball(0, 2.2, -.6, .5, 0x5d8a78, { half: 1, seg: 10 }).box(-1.2, 0, .8, .9, 1, 1.4, 0x8fc6dc).box(1.2, 0, .8, .9, 1, 1.4, 0xb9674a); for (let i = -3; i < 4; i++) if (i) b.box(i * .45, .35, -.29, .22, .6, .02, 0xffe2a0); } b.cyl(0, 0, .8, .35, .16, s.stone).cyl(0, .15, .8, .26, .03, 0x4aa3c4); flag(b, 1.7, 0, 1.75, 1.1); break;
    case 'guild': pad(2.9, 2.9, s.stone, .06); b.box(-.3, 0, -.2, 1.9, 1.05, 1.7, s.wall); if (e === 2) { for (let i = 0; i < 3; i++) b.gable(-.95 + i * .65, 1.05, -.2, .65, .4, 1.75, s.roof); } else b.gable(-.3, 1.05, -.2, 1.95, .7, 1.95, s.roof, { ry: 1.57 }); b.cyl(1.05, 0, -.7, .24, e === 2 ? 2.6 : 1.8, e === 2 ? 0x9c5138 : s.wall2, { r2: .17 }).box(.95, .05, .5, .45, .3, .3, dark).box(.95, .35, .5, .55, .08, .18, iron).box(-.3, .1, .66, .5, .6, .03, s.trim); flag(b, -1.2, 0, 1.1, 1.3); break;
    case 'siegeworks': pad(3.9, 3.9, 0x9d8a68, .05); if (e === 2) { b.box(-.4, 0, -.7, 2.7, 1.2, 2, 0xb9674a); for (let i = 0; i < 4; i++) b.gable(-1.4 + i * .67, 1.2, -.7, .67, .42, 2, s.roof); b.cyl(1.4, 0, -1.2, .22, 2.6, 0x9c5138, { r2: .16 }).cyl(1.4, 0, -.5, .22, 2.6, 0x9c5138, { r2: .16 }).box(-.4, .1, .31, 1.2, .8, .04, 0x3a4045); } else { for (const x of [-1.5, 0, 1.5]) for (const z of [-1.6, .1]) b.box(x - .1, 0, z, .14, 1.1, .14, wood); b.gable(-.1, 1.1, -.75, 2.1, .75, 3.4, s.roof, { ry: 1.57 }).box(-1.1, 0, -.9, .8, .7, 1, s.wall); } b.at(.7, .05, 1, .9, 2.2, () => { b.box(0, .12, 0, .4, .08, .8, wood); wheel(b, -.25, .14, 0, .14); wheel(b, .25, .14, 0, .14); }); b.rod(-1.2, .12, 1.2, .1, 1.1, 0x8a5a30, { rz: 1.57 }).rod(-1.2, .12, 1.45, .1, 1.1, 0x8a5a30, { rz: 1.57 }); flag(b, 1.7, 0, 1.7, 1.2); break;
    case 'granary': pad(2.9, 2.9, s.stone, .05);
      if (e === 2) { for (const x of [-.75, .05, .85]) b.cyl(x, 0, -.55, .38, 2, 0xc9ccc9, { seg: 10 }).cone(x, 2, -.55, .4, .3, 0x8f979b, { seg: 10 }); b.box(-.1, 0, .65, 2.3, .9, .9, 0xb9674a).box(-.1, .9, .65, 2.4, .06, 1, s.trim); for (let i = -2; i < 3; i++) b.box(i * .42 - .1, .35, 1.11, .22, .3, .02, 0x8fc6dc); }
      else { const r = e ? s.roof : 0xc9a55a; b.cyl(-.65, 0, -.45, .62, 1.15, s.wall, { seg: 10 }).cone(-.65, 1.15, -.45, .72, .7, r, { seg: 10 }).box(-.65, .1, .17, .25, .45, .02, s.trim); b.box(.6, 0, .35, 1.2, .75, 1.4, s.wall2).gable(.6, .75, .35, 1.3, .5, 1.5, r); for (let i = 0; i < 4; i++) b.box(-.75 + i * .3, 0, 1.05, .22, .16, .22, 0xd9b25a).ball(-.75 + i * .3, .2, 1.05, .1, 0xe8c86a, { seg: 5 }); }
      flag(b, 1.15, 0, -1.1, .9); break;
    case 'lumberyard': pad(2.9, 2.9, 0x8a6a42, .04); b.box(-.55, 0, -.6, 1.5, .8, 1.1, e === 2 ? 0x8f979b : wood).gable(-.55, .8, -.6, 1.6, .45, 1.2, e ? s.roof : 0x9c6b3c);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) b.rod(.55, .12 + j * .19, .45 + (i - (3 - j) / 2) * .22, .1, 1.3, i % 2 ? 0x8a5a30 : 0x9c6b3c, { rz: 1.57, seg: 7 });
      b.box(-.55, 0, .55, 1, .3, .45, 0xb5793f).cyl(-.55, .3, .55, .22, .03, 0xc9ccc9, { rx: 1.57, seg: 12 }); if (e === 2) b.cyl(-1.05, 0, -1, .14, 1.9, 0x9c5138, { r2: .1 }); flag(b, 1.15, 0, -1.15, .9); break;
    case 'smelter': pad(2.9, 2.9, 0x6f675c, .05); b.box(-.4, 0, -.3, 1.6, .9, 1.4, e === 2 ? 0x8f979b : s.wall2); if (e < 2) b.gable(-.4, .9, -.3, 1.7, .5, 1.5, s.roof); else b.box(-.4, .9, -.3, 1.7, .08, 1.5, s.trim);
      b.cyl(.8, 0, -.65, .32, e === 2 ? 2.5 : 1.75, e === 2 ? 0x9c5138 : 0x7a4a34, { r2: .24 }).cyl(.8, 0, .45, .5, .7, 0x3a3d42, { seg: 10, r2: .42 }).cyl(.8, .7, .45, .36, .05, 0xff8a3c, { seg: 10 }); b.box(-.4, .05, .41, .55, .5, .03, 0xff9a3c).box(-.4, .6, .41, .7, .06, .04, s.trim); for (let i = 0; i < 3; i++) b.box(-1.05 + i * .28, 0, .95, .22, .12, .35, 0x8d97a0); flag(b, -1.2, 0, -1.15, .9); break;
    case 'palace': pad(3.9, 3.9, s.stone, .14);
      if (e === 0) { b.box(0, .14, 0, 3.2, .18, 2.9, 0xe9dfc8).box(0, .32, -.25, 2.5, 1.15, 1.7, s.wall); columns(b, 2.8, 2.3, .32, 1.15, 0xf7f0de, 7, 5, .085); b.box(0, 1.47, -.1, 3, .12, 2.5, 0xf2e8d2).hip(0, 1.59, -.1, 2.8, .6, 2.3, s.roof); b.box(0, .14, 1.55, 1.3, .14, .5, 0xe4d9c0).box(0, .32, .61, .4, .8, .04, bronze); for (const x of [-1.25, 1.25]) b.cyl(x, .32, 1.35, .06, .9, 0xf2e8d2).ball(x, 1.3, 1.35, .12, 0xe3b04b, { seg: 6 }); }
      else if (e === 1) { b.box(0, 0, -.45, 3, 1.35, 1.6, s.wall2).gable(0, 1.35, -.45, 1.75, .75, 3.1, s.roof, { ry: 1.57 }); for (const x of [-1.45, 1.45]) b.cyl(x, 0, -.45, .45, 2.1, s.wall2, { seg: 10 }).cone(x, 2.1, -.45, .52, .9, s.roof, { seg: 10 }); b.box(0, 0, .65, 1.1, 2.4, .9, s.wall2).hip(0, 2.4, .65, 1.25, .8, 1.05, s.roof).box(0, 0, 1.11, .5, .8, .03, s.trim); for (let i = -2; i < 3; i++) b.box(i * .52, .7, .36, .16, .32, .03, 0x3d4a55); battlement(b, 1.1, 2.4, .9, s.wall2, 3); }
      else { b.box(0, .14, -.25, 3.3, 1.35, 1.9, 0xe6e2d6).box(0, 1.49, -.25, 3.4, .1, 2, s.trim); columns(b, 1.7, .3, .14, 1.35, 0xf4f1e8, 6, 2, .09); b.box(0, 1.49, .78, 1.9, .3, .4, 0xe6e2d6).gable(0, 1.79, .78, 1.9, .35, .42, 0xe6e2d6); b.cyl(0, 1.59, -.25, .72, .45, 0xe6e2d6, { seg: 14 }).ball(0, 2.04, -.25, .72, 0x5d8a78, { half: 1, seg: 14 }).rod(0, 2.95, -.25, .02, .5, 0xe3b04b); for (let i = -3; i < 4; i++) if (i) b.box(i * .44, .55, .71, .2, .5, .02, 0x8fc6dc); }
      flag(b, 1.5, e === 1 ? 1.35 : 1.6, -1.1, 1.3); break;
    case 'oilwell': pad(1.8, 1.8, 0x4a4640, .06); for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod(x * .3, 1, z * .3, .035, 2.05, dark, { rz: x * .17, rx: -z * .17 }); for (const y of [.5, 1, 1.5]) b.box(0, y, 0, .95 - y * .35, .04, .95 - y * .35, dark); b.box(0, 1.95, 0, .3, .2, .3, W, T).box(.55, .06, .6, .5, .4, .4, 0x7d5a3a).cyl(-.6, .06, .55, .22, .5, 0x8f979b); break;
    case 'airbase': pad(4.9, 4.9, 0x70757a, .05); b.box(1, .05, 0, 1.1, .02, 4.7, 0x3d4247); for (let i = -4; i < 5; i++) b.box(1, .07, i * .5, .08, .01, .25, 0xf4f4f4); for (const z of [-1.4, .5]) b.cyl(-1.25, 0, z, .85, 1.6, 0x8a949c, { rz: 1.57, seg: 12 }).box(-1.25, .05, z, 1.5, .02, 1.5, dark); b.box(-1.2, 0, 1.9, .7, 1.3, .7, 0xd9d5c8).box(-1.2, 1.3, 1.9, .95, .4, .95, 0x8fc6dc).box(-1.2, 1.7, 1.9, 1, .08, 1, W, T).rod(-1.2, 2.1, 1.9, .02, .8, dark); break;
    case 'radar': pad(2.9, 2.9, 0x7c8288, .08); b.box(-.75, .08, -.8, 1.1, .7, .9, 0xd9d5c8).box(-.75, .78, -.8, 1.2, .07, 1, 0x4c545c).box(-.75, .35, -.34, .7, .2, .02, 0x8fc6dc).cyl(0, .08, 0, .5, 1.3, 0xc9ccc9, { r2: .34, seg: 10 }).cyl(0, 1.38, 0, .42, .1, dark, { seg: 10 }); { const R = { p: 11, pv: 0 }; b.box(0, 1.48, 0, .2, .3, .2, dark, R).box(0, 1.62, .16, 1.9, .8, .08, 0x8a949c, { ...R, rx: -.2 }).box(0, 1.7, .22, 1.7, .1, .04, W, { ...T, ...R }).box(0, 2.1, .14, 1.7, .1, .04, W, { ...T, ...R }).box(0, 1.65, -.3, .3, .3, .4, 0x5a6066, R); } b.ball(.95, .08, .9, .36, 0xf0f0f0, { half: 1, seg: 10 }).rod(-1.1, 1.3, .9, .02, 2.4, dark); flag(b, 1.15, .08, -1.1, 1); break;
    case 'silo': pad(2.9, 2.9, 0x7c8288, .12); b.cyl(0, .1, 0, 1, .2, 0x4a4f54, { seg: 12 }).cyl(0, .28, 0, .75, .04, 0x1a1a1a, { seg: 12 }).cyl(0, 0, 0, .28, 1.1, 0xe8e8e8, { seg: 10 }).cone(0, 1.1, 0, .28, .5, W, { ...T, seg: 10 }); for (let i = 0; i < 4; i++) b.box(Math.cos(i * 1.571) * 1.2, .1, Math.sin(i * 1.571) * 1.2, .25, .5, .25, 0xf0b51f); b.box(1, .1, -1, .6, .5, .6, 0xc9ccc9); break;
    case 'pyramids': pad(4.9, 4.9, 0xdcc48c, .04); b.hip(-.5, 0, -.5, 3.6, 2.7, 3.6, 0xe6c983).hip(1.45, 0, 1.3, 1.7, 1.25, 1.7, 0xdcbd76).hip(-1.4, 0, 1.75, 1.2, .9, 1.2, 0xd6b66e).hip(-.5, 2.35, -.5, .5, .38, .5, 0xffe9a8); b.box(.3, 0, 1.9, .3, .25, .7, 0xcfae68).box(.3, .15, 2.25, .22, .3, .2, 0xcfae68); break;
    case 'colosseum': pad(4.9, 4.9, 0xcdbb98, .05); for (let r = 0; r < 3; r++) for (let i = 0; i < 20; i++) { if (r === 2 && i > 5 && i < 11) continue; const a = i / 20 * 6.283, R = 2.1 - r * .04; b.box(Math.cos(a) * R, r * .6, Math.sin(a) * R, .2, .6, .26, 0xe4d3ad, { ry: -a }).box(Math.cos(a + .157) * R, r * .6 + .45, Math.sin(a + .157) * R, .22, .15, .5, 0xd8c39a, { ry: -a - .157 }); } b.cyl(0, 0, 0, 1.9, .9, 0xc9b48a, { seg: 20, r2: 1.9 }).cyl(0, .9, 0, 1.25, .02, 0xe5cf94, { seg: 20 }); flag(b, 2.1, 1.8, 0, .7); flag(b, -2.1, 1.2, 0, .7); break;
    case 'sophia': pad(4.9, 4.9, 0xbcb2a0, .08); b.box(0, 0, 0, 3, 1.2, 3, 0xd79a7c).box(0, 1.2, 0, 2.1, .5, 2.1, 0xd79a7c).cyl(0, 1.7, 0, .98, .28, 0xe2b79c, { seg: 16 }).ball(0, 1.95, 0, 1, 0x8b9aa5, { half: 1, seg: 16, sy: .85 }).rod(0, 2.95, 0, .03, .4, 0xe3b04b); for (const z of [-1.15, 1.15]) b.ball(0, 1.2, z, .75, 0x8b9aa5, { half: 1, seg: 12 }); for (const x of [-1.25, 1.25]) for (const z of [-1.25, 1.25]) b.ball(x, 1.2, z, .32, 0x8b9aa5, { half: 1 }); for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) b.cyl(x, 0, z, .17, 2.9, 0xf0e8d8, { r2: .13 }).cyl(x, 2.1, z, .22, .08, 0xe0d5c0).cone(x, 2.9, z, .17, .6, 0x6d7d88); break;
    case 'taj': pad(4.9, 4.9, 0xb8553c, .1); b.box(0, .1, 0, 4.2, .25, 4.2, 0xf6f3ec).box(0, .35, 0, 2.3, 1.25, 2.3, 0xfbf9f4).cyl(0, 1.6, 0, .6, .3, 0xfbf9f4, { seg: 14 }).ball(0, 2.25, 0, .75, 0xfbf9f4, { seg: 14, sy: 1.15 }).cone(0, 3, 0, .14, .55, 0xe3b04b); for (const x of [-.8, .8]) for (const z of [-.8, .8]) b.cyl(x, 1.6, z, .2, .25, 0xfbf9f4).ball(x, 1.95, z, .25, 0xfbf9f4, { seg: 8 }); for (const x of [-1.9, 1.9]) for (const z of [-1.9, 1.9]) b.cyl(x, .35, z, .15, 2.3, 0xfbf9f4, { r2: .1 }).ball(x, 2.72, z, .16, 0xfbf9f4); b.box(0, .35, 1.16, .7, .95, .04, 0xcfd6dc).box(1.16, .35, 0, .04, .95, .7, 0xcfd6dc).box(0, .12, 2.3, .5, .02, .3, 0x4aa3c4); break;
    case 'eiffel': pad(4.9, 4.9, 0x8fae5e, .05); { const c = 0x8a6a4c; for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(x * 1.35, 0, z * 1.35, .6, .2, .6, 0xbdb5a5).rod(x * 1.05, .85, z * 1.05, .17, 1.7, c, { rz: x * .38, rx: -z * .38, seg: 4, r2: .13 }).rod(x * .52, 2.15, z * .52, .12, 1.4, c, { rz: x * .24, rx: -z * .24, seg: 4, r2: .08 }); } b.box(0, 1.5, 0, 1.75, .16, 1.75, c).box(0, 2.75, 0, .9, .13, .9, c).hip(0, 2.85, 0, .62, 2.6, .62, c, { top: .1 }).box(0, 5.35, 0, .3, .15, .3, c).rod(0, 5.8, 0, .02, .7, c); } break;
    case 'space': pad(4.9, 4.9, 0x8d9398, .08); b.cyl(-.5, .1, 0, .42, 3.4, 0xf4f4f4, { seg: 12 }).cone(-.5, 3.5, 0, .42, .9, W, { ...T, seg: 12 }).cyl(-1.02, .1, 0, .18, 2.1, 0xe7e7e7).cone(-1.02, 2.2, 0, .18, .4, 0xd84c2e).cyl(.02, .1, 0, .18, 2.1, 0xe7e7e7).cone(.02, 2.2, 0, .18, .4, 0xd84c2e).box(-.5, 1.6, .42, .3, .5, .02, 0x33383d); for (let y = .1; y < 3.9; y += .55) b.box(.85, y, 0, .5, .06, .5, 0xc0392b); for (const x of [.62, 1.08]) for (const z of [-.23, .23]) b.rod(x, 2, z, .03, 3.9, 0xc0392b); b.box(.35, 2.9, 0, .7, .06, .12, 0xc0392b).box(1.6, .08, 1.6, 1.2, .7, 1, 0xd9d5c8).box(1.6, .3, 2.11, 1, .25, .02, 0x8fc6dc).rod(-1.7, .6, 1.6, .05, 1, dark).ball(-1.7, 1.2, 1.6, .5, 0xe8e8e8, { half: 1, rx: .9 }); break;
  }
  return b.geo();
}
const ONE = { farm: 1, pyramids: 1, colosseum: 1, sophia: 1, taj: 1, eiffel: 1, space: 1, airbase: 1, silo: 1, oilwell: 1, radar: 1 };
export const bldKey = (type, age) => type + (type === 'city' ? 'a' + age : ONE[type] ? '' : 'e' + eraOf(age));
export const bldGeo = (type, age) => buildingModel(type, age);

export function treeGeo(kind) {
  const b = new B();
  if (kind === 0) b.cyl(0, -.2, 0, .07, .6, 0x5d4027, { seg: 5 }).ball(0, .75, 0, .42, 0x5e8f3a, { ico: 0, sy: 1.15 }).ball(.16, 1.08, .06, .27, 0x74a546, { ico: 0 });
  else if (kind === 1) b.cyl(0, -.2, 0, .06, .5, 0x4f3622, { seg: 5 }).cone(0, .22, 0, .42, .65, 0x2f6b45, { seg: 6 }).cone(0, .6, 0, .33, .58, 0x38784e, { seg: 6 }).cone(0, .98, 0, .22, .5, 0x438759, { seg: 6 });
  else { b.cyl(0, -.2, 0, .06, 1.1, 0x8a6a42, { seg: 5, r2: .045, rz: .1 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.box(Math.cos(a) * .27 - .06, .84, Math.sin(a) * .27, .55, .03, .15, i % 2 ? 0x5e9440 : 0x4c8236, { ry: -a, rz: -.4 }); } }
  return b.geo();
}
export function propGeo(kind) {
  const b = new B();
  if (kind === 'ruin') { b.box(0, -.3, 0, 1.6, .4, 1.6, 0xb8ab90).cyl(-.5, .1, -.5, .14, 1.1, 0xd9ceb4).cyl(.5, .1, -.5, .14, .6, 0xd9ceb4).cyl(-.5, .1, .5, .14, .4, 0xd9ceb4).rod(.35, .22, .4, .14, .9, 0xd9ceb4, { rx: 1.57, ry: .6 }).box(0, .1, 0, .42, .28, .3, 0x8a5a2c).box(0, .36, 0, .44, .1, .32, 0xe3b04b); }
  else if (kind === 'rare') { b.ball(0, .2, 0, .42, W, { ...T, ico: 0 }).ball(.42, .12, .2, .24, W, { ...T, ico: 0 }).ball(-.36, .12, .3, .28, W, { ...T, ico: 0 }).ball(.1, .1, -.42, .22, W, { ...T, ico: 0 }); }
  else if (kind === 'oil') b.cyl(0, -.06, 0, .85, .08, 0x15120f, { seg: 11, r2: .7 }).cyl(.6, -.06, .5, .35, .07, 0x1d1813, { seg: 9 }).ball(-.4, .02, .3, .13, 0x2b2520, { half: 1 }).ball(.2, .02, -.2, .1, 0x2b2520, { half: 1 });
  else if (kind === 'missile') b.rod(0, 0, 0, .16, 1.4, 0xf0f0f0, { rx: 1.57, seg: 9 }).cone(0, -.2, .9, .16, .4, W, { ...T, rx: 1.57, seg: 9 }).box(0, 0, -.6, .55, .03, .25, dark).box(0, -.26, -.6, .03, .55, .25, dark);
  else if (kind === 'srbm') b.rod(0, 0, 0, .13, .9, 0xc9cdb8, { rx: 1.57, seg: 9 }).cone(0, -.17, .62, .13, .34, W, { ...T, rx: 1.57, seg: 9 }).box(0, 0, -.38, .42, .03, .16, dark).box(0, -.21, -.38, .03, .42, .16, dark);
  else if (kind === 'cruise') b.rod(0, 0, 0, .1, 1.2, 0xaab4ba, { rx: 1.57, seg: 9 }).ball(0, 0, .6, .1, W, { ...T, seg: 8, sz: 1.5 }).box(0, .02, .05, 1.15, .025, .18, 0xaab4ba).box(0, 0, -.52, .4, .025, .13, dark).box(0, 0, -.52, .025, .28, .13, dark).box(0, -.16, -.2, .12, .09, .3, dark);
  else if (kind === 'mrbm') b.rod(0, 0, -.2, .17, 1, 0xe4e4dc, { rx: 1.57, seg: 9 }).rod(0, 0, .5, .13, .5, W, { ...T, rx: 1.57, seg: 9 }).cone(0, -.2, .95, .13, .4, dark, { rx: 1.57, seg: 9 }).box(0, 0, -.62, .55, .03, .2, dark).box(0, -.27, -.62, .03, .55, .2, dark);
  else if (kind === 'hyper') b.rod(0, 0, -.25, .13, .9, 0x3a4148, { rx: 1.57, seg: 9 }).cone(0, -.45, .65, .13, .9, W, { ...T, rx: 1.57, seg: 4 }).box(0, 0, .2, .46, .025, .5, 0x3a4148).box(0, 0, -.62, .5, .03, .2, 0x3a4148).box(0, -.2, -.62, .03, .4, .2, 0x3a4148);
  else if (kind === 'arrow') b.rod(0, 0, 0, .015, .5, 0xe8d9b8, { rx: 1.57 }).cone(0, -.03, .27, .03, .08, iron, { rx: 1.57, seg: 4 });
  else if (kind === 'ball') b.ball(0, 0, 0, .1, 0x2b2b2b, { seg: 6 });
  else if (kind === 'shell') b.rod(0, 0, 0, .045, .7, 0xffd070, { rx: 1.57, seg: 5 });
  else if (kind === 'rocket') b.rod(0, 0, 0, .04, .4, 0xd8d8d0, { rx: 1.57, seg: 6 }).cone(0, -.05, .24, .04, .1, 0xc0392b, { rx: 1.57, seg: 6 });
  else if (kind === 'track') b.box(-.28, 0, 0, .14, .004, .6, 0x241c12).box(.28, 0, 0, .14, .004, .6, 0x241c12);
  else if (kind === 'tracer') b.rod(0, 0, 0, .02, .55, 0xffe9a0, { rx: 1.57, seg: 4 });
  else if (kind === 'fish') { for (const [x, z, r] of [[0, 0, .2], [.45, .3, .16], [-.4, .35, .17], [.15, -.45, .15], [-.3, -.3, .14]]) b.ball(x, .02, z, r, 0xbfe3e8, { seg: 6, sy: .12, sz: 1.8, ry: x * 3 }).ball(x, .05, z + r * .9, r * .45, 0x9fc9d0, { seg: 4, sy: .3 }); b.cyl(0, -.02, 0, .9, .015, 0xdff3f4, { seg: 16, r2: .95 }); }
  else if (kind === 'hill') { b.cyl(0, -.1, 0, 2.2, .25, 0xb7ab92, { seg: 16, r2: 2.5 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; b.box(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9, .35, .5 + (i % 3) * .2, .3, 0xd9ceb4, { ry: -a }); } b.rod(0, 1.6, 0, .06, 3.2, 0xe8e2d0).box(.5, 2.8, 0, .9, .55, .03, 0xf0b51f, { p: 7 }).ball(0, 3.25, 0, .1, 0xe3b04b); }
  else if (kind === 'flag') { b.rod(0, .7, 0, .03, 1.4, 0xeeeeee).box(.28, 1, 0, .5, .32, .02, W, { ...T, p: 7 }).cyl(0, 0, 0, .14, .05, 0xeeeeee); }
  return b.geo();
}
