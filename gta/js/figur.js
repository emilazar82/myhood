// myhood – Menschen: Körper „Universal Base Characters“ und Bewegungen „Universal Animation Library“ von Quaternius (CC0)
import { THREE } from './core.js';
const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const i16 = s => { const u = b64(s); return new Int16Array(u.buffer, 0, u.length >> 1); }, u16 = s => { const u = b64(s); return new Uint16Array(u.buffer, 0, u.length >> 1); };
export const Figur = { bereit: false, HOCH: 2.55 };
let D = null, KN = [], NB = 0; const TEX = {}, GEO = {}, HAAR = {}, CLIP = {};
const HAUT = [[1, 1, 1], [1.28, 1.2, 1.14], [1.5, 1.4, 1.34], [1.7, 1.6, 1.56], [0.72, 0.68, 0.66], [1.4, 1.26, 1.14]];
const HAARF = [0x1a1410, 0x2a1e16, 0x3b2a1c, 0x5a3a20, 0x7a5a30, 0xb89858, 0x6e6e6e, 0xc8c4bc, 0x8a3a1c, 0x101014];
function pos(g) { const q = i16(g.p), f = new Float32Array(q.length), k = g.s / 32767; for (let i = 0; i < q.length; i++) f[i] = q[i] * k; return f; }
function haarGeo(g) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos(g), 3)); o.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64(g.nr).buffer), 3, true)); o.setAttribute('uv', new THREE.BufferAttribute(u16(g.uv), 2, true)); o.setIndex(new THREE.BufferAttribute(u16(g.ix), 1)); o.userData.tex = g.tex; return o; }
function koerperGeo(g) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos(g), 3)); o.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64(g.nr).buffer), 3, true)); o.setAttribute('uv', new THREE.BufferAttribute(u16(g.uv), 2, true));
  o.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(b64(g.si)), 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(b64(g.sw), 4, true)); o.setAttribute('k1', new THREE.BufferAttribute(b64(g.k1), 4, true)); o.setAttribute('k2', new THREE.BufferAttribute(b64(g.k2), 2, true));
  o.setIndex(new THREE.BufferAttribute(u16(g.ix), 1)); g.grp.forEach((a, i) => o.addGroup(a[0], a[1], i)); return o; }
/** Eigene Bewegung aus Schlüsselbildern: je Knochen [Zeit 0..1, Drehung x, y, z] als Zusatz zur Stehhaltung */
Figur.TRITT = { thigh_r: [[0, 0, 0, 0], [0.3, -1.0, 0, 0], [0.5, -1.55, 0, 0], [0.62, -1.5, 0, 0], [1, 0, 0, 0]], calf_r: [[0, 0, 0, 0], [0.3, 1.5, 0, 0], [0.5, 0.1, 0, 0], [0.62, 0.15, 0, 0], [0.8, 1.0, 0, 0], [1, 0, 0, 0]], spine_01: [[0, 0, 0, 0], [0.5, 0.22, 0, 0], [1, 0, 0, 0]], upperarm_l: [[0, 0, 0, 0], [0.5, 0, 0, 0.3], [1, 0, 0, 0]] };
const eu = new THREE.Euler(), qz = new THREE.Quaternion();
function baue(name, d, keys) { const S = CLIP.steh, n = Math.round(d * D.fps) + 1, q = new Int16Array(n * NB * 4), o = new THREE.Quaternion();
  for (let f = 0; f < n; f++) { const u = f / (n - 1); for (let i = 0; i < NB; i++) { o.set(S.q[i * 4], S.q[i * 4 + 1], S.q[i * 4 + 2], S.q[i * 4 + 3]).normalize(); const k = keys[KN[i]]; if (k) { let a = k[0], b = k[k.length - 1]; for (let j = 0; j < k.length - 1; j++) if (u >= k[j][0] && u <= k[j + 1][0]) { a = k[j]; b = k[j + 1]; break; } let w = b[0] > a[0] ? (u - a[0]) / (b[0] - a[0]) : 0; w = w * w * (3 - 2 * w); o.multiply(qz.setFromEuler(eu.set(a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w, a[3] + (b[3] - a[3]) * w))); }
      q.set([o.x, o.y, o.z, o.w].map(x => Math.round(x * 32767)), (f * NB + i) * 4); } }
  const p = new Int16Array(n * 3); if (S.p) for (let f = 0; f < n; f++) p.set([S.p[0], S.p[1], S.p[2]], f * 3);
  CLIP[name] = { d, n, q, p, loop: false }; }
