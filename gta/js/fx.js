// TEHRAN 1405 – Effekte (Partikel, Bremsspuren) und prozeduraler Sound (Motor, Sirene, Radio im 6/8-Takt)
import { THREE, G, clamp, smooth } from './core.js';
import { Hoehe, hy, boden, hFlach, hNeig } from './hoehe.js';
import { U, fleck, lampe } from './licht.js';

const MAXP = 640, uH = { value: 1 }, uFl = { value: 0 }, parts = [];
let pAdd, pAlp, skidGeo, skidPos, skidI = 0; const SK = 700;
function mkSys(scene, additive) {
  const base = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  const a = { pos: new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3), sr: new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3), col: new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4), ex: new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4) };
  for (const k in a) a[k].setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', a.pos); geo.setAttribute('iSR', a.sr); geo.setAttribute('iCol', a.col); geo.setAttribute('iEx', a.ex);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { tR: U.tR, uH, uFl },
    vertexShader: `attribute vec3 iPos, iSR; attribute vec4 iCol, iEx; uniform float uFl; varying float vB; varying vec4 vC; varying vec2 vU, vW; varying vec3 vE; void main(){ vU = uv * 2. - 1.; vC = iCol; vE = iEx.xyz; float c = cos(iSR.z), s = sin(iSR.z); vec2 p = position.xz * iSR.xy; p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); vW = p / max(iSR.x, .01) * 2.;
 vec3 q = iPos; if (iEx.x > 2.5 || uFl > .5) q += vec3(p.x, 0., p.y); else q += vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * p.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * p.y; vB = q.y - iEx.w; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,      // die Wolken drehen sich zur Kamera; nur Leuchtspuren und die Sicht von oben bleiben flach
    fragmentShader: `uniform sampler2D tR; uniform float uH; varying float vB; varying vec4 vC; varying vec2 vU, vW; varying vec3 vE; void main(){ float d = length(vU), t = vE.z; vec3 k = pow(vC.rgb, vec3(2.2));
 if (vE.x > .5 && vE.x < 2.5) { float n = texture2D(tR, vU * .17 + vE.y + vec2(0., t * .06)).b * .62 + texture2D(tR, vU * .43 + vE.y * 3.1 - vec2(0., t * .1)).b * .38;
  if (vE.x < 1.5) { float a = smoothstep(.10, .55, 1.05 - d + (n - .5) * 1.7 - t * .42) * smoothstep(-.1, 1.1, vB); if (a * vC.a < .004) discard; float li = .5 + .55 * clamp(vW.y * .6 + (n - .45) * 1.8 + .35, 0., 1.4); gl_FragColor = vec4(k * li * uH, vC.a * a); return; }
  float h = (1. - d) * 1.5 + (n - .5) * 2.3 - t * 1.15; if (h < .02) discard; vec3 f = mix(vec3(.55,.06,.008), vec3(1.5,.42,.06), smoothstep(.05, .5, h)); f = mix(f, vec3(3.4,1.9,.65), smoothstep(.55, 1.4, h)); gl_FragColor = vec4(f, smoothstep(0., .22, h) * min(1., vC.a * 1.6)); return; }
 float a = smoothstep(1., .15, d); gl_FragColor = vec4(k * ${additive ? '4.5' : 'uH'}, vC.a * a); }`,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = additive ? 6 : 5; scene.add(m); return { geo, a, n: 0 };
}
function P(o) { if (parts.length >= MAXP) parts.shift(); const gb = boden(o.x, o.z); o.t = 0; o.sd = Math.random() * 7; o.gb = gb; o.y += o.abs ? 0 : gb; parts.push(o); }
const wellen = [], narben = []; let wellenI = 0, narbeI = 0, schildM = null;
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
export const FX = {
  init(scene) {
    pAlp = mkSys(scene, false); pAdd = mkSys(scene, true);
    skidPos = new Float32Array(SK * 12); skidGeo = new THREE.BufferGeometry(); skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < SK; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); skidGeo.setIndex(ix);
    const m = new THREE.Mesh(skidGeo, new THREE.MeshBasicMaterial({ color: 0x0a0a0c, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gd = c.createRadialGradient(32, 32, 0, 32, 32, 32); gd.addColorStop(0, 'rgba(255,255,255,1)'); gd.addColorStop(.45, 'rgba(255,255,255,.55)'); gd.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gd; c.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(cv), pl = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ku = new THREE.SphereGeometry(1, 32, 18);
    for (let i = 0; i < 3; i++) { const dom = new THREE.Mesh(ku, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = -normalize(p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float a; varying vec3 n, e; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(e))), 3.5); gl_FragColor = vec4(vec3(1.,.9,.76) * f * .55, a * a); }' })), gl = new THREE.Mesh(pl, fleck(lampe(new THREE.MeshBasicMaterial({ map: tx, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })), 1.2, 3)); dom.visible = gl.visible = false; dom.renderOrder = 7; gl.renderOrder = 3; scene.add(dom, gl); wellen.push({ dom, gl, t: 9, gr: 1 }); }
    for (let i = 0; i < 8; i++) { const n = new THREE.Mesh(pl, fleck(new THREE.MeshBasicMaterial({ map: tx, color: 0x050403, transparent: true, opacity: .8, depthWrite: false }), .5)); n.visible = false; n.renderOrder = 1; scene.add(n); narben.push(n); }
    schildM = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uZ: { value: 0 }, uR: { value: 9 }, uA: { value: 0 }, uTr: { value: 0 }, uD: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: 'varying vec3 o, n, e; void main(){ o = position; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = -normalize(p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float uZ, uR, uA, uTr; uniform vec3 uD; varying vec3 o, n, e;
vec2 hx(vec2 p){ vec2 s = vec2(1., 1.7320508), a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b; vec2 q = abs(g); return vec2(.5 - max(dot(q, s * .5), q.x), fract(sin(dot(floor((p - g) * 7. + .5), vec2(12.9898, 78.233))) * 43758.5453)); }
void main(){ vec3 a = abs(o); vec2 p = a.y > a.x && a.y > a.z ? o.xz / a.y : a.x > a.z ? o.zy / a.x : o.xy / a.z; p = atan(p) * 4.2; vec2 h = hx(p); float k = smoothstep(.055, .012, h.x), f = pow(1. - abs(dot(normalize(n), normalize(e))), 2.2), w = exp(-pow((acos(clamp(dot(normalize(o), uD), -1., 1.)) - (1. - uTr) * 2.6) * 4., 2.)) * uTr, fl = .5 + .5 * sin(uZ * 2.2 + h.y * 30.);
 float s = (k * (.30 + .5 * fl * fl) + f * 1.1 + h.y * fl * .07 + w * (.7 + k * 2.6)) * uA * (uR < 3. ? .35 + .65 * step(.0, sin(uZ * 14.)) : 1.); gl_FragColor = vec4(mix(vec3(.12,.62,1.7), vec3(1.6,1.5,1.2), clamp(w, 0., 1.)) * s * 1.5, 1.) * (gl_FrontFacing ? 1. : .35); }` })); schildM.visible = false; schildM.frustumCulled = false; schildM.renderOrder = 8; scene.add(schildM);
  },
  smoke(x, y, z, dark = 0.3, s = 1) { P({ x, y, z, vx: rnd(0.6), vy: 1.6, vz: rnd(0.6), s: 0.8 * s, g: 1.6 * s, rot: rnd(3), life: 1.3 + Math.random() * 0.8, r: dark, gC: dark, b: dark, a: 0.62, k: 1 }); },
  fire(x, y, z, s = 1) { P({ x: x + rnd(0.5), y, z: z + rnd(0.5), vx: rnd(0.8), vy: 2.5, vz: rnd(0.8), s: 1.9 * s, g: -0.4, rot: rnd(.6), life: 0.4 + Math.random() * 0.4, k: 2, r: 1, gC: 0.5 + Math.random() * 0.3, b: 0.1, a: 0.9, add: 1 }); },
  sparks(x, y, z, n = 6) { for (let i = 0; i < n; i++) P({ x, y, z, vx: rnd(9), vy: 1 + Math.random() * 4, gy: 14, vz: rnd(9), s: 0.17, g: -0.2, rot: 0, life: 0.2 + Math.random() * 0.25, r: 1, gC: 0.8, b: 0.4, a: 1, add: 1, drag: 3 }); },
  dust(x, z, n = 3) { for (let i = 0; i < n; i++) P({ x: x + rnd(0.6), y: 0.4, z: z + rnd(0.6), vx: rnd(1.2), vy: 0.6, vz: rnd(1.2), s: 0.9, g: 2.2, rot: rnd(3), life: 0.7 + Math.random() * 0.4, r: 0.75, gC: 0.72, b: 0.68, a: 0.34, k: 1 }); },
  /** Explosion: Blitz, rollender Feuerball, Druckwelle, Staubring, Funkenregen und eine Rauchsäule, die stehen bleibt */
  boom(x, z, gr = 1, y = 0, erde = 0) {
    const B = (o) => P({ x, z, rot: rnd(3), ...o, y: (o.y || 0) + y }); B({ y: 2 * gr, vx: 0, vy: 0, vz: 0, s: 6 * gr, g: 70 * gr, life: 0.16, r: 1, gC: 0.9, b: 0.7, a: 1, add: 1 });
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, f = Math.random(); B({ x: x + Math.cos(a) * f * gr, y: (0.4 + Math.random() * 1.6) * gr, z: z + Math.sin(a) * f * gr, vx: Math.cos(a) * (3 + f * 8) * gr, vy: (3 + Math.random() * 8) * gr, vz: Math.sin(a) * (3 + f * 8) * gr, s: (1.8 + Math.random() * 2) * gr, g: 4.2 * gr, life: 0.55 + Math.random() * 0.65, r: 1, gC: 1, b: 1, a: 1, add: 1, k: 2, drag: 3.6, dy: 2.6 }); }
    for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283, d = erde ? 0.5 : 0.17 + Math.random() * 0.12; B({ x: x + rnd(1.4) * gr, y: (1 + Math.random() * 3.5) * gr, z: z + rnd(1.4) * gr, vx: Math.cos(a) * 3.2 * gr, vy: (2.5 + Math.random() * 4.5) * gr, vz: Math.sin(a) * 3.2 * gr, s: 2.2 * gr, g: 2.5 * gr, life: 2.2 + Math.random() * 2.8, r: d * (erde ? 1.2 : 1), gC: d * (erde ? 1.05 : 1), b: d * (erde ? .86 : 1), a: 0.85, k: 1, drag: 1.5, dy: .7, vor: 0.12 + Math.random() * 0.25 }); }
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; B({ x: x + Math.cos(a) * 1.5, y: 0.5, z: z + Math.sin(a) * 1.5, vx: Math.cos(a) * 19 * gr, vy: 0.5, vz: Math.sin(a) * 19 * gr, s: 1.3 * gr, g: 3.4 * gr, life: 0.9 + Math.random() * 0.6, r: 0.62, gC: 0.56, b: 0.48, a: 0.42, k: 1, drag: 3.4 }); }
    for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, v = 6 + Math.random() * 15; B({ y: 1, vx: Math.cos(a) * v, vy: 5 + Math.random() * 13, gy: 17, vz: Math.sin(a) * v, s: 0.24, g: -0.12, life: 0.7 + Math.random() * 0.9, r: 1, gC: 0.62, b: 0.2, a: 1, add: 1, drag: .5 }); }
    const w = wellen[wellenI = (wellenI + 1) % 3], h = boden(x, z); w.t = 0; w.gr = gr; w.dom.position.set(x, h + y + .5, z); w.dom.visible = w.gl.visible = true; w.gl.position.set(x, h + .25, z); const na = narben[narbeI = (narbeI + 1) % 8]; na.position.set(x, h + .16, z); na.scale.set(5.5 * gr, 1, 5.5 * gr); na.rotation.y = rnd(3); na.visible = !erde; const nx = boden(x + 1, z) - boden(x - 1, z), nz = boden(x, z + 1) - boden(x, z - 1); na.rotation.set(Math.atan(nz / 2), 0, -Math.atan(nx / 2));
  },
  glint1(x, y, z, c) { P({ x, y, z, vx: rnd(.3), vy: .5, vz: rnd(.3), s: .34, g: -.3, rot: 0, life: .6, r: Math.min(1, c.r + .3), gC: Math.min(1, c.g + .3), b: Math.min(1, c.b + .3), a: 1, add: 1 }); },
  splitter(x, y, z, n, col) { const c = new THREE.Color(col).convertLinearToSRGB(); for (let i = 0; i < n; i++) P({ abs: 1, x: x + rnd(.4), y: y + rnd(.4), z: z + rnd(.4), vx: rnd(5), vy: 1 + Math.random() * 5, gy: 13, vz: rnd(5), s: 0.13 + Math.random() * .1, g: 0, rot: 0, life: 0.6 + Math.random() * 0.4, r: c.r, gC: c.g, b: c.b, a: 1 }); },
  staubwolke(x, y, z, n, k = 1) { for (let i = 0; i < n; i++) P({ abs: 1, x: x + rnd(.6) * k, y: y + rnd(.4) * k, z: z + rnd(.6) * k, vx: rnd(2) * k, vy: .8, vz: rnd(2) * k, s: 1.1 * k, g: 1.9 * k, rot: rnd(3), life: 0.8 + Math.random() * .7, r: 0.66, gC: 0.6, b: 0.5, a: 0.4, k: 1, drag: 1.5 }); },
  /** Schutzschild: Kuppel aus Sechsecken um Figur oder Wagen; t = Restzeit */
  schild(an, x, y, z, r, rest) { const m = schildM; m.visible = an; if (!an) return; m.position.set(x, y, z); m.scale.setScalar(r); const u = m.material.uniforms; u.uZ.value = G.t; u.uR.value = rest; u.uA.value = Math.min(1, u.uA.value + G.dt * 2); u.uTr.value = Math.max(0, u.uTr.value - G.dt * 2.2); },
  schildHit(x, z) { const m = schildM; m.material.uniforms.uTr.value = 1; m.material.uniforms.uD.value.set(x - m.position.x, .35, z - m.position.z).normalize(); },
  tracer(x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); P({ x: (x0 + x1) / 2, y: 1.4, z: (z0 + z1) / 2, vx: 0, vy: 0, vz: 0, s: 0.28, sx: l, g: 0, rot: Math.atan2(dz, dx), life: 0.09, r: 1, gC: 0.9, b: 0.55, a: 1, add: 1, k: 3 }); P({ x: x0, y: 1.5, z: z0, vx: 0, vy: 0, vz: 0, s: 1.6, g: 0, rot: 0, life: 0.06, r: 1, gC: 0.85, b: 0.5, a: 1, add: 1 }); },
  glint(x, z, r = 1, gC = 0.85, b = 0.3) { for (let i = 0; i < 12; i++) P({ x, y: 1.2, z, vx: rnd(4), vy: 2, vz: rnd(4), s: 0.5, g: -0.5, rot: 0, life: 0.5 + Math.random() * 0.3, r, gC, b, a: 1, add: 1, drag: 2 }); },
  skid(x0, z0, x1, z1, w = 0.24) {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 0.02 || l > 4) return; const nx = -dz / l * w / 2, nz = dx / l * w / 2, o = skidI * 12, y = 0.045;
    skidPos.set([x0 - nx, y + boden(x0 - nx, z0 - nz), z0 - nz, x0 + nx, y + boden(x0 + nx, z0 + nz), z0 + nz, x1 + nx, y + boden(x1 + nx, z1 + nz), z1 + nz, x1 - nx, y + boden(x1 - nx, z1 - nz), z1 - nz], o); skidI = (skidI + 1) % SK; skidGeo.attributes.position.needsUpdate = true;
  },
  update(dt) {
    pAdd.n = pAlp.n = 0; uH.value = 1.15 - .98 * smooth(.25, .9, G.night); uFl.value = G.scene && G.scene.fog ? 0 : 1;
    for (const w of wellen) if (w.t < 1.4) { w.t += dt; const k = w.t / .42, r = 13 * w.gr * (1 - Math.exp(-w.t * 6)); w.dom.visible = k < 1; w.dom.scale.setScalar(Math.max(.1, r)); w.dom.material.uniforms.a.value = Math.max(0, 1 - k); const h = Math.max(0, 1 - w.t / 1.1); w.gl.visible = h > 0; w.gl.scale.set(30 * w.gr, 1, 30 * w.gr); w.gl.material.opacity = h * h * (.45 + .55 * G.night); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; if (p.vor > 0) { p.vor -= dt; continue; } p.t += dt; if (p.t >= p.life) { parts.splice(i, 1); continue; }
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; if (p.dy) p.vy *= Math.exp(-p.dy * dt); } if (p.gy) p.vy -= p.gy * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s = Math.max(0.05, p.s + p.g * dt);
      const S = p.add ? pAdd : pAlp, n = S.n++, f = 1 - p.t / p.life;
      S.a.pos.array.set([p.x, p.y, p.z], n * 3); S.a.sr.array.set([p.sx || p.s, p.s, p.rot], n * 3); S.a.col.array.set([p.r, p.gC, p.b, p.a * (p.k === 1 ? Math.min(1, p.t * 9) * Math.min(1, f * 1.8) : f)], n * 4); S.a.ex.array.set([p.k || 0, p.sd, 1 - f, p.gb], n * 4);
    }
    for (const S of [pAdd, pAlp]) { S.geo.instanceCount = S.n; S.a.pos.needsUpdate = S.a.sr.needsUpdate = S.a.col.needsUpdate = S.a.ex.needsUpdate = true; }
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
    // Motor: Grundton mit motorähnlichem Obertonspektrum, tiefer Unterton, unrunder Lauf (Zündfolge) und Ansaug-/Auspuffrauschen
    { const N = 16, re = new Float32Array(N), im = new Float32Array(N), H = [0, 1, 0.72, 0.5, 0.42, 0.26, 0.3, 0.16, 0.18, 0.1, 0.12, 0.07, 0.08, 0.05, 0.05, 0.03]; for (let i = 1; i < N; i++) im[i] = H[i]; const pw = c.createPeriodicWave(re, im);
      this.e1 = c.createOscillator(); this.e1.setPeriodicWave(pw); this.e1.frequency.value = 45; this.e1.start(); this.e2 = O('sine', 22); this.e3 = c.createOscillator(); this.e3.setPeriodicWave(pw); this.e3.frequency.value = 45.6; this.e3.start();
      this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 500; this.ef.Q.value = 0.9; this.eg = G_(); const e2g = G_(0.6), e3g = G_(0.45), am = G_(0.8), lfg = G_(0.22); this.elf = O('sine', 11); this.elf.connect(lfg); lfg.connect(am.gain);
      this.e1.connect(am); this.e3.connect(e3g); e3g.connect(am); this.e2.connect(e2g); e2g.connect(am); am.connect(this.ef); this.ef.connect(this.eg);
      const en = c.createBufferSource(); en.buffer = nb; en.loop = true; en.start(); this.enf = c.createBiquadFilter(); this.enf.type = 'bandpass'; this.enf.frequency.value = 300; this.enf.Q.value = 0.8; this.eng = G_(); en.connect(this.enf); this.enf.connect(this.eng); this.eng.connect(this.eg); this.eg.connect(M);
      // Fahrtwind und Abrollgeräusch
      const wn = c.createBufferSource(); wn.buffer = nb; wn.loop = true; wn.start(0, 0.7); this.wf = c.createBiquadFilter(); this.wf.type = 'lowpass'; this.wf.frequency.value = 500; this.wg = G_(); wn.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(M); this.rpm = 0.15; this.gang = 0; }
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
    else if (n === 'boom') { this.burst(1.9, 1, 'lowpass', 300); this.burst(0.18, 0.7, 'highpass', 1400); this.burst(2.6, 0.35, 'lowpass', 140, 0.15); this.tone(74, 1.1, 'sine', 0.9, 26); }
    else if (n === 'holz') { this.burst(0.09, 0.5 * v, 'bandpass', 700 + Math.random() * 500); this.tone(190 + Math.random() * 60, 0.07, 'triangle', 0.35 * v, 90); if (v > 0.8) for (let i = 1; i < 4; i++) this.burst(0.05, 0.3 * v, 'bandpass', 900 + Math.random() * 900, i * 0.05 + Math.random() * 0.03); }
    else if (n === 'blech') { for (const f of [331, 547, 893, 1310]) this.tone(f * (0.96 + Math.random() * 0.08), 0.28, 'triangle', 0.1 * v); this.burst(0.07, 0.35 * v, 'bandpass', 1800); }
    else if (n === 'glas') { this.burst(0.3, 0.4 * v, 'highpass', 4200); for (let i = 0; i < 6; i++) this.tone(2400 + Math.random() * 3200, 0.12, 'sine', 0.06 * v, 0, Math.random() * 0.2); }
    else if (n === 'stein') { this.burst(0.12, 0.4 * v, 'lowpass', 700); this.tone(95, 0.09, 'sine', 0.35 * v, 50); }
    else if (n === 'dumpf') { this.burst(0.08, 0.3 * v, 'lowpass', 620); this.tone(140, 0.09, 'sine', 0.3 * v, 70); }
    else if (n === 'schild') { this.tone(420, 0.5, 'sine', 0.22, 1260); this.tone(630, 0.5, 'triangle', 0.1, 1890, 0.06); }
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
    if (s.inCar) {
      // fünf Gänge: die Drehzahl steigt in jedem Gang und fällt beim Hochschalten ab; beim Gaswegnehmen sackt sie leicht
      const G5 = [0, 0.2, 0.38, 0.57, 0.78, 1.02], fr = clamp(s.frac, 0, 1); let g = this.gang; while (g < 4 && fr > G5[g + 1] * 0.97) g++; while (g > 0 && fr < G5[g] * 0.8) g--; this.gang = g;
      const zielRpm = clamp(0.16 + 0.8 * fr / G5[g + 1] + (s.thr > 0.5 ? 0.06 : -0.04), 0.14, 1); this.rpm += (zielRpm - this.rpm) * Math.min(1, dt * (zielRpm > this.rpm ? 4.5 : 7));
      const f = (30 + this.rpm * 118) * (s.pitch || 1); this.e1.frequency.setTargetAtTime(f, t, 0.03); this.e3.frequency.setTargetAtTime(f * 1.012, t, 0.03); this.e2.frequency.setTargetAtTime(f / 2, t, 0.03); this.elf.frequency.setTargetAtTime(f / 4, t, 0.05);
      this.ef.frequency.setTargetAtTime(260 + this.rpm * 950 + s.thr * 1100, t, 0.06); this.eg.gain.setTargetAtTime(0.085 + s.thr * 0.075 + this.rpm * 0.03, t, 0.06);
      this.enf.frequency.setTargetAtTime(f * 5, t, 0.05); this.eng.gain.setTargetAtTime(0.12 + s.thr * 0.5, t, 0.08);
      this.wf.frequency.setTargetAtTime(350 + fr * 1500, t, 0.2); this.wg.gain.setTargetAtTime(fr * fr * 0.16, t, 0.25);
    } else { this.eg.gain.setTargetAtTime(0, t, 0.1); this.wg.gain.setTargetAtTime(0, t, 0.2); this.rpm = 0.15; this.gang = 0; }
    this.sg.gain.setTargetAtTime(clamp(s.slide, 0, 1) * 0.3, t, 0.05);
    this.so.frequency.setValueAtTime(640 + 330 * (0.5 + 0.5 * Math.sin(G.t * 4.2)), t); this.sig.gain.setTargetAtTime(s.siren * 0.13, t, 0.1);
    this.hg.gain.setTargetAtTime(s.horn ? 0.12 : 0, t, 0.015);
    this.rg.gain.setTargetAtTime(0, t, 0.1); Radio.frame(!!s.inCar && !!on);      // Autoradio: echte Sender statt Synthesizer
  },
};

