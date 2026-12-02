// DOORS 3D — Ses motoru. Tamamı Web Audio ile sentezlenir (örnek dosya yok):
// HRTF 3D konumlandırma, odaya göre yankı, yüzeye göre adım sesi, Doppler'lı Rush/Ambush vb.
'use strict';
const Snd = (() => {
const vol = { master: 0.9, sfx: 1, music: 0.6 };
let C = null, master, comp, sfxG, musG, musicMode = 'off', musTimer = null, musNext = 0, musStep = 0, eyesV = null, dry, wetIn, rev, revG, white, brown, pink, ambNode = null, ambG = null, hum = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const ok = () => !!C;

function distCurve(k) { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }
function makeIR(sec, decay) {
  const len = Math.floor(C.sampleRate * sec), ir = C.createBuffer(2, len, C.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.5 - t * 0.42); d[i] = lp * Math.pow(1 - t, decay) * 2.2; } }
  return ir;
}
function init() {
  if (C) { try { if (C.state === 'suspended') C.resume(); } catch (e) {} return; }
  try {
    C = new (window.AudioContext || window.webkitAudioContext)();
    comp = C.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(C.destination);
    master = C.createGain(); master.gain.value = vol.master; master.connect(comp);
    sfxG = C.createGain(); sfxG.gain.value = vol.sfx; sfxG.connect(master); musG = C.createGain(); musG.gain.value = vol.music; musG.connect(master);
    dry = C.createGain(); dry.connect(sfxG);
    wetIn = C.createGain(); wetIn.gain.value = 0.55; rev = C.createConvolver(); rev.buffer = makeIR(1.6, 2.6); revG = C.createGain(); revG.gain.value = 0.38; wetIn.connect(rev); rev.connect(revG); revG.connect(sfxG);
    dry.connect(wetIn);
    const nl = C.sampleRate * 3;
    white = C.createBuffer(1, nl, C.sampleRate); const w = white.getChannelData(0); for (let i = 0; i < nl; i++) w[i] = Math.random() * 2 - 1;
    brown = C.createBuffer(1, nl, C.sampleRate); const b = brown.getChannelData(0); let l = 0; for (let i = 0; i < nl; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = l * 3.5; }
    pink = C.createBuffer(1, nl, C.sampleRate); const p = pink.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < nl; i++) { const x = Math.random() * 2 - 1; b0 = 0.99765 * b0 + x * 0.099046; b1 = 0.963 * b1 + x * 0.2965164; b2 = 0.57 * b2 + x * 1.0526913; p[i] = (b0 + b1 + b2 + x * 0.1848) * 0.2; }
    // oda tonu: kısık uğultu + 100Hz floresan/balast vızıltısı
    const n = C.createBufferSource(); n.buffer = brown; n.loop = true; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; ambG = C.createGain(); ambG.gain.value = 0.07; n.connect(lp); lp.connect(ambG); ambG.connect(dry); n.start();
    const h1 = C.createOscillator(); h1.frequency.value = 100; const h2 = C.createOscillator(); h2.frequency.value = 50; const hg = C.createGain(); hg.gain.value = 0.0035; h1.connect(hg); h2.connect(hg); hg.connect(dry); h1.start(); h2.start(); hum = hg;
  } catch (e) { C = null; }
}
// ---- dinleyici
function listener(x, y, z, yaw, pitch) {
  if (!C) return; const L = C.listener, t = C.currentTime;
  const fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch);
  try {
    if (L.positionX) { L.positionX.setTargetAtTime(x, t, .03); L.positionY.setTargetAtTime(y, t, .03); L.positionZ.setTargetAtTime(z, t, .03); L.forwardX.setTargetAtTime(fx, t, .03); L.forwardY.setTargetAtTime(fy, t, .03); L.forwardZ.setTargetAtTime(fz, t, .03); L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(x, y, z); L.setOrientation(fx, fy, fz, 0, 1, 0); }
  } catch (e) {}
}
function setRoom(size, dark, kind) {
  if (!C) return;
  rev.buffer = makeIR(clamp(0.8 + size * 0.045, 0.9, 3.4), kind === 'tile' ? 2.0 : 2.7);
  const t = C.currentTime; revG.gain.setTargetAtTime(kind === 'carpet' ? 0.26 : kind === 'tile' ? 0.5 : 0.38, t, .1);
  ambG.gain.setTargetAtTime(dark ? 0.1 : 0.06, t, .5);
}
function pannerAt(p) {
  const n = C.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 1.6; n.rolloffFactor = 1.35; n.maxDistance = 90;
  if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z);
  n.connect(dry); return n;
}
function out(p, m) { return m ? musG : p ? pannerAt(p) : dry; }

