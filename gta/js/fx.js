// TEHRAN 1405 – Effekte (Partikel, Bremsspuren) und prozeduraler Sound (Motor, Sirene, Radio im 6/8-Takt)
import { THREE, G, clamp } from './core.js';

const MAXP = 420, parts = [];
let pAdd, pAlp, skidGeo, skidPos, skidI = 0; const SK = 700;
function mkSys(scene, additive) {
  const base = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  const a = { pos: new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3), sr: new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3), col: new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4) };
  for (const k in a) a[k].setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', a.pos); geo.setAttribute('iSR', a.sr); geo.setAttribute('iCol', a.col);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute vec3 iPos; attribute vec3 iSR; attribute vec4 iCol; varying vec4 vC; varying vec2 vU; void main(){ vU = uv * 2. - 1.; vC = iCol; float c = cos(iSR.z), s = sin(iSR.z); vec2 p = position.xz * iSR.xy; p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); gl_Position = projectionMatrix * viewMatrix * vec4(iPos.x + p.x, iPos.y, iPos.z + p.y, 1.); }',
    fragmentShader: 'varying vec4 vC; varying vec2 vU; void main(){ float a = smoothstep(1., 0.15, length(vU)); gl_FragColor = vec4(vC.rgb, vC.a * a); }',
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = additive ? 6 : 5; scene.add(m); return { geo, a, n: 0 };
}
function P(o) { if (parts.length >= MAXP) parts.shift(); o.t = 0; parts.push(o); }
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
export const FX = {
  init(scene) {
    pAlp = mkSys(scene, false); pAdd = mkSys(scene, true);
    skidPos = new Float32Array(SK * 12); skidGeo = new THREE.BufferGeometry(); skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < SK; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); skidGeo.setIndex(ix);
    const m = new THREE.Mesh(skidGeo, new THREE.MeshBasicMaterial({ color: 0x0a0a0c, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  },
  smoke(x, y, z, dark = 0.3, s = 1) { P({ x, y, z, vx: rnd(0.6), vy: 1.6, vz: rnd(0.6), s: 0.8 * s, g: 1.6 * s, rot: rnd(3), life: 1.3 + Math.random() * 0.8, r: dark, gC: dark, b: dark, a: 0.5 }); },
  fire(x, y, z, s = 1) { P({ x: x + rnd(0.5), y, z: z + rnd(0.5), vx: rnd(0.8), vy: 2.5, vz: rnd(0.8), s: 1.3 * s, g: -0.6, rot: rnd(3), life: 0.35 + Math.random() * 0.35, r: 1, gC: 0.5 + Math.random() * 0.3, b: 0.1, a: 0.9, add: 1 }); },
  sparks(x, y, z, n = 6) { for (let i = 0; i < n; i++) P({ x, y, z, vx: rnd(9), vy: 2, vz: rnd(9), s: 0.3, g: -0.3, rot: 0, life: 0.2 + Math.random() * 0.25, r: 1, gC: 0.8, b: 0.4, a: 1, add: 1, drag: 3 }); },
  dust(x, z, n = 3) { for (let i = 0; i < n; i++) P({ x: x + rnd(0.6), y: 0.4, z: z + rnd(0.6), vx: rnd(1.2), vy: 0.6, vz: rnd(1.2), s: 0.9, g: 2.2, rot: rnd(3), life: 0.7 + Math.random() * 0.4, r: 0.75, gC: 0.72, b: 0.68, a: 0.28 }); },
  boom(x, z) {
    P({ x, y: 2.5, z, vx: 0, vy: 0, vz: 0, s: 5, g: 60, rot: 0, life: 0.28, r: 1, gC: 0.85, b: 0.6, a: 1, add: 1 });
    for (let i = 0; i < 26; i++) P({ x: x + rnd(1.5), y: 1 + Math.random() * 2, z: z + rnd(1.5), vx: rnd(7), vy: 3, vz: rnd(7), s: 2 + Math.random() * 2, g: 2, rot: rnd(3), life: 0.5 + Math.random() * 0.6, r: 1, gC: 0.45 + Math.random() * 0.35, b: 0.08, a: 1, add: 1, drag: 2.5 });
    for (let i = 0; i < 16; i++) P({ x: x + rnd(2), y: 2 + Math.random() * 3, z: z + rnd(2), vx: rnd(3), vy: 2.5, vz: rnd(3), s: 2.5, g: 3, rot: rnd(3), life: 1.6 + Math.random() * 1.4, r: 0.1, gC: 0.1, b: 0.1, a: 0.7 });
  },
  tracer(x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); P({ x: (x0 + x1) / 2, y: 1.4, z: (z0 + z1) / 2, vx: 0, vy: 0, vz: 0, s: 0.28, sx: l, g: 0, rot: Math.atan2(dz, dx), life: 0.09, r: 1, gC: 0.9, b: 0.55, a: 1, add: 1 }); P({ x: x0, y: 1.5, z: z0, vx: 0, vy: 0, vz: 0, s: 1.6, g: 0, rot: 0, life: 0.06, r: 1, gC: 0.85, b: 0.5, a: 1, add: 1 }); },
  glint(x, z, r = 1, gC = 0.85, b = 0.3) { for (let i = 0; i < 12; i++) P({ x, y: 1.2, z, vx: rnd(4), vy: 2, vz: rnd(4), s: 0.5, g: -0.5, rot: 0, life: 0.5 + Math.random() * 0.3, r, gC, b, a: 1, add: 1, drag: 2 }); },
  skid(x0, z0, x1, z1, w = 0.24) {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 0.02 || l > 4) return; const nx = -dz / l * w / 2, nz = dx / l * w / 2, o = skidI * 12, y = 0.045;
    skidPos.set([x0 - nx, y, z0 - nz, x0 + nx, y, z0 + nz, x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz], o); skidI = (skidI + 1) % SK; skidGeo.attributes.position.needsUpdate = true;
  },
  update(dt) {
    pAdd.n = pAlp.n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; if (p.t >= p.life) { parts.splice(i, 1); continue; }
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s = Math.max(0.05, p.s + p.g * dt);
      const S = p.add ? pAdd : pAlp, n = S.n++, f = 1 - p.t / p.life;
      S.a.pos.array.set([p.x, p.y, p.z], n * 3); S.a.sr.array.set([p.sx || p.s, p.s, p.rot], n * 3); S.a.col.array.set([p.r, p.gC, p.b, p.a * f], n * 4);
    }
    for (const S of [pAdd, pAlp]) { S.geo.instanceCount = S.n; S.a.pos.needsUpdate = S.a.sr.needsUpdate = S.a.col.needsUpdate = true; }
  },
};