/* ---------------- Autoradio: echte Radiosender als Livestream ---------------- */
export const Radio = {
  SENDER: [['SWR3', 'https://liveradio.swr.de/sw282p3/swr3/play.mp3'], ['SWR1 Rheinland-Pfalz', 'https://liveradio.swr.de/sw282p3/swr1rp/play.mp3'], ['RPR1.', 'https://streams.rpr1.de/rpr-kaiserslautern-128-mp3'], ['bigFM', 'https://streams.bigfm.de/bigfm-deutschland-128-mp3'], ['DASDING', 'https://liveradio.swr.de/sw282p3/dasding/play.mp3'], ['SWR4 Rheinland-Pfalz', 'https://liveradio.swr.de/sw282p3/swr4rp/play.mp3'], ['bigFM Oldschool', 'https://streams.bigfm.de/bigfm-oldschool-128-mp3']],
  el: null, i: 0, an: true, laeuft: false, aus: 0, frei: false, melde: null,
  init() { if (this.el) return; try { const d = JSON.parse(localStorage.getItem('myhood_radio') || '{}'); this.i = (d.i | 0) % this.SENDER.length; this.an = d.an !== false; } catch (e) { } const a = this.el = new Audio(); a.preload = 'none'; a.volume = 0.55; a.addEventListener('error', () => { if (this.laeuft && this.melde && this.gemeldet !== this.i) { this.gemeldet = this.i; this.melde('Radio: ' + this.SENDER[this.i][0] + ' ist gerade nicht erreichbar.'); } this.laeuft = false; this.aus = performance.now() + 15000; }); },
  /** beim ersten Tippen aufrufen: iPhones erlauben Ton nur nach einer Berührung */
  entsperren() { if (this.frei || !this.el) return; this.frei = true; const a = this.el; a.muted = true; a.src = this.SENDER[this.i][1]; const p = a.play(); const zu = () => { if (!this.laeuft) { a.pause(); a.removeAttribute('src'); a.load(); } a.muted = false; }; if (p && p.then) p.then(zu, zu); else zu(); },
  merken() { try { localStorage.setItem('myhood_radio', JSON.stringify({ i: this.i, an: this.an })); } catch (e) { } },
  /** nächster Sender, nach dem letzten: aus */
  weiter() { if (!this.an) { this.an = true; this.i = 0; } else if (this.i + 1 >= this.SENDER.length) this.an = false; else this.i++; this.stopp(); this.aus = 0; this.merken(); return this.an ? this.SENDER[this.i][0] : ''; },
  stopp() { const a = this.el; if (!a) return; this.laeuft = false; a.pause(); a.removeAttribute('src'); a.load(); },
  frame(soll) { const a = this.el; if (!a) return; soll = soll && this.an; if (soll && !this.laeuft && performance.now() > this.aus) { this.laeuft = true; a.muted = false; a.src = this.SENDER[this.i][1]; const p = a.play(); if (p && p.catch) p.catch(() => { this.laeuft = false; this.aus = performance.now() + 4000; }); } else if (!soll && this.laeuft) this.stopp(); },
};