Figur.baue = baue;
const ladeTex = u => new Promise(ok => new THREE.TextureLoader().load(u, t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, () => ok(null)));
export async function ladeFiguren() {
  try { const [d, tm, tw, ta, h1, h2] = await Promise.all([fetch('figuren.json').then(r => r.json()), ladeTex('fig_m.jpg'), ladeTex('fig_w.jpg'), ladeTex('fig_auge.jpg'), ladeTex('fig_haar1.jpg'), ladeTex('fig_haar2.jpg')]);
    if (!d || !tm || !tw) return false; D = d; KN = d.kn; NB = KN.length; Object.assign(TEX, { m: tm, w: tw, a: ta, h1, h2 });
    for (const k of ['m', 'w']) { GEO[k] = koerperGeo(d[k].geo); HAAR[k] = {}; for (const n in d[k].haar) HAAR[k][n] = haarGeo(d[k].haar[n]); }
    for (const n in d.clips) { const c = d.clips[n]; CLIP[n] = { d: c.d, n: c.n, v: c.v || 0, q: i16(c.q), p: c.p ? i16(c.p) : null, loop: !/tot|schlag|kreuz|treffer|kopf|schuss|nimm/.test(n) }; const C = CLIP[n]; if (C.p && /jog|renn/.test(n)) { let mn = 1e9; for (let k = 2; k < C.p.length; k += 3) mn = Math.min(mn, C.p[k]); C.zmin = mn * 1e-4; C.dz = 0.55; } }
    baue('tritt', 0.7, Figur.TRITT);
    { const fest = d => { const o = {}; for (const k in d) o[k] = [[0, ...d[k]], [1, ...d[k]]]; return o; };      // Haltung auf dem Zweirad: sitzend mit den Händen am Lenker; auf dem Tretroller stehend
      baue('rad', 1, { thigh_l: [[0, -1.6, 0, 0], [0.5, -0.8, 0, 0], [1, -1.6, 0, 0]], calf_l: [[0, 1.8, 0, 0], [0.5, 0.95, 0, 0], [1, 1.8, 0, 0]], thigh_r: [[0, -0.8, 0, 0], [0.5, -1.6, 0, 0], [1, -0.8, 0, 0]], calf_r: [[0, 0.95, 0, 0], [0.5, 1.8, 0, 0], [1, 0.95, 0, 0]], ...fest({ spine_01: [0.55, 0, 0], neck_01: [-0.3, 0, 0], upperarm_l: [0.7, 0, 0], upperarm_r: [0.7, 0, 0] }) });      // Fahrrad: vorgebeugt, die Beine treten
      baue('mot', 1, fest({ thigh_l: [-1.3, 0, 0], thigh_r: [-1.3, 0, 0], calf_l: [1.35, 0, 0], calf_r: [1.35, 0, 0], spine_01: [0.22, 0, 0], upperarm_l: [1.05, 0, 0], upperarm_r: [1.05, 0, 0] }));      // Motorrad: tief im Sattel, Arme gestreckt zum Lenker
      baue('rol', 1, fest({ thigh_l: [-1.35, 0, 0], thigh_r: [-1.35, 0, 0], calf_l: [1.5, 0, 0], calf_r: [1.5, 0, 0], spine_01: [0.12, 0, 0], upperarm_l: [0.9, 0, 0], upperarm_r: [0.9, 0, 0] }));      // Roller: aufrecht, Füße auf dem Trittbrett
      baue('roll', 1, fest({ thigh_l: [-0.2, 0, 0], thigh_r: [-0.1, 0, 0], calf_l: [0.3, 0, 0], calf_r: [0.2, 0, 0], spine_01: [0.12, 0, 0], upperarm_l: [0.85, 0, 0], upperarm_r: [0.85, 0, 0] })); }
    Figur.bereit = true; return true;
  } catch (e) { console.warn('Figuren', e); return false; }
}
function koerperMat(tex) { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0 }), u = m.userData.u = { uHose: { value: new THREE.Color(0x2b4a7a) }, uHemd: { value: new THREE.Color(0x888888) }, uSchuh: { value: new THREE.Color(0x1c1c1e) }, uHaut: { value: new THREE.Vector3(1, 1, 1) }, uLang: { value: new THREE.Vector3(1, 1, 0) } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute vec4 k1; attribute vec2 k2; uniform vec3 uLang; varying vec3 vKl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float wH = k1.x + k1.y * uLang.x, wE = k1.w + k2.x * uLang.y + k2.y * uLang.z, wS = k1.z; vKl = vec3(wH, wE, wS); transformed += objectNormal * (wH * 0.010 + wS * 0.016 - (k1.w + k2.x + k2.y) * 0.016);');
    sh.fragmentShader = 'uniform vec3 uHose, uHemd, uSchuh, uHaut; varying vec3 vKl;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float kc = vKl.x + vKl.y + vKl.z; vec3 kf = mix(uHose, uHemd, smoothstep(0.42, 0.58, vKl.y / max(vKl.x + vKl.y, 0.001))); kf = mix(kf, uSchuh, smoothstep(0.42, 0.58, vKl.z / max(kc, 0.001))); float ks = 0.78 + 0.3 * dot(diffuseColor.rgb, vec3(0.5)); diffuseColor.rgb = mix(diffuseColor.rgb * uHaut, kf * ks, smoothstep(0.42, 0.58, kc));'); };
  m.customProgramCacheKey = () => 'myhoodfigur'; return m; }