// ---- yapı taşları
function nb(o) {
  if (!C) return null; const t = C.currentTime + (o.delay || 0), d = o.d || .1;
  const s = C.createBufferSource(); s.buffer = o.buf === 'brown' ? brown : o.buf === 'pink' ? pink : white; s.loop = true;
  const f = C.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + d); f.Q.value = o.q || 1;
  const g = C.createGain(), a = o.a || .004; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, o.v || .2), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(f); f.connect(g); g.connect(out(o.p, o.m)); s.start(t, Math.random() * 2); s.stop(t + d + .05); return s;
}
function tn(o) {
  if (!C) return null; const t = C.currentTime + (o.delay || 0), d = o.d || .2;
  const os = C.createOscillator(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d);
  const g = C.createGain(), a = o.a || .01; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, o.v || .1), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  let node = os; if (o.lp) { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; os.connect(f); node = f; }
  if (o.vib) { const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + d + .05); }
  if (o.dist) { const w = C.createWaveShaper(); w.curve = distCurve(o.dist); node.connect(w); node = w; }
  node.connect(g); g.connect(out(o.p, o.m)); os.start(t); os.stop(t + d + .05); return os;
}

// ---- efektler  (p = {x,y,z} verilirse uzamsal)
const S = {
  step(surf, run, p) {
    if (!C) return; const v = (run ? 1.25 : 1) * rnd(.85, 1.1), pr = rnd(.9, 1.15);
    if (surf === 'carpet') { nb({ d: .13, f: 380 * pr, q: .7, type: 'lowpass', v: .12 * v, a: .006, p, buf: 'pink' }); nb({ d: .07, f: 1500, q: .6, v: .012, p }); }
    else if (surf === 'tile') { nb({ d: .09, f: 2400 * pr, q: 1.2, v: .075 * v, p }); nb({ d: .12, f: 700 * pr, q: .8, type: 'lowpass', v: .2 * v, p }); tn({ f: 120 * pr, to: 65, d: .08, v: .1 * v, p }); }
    else { nb({ d: .11, f: 650 * pr, q: .9, type: 'lowpass', v: .22 * v, a: .003, p, buf: 'pink' }); nb({ d: .05, f: 2100 * pr, q: .8, v: .045 * v, p }); tn({ f: 95 * pr, to: 52, d: .1, v: .12 * v, p }); if (Math.random() < .13) tn({ f: rnd(300, 520), to: rnd(180, 260), d: .22, type: 'sawtooth', v: .014, lp: 650, p, a: .03 }); }
  },
  door(p) {
    tn({ f: 118, to: 205, d: .95, type: 'sawtooth', v: .06, lp: 650, vib: [10, 8], a: .09, p }); tn({ f: 233, to: 370, d: .85, type: 'sawtooth', v: .02, lp: 1100, vib: [13, 18], a: .1, p });
    nb({ d: .9, f: 700, to: 1700, q: 8, v: .045, a: .12, p }); nb({ d: .05, f: 3800, type: 'highpass', v: .13, delay: .02, p }); nb({ d: .12, f: 220, type: 'lowpass', v: .2, delay: .02, p });
    tn({ f: 62, to: 40, d: .22, v: .22, delay: .92, p }); nb({ d: .35, f: 400, type: 'lowpass', v: .12, delay: .92, p });
  },
  doorFast(p) { nb({ d: .05, f: 3600, type: 'highpass', v: .14, p }); tn({ f: 110, to: 190, d: .3, type: 'sawtooth', v: .05, lp: 700, p }); tn({ f: 62, to: 40, d: .2, v: .25, delay: .28, p }); },
  closetOpen(p) { nb({ d: .2, f: 320, to: 230, q: 2, v: .22, p }); tn({ f: 125, to: 85, d: .15, type: 'triangle', v: .12, p }); nb({ d: .35, f: 850, to: 480, q: 7, v: .035, a: .07, p }); },
  closetClose(p) { nb({ d: .07, f: 280, type: 'lowpass', v: .3, p }); tn({ f: 110, to: 60, d: .12, v: .22, p }); nb({ d: .04, f: 2400, v: .06, p }); },
  drawer(p) { nb({ d: .45, f: 800, to: 330, q: 3, v: .15, a: .05, p, buf: 'pink' }); nb({ d: .3, f: 1800, q: 5, v: .02, a: .1, p }); tn({ f: 100, to: 60, d: .14, type: 'triangle', v: .12, delay: .42, p }); },
  key(p) { [3100, 4300, 5200, 3700].forEach((f, i) => tn({ f, d: .5, v: .05, delay: i * .04, p })); nb({ d: .07, f: 6000, type: 'highpass', v: .05, p }); },
  cloth(p) { nb({ d: .28, f: 2300, q: .6, v: .08, a: .06, p }); },
  paper(p) { nb({ d: .3, f: 3300, type: 'highpass', q: .5, v: .09, a: .03, p }); tn({ f: 90, to: 60, d: .1, v: .08, p }); },
  click() { tn({ f: 1900, to: 1400, d: .03, type: 'square', v: .03 }); nb({ d: .03, f: 4200, type: 'highpass', v: .05 }); },
  unlock(p) { tn({ f: 120, to: 70, d: .2, type: 'triangle', v: .2, p }); nb({ d: .05, f: 3800, type: 'highpass', v: .12, p }); nb({ d: .05, f: 3000, type: 'highpass', v: .1, delay: .13, p }); tn({ f: 70, to: 45, d: .18, v: .2, delay: .26, p }); },
  wrong() { tn({ f: 96, to: 78, d: .4, type: 'sawtooth', v: .08, lp: 380 }); },
  hurt() { tn({ f: 190, to: 80, d: .32, v: .2 }); nb({ d: .22, f: 400, type: 'lowpass', v: .22 }); },
  death() { nb({ d: .6, f: 260, type: 'lowpass', v: .8 }); tn({ f: 150, to: 38, d: 1.1, v: .45 }); tn({ f: 311, d: 1.4, type: 'sawtooth', v: .04, lp: 700, delay: .05 }); tn({ f: 330, d: 1.4, type: 'sawtooth', v: .04, lp: 700, delay: .05 }); tn({ f: 4000, d: 2.5, v: .012, a: .3 }); },
  buzz() { nb({ d: .06, f: 5200, type: 'highpass', v: .06 }); tn({ f: 120, d: .06, type: 'square', v: .02, lp: 900 }); },
  zap(p) { nb({ d: .25, f: 4500, type: 'highpass', v: .16, a: .002, p }); tn({ f: 60, d: .3, type: 'sawtooth', v: .07, lp: 300, p }); },
  psst(p) { nb({ d: .33, f: 5200, type: 'highpass', q: .5, v: .16, a: .06, p }); nb({ d: .3, f: 2800, q: 1.5, v: .05, a: .08, p }); },
  screech(p) { tn({ f: 2700, to: 1100, d: .6, type: 'sawtooth', v: .17, vib: [42, 240], a: .015, p, dist: 20 }); tn({ f: 1800, to: 700, d: .55, type: 'square', v: .06, vib: [31, 160], p }); nb({ d: .55, f: 3600, type: 'highpass', v: .22, p }); },
  screechGone() { tn({ f: 900, to: 280, d: .3, type: 'triangle', v: .07 }); nb({ d: .2, f: 2000, q: 1, v: .06 }); },
  creak(p) { tn({ f: rnd(55, 95), to: rnd(95, 150), d: rnd(.5, 1.1), type: 'sawtooth', v: .028, lp: 480, vib: [8, 6], a: .15, p }); nb({ d: .7, f: 900, to: 450, q: 9, v: .012, a: .2, p }); },
  thud(p) { tn({ f: 70, to: 38, d: .3, v: .22, p }); nb({ d: .25, f: 160, type: 'lowpass', v: .2, p }); },
  whisper(p) { nb({ d: 1.2, f: 2400, to: 1700, q: 2, v: .035, a: .4, p, buf: 'pink' }); },
  heart(v) { tn({ f: 62, to: 38, d: .22, v: .6 * v, a: .01 }); tn({ f: 56, to: 36, d: .2, v: .38 * v, delay: .2, a: .01 }); },
  whoosh(p) { nb({ d: .9, f: 260, to: 2200, q: 1.2, v: .24, a: .3, p }); },
  seekStep(v, p) { nb({ d: .18, f: 210, type: 'lowpass', q: .8, v: .5 * v, p, buf: 'brown' }); tn({ f: 68, to: 38, d: .16, v: .34 * v, p }); nb({ d: .12, f: 900, to: 400, q: 3, v: .08 * v, p }); },
  seekRoar(p) { tn({ f: 75, to: 46, d: 1.6, type: 'sawtooth', v: .2, lp: 600, vib: [22, 14], a: .1, p }); nb({ d: 1.3, f: 520, to: 190, q: 2, v: .18, a: .1, p }); tn({ f: 1500, to: 520, d: 1, type: 'sawtooth', v: .06, vib: [30, 100], delay: .1, p, dist: 12 }); },
  // asansör
  elevDing() { [1318, 1760, 2637].forEach((f, i) => { tn({ f, d: 1.8, v: .1 / (i + 1), a: .004 }); tn({ f: f * 2.76, d: .6, v: .02 / (i + 1), a: .003 }); }); },
  elevClick() { tn({ f: 2200, to: 1500, d: .04, type: 'square', v: .03 }); nb({ d: .04, f: 3500, type: 'highpass', v: .06 }); },
  elevSlide(p, dur) { nb({ d: dur || 1.6, f: 260, to: 700, q: 2, v: .12, a: .2, p, buf: 'pink' }); tn({ f: 55, to: 70, d: dur || 1.6, type: 'sawtooth', v: .03, lp: 220, a: .2, p }); },
  elevDoorClose(p) { nb({ d: 1.5, f: 700, to: 260, q: 2, v: .12, a: .2, p, buf: 'pink' }); tn({ f: 70, to: 45, d: .25, v: .25, delay: 1.45, p }); nb({ d: .3, f: 220, type: 'lowpass', v: .25, delay: 1.45, p }); },
  lever(p) { nb({ d: .12, f: 900, to: 300, q: 4, v: .25, p }); tn({ f: 160, to: 70, d: .2, type: 'triangle', v: .3, p }); tn({ f: 70, to: 40, d: .3, v: .3, delay: .18, p }); nb({ d: .05, f: 3000, type: 'highpass', v: .1, delay: .17, p }); },
  power(p) { tn({ f: 50, to: 120, d: 1.4, type: 'sawtooth', v: .12, lp: 300, a: .5, p }); nb({ d: 1.2, f: 200, to: 1800, q: 1.5, v: .12, a: .6, p }); [0, .35, .7].forEach(d => nb({ d: .06, f: 4500, type: 'highpass', v: .12, delay: d, p })); },
  iron(p) { tn({ f: 55, to: 38, d: 1.6, type: 'sawtooth', v: .14, lp: 280, vib: [6, 4], a: .1, p }); nb({ d: 1.5, f: 500, to: 220, q: 8, v: .06, a: .15, p }); nb({ d: .4, f: 150, type: 'lowpass', v: .4, delay: 1.45, p }); tn({ f: 48, to: 30, d: .4, v: .4, delay: 1.45, p }); },
  ironLocked(p) { nb({ d: .09, f: 1400, q: 6, v: .22, p }); tn({ f: 90, to: 60, d: .15, v: .3, p }); nb({ d: .12, f: 300, type: 'lowpass', v: .25, delay: .08, p }); },
  stairStep(run, p) { nb({ d: .1, f: 900, to: 400, q: 1.5, v: .18 * (run ? 1.2 : 1), p }); tn({ f: 80, to: 48, d: .1, v: .15, p }); },
  pick(p) { tn({ f: 880, to: 1320, d: .12, type: 'triangle', v: .08, p }); nb({ d: .1, f: 3800, type: 'highpass', v: .04, p }); },
  heal(p) { [523, 659, 784].forEach((f, i) => tn({ f, d: .5, v: .07, delay: i * .08, a: .02, p })); },
  win() { [392, 494, 587, 784].forEach((f, i) => { tn({ f, d: 2.2, v: .1, delay: i * .22, a: .03 }); tn({ f: f / 2, d: 2.2, v: .05, delay: i * .22, type: 'triangle' }); }); },
  eyesHit() { tn({ f: 420, to: 160, d: .3, type: 'sawtooth', v: .09, lp: 900, vib: [38, 30] }); },
  seekCatch() { nb({ d: .5, f: 300, type: 'lowpass', v: .9 }); tn({ f: 90, to: 30, d: 1.2, v: .6 }); tn({ f: 1400, to: 300, d: .8, type: 'sawtooth', v: .12, dist: 30 }); },
};
// ---- Eyes: bakınca yükselen uğultu
function eyesStart() {
  if (!C || eyesV) return; const t = C.currentTime, g = C.createGain(); g.gain.value = 0; g.connect(dry);
  const a = C.createOscillator(), b = C.createOscillator(), f = C.createBiquadFilter(); a.type = b.type = 'sawtooth'; a.frequency.value = 110; b.frequency.value = 116.5; f.type = 'lowpass'; f.frequency.value = 500;
  a.connect(f); b.connect(f); f.connect(g); a.start(); b.start();
  const n = C.createBufferSource(); n.buffer = white; n.loop = true; const nf = C.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 4000; const ng = C.createGain(); ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(g); n.start();
  eyesV = { g, a, b, f, n, ng };
}
function eyesSet(level, gazing) {
  if (!C) return; if (!eyesV && level > 0) eyesStart(); if (!eyesV) return; const t = C.currentTime;
  eyesV.g.gain.setTargetAtTime(Math.min(.35, level * .35), t, .12); eyesV.f.frequency.setTargetAtTime(300 + (gazing ? 1800 : 100), t, .15); eyesV.ng.gain.setTargetAtTime(gazing ? .35 : 0, t, .1);
  eyesV.a.frequency.setTargetAtTime(gazing ? 150 : 110, t, .3); eyesV.b.frequency.setTargetAtTime(gazing ? 163 : 116.5, t, .3);
  if (level <= 0.001) { const e = eyesV; eyesV = null; setTimeout(() => { try { e.a.stop(); e.b.stop(); e.n.stop(); e.g.disconnect(); } catch (x) {} }, 600); }
}
// ---- Müzik motoru (tamamı sentez): lobi / oyun / kovalamaca
const mt = (o) => tn(Object.assign({ m: 1 }, o)), mn = (o) => nb(Object.assign({ m: 1 }, o));
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = [[48, 55, 59, 64], [45, 52, 55, 60], [50, 57, 60, 65], [43, 50, 53, 59]], PENT = [0, 2, 4, 7, 9];
function musSched(t, mode, st) {
  const d = t - C.currentTime;
  if (mode === 'lobby') {
    const ci = Math.floor(st / 16) % 4, ch = CH[ci];
    if (st % 16 === 0) ch.forEach((m, i) => { mt({ f: mf(m + 12), d: 8, v: .028, type: 'triangle', a: 1.6, lp: 1400, delay: d, vib: [4.5, 1.2] }); });
    if (st % 8 === 0) mt({ f: mf(ch[0] - 12), d: 3, v: .09, type: 'sine', a: .05, delay: d });
    if (st % 2 === 0 && Math.random() < .42) { const m = ch[0] + 24 + PENT[(Math.random() * 5) | 0]; mt({ f: mf(m), d: 1.4, v: .05, type: 'sine', a: .008, delay: d }); mt({ f: mf(m) * 2, d: .5, v: .012, type: 'sine', a: .004, delay: d }); }
    if (st % 4 === 2) mn({ d: .05, f: 7000, type: 'highpass', v: .006, delay: d });
  } else if (mode === 'game') {
    if (Math.random() < .17) mt({ f: mf(30 + ((Math.random() * 5) | 0) * 2), d: 9, v: .05, type: 'sawtooth', a: 3, lp: 220, vib: [.3, 2], delay: d });
    if (Math.random() < .09) mt({ f: rnd(1300, 2600), d: 4, v: .006, type: 'sine', a: 1.2, delay: d, vib: [5, 14] });
    if (Math.random() < .05) mn({ d: 2.5, f: 600, to: 200, q: 3, v: .02, a: 1, delay: d, buf: 'pink' });
  } else if (mode === 'chase') {
    const b = st % 16;
    if (b % 4 === 0) { mt({ f: 130, to: 40, d: .2, v: .32, a: .003, delay: d }); mt({ f: mf([33, 33, 36, 31][Math.floor(st / 16) % 4]), d: .55, v: .1, type: 'sawtooth', lp: 380, delay: d }); }
    if (b % 2 === 1) mn({ d: .04, f: 7500, type: 'highpass', v: .045, delay: d });
    if (b === 6 || b === 14) mn({ d: .12, f: 1800, q: 1, v: .04, delay: d });
    if (st % 32 === 0) { mt({ f: 466, d: 3.4, v: .03, type: 'sawtooth', lp: 1300, a: 2.6, vib: [6, 8], delay: d }); mt({ f: 494, d: 3.4, v: .03, type: 'sawtooth', lp: 1300, a: 2.6, vib: [6, 8], delay: d }); }
  }
}
function musTick() {
  if (!C || musicMode === 'off') return; const sl = musicMode === 'lobby' ? .5 : musicMode === 'chase' ? .15 : 1.2;
  if (musNext < C.currentTime) musNext = C.currentTime + .05;
  while (musNext < C.currentTime + .7) { musSched(musNext, musicMode, musStep++); musNext += sl; }
}
function setMusicMode(m) {
  if (m === musicMode) return; musicMode = m; musStep = 0; musNext = 0;
  if (!C) return; if (musTimer) { clearInterval(musTimer); musTimer = null; }
  if (m !== 'off') { musTimer = setInterval(musTick, 120); musTick(); }
}
function setVol(o) {
  Object.assign(vol, o); if (!C) return; const t = C.currentTime;
  master.gain.setTargetAtTime(vol.master, t, .05); sfxG.gain.setTargetAtTime(vol.sfx, t, .05); musG.gain.setTargetAtTime(vol.music, t, .05);
}

