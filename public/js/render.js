// Draws a Sim. Reads simulation state, never changes it.
import * as THREE from './three.js';
import { UNITS, PROF, BUILDINGS, COLORS, RARES, MISSILES } from './data.js';
import { WATER, ROCK, WOOD } from './mapgen.js';
import { unitGeo, unitKey, bldGeo, bldKey, treeGeo, propGeo } from './models.js';

const G = { uFog: { value: null }, uN: { value: 128 }, uTime: { value: 0 }, uReveal: { value: 0 } };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
const FOG = `vec2 fg=texture2D(uFog,vW/uN).rg;fg=max(fg,vec2(uReveal));float cl=smoothstep(.5,.72,vn(vW*.055+vec2(uTime*.035,uTime*.02))*.65+vn(vW*.14-uTime*.03)*.35);
gl_FragColor.rgb*=1.-cl*.2;vec3 dim=vec3(dot(gl_FragColor.rgb,vec3(.3,.5,.2)))*vec3(.42,.46,.52);gl_FragColor.rgb=mix(vec3(.035,.055,.06),mix(dim,gl_FragColor.rgb,fg.r),fg.g);
vec2 ed=min(vW,uN-vW);gl_FragColor.rgb=mix(vec3(.035,.055,.06),gl_FragColor.rgb,smoothstep(.7,3.,min(ed.x,ed.y)));`;
function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vW;varying float vClip;uniform float uTime;${o.anim ? 'attribute float aT;attribute vec2 aP;attribute vec4 iA;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xz;`);
    if (o.anim) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor=color;\n#ifdef USE_INSTANCING_COLOR\nvColor.xyz=mix(color,color*instanceColor,aT);\n#endif')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif(aP.x>7.5&&aP.x<9.5&&iA.w>50.){float yc=cos(iA.w-100.),ys=sin(iA.w-100.),nx=objectNormal.x;objectNormal.x=nx*yc+objectNormal.z*ys;objectNormal.z=objectNormal.z*yc-nx*ys;}')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {float pt=aP.x,a=0.;if(pt>.5&&pt<1.5)a=sin(iA.x)*iA.y;else if(pt>1.5&&pt<2.5)a=-sin(iA.x)*iA.y;else if(pt>2.5&&pt<3.5)a=-iA.z*1.1+sin(iA.x)*iA.y*.25;
      if(a!=0.){float c=cos(a),n=sin(a);vec2 q=vec2(transformed.y-aP.y,transformed.z);transformed.y=aP.y+q.x*c-q.y*n;transformed.z=q.x*n+q.y*c;}
      if(pt>5.5&&pt<6.5)transformed.z-=iA.z*.14;
      if(pt>7.5){float ya=pt>10.5?uTime*1.3:pt>9.5?uTime*24.:iA.w>50.?iA.w-100.:0.;if(pt>8.5&&pt<9.5)transformed.z-=iA.z*.2;float yc=cos(ya),ys=sin(ya),yx=transformed.x,yz=transformed.z-aP.y;transformed.x=yx*yc+yz*ys;transformed.z=aP.y-yx*ys+yz*yc;}
      else if(pt>6.5)transformed.z+=sin(uTime*5.+transformed.x*7.+iA.x)*.07*step(.03,transformed.x-0.)*1.;
      vClip=iA.w-transformed.y;}`);
    else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvClip=1.;${o.sway ? 'float sw=sin(uTime*1.3+instanceMatrix[3][0]*.6+instanceMatrix[3][2]*.4)*.035*max(0.,transformed.y);transformed.x+=sw;transformed.z+=sw*.6;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vW;varying float vClip;uniform sampler2D uFog;uniform float uN,uTime,uReveal;${o.decl || ''}\n${NOISE}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vClip<0.)discard;').replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.frag || '')).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FOG);
  };
  m.customProgramCacheKey = () => (o.key || '') + (o.anim ? 'a' : '') + (o.sway ? 's' : ''); return m;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color();

class Pool { // one growing InstancedMesh, refilled each frame
  constructor(scene, geo, mat, shadow = true, depth) { this.depth = depth; this.scene = scene; this.geo = geo; this.mat = mat; this.shadow = shadow; this.n = 0; this.cap = 0; this.grow(16); }
  grow(cap) {
    const old = this.mesh, g = this.geo.clone(); this.iA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iA.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.iA);
    const m = this.mesh = new THREE.InstancedMesh(g, this.mat, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = this.shadow; if (this.depth) m.customDepthMaterial = this.depth;
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); this.iA.array.set(this.old); this.scene.remove(old); old.geometry.dispose(); old.dispose(); } this.old = this.iA.array; this.cap = cap; this.scene.add(m);
  }
  add(x, y, z, ry, k, col, a = 0, b = 0, c = 0, d = 100, rx = 0, rz = 0) {
    if (this.n >= this.cap) this.grow(this.cap * 2); const i = this.n++; _e.set(rx, ry, rz); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), typeof k === 'number' ? _s.set(k, k, k) : _s.set(k[0], k[1], k[2])); _m.toArray(this.mesh.instanceMatrix.array, i * 16); col.toArray(this.mesh.instanceColor.array, i * 3); const o = this.iA.array, j = i * 4; o[j] = a; o[j + 1] = b; o[j + 2] = c; o[j + 3] = d;
  }
  flush() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = this.iA.needsUpdate = true; } this.n = 0; }
}

class Particles {
  constructor(scene, max = 3500) {
    this.max = max; this.i = 0; this.l = new Array(max).fill(null); const g = this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.sz = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.sz, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { k: { value: 20 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 col;attribute float sz;varying vec4 c;uniform float k;void main(){c=col;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=sz*k;}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,d);gl_FragColor=c*a;}' });
    this.o = new THREE.Points(g, this.mat); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o);
  }
  // glow 1 = additive fire, 0 = opaque smoke
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = .8, glow = 0, grav = 0) { this.l[this.i] = { x, y, z, vx, vy, vz, t: 0, life, s0, s1, r, g, b, a, glow, grav }; this.i = (this.i + 1) % this.max; }
  update(dt) { let n = 0; for (let i = 0; i < this.max; i++) { const p = this.l[i]; if (!p) continue; p.t += dt; if (p.t >= p.life) { this.l[i] = null; continue; } p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = p.t / p.life, a = p.a * (1 - k) * Math.min(1, k * 12 + .3); this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z; this.col[n * 4] = p.r * a; this.col[n * 4 + 1] = p.g * a; this.col[n * 4 + 2] = p.b * a; this.col[n * 4 + 3] = a * (1 - p.glow); this.sz[n] = p.s0 + (p.s1 - p.s0) * k; n++; } this.g.setDrawRange(0, n); for (const a of ['position', 'col', 'sz']) this.g.attributes[a].needsUpdate = true; }
}
const R = (a = 1) => (Math.random() - .5) * 2 * a;

export class View {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 500); this.tx = 0; this.tz = 0; this.zoom = 15; this.zoomT = 15; this.yaw = this.yawT = Math.PI / 4; this.shake = 0; this.thumbs = {}; this.quality = 1; this.sel = new Set(); this.hover = 0; this.time = 0; this.resize();
  }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h; this.pr = Math.min(devicePixelRatio || 1, this.quality ? 2 : 1); this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); }

  load(sim, me) {
    this.S = sim; this.me = me; const N = this.N = sim.N, desert = sim.cfg.map === 'desert'; this.dispose(); const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color().setRGB(.035, .055, .06, THREE.SRGBColorSpace); this.H = sim.map.H; this.fx = []; this.dying = []; this.vis = new Map(); this.seen = new Set(); this.pools = {}; this.marks = [];
    G.uN.value = N; const F = this.F = N >> 1; this.fogT = new Uint8Array(F * F); this.expl = new Uint8Array(F * F); this.fogC = new Float32Array(F * F * 2); this.fogD = new Uint8Array(F * F * 2); this.fogX = new THREE.DataTexture(this.fogD, F, F, THREE.RGFormat); this.fogX.magFilter = this.fogX.minFilter = THREE.LinearFilter; this.fogX.unpackAlignment = 1; G.uFog.value = this.fogX; this.fogTick = -99; G.uReveal.value = 0;
    this.sun = new THREE.DirectionalLight(0xfff0d6, 2.9); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03; sc.add(this.sun, this.sun.target, new THREE.HemisphereLight(0xcfe4ff, desert ? 0x9c6a44 : sim.cfg.map === 'tundra' ? 0xa9b4b8 : sim.cfg.map === 'jungle' ? 0x3d6b2e : 0x6d7446, 1.25));
    this.mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .04 }), { anim: 1 }); this.dMat = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { anim: 1, key: 'd' }); this.trMat = patch(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), { anim: 1, key: 'tr2' }); this.tracks = []; this.fxMat = patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { anim: 1, key: 'fx' });
    this.terrain(desert); this.water(); this.trees(desert); this.parts = new Particles(sc);
    this.cols = COLORS.map(c => new THREE.Color(c)); this.white = new THREE.Color(1, 1, 1);
    const ring = new THREE.RingGeometry(.86, 1, 28).rotateX(-1.5708), quad = new THREE.PlaneGeometry(1, 1); const flat = (g, o) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; };
    const over = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }); this.rings = new Pool(sc, flat(ring), over, false); this.aura = new Pool(sc, flat(new THREE.RingGeometry(.985, 1, 72).rotateX(-1.5708)), over, false); this.sq = new Pool(sc, flat(new THREE.RingGeometry(.92, 1, 4, 1).rotateZ(.7854).rotateX(-1.5708).scale(.7071 * 2, 1, .7071 * 2)), over, false); this.bars = new Pool(sc, flat(quad), over, false); this.cells = new Pool(sc, flat(new THREE.PlaneGeometry(.92, .92).rotateX(-1.5708)), new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, depthTest: false }), false);
    for (const p of [this.rings, this.aura, this.sq, this.cells]) p.ro = 3; this.bars.ro = 6; this.overlay = [this.rings, this.aura, this.sq, this.cells, this.bars]; this.tver = -1; this.ghost = null; this.updateFog(true);
    const p = sim.players[me] || sim.players[0]; this.tx = p.cx; this.tz = p.cy; this.zoom = 26; this.zoomT = 13;
  }
  dispose() { if (!this.scene) return; this.scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
  hAt(x, y) { const M = this.N + 1; x = Math.max(0, Math.min(this.N - .001, x)); y = Math.max(0, Math.min(this.N - .001, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, H = this.H, k = j * M + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + M] * (1 - u) + H[k + M + 1] * u) * v; }

  terrain(desert) {
    const N = this.N, M = N + 1, H = this.H, T = this.S.terr, pos = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), idx = new Uint32Array(N * N * 6), c = new THREE.Color(), c2 = new THREE.Color();
    const map = this.S.cfg.map, pal = map === 'tundra' ? { a: 0xdfe7ea, b: 0xc7d2d6, sand: 0xbab4a2, rock: 0x8a8f95, top: 0xffffff, wood: 0x9fb2ad } : map === 'jungle' ? { a: 0x4b8a2f, b: 0x68a83c, sand: 0xd8c486, rock: 0x6c6a58, top: 0x9fb08a, wood: 0x2c5a24 } : map === 'lakes' || map === 'rivers' ? { a: 0x6f9e44, b: 0x95bd55, sand: 0xd9c890, rock: 0x857a6c, top: 0xd8d2c8, wood: 0x4f7a36 } : desert ? { a: 0xc98d52, b: 0xd9a768, sand: 0xe6c48a, rock: 0x9c5a3c, top: 0xc98a62, wood: 0x9a8a4a } : this.S.cfg.map === 'highlands' ? { a: 0x6f8f4e, b: 0x8ba35a, sand: 0xc9bb8c, rock: 0x77726a, top: 0xf2f5f7, wood: 0x4f7040 } : { a: 0x7ba046, b: 0x9cb957, sand: 0xe0cd94, rock: 0x857a6c, top: 0xd8d2c8, wood: 0x567c3a };
    for (let y = 0, i = 0; y < M; y++) for (let x = 0; x < M; x++, i++) {
      pos[i * 3] = x; pos[i * 3 + 1] = H[i]; pos[i * 3 + 2] = y; let w = 0, r = 0, f = 0; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const t = T[Y * N + X]; if (t === WATER) w++; else if (t === ROCK) r++; else if (t === WOOD) f++; }
      const n = Math.sin(x * .31 + Math.sin(y * .17) * 2) * .25 + Math.sin(y * .23 + x * .07) * .25 + .5; c.set(pal.a).lerp(c2.set(pal.b), n); if (f) c.lerp(c2.set(pal.wood), f / 4 * .8); if (r) c.lerp(c2.set(pal.rock), Math.min(1, r / 2.5)); if (H[i] > 2.7) c.lerp(c2.set(pal.top), Math.min(1, (H[i] - 2.7) * 1.1)); if (w || H[i] < .16) c.lerp(c2.set(pal.sand), Math.min(1, w / 2 + .3)); if (H[i] < -.3) c.lerp(c2.set(0x3f7f80), .6);
      c.toArray(col, i * 3);
    }
    let k = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * M + x, b = a + 1, d = a + M, e = d + 1; if ((x + y) & 1) { idx.set([a, d, b, b, d, e], k); } else idx.set([a, d, e, a, e, b], k); k += 6; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); this.tcol = col;
    this.ownD = new Uint8Array(N * N * 4); this.ownX = new THREE.DataTexture(this.ownD, N, N, THREE.RGBAFormat); this.ownX.magFilter = this.ownX.minFilter = THREE.LinearFilter;
    const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true }), { key: 't', uniforms: { uOwn: { value: this.ownX } }, decl: 'uniform sampler2D uOwn;', frag: 'float gn=vn(vW*2.3)*.5+vn(vW*7.)*.35+vn(vW*.5)*.4;diffuseColor.rgb*=.76+gn*.4;vec4 ow=texture2D(uOwn,vW/uN);diffuseColor.rgb=mix(diffuseColor.rgb,ow.rgb/max(ow.a,.01),ow.a*.13);' });
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = true; this.scene.add(o);
  }
  water() {
    const N = this.N, M = N + 1, d = new Uint8Array(M * M); for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, (-this.H[i] + .25) * 180)); const t = new THREE.DataTexture(d, M, M, THREE.RedFormat); t.unpackAlignment = 1; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...G, uD: { value: t } }, vertexShader: 'varying vec2 vW;void main(){vW=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vW;uniform sampler2D uFog,uD;uniform float uN,uTime,uReveal;${NOISE}
      void main(){float d=texture2D(uD,(vW+.5)/(uN+1.)).r*255./180.-.25;if(d<-.1)discard;float w=vn(vW*.9+vec2(uTime*.35,uTime*.2))+vn(vW*1.7-vec2(uTime*.28,-uTime*.33))*.6;
      vec3 c=mix(vec3(.16,.55,.56),vec3(.025,.17,.27),smoothstep(.0,1.05,d));float gl=vn(vW*3.1+vec2(uTime*.5,0.))*vn(vW*2.3-vec2(0.,uTime*.4));c+=vec3(.5,.62,.6)*smoothstep(.6,.78,gl)*.3;c+=.035*smoothstep(.9,1.3,w);c-=.03*smoothstep(.5,.2,w);
      float f=smoothstep(.62,.85,sin(d*17.-uTime*1.5+vn(vW*1.3)*4.))*smoothstep(.42,.05,d);f=max(f,smoothstep(.1,.02,d));c=mix(c,vec3(.93,.97,.95),f*.75);
      gl_FragColor=vec4(c,mix(.72,.96,smoothstep(0.,.8,d)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      ${FOG}}` });
    const g = new THREE.PlaneGeometry(N, N).rotateX(-1.5708).translate(N / 2, 0, N / 2), o = new THREE.Mesh(g, m); o.renderOrder = 1; this.scene.add(o);
  }
  trees(desert) {
    const N = this.N, T = this.S.terr, K = 16, m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { sway: 1, key: 'tr' }), geos = [0, 1, 2].map(treeGeo), hl = this.S.cfg.map === 'highlands' || this.S.cfg.map === 'tundra', snow = this.S.cfg.map === 'tundra', jg = this.S.cfg.map === 'jungle'; const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let cy = 0; cy < N; cy += K) for (let cx = 0; cx < N; cx += K) { const l = [[], [], []]; for (let y = cy; y < Math.min(N, cy + K); y++) for (let x = cx; x < Math.min(N, cx + K); x++) if (T[y * N + x] === WOOD) for (let q = 0; q < 2; q++) { const a = rnd(x + q * 57, y), b = rnd(y, x + q * 91); if (q && a > .55) continue; const k = desert ? (a > .25 ? 2 : 0) : jg ? (a > .62 ? 2 : 0) : hl ? 1 : Math.sin(x * .21) + Math.sin(y * .19 + 2) + a > .75 ? 1 : 0; l[k].push([x + .15 + a * .7, y + .15 + b * .7, .85 + rnd(a * 99, b * 77) * .7, a * 6]); }
      l.forEach((t, k) => { if (!t.length) return; const o = new THREE.InstancedMesh(geos[k], m, t.length); t.forEach(([x, z, s, r], i) => { _e.set(0, r, 0); _m.compose(_p.set(x, this.hAt(x, z) - .05, z), _q.setFromEuler(_e), _s.set(s, s * (.9 + rnd(x, z) * .3), s)); o.setMatrixAt(i, _m); const b = .82 + rnd(z, x) * .36; if (snow) o.setColorAt(i, _c.setRGB(b * 1.45, b * 1.55, b * 1.6)); else if (jg) o.setColorAt(i, _c.setRGB(b * .8, b * 1.05, b * .75)); else o.setColorAt(i, _c.setRGB(b * (1 + rnd(x, x) * .12), b, b * .95)); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); this.scene.add(o); }); }
  }
  pool(key, make, mat = this.mat, shadow = true) { return this.pools[key] ??= new Pool(this.scene, make(), mat, shadow, mat === this.mat ? this.dMat : null); }

  // ---------- fog of war ----------
  updateFog(snap) {
    const S = this.S, F = this.F, f = this.fogT; f.fill(0); this.all = S.over || this.me < 0 || S.players[this.me]?.dead || S.players[this.me]?.wonders.includes('space'); G.uReveal.value = this.all ? 1 : 0;
    if (!this.all) for (const e of S.ents) { if (!S.ally(e.p, this.me) || (e.b && e.prog < 1 && e.type !== 'city')) continue; const r = S.sight(e) / 2, cx = e.x / 2, cy = e.y / 2, y0 = Math.max(0, Math.ceil(cy - r)), y1 = Math.min(F - 1, cy + r); for (let y = y0; y <= y1; y++) { const w = Math.sqrt(r * r - (y - cy) * (y - cy)), x0 = Math.max(0, Math.ceil(cx - w)), x1 = Math.min(F - 1, cx + w); if (x1 >= x0) f.fill(1, y * F + x0, y * F + Math.floor(x1) + 1); } }
    for (let i = 0; i < f.length; i++) if (f[i]) this.expl[i] = 1; if (snap) for (let i = 0; i < f.length; i++) { this.fogC[i * 2] = f[i]; this.fogC[i * 2 + 1] = this.expl[i]; }
  }
  fogStep(dt) { const k = Math.min(1, dt * 5), c = this.fogC, d = this.fogD; for (let i = 0; i < this.fogT.length; i++) { c[i * 2] += (this.fogT[i] - c[i * 2]) * k; c[i * 2 + 1] += (this.expl[i] - c[i * 2 + 1]) * k; d[i * 2] = c[i * 2] * 255; d[i * 2 + 1] = c[i * 2 + 1] * 255; } this.fogX.needsUpdate = true; }
  seeing(x, y) { return this.all || !!this.fogT[(y >> 1) * this.F + (x >> 1)]; }
  explored(x, y) { return this.all || !!this.expl[(y >> 1) * this.F + (x >> 1)]; }
  shown(e) { if (!e.b && e.p !== this.me && UNITS[e.type].stealth && this.S.hidden(e, this.me)) return false; return e.p === this.me || this.seeing(e.x, e.y) || (e.b && this.seen.has(e.id)); }

  // ---------- borders ----------
  borders() {
    const S = this.S, N = this.N, own = S.own, d = this.ownD; this.tver = S.tver;
    for (let i = 0; i < own.length; i++) { const o = own[i], j = i * 4; if (o >= 0) { const c = this.cols[S.players[o].color]; d[j] = c.r * 255; d[j + 1] = c.g * 255; d[j + 2] = c.b * 255; d[j + 3] = 255; } else d[j] = d[j + 1] = d[j + 2] = d[j + 3] = 0; } this.ownX.needsUpdate = true;
    const at = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? -2 : own[y * N + x], pos = [], col = [], al = [], idx = [];
    for (const P of S.players) {
      if (P.dead) continue; const next = new Map(), add = (x0, y0, x1, y1) => { const k = y0 * 999 + x0; (next.get(k) || next.set(k, []).get(k)).push([x1, y1]); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (own[y * N + x] === P.i) { if (at(x, y - 1) !== P.i) add(x, y, x + 1, y); if (at(x + 1, y) !== P.i) add(x + 1, y, x + 1, y + 1); if (at(x, y + 1) !== P.i) add(x + 1, y + 1, x, y + 1); if (at(x - 1, y) !== P.i) add(x, y + 1, x, y); }
      const c = _c.copy(this.cols[P.color]).lerp(this.white, .12).clone();
      for (const [k0] of next) while (next.get(k0)?.length) {
        let l = [], x = k0 % 999, y = (k0 - x) / 999; for (; ;) { const n = next.get(y * 999 + x); if (!n || !n.length) break; l.push([x, y]);[x, y] = n.pop(); } if (l.length < 6) continue;
        for (let q = 0; q < 3; q++) { const n = l.length; l = l.map((p, i) => { const a = l[(i + n - 1) % n], b = l[(i + 1) % n]; return [p[0] * .5 + (a[0] + b[0]) * .25, p[1] * .5 + (a[1] + b[1]) * .25]; }); }
        const n = l.length, base = pos.length / 3; for (let i = 0; i <= n; i++) { const p = l[i % n], a = l[(i + n - 1) % n], b = l[(i + 1) % n]; let tx = b[0] - a[0], ty = b[1] - a[1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L; for (const [w, A] of [[.03, .95], [.22, .95], [.23, .38], [1.5, 0]]) { const X = p[0] - ty * w, Y = p[1] + tx * w; pos.push(X, Math.max(.05, this.hAt(X, Y)) + .1, Y); col.push(c.r, c.g, c.b, A); } }
        for (let i = 0; i < n; i++) for (const q of [0, 2]) { const a = base + i * 4 + q, b = a + 4; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      }
    }
    if (this.bord) { this.scene.remove(this.bord); this.bord.geometry.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    this.bmat ??= patch(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), { key: 'b' }); this.bord = new THREE.Mesh(g, this.bmat); this.bord.renderOrder = 2; this.scene.add(this.bord);
  }

  // ---------- camera ----------
  place(dt) {
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 9); let dy = this.yawT - this.yaw; this.yaw += dy * Math.min(1, dt * 8); const N = this.N, a = this.w / this.h, z = this.zoom; this.tx = Math.max(2, Math.min(N - 2, this.tx)); this.tz = Math.max(2, Math.min(N - 2, this.tz));
    const c = this.cam; c.left = -z * a; c.right = z * a; c.top = z; c.bottom = -z; c.updateProjectionMatrix(); const pitch = .66, D = 150, h = Math.max(0, this.hAt(this.tx, this.tz)) * .3; this.shake *= Math.exp(-dt * 4); const sx = R(this.shake), sz = R(this.shake);
    c.position.set(this.tx + Math.sin(this.yaw) * Math.cos(pitch) * D + sx, h + Math.sin(pitch) * D, this.tz + Math.cos(this.yaw) * Math.cos(pitch) * D + sz); c.lookAt(this.tx + sx, h, this.tz + sz); c.updateMatrixWorld();
    const s = this.sun, r = Math.min(60, z * Math.max(1.15, a) * 1.12 + 4); s.position.set(this.tx - 34, 62, this.tz + 22); s.target.position.set(this.tx, 0, this.tz); const sc = s.shadow.camera; if (Math.abs((this.sr || 0) - r) > .5) { this.sr = r; sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = 1; sc.far = 170; sc.updateProjectionMatrix(); }
    const vr = 1 / Math.sin(pitch); this.inView = (x, y, m = 3) => { const dx = x - this.tx, dz = y - this.tz, u = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw), v = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw); return Math.abs(u) < z * a + m && Math.abs(v) < z * vr + m + 3; };
  }
  pan(rx, ry) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.tx += rx * c + ry * s; this.tz += -rx * s + ry * c; }
  ground(px, py) { const o = new THREE.Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, -1).unproject(this.cam), d = new THREE.Vector3(0, 0, -1).transformDirection(this.cam.matrixWorld); let y = .4; for (let i = 0; i < 6; i++) { const t = (y - o.y) / d.y, X = o.x + d.x * t, Z = o.z + d.z * t; const h = Math.max(0, this.hAt(X, Z)); y = y * .4 + h * .6; if (i === 5) return { x: Math.max(1, Math.min(this.N - 1.01, X)), y: Math.max(1, Math.min(this.N - 1.01, Z)) }; } }
  screen(x, h, y) { _p.set(x, h, y).project(this.cam); return [(_p.x + 1) / 2 * this.w, (1 - _p.y) / 2 * this.h]; }
  uy(e) { const d = UNITS[e.type]; return d.dom === 3 ? 4.2 : d.dom === 1 || e.sea ? -.02 : this.hAt(e.x, e.y); }
  pick(px, py) {
    let best = null, bd = 26 * 26; const px1 = this.h / (2 * this.zoom); for (const e of this.S.ents) { if (e.b || !this.shown(e) || !this.inView(e.x, e.y)) continue; const [x, y] = this.screen(e.x, this.uy(e) + .4, e.y), d = (x - px) ** 2 + (y - py) ** 2, r = Math.max(13, px1 * this.S.def(e).r * 1.3); if (d < r * r && d < bd) { bd = d; best = e; } } if (best) return best;
    const g = this.ground(px, py); let bz = -1e9; for (const e of this.S.ents) { if (!e.b || !this.shown(e)) continue; const h = e.s / 2; if (Math.abs(g.x - e.x) < h && Math.abs(g.y - e.y) < h) return e; const [x, y] = this.screen(e.x, this.hAt(e.x, e.y) + h * .6, e.y); if (BUILDINGS[e.type].flat) continue; if (Math.abs(x - px) < h * px1 * .85 && Math.abs(y - py) < h * px1 * .75 && y > bz) { bz = y; best = e; } } return best;
  }

  // ---------- effects ----------
  puff(x, y, z, n, o = {}) { const p = this.parts; for (let i = 0; i < n; i++) p.add(x + R(o.r || .3), y + Math.random() * .3, z + R(o.r || .3), R(.5), .5 + Math.random() * .8, R(.5), (o.t || 1) * (.6 + Math.random() * .7), .3 * (o.s || 1), 1.3 * (o.s || 1), o.c?.[0] ?? .55, o.c?.[1] ?? .5, o.c?.[2] ?? .45, o.a ?? .45); }
  boom(x, y, z, r) { const p = this.parts; for (let i = 0; i < 10 + r * 9; i++) p.add(x + R(r * .3), y + .2, z + R(r * .3), R(r * 1.7), Math.random() * r * 2, R(r * 1.7), .3 + Math.random() * .35, r * .5, r * .9, 1, .55 + Math.random() * .3, .18, .9, 1, 1); for (let i = 0; i < 8; i++) p.add(x, y + .2, z, R(r * 3), 2 + Math.random() * 3, R(r * 3), .7, .12, .06, .3, .25, .2, 1, 0, 9); this.puff(x, y + .2, z, 5 + r * 4, { r: r * .5, s: r * .8, c: [.24, .22, .2], a: .5, t: 1.4 }); }
  event(v) {
    if (v.x === undefined) return; const see = this.seeing(v.x, v.y) || (v.tx !== undefined && this.seeing(v.tx, v.ty)); if (!see && v.k !== 'nuke' && v.k !== 'launch') return; const y = Math.max(0, this.hAt(v.x, v.y));
    switch (v.k) {
      case 'shot': {
        const air = UNITS[v.type]?.dom === 3, tank = v.type === 'cav', mg = (v.type === 'arch' && v.a > 4) || (v.type === 'aa' && v.a === 5), gun = v.b ? v.a >= 3 : v.a >= 3 || air, heavy = v.type === 'siege' || (v.type === 'ship' && v.a > 1), rocket = (v.type === 'siege' && v.a >= 6) || v.type === 'gunship' || v.type === 'ucav' || v.type === 'ujet' || v.type === 'kamikaze' || (v.type === 'aa' && v.a > 5), gap = rocket ? .13 : mg ? .07 : .05; const n = v.type === 'gunship' ? 2 : air && rocket ? 1 : rocket ? 6 : mg ? 5 : v.b ? (v.type === 'fort' ? 4 : v.type === 'city' ? 3 : 2) : v.type === 'arch' || v.type === 'inf' ? 3 : v.type === 'bomber' ? 4 : 1;
        const y0 = v.b ? y + 1.8 : air ? 4 : y + .5; for (let i = 0; i < n; i++) this.fx.push({ k: rocket ? 'rocket' : tank ? 'shell' : v.type === 'bomber' || heavy ? 'ball' : gun ? 'tracer' : 'arrow', x: v.x + R(.3), y: y0, z: v.y + R(.3), tx: v.tx + R(rocket && heavy ? 1.3 : .25), ty: v.air ? 4.2 : this.hAt(v.tx, v.ty) + .35, tz: v.ty + R(rocket && heavy ? 1.3 : .25), t: -i * gap, T: Math.max(.08, v.T / 10) / this.speed, arc: v.type === 'bomber' || (air && rocket) ? 0 : heavy ? 1.8 + v.T * .12 : gun ? 0 : .6 + v.T * .1, trail: rocket });
        if (gun) { const dx = v.tx - v.x, dz = v.ty - v.y, L = Math.hypot(dx, dz) || 1; const big = heavy || tank, mz = tank ? 1.25 : .55; for (let i = 0; i < (big ? 5 : 2); i++) this.parts.add(v.x + dx / L * mz, y0 + .05, v.y + dz / L * mz, dx / L * 1.5 + R(.3), .4, dz / L * 1.5 + R(.3), .5 + Math.random() * .5, .2, big ? 1.1 : .5, .8, .78, .74, .5); this.parts.add(v.x + dx / L * mz, y0, v.y + dz / L * mz, 0, 0, 0, .09, big ? 1.3 : .55, .3, 1, .8, .35, 1, 1); } break;
      }
      case 'melee': if (Math.random() < .5) this.parts.add((v.x + v.tx) / 2 + R(.2), y + .5, (v.y + v.ty) / 2 + R(.2), R(1), 1, R(1), .22, .16, .05, 1, .9, .6, 1, 1, 3); break;
      case 'rank': for (let i = 0; i < 14; i++) this.parts.add(v.x + R(.4), y + .3 + Math.random() * .5, v.y + R(.4), R(.4), 1 + Math.random(), R(.4), .9, .13, .04, 1, .82, .35, 1, .9); break;
      case 'march': for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; this.parts.add(v.x + Math.cos(a), y + .3, v.y + Math.sin(a), Math.cos(a) * 7, .2, Math.sin(a) * 7, 1, .35, .1, 1, .85, .45, .9, .8); } break;
      case 'boom': this.boom(v.x, y, v.y, v.r * .55); if (this.inView(v.x, v.y)) this.shake = Math.min(.25, this.shake + .05); break;
      case 'die': { const g = this.S.players[v.p].age; if (v.sea || v.type === 'ship') { this.puff(v.x, 0, v.y, 8, { c: [.8, .9, .92] }); this.boom(v.x, .1, v.y, .7); } else if (UNITS[v.type].dom === 3) this.boom(v.x, 3.6, v.y, 1); else if (PROF[v.type][g].mech) this.boom(v.x, y, v.y, .9); this.dying.push({ ...v, g, t: 0, w: PROF[v.type][g].mech }); break; }
      case 'fall': this.puff(v.x, y, v.y, 16 + v.s * 8, { r: v.s * .45, s: 1.6, t: 2 }); this.boom(v.x, y, v.y, v.s * .35); this.shake = Math.min(.4, this.shake + (this.inView(v.x, v.y) ? .15 : 0)); break;
      case 'place': case 'built': this.puff(v.x, y, v.y, 10, { r: 1.2 }); break;
      case 'train': this.puff(v.x, y, v.y, 3, { a: .3 }); break;
      case 'capture': for (let i = 0; i < 70; i++) { const c = this.cols[this.S.players[v.p].color]; this.parts.add(v.x + R(2), y + 1 + Math.random() * 2, v.y + R(2), R(2), 2 + Math.random() * 3, R(2), 1.6, .2, .1, c.r, c.g, c.b, 1, .3, 4); } break;
      case 'bribe': for (let i = 0; i < 40; i++) this.parts.add(v.x + R(.4), y + .4 + Math.random() * .6, v.y + R(.4), R(1.4), 1.5 + Math.random() * 2, R(1.4), 1.2, .14, .04, 1, .82, .2, 1, .9, 3); break;
      case 'ruin': for (let i = 0; i < 30; i++) this.parts.add(v.x + R(.5), y + .3, v.y + R(.5), R(1), 1 + Math.random() * 2, R(1), 1, .16, .05, 1, .8, .3, 1, .8, 2); break;
      case 'strike': this.boom(v.x, y, v.y, v.r * 1.1); this.puff(v.x, y + .5, v.y, 24, { r: v.r * .6, s: 2.2, c: [.2, .18, .16], a: .6, t: 2.4 }); if (this.inView(v.x, v.y)) this.shake = Math.min(.7, this.shake + .45); break;
      case 'intercept': this.boom(v.x, y + 5, v.y, 1.6); break;
      case 'launch': this.fx.push({ k: v.m === 'nuke' ? 'missile' : v.m, x: v.x, y: y + 1, z: v.y, tx: v.tx, ty: this.hAt(v.tx, v.ty), tz: v.ty, t: 0, T: v.T / 10 / this.speed, arc: MISSILES[v.m].arc, trail: 1, p: v.p }); this.boom(v.x, y, v.y, 2); break;
      case 'nuke': {
        const p = this.parts; this.shake = 1.6; this.flash = 1; for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, s = 4 + Math.random() * 6; p.add(v.x, y + .3, v.y, Math.cos(a) * s, Math.random(), Math.sin(a) * s, 1.6 + Math.random(), 1, 3, .8, .62, .45, .6, .3); }
        for (let i = 0; i < 260; i++) { const h = Math.random(), a = Math.random() * 6.283, cap = h > .5, r = cap ? 3.4 * Math.sqrt(Math.random()) : .8; p.add(v.x + Math.cos(a) * r * .3, y + h * 3, v.y + Math.sin(a) * r * .3, Math.cos(a) * r * .45, cap ? 3 + Math.random() * .6 : 1 + h * 4, Math.sin(a) * r * .45, 3 + Math.random() * 2, 1.4, 3.2, ...(i % 3 ? [.5 + Math.random() * .12, .4, .33, .5, 0] : [1, .36 + Math.random() * .2, .1, .34, .8])); } break;
      }
    }
  }
  effects(dt) {
    const keep = []; for (const f of this.fx) { f.t += dt; if (f.t < 0) { keep.push(f); continue; } const k = f.t / f.T; if (k >= 1) continue; keep.push(f); const pos = q => [f.x + (f.tx - f.x) * q, f.y + (f.ty - f.y) * q + f.arc * 4 * q * (1 - q), f.z + (f.tz - f.z) * q], [x, y, z] = pos(k), [a, b, c] = pos(Math.min(1, k + .02)), h = Math.hypot(a - x, c - z) || .001;
      this.pool('p_' + f.k, () => propGeo(f.k), f.k === 'tracer' || f.k === 'shell' ? this.fxMat : this.mat, f.k !== 'tracer' && f.k !== 'shell').add(x, y, z, Math.atan2(a - x, c - z), f.k === 'missile' ? 1.5 : f.k in MISSILES ? 1.2 : 1, f.p === undefined ? this.white : this.cols[this.S.players[f.p].color], 0, 0, 0, 100, -Math.atan2(b - y, h));
      if (f.trail) { this.parts.add(x, y, z, R(.2), R(.2), R(.2), .9, .35, f.k === 'missile' ? 1.6 : f.k in MISSILES ? 1.2 : .8, .85, .85, .85, .5); this.parts.add(x, y, z, 0, 0, 0, .12, .7, .2, 1, .7, .3, 1, 1); } } this.fx = keep;
    this.dying = this.dying.filter(d => { d.t += dt; if (d.t > (d.w ? 8 : 3) || UNITS[d.type]?.dom === 3) return false; const age = d.g, inf = d.type === 'inf' || d.type === 'arch' || d.type === 'citizen', y = (d.sea || d.type === 'ship' ? 0 : this.hAt(d.x, d.y)) - Math.max(0, d.t - (d.w ? 6.6 : d.type === 'ship' ? .2 : 1.8)) * .4; if (d.w && !d.sea) { if (Math.random() < dt * 9 * (1 - d.t / 8)) this.parts.add(d.x + R(.2), y + .4, d.y + R(.2), .3, 1.1, 0, 2, .35, 1.4, .12, .11, .1, .55); if (d.t < 4 && Math.random() < dt * 12) this.parts.add(d.x + R(.2), y + .35, d.y + R(.2), 0, .9, 0, .5, .5, .1, 1, .5, .14, .8, 1); } this.pool('u_' + unitKey(d.type, age), () => unitGeo(d.type, age)).add(d.x, y + (inf ? .06 : 0), d.y, Math.atan2(d.fx, d.fy), 1.3, d.w ? _c.copy(this.cols[this.S.players[d.p].color]).multiplyScalar(.12) : this.cols[this.S.players[d.p].color], 0, 0, 0, d.w ? 100.7 : 100, inf ? -Math.min(1, d.t * 3.5) * 1.5 : d.type === 'ship' ? -Math.min(.6, d.t * .3) : 0, !inf && !d.w && d.type !== 'ship' ? Math.min(1.45, d.t * 3.4) : 0); return true; });
  }

  // ---------- frame ----------
  frame(dt, alpha, speed = 1) {
    const S = this.S; if (!S) return; this.speed = Math.max(.5, speed); this.time += dt; G.uTime.value = this.time; const t = this.time; if (S.tick - this.fogTick >= 3 || S.tick < this.fogTick || S.over) { this.fogTick = S.tick; this.updateFog(); } this.fogStep(dt); if (S.tver !== this.tver) this.borders(); this.place(dt);
    const bars = this.bars, qc = this.cam.quaternion, bar = (x, y, z, w, f, c) => { const h = .13 * Math.max(.8, this.zoom / 14); this.barAt(x, y, z, w + .08, h + .06, _c.setRGB(.03, .04, .04), 0, qc); this.barAt(x, y, z, w * f, h, c, -w * (1 - f) / 2, qc); }, hc = (f, o) => o.setRGB(f < .5 ? .85 : .85 * (1 - f) * 2, f > .5 ? .62 : .62 * f * 2, .08), tc = this._tc ??= new THREE.Color();
    for (const e of S.ents) {
      const P = S.players[e.p], col = this.cols[P.color];
      if (e.b) {
        if (this.seeing(e.x, e.y)) this.seen.add(e.id); if (!this.shown(e) || !this.inView(e.x, e.y, 5)) continue; const y = e.type === 'dock' ? 0 : this.hAt(e.x, e.y), key = bldKey(e.type, P.age), pl = this.pool('b_' + key, () => bldGeo(e.type, P.age)); e.type === 'dock' || (pl.top ??= pl.geo.boundingBox.max.y); const top = pl.geo.boundingBox.max.y;
        pl.add(e.x, y, e.y, 0, 1, col, e.id, 0, 0, e.prog < 1 ? .1 + e.prog * top : 100);
        if (e.prog < 1) { this.pool('scaf', scaffold).add(e.x, y, e.y, 0, [e.s, Math.max(.5, Math.min(2.6, top * .8)), e.s], col); if (e.nb || e.bn) if (Math.random() < dt * 5) this.puff(e.x + R(e.s / 2), y, e.y + R(e.s / 2), 1, { a: .3 }); }
        else if (e.hp < e.mhp * .6 && this.seeing(e.x, e.y)) { const w = 1 - e.hp / e.mhp; if (Math.random() < dt * 16 * w) { const a = (e.id * 1.7 + Math.floor(Math.random() * 3) * 2) % 6.28, X = e.x + Math.cos(a) * e.s * .28, Z = e.y + Math.sin(a) * e.s * .28; this.parts.add(X, y + top * .45, Z, R(.2), 1, R(.2), .7, .7, .2, 1, .55, .15, .8, 1); this.parts.add(X, y + top * .6, Z, .3, 1.2, 0, 2.2, .4, 1.6, .18, .17, .16, .5); } }
        if (e.q.length && e.prog >= 1 && P.age > 3 && /city|barracks|stable|guild|siege/.test(e.type) && Math.random() < dt * 2.5) this.parts.add(e.x + e.s * .33, y + 1.8, e.y - e.s * .25, .25, .8, 0, 2.2, .25, 1, .75, .75, .75, .35);
        const sel = this.sel.has(e.id); if (sel || this.hover === e.id) this.sq.add(e.x, Math.max(.05, y) + .1, e.y, 0, e.s / 2 + .15, sel ? this.white : col); if (sel && e.ral) this.pool('p_flag', () => propGeo('flag')).add(e.ral[0], this.hAt(e.ral[0], e.ral[1]), e.ral[1], .8, 1, col, e.id);
        if (sel || this.hover === e.id || e.hp < e.mhp * .98 || e.prog < 1) bar(e.x, y + Math.min(top, 3.6) + .5, e.y, e.s * .7, Math.max(.01, e.prog < 1 ? e.prog : e.hp / e.mhp), e.prog < 1 ? tc.setRGB(.25, .55, .9) : hc(e.hp / e.mhp, tc));
      } else {
        if (e.p !== this.me && (!this.seeing(e.x, e.y) || (UNITS[e.type].stealth && S.hidden(e, this.me)))) continue; const x = e.px + (e.x - e.px) * alpha, z = e.py + (e.y - e.py) * alpha; if (!this.inView(x, z)) continue; const d = PROF[e.type][P.age]; let v = this.vis.get(e.id); if (!v) this.vis.set(e.id, v = { a: Math.atan2(e.fx, e.fy), w: e.id, y: null });
        const goal = Math.atan2(e.fx, e.fy); let da = goal - v.a; da -= Math.round(da / 6.2832) * 6.2832; v.a += da * Math.min(1, dt * 10); const sp = d.spd * (e.mv ? 1 : 0); v.w += dt * (sp * 4.2 + (e.act ? 0 : 0)) * this.speed; let y = d.dom === 3 ? 4.2 : d.dom === 1 ? Math.sin(t * 1.4 + e.id) * .04 - .06 : e.sea ? Math.sin(t * 1.6 + e.id) * .04 - .02 : this.hAt(x, z); if (v.y === null) v.y = y; v.y += (y - v.y) * Math.min(1, dt * 12); y = v.y;
        const since = (S.tick + alpha - (e.ft ?? -99)) / 10; let atk = since < .45 ? Math.sin(Math.min(1, since / .45) * 3.14) : 0; if (e.act) atk = Math.max(0, Math.sin(t * 6 + e.id)) * (e.act === 6 ? .2 : 1); const swing = e.mv ? (d.dom ? .5 : .65) : 0, k = 1.3; let X = x, Z = z, ang = v.a, rx = 0, aim = 0; if (d.turret) { let g = S.tick - (e.ft ?? -99) < 30 && e.ax !== undefined ? Math.atan2(e.ax, e.ay) - v.a : 0; g -= (v.tu ?? 0); g -= Math.round(g / 6.2832) * 6.2832; v.tu = (v.tu ?? 0) + g * Math.min(1, dt * 9); v.tu -= Math.round(v.tu / 6.2832) * 6.2832; aim = v.tu; }
        if ((d.mech || d.cls === 'cav' || d.cls === 'support') && !d.dom && !e.sea) { const s = Math.sin(ang) * .45, c = Math.cos(ang) * .45, g = -Math.atan2(this.hAt(x + s, z + c) - this.hAt(x - s, z - c), .9); v.rx = (v.rx ?? 0) + (g - (v.rx ?? 0)) * Math.min(1, dt * 8); rx = v.rx; }
        if (d.cls === 'heli') { y += Math.sin(t * 1.7 + e.id) * .12; rx = e.mv ? .22 : 0; } else if (d.dom === 3) { const o = t * 1.1 + e.id, r = e.mv ? .3 : 1.4; v.r = (v.r ?? 0) + (r - (v.r ?? 0)) * Math.min(1, dt * 2); X += Math.cos(o) * v.r; Z += Math.sin(o) * v.r; if (!e.mv) ang = -o; }
        if (e.sea) this.pool('u_' + unitKey('transport', P.age), () => unitGeo('transport', P.age)).add(X, y, Z, ang, 1.1, col, 0, 0, 0);
        else {
          const pl = this.pool('u_' + unitKey(e.type, P.age), () => unitGeo(e.type, P.age)), sq = e.type === 'inf' || e.type === 'arch' ? 3 : e.type === 'cav' && P.age < 5 && P.age > 1 ? 2 : 1;
          if (sq === 1) pl.add(X, y, Z, ang, d.dom === 1 ? 1.15 : k, col, d.dom === 1 ? t * 2.4 + e.id : v.w, swing, atk, 100 + aim, rx);
          else { const n = Math.max(1, Math.ceil(e.hp / e.mhp * sq)), c = Math.cos(ang), s = Math.sin(ang); for (let i = 0; i < n; i++) { const lx = sq === 2 ? (i - .5) * .5 : (i - 1) * .34, lz = sq === 2 ? 0 : i === 1 ? .16 : -.1; const px = X + lx * c + lz * s, pz = Z - lx * s + lz * c; pl.add(px, d.dom || e.sea ? y : this.hAt(px, pz), pz, ang, k * (sq === 2 ? .92 : 1), col, v.w + i * 1.3, swing, since < .7 ? Math.max(0, Math.sin(Math.min(1, Math.max(0, (since - i * .08) / .45)) * 3.14)) : 0, 100, rx); } }
        }
        if (d.mech && !d.dom && !e.sea && e.mv) { const q = Math.hypot(X - (v.kx ?? -9), Z - (v.kz ?? -9)); if (q > .62) { if (q < 2 && d.cls === 'armor') { if (this.tracks.length > 900) this.tracks.shift(); this.tracks.push([X, Z, ang, t]); } v.kx = X; v.kz = Z; } if (Math.random() < dt * 3) this.parts.add(X - Math.sin(ang) * .6, y + .35, Z - Math.cos(ang) * .6, R(.1), .5, R(.1), .9, .15, .6, .25, .24, .23, .35); }
        if ((d.dom === 1 || e.sea) && e.mv && Math.random() < dt * 9) this.parts.add(X + R(.2), .06, Z + R(.2), R(.2), 0, R(.2), 1.3, .3, 1.1, .85, .95, .95, .4); else if (e.mv && !d.dom && d.spd > 2.5 && Math.random() < dt * 4) this.parts.add(X, y + .1, Z, R(.2), .3, R(.2), .8, .2, .7, .7, .62, .48, .3); if (e.act === 4 && Math.random() < dt * 1.5) this.parts.add(X + e.fx * .4, y + .4, Z + e.fy * .4, R(1), 1.4, R(1), .3, .1, .04, 1, .85, .5, 1, 1, 5);
        const sel = this.sel.has(e.id), rr = d.r * 1.25 + .12; if (sel || this.hover === e.id) this.rings.add(X, Math.max(d.dom === 3 ? .1 : 0, d.dom === 3 ? this.hAt(X, Z) : y) + .06, Z, 0, rr, sel ? tc.setRGB(.55, 1, .6) : col); if ((sel && this.sel.size < 4) || this.hover === e.id || e.hp < e.mhp * .97) bar(X, y + (d.dom === 1 ? 1.9 : e.sea ? 1.4 : d.cls === 'cav' ? 1.35 : 1.05), Z, .55 + d.r * .7, Math.max(.02, e.hp / e.mhp), hc(e.hp / e.mhp, tc)); if (e.att && this.seeing(x, z) && Math.random() < dt * 1.5) this.parts.add(X, y + .9, Z, 0, .5, 0, .8, .3, .15, .75, .1, .08, .8); if (e.rk && this.zoom < 24) for (let i = 0; i < e.rk; i++) this.barAt(X, y + (d.dom === 1 ? 1.9 : e.sea ? 1.4 : d.cls === 'cav' ? 1.35 : 1.05) + .24, Z, .13, .13, tc.setRGB(1, .68, .12), (i - (e.rk - 1) / 2) * .2, qc); if (e.type === 'general' && sel) this.aura.add(X, Math.max(0, y) + .08, Z, 0, 7, tc.setRGB(.95, .5, .08)); if (e.type === 'ew' && sel) this.aura.add(X, Math.max(0, y) + .08, Z, 0, 9, tc.setRGB(.2, .75, .95)); if (e.jam > S.tick && Math.random() < dt * 6) this.parts.add(X + R(.4), y + R(.2), Z + R(.4), 0, .3, 0, .25, .3, .1, .4, .85, 1, 1, 1);
      }
    }
    if (this.vis.size > 3000) for (const k of this.vis.keys()) if (!S.ids.has(k)) this.vis.delete(k);
    if (this.tracks.length) { this.tracks = this.tracks.filter(k => t - k[3] < 14); const pl = this.pool('p_track', () => propGeo('track'), this.trMat, false); for (const [x, z, a, k] of this.tracks) if (this.inView(x, z)) { const f = 1 - (t - k) / 14; pl.add(x, this.hAt(x, z) + .04, z, a, [1.25, 1, 1.25 * Math.min(1, f * 3)], this.white); } }
    for (const f of S.fish) if (this.explored(f.x, f.y) && this.inView(f.x, f.y)) this.pool('p_fish', () => propGeo('fish'), this.mat, false).add(f.x, .03, f.y, f.x * 2, 1, this.white);
    if (S.hill) this.pool('p_hill', () => propGeo('hill')).add(S.hill.x, this.hAt(S.hill.x, S.hill.y), S.hill.y, 0, 1, this.white, 1);
    for (const r of S.ruins) if (this.explored(r.x, r.y) && this.inView(r.x, r.y)) this.pool('p_ruin', () => propGeo('ruin')).add(r.x, this.hAt(r.x, r.y), r.y, r.x, 1, this.white);
    for (const r of S.rares) if (this.explored(r.x, r.y) && this.inView(r.x, r.y)) this.pool('p_rare', () => propGeo('rare')).add(r.x + .5, this.hAt(r.x + .5, r.y + .5), r.y + .5, r.x, 1, this['rc' + r.t] ??= new THREE.Color(RARES[r.t].c));
    if (S.players[this.me]?.age >= 4 || this.me < 0) for (const r of S.oil) if (this.explored(r.x, r.y) && this.inView(r.x, r.y)) this.pool('p_oil', () => propGeo('oil')).add(r.x + .5, this.hAt(r.x + .5, r.y + .5) + .04, r.y + .5, r.x, 1, this.white);
    if (this.ghost) this.drawGhost(); this.marks = this.marks.filter(m => { m.t += dt; if (m.t > .7) return false; this.rings.add(m.x, Math.max(.05, this.hAt(m.x, m.y)) + .12, m.y, 0, 1.3 * (1 - m.t / .7) + .1, m.c); return true; });
    this.effects(dt); this.parts.mat.uniforms.k.value = this.h * this.pr / (2 * this.zoom); this.parts.update(dt); for (const k in this.pools) this.pools[k].flush(); for (const o of this.overlay) { o.flush(); o.mesh.renderOrder = o.ro; } if (this.flash > 0) { this.flash -= dt * .7; this.r.toneMappingExposure = 1.12 + Math.max(0, this.flash) * 5; } this.r.render(this.scene, this.cam);
  }
  barAt(x, y, z, w, h, c, off, q) { const b = this.bars; if (b.n >= b.cap) b.grow(b.cap * 2); const i = b.n++; _p.set(off, 0, 0).applyQuaternion(q); _p.x += x; _p.y += y; _p.z += z; _m.compose(_p, q, _s.set(w, h, 1)); _m.toArray(b.mesh.instanceMatrix.array, i * 16); c.toArray(b.mesh.instanceColor.array, i * 3); }
  drawGhost() {
    const g = this.ghost, S = this.S; if (g.nuke) { const M = MISSILES[g.m]; for (const b of g.from) if (M.range && S.ent(b.id)) this.aura.add(b.x, Math.max(0, this.hAt(b.x, b.y)) + .2, b.y, 0, M.range, _c.setRGB(.95, .6, .15)); const far = M.range && !g.from.some(b => Math.hypot(b.x - g.x, b.y - g.y) <= M.range); this.rings.add(g.x, this.hAt(g.x, g.y) + .15, g.y, 0, M.r, far ? _c.setRGB(.45, .45, .45) : _c.setRGB(1, .15, .1)); return; } const [x0, y0, s] = S.origin(g.type, g.x, g.y), x = x0 + s / 2, y = y0 + s / 2, bad = S.canPlace(this.me, g.type, g.x, g.y); g.bad = bad; const h = Math.max(0, this.hAt(x, y)), c = this._gc ??= new THREE.Color(); c.setRGB(bad ? 1 : .3, bad ? .15 : 1, .2);
    const gm = this.gMat ??= patch(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .78, roughness: .8 }), { anim: 1, key: 'g' }); gm.color.setRGB(bad ? 1.6 : .75, bad ? .35 : 1.25, bad ? .3 : .75); this.pool('g_' + bldKey(g.type, S.players[this.me].age), () => bldGeo(g.type, S.players[this.me].age), gm, false).add(x, h, y, 0, 1, this.cols[S.players[this.me].color]); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) this.cells.add(x0 + i + .5, Math.max(.05, this.hAt(x0 + i + .5, y0 + j + .5)) + .14, y0 + j + .5, 0, 1, c);
    const near = BUILDINGS[g.type].near; if (near && !bad) for (const p of S.workSpots(x0, y0, s, near)) this.rings.add(p[0], this.hAt(p[0], p[1]) + .15, p[1], 0, .35, c);
  }

  // ---------- portraits for the interface ----------
  thumb(kind, type, age, color = 0) {
    const key = [kind, kind === 'u' ? unitKey(type, age) : kind === 'b' ? bldKey(type, age) : type, color].join(); if (this.thumbs[key]) return this.thumbs[key]; const Z = 112, sc = this.tScene ??= (() => { const s = new THREE.Scene(), l = new THREE.DirectionalLight(0xfff0d6, 3); l.position.set(-2, 5, 3.5); s.add(l, new THREE.HemisphereLight(0xdfeaff, 0x8a7a5a, 1.7)); return s; })();
    const g = kind === 'u' ? unitGeo(type, age) : kind === 'b' ? bldGeo(type, age) : propGeo(type), c = g.attributes.color, a = g.attributes.aT, T = new THREE.Color(COLORS[color]); for (let i = 0; i < c.count; i++) if (a.getX(i)) c.setXYZ(i, c.getX(i) * T.r, c.getY(i) * T.g, c.getZ(i) * T.b);
    const m = new THREE.Mesh(g, this.tMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })); m.rotation.y = kind === 'u' ? .7 : 0; sc.add(m); const bb = g.boundingBox, cy = (Math.max(0, bb.min.y) + bb.max.y) / 2, r = Math.max((bb.max.y - Math.max(0, bb.min.y)) * .56, Math.hypot(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * .4) * 1.06, cam = new THREE.OrthographicCamera(-r, r, r, -r, .1, 100); cam.position.set(20, 16 + cy, 20); cam.lookAt(0, cy, 0);
    const rt = this.rt ??= new THREE.WebGLRenderTarget(Z, Z, { samples: 4 }), R0 = this.r, bg = R0.getClearColor(new THREE.Color()).clone(), al = R0.getClearAlpha(); R0.setRenderTarget(rt); R0.setClearColor(0, 0); R0.clear(); R0.render(sc, cam); const px = new Uint8Array(Z * Z * 4); R0.readRenderTargetPixels(rt, 0, 0, Z, Z, px); R0.setRenderTarget(null); R0.setClearColor(bg, al); sc.remove(m); g.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = Z; const x = cv.getContext('2d'), im = x.createImageData(Z, Z); for (let y = 0; y < Z; y++) for (let i = 0; i < Z; i++) { const s = ((Z - 1 - y) * Z + i) * 4, d = (y * Z + i) * 4; for (let q = 0; q < 3; q++) im.data[d + q] = Math.pow(px[s + q] / 255, 1 / 2.2) * 255; im.data[d + 3] = px[s + 3]; } x.putImageData(im, 0, 0); return this.thumbs[key] = cv.toDataURL();
  }
}
function scaffold() { const g = [], w = 0x9c7443, add = (x, y, z, a, b, c) => { const q = new THREE.BoxGeometry(a, b, c).toNonIndexed(); q.translate(x, y, z); g.push(q); }; for (const x of [-.5, 0, .5]) for (const z of [-.5, .5]) { add(x, .5, z, .025, 1, .025); add(z, .5, x, .025, 1, .025); } for (const y of [.35, .75]) for (const s of [-.5, .5]) { add(0, y, s, 1, .03, .02); add(s, y, 0, .02, .03, 1); } const n = g.reduce((a, q) => a + q.attributes.position.count, 0), o = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), c = new THREE.Color(w); let i = 0; for (const q of g) { P.set(q.attributes.position.array, i); N.set(q.attributes.normal.array, i); i += q.attributes.position.array.length; } for (let j = 0; j < n; j++) c.toArray(C, j * 3); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n), 1)); o.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return o; }