function rig(k) { const d = D[k], g = new THREE.Group(), basis = new THREE.Group(); new THREE.Matrix4().fromArray(d.basis).decompose(basis.position, basis.quaternion, basis.scale); g.add(basis);
  const bones = KN.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(d.rest, i * 10); b.quaternion.fromArray(d.rest, i * 10 + 3); b.scale.fromArray(d.rest, i * 10 + 7); return b; }); bones.forEach((b, i) => (d.par[i] < 0 ? basis : bones[d.par[i]]).add(b));
  const sk = new THREE.Skeleton(bones, KN.map((n, i) => new THREE.Matrix4().fromArray(d.inv, i * 16))), mk = koerperMat(TEX[k]), mh = new THREE.MeshStandardMaterial({ map: k === 'm' ? TEX.h1 : TEX.h2, roughness: 0.9, side: THREE.DoubleSide }), mh2 = new THREE.MeshStandardMaterial({ map: TEX.h1, roughness: 0.9, side: THREE.DoubleSide }), mh3 = new THREE.MeshStandardMaterial({ map: TEX.h2, roughness: 0.9, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(GEO[k], [mk, new THREE.MeshStandardMaterial({ map: TEX.a, roughness: 0.4 }), mh]); mesh.frustumCulled = false; mesh.castShadow = true; g.add(mesh); mesh.bind(sk, new THREE.Matrix4());
  const kopf = bones[KN.indexOf('Head')], haar = {}; for (const n in HAAR[k]) { const h = new THREE.Mesh(HAAR[k][n], HAAR[k][n].userData.tex === 2 ? mh3 : mh2); h.castShadow = true; h.visible = false; h.frustumCulled = false; kopf.add(h); haar[n] = h; }
  const s = Figur.HOCH / d.h; g.scale.setScalar(s); g.visible = false; const fuss = ['foot_l', 'foot_r', 'ball_l', 'ball_r', 'hand_l', 'hand_r', 'Head', 'pelvis'].map(n => bones[KN.indexOf(n)]); g.position.set(0, 0, 0); g.updateMatrixWorld(true); const ruhe = fuss.map((b, i) => i < 4 ? b.matrixWorld.elements[13] : 0.09 * s);
  return { g, bones, mk, mh: [mh, mh2, mh3], haar, s, y0: -d.y0 * s, fuss, ruhe, rp: bones[1].position.clone() }; }
/** Eine Figur mit beiden Körpern; sichtbar ist immer nur einer */
export function figurNeu(scene) { const f = { m: rig('m'), w: rig('w'), akt: null, stil: null }; scene.add(f.m.g, f.w.g); return f; }
/** Zufälliges Aussehen aus einer Zahl (bleibt für denselben Passanten gleich) */
export function stilAus(z, hemd, hose) { const r = n => { z = (z * 16807 + n * 7919) % 2147483647; return (z & 0xffff) / 65536; }, w = r(1) < 0.5, hm = ['SimpleParted', 'Buzzed', 'SimpleParted'], hw = ['Long', 'Buns', 'SimpleParted', 'Long', 'BuzzedFemale'];
  return { w, haar: w ? hw[Math.floor(r(2) * hw.length)] : hm[Math.floor(r(2) * hm.length)], bart: !w && r(3) < 0.3, haarF: HAARF[Math.floor(r(4) * HAARF.length)], haut: Math.floor(r(5) * HAUT.length), hemd, hose: r(9) < 0.6 ? [0x2b4a7a, 0x34527e, 0x1f2a44, 0x3a3d44, 0x6b6250, 0xa89878, 0x23262b, 0x4a4f3a][Math.floor(r(10) * 8)] : hose, schuh: [0x1c1c1e, 0x3a2a1c, 0xd8d8d8, 0x2a2f3a][Math.floor(r(6) * 4)], bein: r(7) < 0.85 ? 1 : 0, arm: r(8) < 0.45 ? 2 : 1 }; }
const SP = { w: false, haar: 'SimpleParted', bart: false, haarF: 0x1a1410, haut: 1, hemd: 0xf2b01e, hose: 0x2b4a7a, schuh: 0xe8e8e8, bein: 1, arm: 1 };
export const stilSpieler = () => SP;
export function figurStil(f, st) { if (f.stil === st) return; f.stil = st; const k = st.w ? 'w' : 'm', a = f[k]; f.akt = a; f.m.g.visible = f.w.g.visible = false; const u = a.mk.userData.u; u.uHose.value.setHex(st.hose); u.uHemd.value.setHex(st.hemd); u.uSchuh.value.setHex(st.schuh); u.uHaut.value.fromArray(HAUT[st.haut] || HAUT[0]); u.uLang.value.set(st.bein, st.arm >= 1 ? 1 : 0, st.arm >= 2 ? 1 : 0);
  for (const m of a.mh) m.color.setHex(st.haarF); for (const n in a.haar) a.haar[n].visible = n === st.haar || (n === 'Beard' && !!st.bart); }
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), vv = new THREE.Vector3();
function lese(c, t, i, out) { const fr = (c.loop ? ((t % c.d) + c.d) % c.d : Math.min(Math.max(t, 0), c.d - 1e-4)) * D.fps, f0 = Math.min(Math.floor(fr), c.n - 1), f1 = Math.min(f0 + 1, c.n - 1), a = (f0 * NB + i) * 4, b = (f1 * NB + i) * 4, q = c.q; out.set(q[a], q[a + 1], q[a + 2], q[a + 3]).normalize(); if (f1 !== f0) { qb.set(q[b], q[b + 1], q[b + 2], q[b + 3]).normalize(); out.slerp(qb, fr - f0); } return out; }
const qc = new THREE.Quaternion(), pa = new THREE.Vector3(), pb2 = new THREE.Vector3();
/** Versatz der Hüfte gegenüber der Ruhelage (Auf und Ab, Pendeln) */
function leseP(c, t, out) { if (!c.p) return out.set(0, 0, 0); const fr = (c.loop ? ((t % c.d) + c.d) % c.d : Math.min(Math.max(t, 0), c.d - 1e-4)) * D.fps, f0 = Math.min(Math.floor(fr), c.n - 1), f1 = Math.min(f0 + 1, c.n - 1), w = fr - f0, p = c.p, a = f0 * 3, b = f1 * 3; out.set(p[a] + (p[b] - p[a]) * w, p[a + 1] + (p[b + 1] - p[a + 1]) * w, p[a + 2] + (p[b + 2] - p[a + 2]) * w).multiplyScalar(1e-4); if (c.dz) out.z = c.zmin + (out.z - c.zmin) * c.dz; return out; }
/** Haltung setzen: Bewegung ca zur Zeit ta, überblendet mit cb/tb (mix 0..1), an Ort x/z mit Blick h */
export function figurPose(f, x, y, z, h, ca, ta, cb, tb, mix, liegt, akt) { const a = f.akt; if (!a) return; const A = CLIP[ca] || CLIP.steh, B = mix > 0.01 ? CLIP[cb] : null, g = a.g;
  for (let i = 1; i < NB; i++) { lese(A, ta, i, qa); if (B) { lese(B, tb, i, qc); qa.slerp(qc, mix); } if (akt && akt.w > 0.01 && CLIP[akt.c] && (!akt.oben || (i >= 2 && i <= 14))) { lese(CLIP[akt.c], akt.t, i, qc); qa.slerp(qc, akt.w); } a.bones[i].quaternion.copy(qa); }
  leseP(A, ta, pa); if (B) pa.lerp(leseP(B, tb, pb2), mix); if (akt && akt.w > 0.01 && CLIP[akt.c] && !akt.oben) pa.lerp(leseP(CLIP[akt.c], akt.t, pb2), akt.w); a.bones[1].position.copy(a.rp).add(pa);
  g.visible = true; g.position.set(x, y + a.y0, z); g.rotation.set(-(liegt || 0) * 1.53, h, 0, 'YXZ'); g.updateMatrixWorld(true); let mn = 1e9; const nb = liegt > 0.3 ? a.fuss.length : 4; for (let i = 0; i < nb; i++) { const u = a.fuss[i].matrixWorld.elements[13] - a.ruhe[i]; if (u < mn) mn = u; }
  const hoch = (y + a.y0) - mn; Figur.luft = -hoch / a.s; if (liegt > 0.3 || hoch > 0) g.position.y += hoch; }