// ---- asansör uğultusu (hareket sırasında)
function elevStart() {
  if (!C || hum && hum._el) return; const t = C.currentTime;
  const o1 = C.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 48; const o2 = C.createOscillator(); o2.type = 'sine'; o2.frequency.value = 32; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190;
  const n = C.createBufferSource(); n.buffer = brown; n.loop = true; const g = C.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.22, t, 1.2); o1.connect(lp); o2.connect(lp); n.connect(lp); lp.connect(g); g.connect(dry); o1.start(); o2.start(); n.start();
  const lfo = C.createOscillator(); lfo.frequency.value = 6; const lg = C.createGain(); lg.gain.value = 4; lfo.connect(lg); lg.connect(o1.frequency); lfo.start();
  hum._el = { g, o1, o2, n, lfo };
}
function elevStop() {
  if (!C || !hum || !hum._el) return; const e = hum._el; hum._el = null; const t = C.currentTime; e.g.gain.setTargetAtTime(0, t, .4);
  setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.n.stop(); e.lfo.stop(); } catch (x) {} }, 2200);
}
// ---- Rush / Ambush sürekli sesi (uzamsal + Doppler)
function voiceStart(kind) {
  if (!C) return null; const v = { kind, ok: true };
  const pan = C.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 4; pan.rolloffFactor = 1.1; pan.maxDistance = 120; pan.connect(dry); v.pan = pan;
  const bus = C.createGain(); bus.gain.value = 1; bus.connect(pan); v.bus = bus;
  const mk = (buf, type, f, q) => { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; const g = C.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(bus); s.start(0, Math.random() * 2); return { s, fl, g }; };
  v.rum = mk(brown, 'lowpass', 180); v.air = mk(white, 'bandpass', 500, .7);
  const base = kind === 'ambush' ? 150 : 215; v.base = base;
  v.o1 = C.createOscillator(); v.o1.type = 'sawtooth'; v.o1.frequency.value = base; v.o2 = C.createOscillator(); v.o2.type = 'sawtooth'; v.o2.frequency.value = base * 1.021; v.o3 = C.createOscillator(); v.o3.type = 'square'; v.o3.frequency.value = base * .5;
  const ws = C.createWaveShaper(); ws.curve = distCurve(kind === 'ambush' ? 70 : 45); v.lpf = C.createBiquadFilter(); v.lpf.type = 'lowpass'; v.lpf.frequency.value = 1500; v.gs = C.createGain(); v.gs.gain.value = 0;
  v.o1.connect(ws); v.o2.connect(ws); v.o3.connect(ws); ws.connect(v.lpf); v.lpf.connect(v.gs); v.gs.connect(bus);
  const lfo = C.createOscillator(); lfo.frequency.value = kind === 'ambush' ? 9 : 14; const lg = C.createGain(); lg.gain.value = 12; lfo.connect(lg); lg.connect(v.o1.frequency); lfo.start(); v.lfo = lfo;
  v.o1.start(); v.o2.start(); v.o3.start();
  v.sub = C.createOscillator(); v.sub.type = 'sine'; v.sub.frequency.value = 38; v.gsub = C.createGain(); v.gsub.gain.value = 0; v.sub.connect(v.gsub); v.gsub.connect(bus); v.sub.start();
  return v;
}
function voiceSet(v, mode, p, pos, vr) {
  if (!v || !C) return; const t = C.currentTime, k = .05;
  if (pos) { if (v.pan.positionX) { v.pan.positionX.setTargetAtTime(pos.x, t, .02); v.pan.positionY.setTargetAtTime(pos.y, t, .02); v.pan.positionZ.setTargetAtTime(pos.z, t, .02); } else v.pan.setPosition(pos.x, pos.y, pos.z); }
  if (mode === 'warn') { v.rum.g.gain.setTargetAtTime(.04 + .5 * p * p, t, k); v.gsub.gain.setTargetAtTime(.28 * p * p, t, k); v.air.g.gain.setTargetAtTime(.08 * p, t, k); v.gs.gain.setTargetAtTime(.02 * p * p, t, k); v.air.fl.frequency.setTargetAtTime(300 + 500 * p, t, k); }
  else {
    const dop = clamp(343 / (343 - clamp(vr || 0, -60, 60)), .7, 1.4);
    v.rum.g.gain.setTargetAtTime(.5, t, k); v.gsub.gain.setTargetAtTime(.4, t, k);
    v.air.g.gain.setTargetAtTime(.7 * Math.pow(p, 1.1), t, k); v.air.fl.frequency.setTargetAtTime(300 + p * 1500, t, k);
    v.gs.gain.setTargetAtTime(.5 * Math.pow(p, 1.3) + .08, t, k); v.lpf.frequency.setTargetAtTime(700 + p * 2600, t, k);
    v.o1.frequency.setTargetAtTime(v.base * dop, t, k); v.o2.frequency.setTargetAtTime(v.base * 1.021 * dop, t, k); v.o3.frequency.setTargetAtTime(v.base * .5 * dop, t, k);
  }
}
function voiceStop(v) {
  if (!v || !C || !v.ok) return; v.ok = false; const t = C.currentTime; [v.rum.g, v.air.g, v.gs, v.gsub].forEach(g => g.gain.setTargetAtTime(0, t, .14));
  setTimeout(() => { try { v.rum.s.stop(); v.air.s.stop(); v.o1.stop(); v.o2.stop(); v.o3.stop(); v.sub.stop(); v.lfo.stop(); v.pan.disconnect(); } catch (e) {} }, 1200);
}
return { init, ok, listener, setRoom, S, nb, tn, voiceStart, voiceSet, voiceStop, elevStart, elevStop, setVol, setMusicMode, eyesSet, vol, resume() { if (C && C.state === 'suspended') C.resume(); } };
})();
if (typeof window !== 'undefined') window.Snd = Snd;
