// All sound is synthesized: effects plus a slow generative score that changes with the age.
let C = null, out, fx, mus, noise, on = { sfx: true, music: true }, last = {}, timer, age = 0, war = 0;
export function initAudio() {
  if (C) { C.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A(); out = C.createDynamicsCompressor(); out.connect(C.destination); fx = C.createGain(); fx.gain.value = on.sfx ? .5 : 0; fx.connect(out);
  mus = C.createGain(); mus.gain.value = on.music ? .32 : 0; const d = C.createDelay(1), f = C.createGain(); d.delayTime.value = .42; f.gain.value = .38; mus.connect(out); mus.connect(d); d.connect(f); f.connect(d); f.connect(out);
  noise = C.createBuffer(1, C.sampleRate, C.sampleRate); const b = noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; compose();
}
export function setAudio(k, v) { on[k] = v; if (C) (k === 'sfx' ? fx : mus).gain.setTargetAtTime(v ? (k === 'sfx' ? .5 : .32) : 0, C.currentTime, .1); }
export const audioOn = on; export function mood(a, w) { age = a; war = w; }
function tone(f, t, d, v, type = 'sine', to = fx, slide = 0) { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .02); }
function hiss(t, d, v, f0, f1, q = 1, type = 'bandpass', to = fx) { const s = C.createBufferSource(), g = C.createGain(), b = C.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * .5); s.stop(t + d); }
const GAP = { mg: 110, tank: 80, rocket: 140, engine: 200, arrow: 70, gun: 55, sword: 60, cannon: 90, boom: 100, die: 120, chop: 160 };
export function sfx(n, v = 1) {
  if (!C || !on.sfx || v <= .03) return; const now = performance.now(); if (now - (last[n] || 0) < (GAP[n] || 40)) return; last[n] = now; const t = C.currentTime + .005, r = .9 + Math.random() * .2;
  switch (n) {
    case 'click': tone(900, t, .05, .12, 'triangle'); break;
    case 'select': tone(520 * r, t, .07, .14, 'triangle'); tone(780 * r, t + .04, .08, .1, 'triangle'); break;
    case 'order': tone(330 * r, t, .08, .16, 'triangle'); tone(440 * r, t + .06, .1, .13, 'triangle'); break;
    case 'bad': tone(170, t, .16, .16, 'square'); break;
    case 'place': hiss(t, .18, .5 * v, 700, 180, 1); tone(120, t, .15, .35 * v, 'sine', fx, 60); break;
    case 'built': [392, 523, 659].forEach((f, i) => tone(f, t + i * .07, .3, .16 * v, 'triangle')); break;
    case 'train': tone(440, t, .12, .13 * v, 'triangle'); tone(587, t + .09, .16, .13 * v, 'triangle'); break;
    case 'arrow': hiss(t, .13, .22 * v, 3400 * r, 1300, 3); break;
    case 'gun': hiss(t, .11, .45 * v, 2600 * r, 500, .8); tone(190 * r, t, .06, .25 * v, 'square', fx, 60); break;
    case 'sword': tone(2100 * r, t, .09, .07 * v, 'triangle'); tone(3170 * r, t, .13, .05 * v); hiss(t, .05, .14 * v, 5000, 2500, 2); break;
    case 'mg': for (let i = 0; i < 4; i++) { hiss(t + i * .055, .06, .3 * v, 2900 * r, 700, .9); tone(150 * r, t + i * .055, .04, .16 * v, 'square', fx, 70); } break;
    case 'tank': hiss(t, .32, .7 * v, 1500, 90, .7, 'lowpass'); tone(130 * r, t, .22, .5 * v, 'sine', fx, 38); tone(900 * r, t, .03, .12 * v, 'square', fx, 200); break;
    case 'rocket': for (let i = 0; i < 5; i++) hiss(t + i * .12, .4, .3 * v, 500 * r, 2600, 1.2); break;
    case 'engine': tone(58 * r, t, .35, .3, 'sawtooth', fx, 92); hiss(t, .3, .1, 300, 160, 1); break;
    case 'cannon': hiss(t, .5, .75 * v, 700, 70, .7, 'lowpass'); tone(95 * r, t, .4, .6 * v, 'sine', fx, 34); break;
    case 'boom': hiss(t, .8, .7 * v, 900, 50, .6, 'lowpass'); tone(70 * r, t, .5, .5 * v, 'sine', fx, 28); break;
    case 'die': hiss(t, .2, .18 * v, 500 * r, 180, 2); break;
    case 'chop': tone(260 * r, t, .05, .12 * v, 'square', fx, 120); break;
    case 'coin': tone(1320, t, .1, .07 * v); tone(1760, t + .06, .16, .07 * v); break;
    case 'alarm': [587, 440, 587, 440].forEach((f, i) => tone(f, t + i * .16, .15, .16, 'sawtooth')); break;
    case 'tech': [523, 659, 784].forEach((f, i) => tone(f, t + i * .08, .4, .13, 'triangle')); break;
    case 'age': [262, 330, 392, 523, 659, 784].forEach((f, i) => { tone(f, t + i * .13, 1.2, .16, 'sawtooth'); tone(f / 2, t + i * .13, 1.2, .15, 'triangle'); }); break;
    case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .18, 1.6, .2, 'triangle')); break;
    case 'lose': [392, 349, 311, 262].forEach((f, i) => tone(f, t + i * .3, 1.3, .2, 'triangle')); break;
    case 'nuke': hiss(t, 5, 1, 1400, 30, .4, 'lowpass'); tone(50, t, 4, .9, 'sine', fx, 18); break;
    case 'siren': for (let i = 0; i < 3; i++) { tone(400, t + i * 1.1, 1, .2, 'sawtooth', fx, 800); } break;
  }
}
const SCALES = [[0, 2, 3, 7, 8], [0, 2, 3, 7, 10], [0, 2, 3, 5, 7, 9], [0, 2, 4, 7, 9]];
function compose() {
  let step = 0, note = 5; const beat = () => {
    if (C.state === 'running' && on.music) {
      const s = SCALES[Math.min(3, age >> 1)], t = C.currentTime + .05, f = n => 110 * Math.pow(2, (s[((n % s.length) + s.length) % s.length] + 12 * Math.floor(n / s.length)) / 12), type = ['triangle', 'triangle', 'sine', 'triangle'][Math.min(3, age >> 1)];
      if (step % 16 === 0) { const r = [0, 3, 2, 4][(step >> 4) % 4]; for (const n of [r, r + 2, r + 4]) tone(f(n), t, 7, .07, 'sine', mus); tone(f(r) / 2, t, 6, .13, 'sine', mus); }
      if (Math.random() < .52) { note = Math.max(3, Math.min(14, note + Math.round((Math.random() - .5) * 5))); tone(f(note), t, 1.4, .1, type, mus); if (Math.random() < .25) tone(f(note + 2), t + .2, 1.1, .06, type, mus); }
      if (war && step % 4 === 0) { tone(72, t, .3, .5, 'sine', mus, 40); if (step % 8 === 4) { tone(72, t + .2, .2, .35, 'sine', mus, 40); } } else if (age > 0 && step % 8 === 0) hiss(t, .1, .05, 300, 150, 1, 'bandpass', mus);
    } step++;
  }; timer = setInterval(beat, 430);
}