/* ---------------- Sound ---------------- */
const CENTS = [0, 150, 300, 500, 700, 800, 1000, 1200, 1350, 1500, 1700];   // Dastgah-Shur-artige Skala (mit Koron-Viertelton)
export const Sfx = {
  ctx: null, on: true, radioOn: true, vol: 1,
  init() {
    if (this.ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    let c; try { c = this.ctx = new AC(); } catch (e) { return; }
    const M = this.master = c.createGain(); M.gain.value = 0.75; const comp = c.createDynamicsCompressor(); M.connect(comp); comp.connect(c.destination);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const G_ = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; }, O = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
    // Motor
    this.e1 = O('sawtooth', 60); this.e2 = O('square', 30); this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 500; this.eg = G_(); const e2g = G_(0.5);
    this.e1.connect(this.ef); this.e2.connect(e2g); e2g.connect(this.ef); this.ef.connect(this.eg); this.eg.connect(M);
    // Reifen
    const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; ns.start(); const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 1150; bf.Q.value = 2.2; this.sg = G_(); ns.connect(bf); bf.connect(this.sg); this.sg.connect(M);
    // Sirene, Hupe
    this.so = O('triangle', 700); this.sig = G_(); const sf = c.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 2200; this.so.connect(sf); sf.connect(this.sig); this.sig.connect(M);
    this.hg = G_(); const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 1900; O('square', 415).connect(hf); O('square', 522).connect(hf); hf.connect(this.hg); this.hg.connect(M);
    // Radio
    this.rg = G_(); const rl = c.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 5200; const dl = c.createDelay(0.6); dl.delayTime.value = 0.285; const fb = G_(0.28);
    this.rbus = G_(1); this.rbus.connect(rl); rl.connect(this.rg); this.rbus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(rl); this.rg.connect(M);
    this.rT = c.currentTime + 0.1; this.rStep = 0; this.deg = 4;
  },
  tone(f, dur, type = 'sine', vol = 0.3, to = 0, when = 0, dest) {
    const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  burst(dur, vol, type, freq, when = 0, dest) {
    const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime + when, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(dest || this.master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  },
  play(n, v = 1) {
    if (!this.ctx) return;
    if (n === 'crash') { this.burst(0.32, 0.55 * v, 'lowpass', 900 + v * 600); this.tone(90, 0.18, 'sine', 0.5 * v, 45); }
    else if (n === 'shot') { this.burst(0.13, 0.5 * v, 'highpass', 900); this.tone(170, 0.12, 'triangle', 0.5 * v, 50); }
    else if (n === 'boom') { this.burst(1.5, 0.9, 'lowpass', 320); this.tone(70, 0.9, 'sine', 0.8, 30); }
    else if (n === 'coin') { this.tone(1318, 0.09, 'square', 0.12); this.tone(1760, 0.28, 'square', 0.12, 0, 0.08); }
    else if (n === 'cash') { [1046, 1568, 2093].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, 0, i * 0.07)); }
    else if (n === 'door') { this.tone(120, 0.09, 'sine', 0.5, 60); this.burst(0.05, 0.15, 'lowpass', 500); }
    else if (n === 'pass') { [0, 3, 4, 7, 9].forEach((d, i) => this.tone(294 * Math.pow(2, CENTS[d] / 1200), 0.5, 'triangle', 0.22, 0, i * 0.11)); }
    else if (n === 'fail') { [4, 2, 0].forEach((d, i) => this.tone(196 * Math.pow(2, CENTS[d] / 1200), 0.45, 'sawtooth', 0.13, 0, i * 0.2)); }
    else if (n === 'ring') { for (let i = 0; i < 2; i++) { this.tone(440, 0.3, 'sine', 0.1 * v, 0, i * 0.45); this.tone(480, 0.3, 'sine', 0.1 * v, 0, i * 0.45); } }
    else if (n === 'star') { this.tone(880, 0.1, 'square', 0.1); this.tone(660, 0.16, 'square', 0.1, 0, 0.1); }
    else if (n === 'ped') { this.tone(200, 0.12, 'sine', 0.4, 80); this.burst(0.08, 0.2, 'lowpass', 700); }
  },
  radio() {
    const c = this.ctx, E = [0.192, 0.27, 0.145][this.sender || 0]; while (this.rT < c.currentTime + 0.25) {
      const s = this.rStep % 6, bar = Math.floor(this.rStep / 6), w = this.rT - c.currentTime, B = this.rbus, base = [220, 174.6, 261.6][this.sender || 0];
      if (s === 0 || s === 3) this.tone(98, 0.2, 'sine', s ? 0.5 : 0.7, 55, w, B); else this.burst(0.05, s === 1 ? 0.07 : 0.16, 'bandpass', 3200, w, B);
      if (s === 0) { const root = [0, 0, 3, 0, 4, 3, 1, 0][bar % 8]; this.tone(base / 2 * Math.pow(2, CENTS[root] / 1200), E * 5.5, 'triangle', 0.3, 0, w, B); }
      const mask = [[1, 0, 1, 1, 0, 1], [1, 1, 0, 1, 0, 1], [1, 0, 0, 1, 1, 1], [1, 0, 1, 0, 0, 0]][(bar * 7 + Math.floor(bar / 4)) % 4];
      if (mask[s]) {
        if (bar % 4 === 3 && s >= 3) this.deg += this.deg > 0 ? -1 : 0; else this.deg = clamp(this.deg + Math.round((Math.random() - 0.5) * 3.2), 0, 10);
        if (bar % 8 === 7 && s === 3) this.deg = 0;
        const f = base * Math.pow(2, CENTS[this.deg] / 1200);
        this.tone(f, 0.55, 'triangle', 0.2, 0, w, B); this.tone(f * 2.003, 0.3, 'sine', 0.07, 0, w, B); if (Math.random() < 0.3) this.tone(f, 0.3, 'triangle', 0.12, 0, w + E / 2, B);
      }
      this.rT += E; this.rStep++;
    }
  },
  frame(dt, s) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, on = this.on && !G.paused ? 1 : 0;
    this.master.gain.setTargetAtTime(on * 0.75, t, 0.05);
    if (s.inCar) { const gears = 4, x = clamp(s.frac, 0, 0.999) * gears, rpm = 0.25 + 0.75 * (x - Math.floor(x)) * (0.7 + 0.3 * Math.floor(x) / gears) + Math.floor(x) * 0.04, f = 48 + rpm * 105 * s.pitch; this.e1.frequency.setTargetAtTime(f, t, 0.05); this.e2.frequency.setTargetAtTime(f / 2, t, 0.05); this.ef.frequency.setTargetAtTime(300 + rpm * 900 + s.thr * 500, t, 0.08); this.eg.gain.setTargetAtTime(0.1 + s.thr * 0.07, t, 0.08); }
    else this.eg.gain.setTargetAtTime(0, t, 0.1);
    this.sg.gain.setTargetAtTime(clamp(s.slide, 0, 1) * 0.3, t, 0.05);
    this.so.frequency.setValueAtTime(640 + 330 * (0.5 + 0.5 * Math.sin(G.t * 4.2)), t); this.sig.gain.setTargetAtTime(s.siren * 0.13, t, 0.1);
    this.hg.gain.setTargetAtTime(s.horn ? 0.12 : 0, t, 0.015);
    const rOn = this.radioOn && s.inCar && on; this.rg.gain.setTargetAtTime(rOn ? 0.5 : 0, t, 0.25);
    if (rOn) this.radio(); else this.rT = Math.max(this.rT, t + 0.1);
  },
};