export function figurAus(f) { f.m.g.visible = f.w.g.visible = false; }
/** Tempo in Welteinheiten je Sekunde, bei dem die Füße dieser Gangart nicht rutschen */
export const clipTempo = n => (CLIP[n] ? CLIP[n].v * Figur.HOCH / 1.8 : 1);
export const clipDauer = n => (CLIP[n] ? CLIP[n].d : 1);

/* ---- Hände an den Lenker: Oberarm und Unterarm werden so gedreht, dass das Handgelenk den Griff erreicht (zwei Gelenke, geschlossen gelöst) ---- */
const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _W = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qi = new THREE.Quaternion();
function drehWelt(bone, qw) { bone.parent.getWorldQuaternion(_qp); _qi.copy(_qp).invert(); bone.quaternion.premultiply(_qp).premultiply(qw).premultiply(_qi); bone.updateMatrixWorld(true); }
export function figurGriff(f, links, rechts) { const a = f.akt; if (!a) return; a.g.updateMatrixWorld(true);
  for (const [seite, ziel] of [['l', links], ['r', rechts]]) { const ob = a.bones[KN.indexOf('upperarm_' + seite)], un = a.bones[KN.indexOf('lowerarm_' + seite)], ha = a.bones[KN.indexOf('hand_' + seite)]; if (!ob || !un || !ha || !ziel) continue;
    ob.getWorldPosition(_S); un.getWorldPosition(_E); ha.getWorldPosition(_W); const la = _S.distanceTo(_E), lb = _E.distanceTo(_W), d = Math.min(_S.distanceTo(ziel), (la + lb) * 0.985);
    _a.copy(_S).sub(_E); _b.copy(_W).sub(_E); const w0 = _a.angleTo(_b), w1 = Math.acos(Math.max(-1, Math.min(1, (la * la + lb * lb - d * d) / (2 * la * lb)))); _n.crossVectors(_a, _b); if (_n.lengthSq() < 1e-8) _n.set(0, 0, seite === 'l' ? 1 : -1).applyQuaternion(a.g.quaternion); _n.normalize();
    drehWelt(un, _qw.setFromAxisAngle(_n, w1 - w0)); ha.getWorldPosition(_W);
    _a.copy(_W).sub(_S).normalize(); _b.copy(ziel).sub(_S).normalize(); drehWelt(ob, _qw.setFromUnitVectors(_a, _b)); } }
