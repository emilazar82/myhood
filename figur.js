// Menschen: „Microsoft Rocketbox“ (MIT) mit deren Bewegungen; Schläge und Sturz aus der „Universal Animation Library“ von Quaternius (CC0)
// Alle Knochen stehen in Ruhe parallel zu den Weltachsen, eine Bewegung ist die Abweichung davon – so passt jede Bewegung auf jeden Körper.
import * as THREE from 'three';
const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const i16 = s => new Int16Array(b64(s).buffer), u16 = s => new Uint16Array(b64(s).buffer);
export const Figur = { bereit: false };
const KN = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r', 'daum_l', 'zeig_l', 'zeig2_l', 'daum_r', 'zeig_r', 'zeig2_r', 'kiefer', 'lid_l', 'lid_r'], NB = 29, ST = 32;      // die letzten drei (Kiefer, Lider) laufen nicht über die Bewegungen
const PA = [-1, 0, 1, 2, 3, 4, 5, 4, 7, 8, 9, 4, 11, 12, 13, 1, 15, 16, 17, 1, 19, 20, 21, 10, 10, 24, 14, 14, 27, 6, 6, 6];
const CLIP = {}, VOR = {}, LAEDT = {};
const ladeTex = u => new Promise((ok, nein) => new THREE.TextureLoader().load(u, t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, nein));
export async function ladeFiguren(wer) { const d = await fetch('p/bewegung.json').then(r => r.json()); for (const n in d.clips) { const c = d.clips[n]; CLIP[n] = { d: c.d, n: c.n, f: c.f, v: c.v, loop: !!c.loop, q: i16(c.q), p: i16(c.p) }; } await Promise.all(wer.map(ladePerson)); Figur.curl = new THREE.Vector3().fromArray(d.curl[0]); Figur.bereit = true; }
/** Körper und Kleidung einer Person holen (nur einmal) */
export function ladePerson(id) { return LAEDT[id] ||= Promise.all([fetch('p/' + id + '.json').then(r => r.json()), ladeTex('p/' + id + '.webp')]).then(([d, tex]) => { const g = new THREE.BufferGeometry(), q = i16(d.p), f = new Float32Array(q.length); for (let i = 0; i < q.length; i++) f[i] = q[i] / 16000;
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64(d.nr).buffer), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(u16(d.uv), 2, true)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(b64(d.si)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b64(d.sw), 4, true)); g.setIndex(new THREE.BufferAttribute(u16(d.ix), 1));
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .98, metalness: 0, alphaTest: .42, side: THREE.DoubleSide }); m.userData.art = 'figur'; Figur.stoff && Figur.stoff(m); VOR[id] = { g, m, w: !!d.w, rest: d.rest }; }); }
/** Eine Figur der Person id; var: andere Gangart o. Ä., z. B. { geh: 'geh3' } */
export function figurNeu(scene, id, varianten) { const V = VOR[id], g = new THREE.Group(), bones = KN.map((n, i) => { const b = new THREE.Bone(), r = V.rest[i], e = PA[i] < 0 ? [0, 0, 0] : V.rest[PA[i]]; b.name = n; b.position.set(r[0] - e[0], r[1] - e[1], r[2] - e[2]); return b; }); bones.forEach((b, i) => (PA[i] < 0 ? g : bones[PA[i]]).add(b));
  const sk = new THREE.Skeleton(bones, V.rest.map(r => new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2]))), mesh = new THREE.SkinnedMesh(V.g, V.m); mesh.frustumCulled = false; mesh.castShadow = true; g.add(mesh); mesh.bind(sk, new THREE.Matrix4()); g.visible = false; scene.add(g);
  const fuss = ['foot_l', 'foot_r', 'ball_l', 'ball_r', 'hand_l', 'hand_r', 'Head', 'pelvis'].map(n => bones[KN.indexOf(n)]), ruhe = fuss.map((b, i) => i < 4 ? V.rest[KN.indexOf(b.name)][1] : .1);
  const a = { g, bones, mesh, s: 1, y0: 0, fuss, ruhe, rp: bones[1].position.clone(), lid: bones[30].position.clone(), lid2: bones[31].position.clone(), hk: V.rest[1][1] / .896 }, f = { akt: a, id, w: V.w, s: V.w ? '_f' : '_m', var: varianten || {}, blz: Math.random() * 4, mund: 0 }; sohlen(f, mesh); return f; }
const qb = new THREE.Quaternion(), qa = new THREE.Quaternion();
const such = (f, n) => n && (CLIP[(f.var[n] || n) + f.s] || CLIP[n + f.s] || CLIP[n] || CLIP[(f.var[n] || n) + '_m'] || CLIP[n + '_m']);
function lese(c, t, i, out) { const fr = (c.loop ? ((t % c.d) + c.d) % c.d : Math.min(Math.max(t, 0), c.d - 1e-4)) * c.f, f0 = Math.min(Math.floor(fr), c.n - 1), f1 = Math.min(f0 + 1, c.n - 1), a = (f0 * ST + i) * 4, b = (f1 * ST + i) * 4, q = c.q; out.set(q[a], q[a + 1], q[a + 2], q[a + 3]).normalize(); if (f1 !== f0) { qb.set(q[b], q[b + 1], q[b + 2], q[b + 3]).normalize(); out.slerp(qb, fr - f0); } return out; }
const qc = new THREE.Quaternion(), pa = new THREE.Vector3(), pb2 = new THREE.Vector3();
/** Versatz der Hüfte gegenüber der Ruhelage (Auf und Ab, Pendeln) */
function leseP(c, t, out) { if (!c.p) return out.set(0, 0, 0); const fr = (c.loop ? ((t % c.d) + c.d) % c.d : Math.min(Math.max(t, 0), c.d - 1e-4)) * c.f, f0 = Math.min(Math.floor(fr), c.n - 1), f1 = Math.min(f0 + 1, c.n - 1), w = fr - f0, p = c.p, a = f0 * 3, b = f1 * 3; out.set(p[a] + (p[b] - p[a]) * w, p[a + 1] + (p[b + 1] - p[a + 1]) * w, p[a + 2] + (p[b + 2] - p[a + 2]) * w).multiplyScalar(1e-4); return out; }
/** Haltung setzen: Bewegung ca zur Zeit ta, überblendet mit cb/tb (mix 0..1), an Ort x/z mit Blick h */
export function figurPose(f, x, y, z, h, ca, ta, cb, tb, mix, liegt, akt) { const a = f.akt; if (!a) return; const A = such(f, ca), B = mix > 0.01 ? such(f, cb) : null, K = akt && akt.w > .01 ? such(f, akt.c) : null, g = a.g;
  for (let i = 1; i < NB; i++) { lese(A, ta, i, qa); if (B) { lese(B, tb, i, qc); qa.slerp(qc, mix); } if (K && (!akt.oben || (i >= 2 && i <= 14) || i >= 23)) { lese(K, akt.t, i, qc); qa.slerp(qc, akt.w); } a.bones[i].quaternion.copy(qa); }
  leseP(A, ta, pa); if (B) pa.lerp(leseP(B, tb, pb2), mix); if (K && !akt.oben) pa.lerp(leseP(K, akt.t, pb2), akt.w); a.bones[1].position.copy(a.rp).addScaledVector(pa, a.hk); gesicht(f, a, akt && akt.mund);
  g.visible = true; g.position.set(x, y + a.y0, z); g.rotation.set(-(liegt || 0) * 1.53, h, 0, 'YXZ'); g.updateMatrixWorld(true); let mn = 1e9; const nb = liegt > 0.3 ? a.fuss.length : 4; for (let i = 0; i < nb; i++) { const u = a.fuss[i].matrixWorld.elements[13] - a.ruhe[i]; if (u < mn) mn = u; }
  const hoch = (y + a.y0) - mn; Figur.luft = -hoch / a.s; if (liegt > 0.3 || hoch > 0) g.position.y += hoch; }
export function figurAus(f) { f.akt.g.visible = false; }
/** Schrittlänge (ein voller Zyklus) und Dauer einer Gangart dieser Figur */
export const gang = (f, n) => { const c = such(f, n); return { d: c.d, l: c.v * c.d * f.akt.hk }; };
/** blinzeln und beim Reden den Mund bewegen */
function gesicht(f, a, red) { const t = performance.now() / 1000; if (t > f.blz + .16) f.blz = t + 1.6 + Math.random() * 3.4; const z = t > f.blz ? Math.sin((t - f.blz) / .16 * Math.PI) * .0105 : 0; a.bones[30].position.copy(a.lid); a.bones[31].position.copy(a.lid2); a.bones[30].position.y -= z; a.bones[31].position.y -= z;
  const m = red ? .02 + .075 * Math.abs(Math.sin(t * 9.3) * Math.sin(t * 5.1 + 1)) : 0; f.mund += (m - f.mund) * .35; a.bones[29].rotation.x = f.mund; }
/* ---- Hände an den Lenker: Oberarm und Unterarm werden so gedreht, dass das Handgelenk den Griff erreicht (zwei Gelenke, geschlossen gelöst) ---- */
const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _W = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qi = new THREE.Quaternion();
function drehWelt(bone, qw) { bone.parent.getWorldQuaternion(_qp); _qi.copy(_qp).invert(); bone.quaternion.premultiply(_qp).premultiply(qw).premultiply(_qi); bone.updateMatrixWorld(true); }
export function figurGriff(f, links, rechts) { const a = f.akt; if (!a) return; a.g.updateMatrixWorld(true);
  for (const [seite, ziel] of [['l', links], ['r', rechts]]) { const ob = a.bones[KN.indexOf('upperarm_' + seite)], un = a.bones[KN.indexOf('lowerarm_' + seite)], ha = a.bones[KN.indexOf('hand_' + seite)]; if (!ob || !un || !ha || !ziel) continue;
    ob.getWorldPosition(_S); un.getWorldPosition(_E); ha.getWorldPosition(_W); const la = _S.distanceTo(_E), lb = _E.distanceTo(_W), d = Math.min(_S.distanceTo(ziel), (la + lb) * 0.985);
    _a.copy(_S).sub(_E); _b.copy(_W).sub(_E); const w0 = _a.angleTo(_b), w1 = Math.acos(Math.max(-1, Math.min(1, (la * la + lb * lb - d * d) / (2 * la * lb)))); _n.crossVectors(_a, _b); if (_n.lengthSq() < 1e-8) _n.set(0, 0, seite === 'l' ? 1 : -1).applyQuaternion(a.g.quaternion); _n.normalize();
    drehWelt(un, _qw.setFromAxisAngle(_n, w1 - w0)); ha.getWorldPosition(_W);
    _a.copy(_W).sub(_S).normalize(); _b.copy(ziel).sub(_S).normalize(); drehWelt(ob, _qw.setFromUnitVectors(_a, _b)); faust(a, seite, 1); } }
const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3(), _qr = new THREE.Quaternion();
function handRuhe(a) { return a.qr ||= (() => { const d = a.bones[KN.indexOf('zeig_r')].position.clone().add(a.bones[KN.indexOf('zeig2_r')].position).normalize(), t = Figur.curl.clone(); t.y *= -1; t.z *= -1; if (t.dot(a.bones[KN.indexOf('daum_r')].position) < 0) t.negate(); t.addScaledVector(d, -t.dot(d)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, t, new THREE.Vector3().crossVectors(d, t))).invert(); })(); }
/** rechte Hand ausrichten: Finger zeigen nach vor, der Daumen nach auf; liefert Handgelenk und Innenseite */
export function handRechts(f, vor, auf, ort, innen) { const a = f.akt, ha = a.bones[KN.indexOf('hand_r')]; _bx.copy(vor).normalize(); _bz.crossVectors(_bx, auf).normalize(); _by.crossVectors(_bz, _bx); _m4.makeBasis(_bx, _by, _bz); setzWelt(ha, _fw.setFromRotationMatrix(_m4).multiply(handRuhe(a))); faust(a, 'r', 1); ha.getWorldPosition(ort); innen.copy(_bz).negate(); }
/** Ellenbogen in eine Richtung drehen, ohne dass sich die Hand bewegt */
export function ellbogen(f, seite, zu, w = 1) { const a = f.akt, ob = knochen(f, 'upperarm_' + seite), un = knochen(f, 'lowerarm_' + seite), ha = knochen(f, 'hand_' + seite); ob.getWorldPosition(_S); un.getWorldPosition(_E); ha.getWorldPosition(_W); _n.copy(_W).sub(_S).normalize(); _a.copy(_E).sub(_S); _a.addScaledVector(_n, -_a.dot(_n)); _b.copy(zu).addScaledVector(_n, -zu.dot(_n)); if (_a.lengthSq() < 1e-7 || _b.lengthSq() < 1e-7) return; _a.normalize(); _b.normalize(); const c = Math.max(-1, Math.min(1, _a.dot(_b))), s = Math.sign(_bx.crossVectors(_a, _b).dot(_n)) || 1; drehWelt(ob, _qw.setFromAxisAngle(_n, Math.acos(c) * s * w)); }
/** Richtung des Unterarms (Ellenbogen → Handgelenk) */
export function unterarm(f, seite, o) { knochen(f, 'lowerarm_' + seite).getWorldPosition(_E); return knochen(f, 'hand_' + seite).getWorldPosition(o).sub(_E).normalize(); }
/** Die Drehung der Hand um die Unterarmachse wandert in den Unterarm, damit sich das Handgelenk nicht verwindet; liefert Verdrehung und Knick */
export function gelenk(f, seite, anteil = .8) { const un = knochen(f, 'lowerarm_' + seite), ha = knochen(f, 'hand_' + seite), q = ha.quaternion; _n.copy(ha.position).normalize(); const d = q.x * _n.x + q.y * _n.y + q.z * _n.z; let t = 2 * Math.atan2(d, q.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; un.quaternion.multiply(_qw.setFromAxisAngle(_n, t * anteil)); ha.quaternion.premultiply(_qw.setFromAxisAngle(_n, -t * anteil)); un.updateMatrixWorld(true); return [t, 2 * Math.acos(Math.min(1, Math.hypot(d, q.w)))]; }
export const knochen = (f, n) => f.akt.bones[KN.indexOf(n)];
/** Kopf um eine Weltachse neigen */
export function kopfNeigen(f, achse, w) { drehWelt(knochen(f, 'Head'), _qw.setFromAxisAngle(achse, w)); }
export const figurFinger = (f, s, w) => faust(f.akt, s, w);
/** Finger um einen Griff schließen */
function faust(a, s, w) { _n.copy(Figur.curl); if (s === 'r') { _n.y *= -1; _n.z *= -1; } const i = s === 'l' ? 23 : 26; a.bones[i].quaternion.setFromAxisAngle(_n, .5 * w); a.bones[i + 1].quaternion.setFromAxisAngle(_n, 1.15 * w); a.bones[i + 2].quaternion.setFromAxisAngle(_n, 1.2 * w); }

/* ---- Bodenkontakt: jede Stiefelsohle steht für sich auf dem Boden (Hang, Stufe), die Beine beugen sich passend ---- */
const _v = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _r = new THREE.Vector3(), _fw = new THREE.Quaternion();
/** Sohlenpunkte aus dem Stiefelnetz: je Seite Ferse, Ballen, Spitze, Ränder – im Knochenraum abgelegt */
export function sohlen(f, mesh) { const a = f.akt, sk = mesh.skeleton, g = mesh.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight; a.sohle = {};
  for (const s of ['l', 'r']) { const fi = KN.indexOf('foot_' + s), bi = KN.indexOf('ball_' + s), c = []; let mn = 1e9; for (let i = 0; i < P.count; i++) { let w = 0, wb = 0; for (let k = 0; k < 4; k++) { const j = I.getComponent(i, k), q = W.getComponent(i, k); if (j === fi) w += q; if (j === bi) { w += q; wb += q; } } if (w < .6) continue; const p = [P.getX(i), P.getY(i), P.getZ(i), wb]; c.push(p); mn = Math.min(mn, p[1]); }
    const u = c.filter(p => p[1] < mn + .022), o = []; for (let k = 0; k < 12; k++) { const x = Math.sin(k * .5236), z = Math.cos(k * .5236); let b = null, bw = -1e9; for (const p of u) { const v = p[0] * x + p[2] * z; if (v > bw) { bw = v; b = p; } } if (b && !o.includes(b)) o.push(b); }
    a.sohle[s] = o.map(p => ({ v: new THREE.Vector3(p[0], p[1], p[2]), w: p[3], y: p[1] - mn, p: new THREE.Vector3() })); a.sohle[s].fi = fi; a.sohle[s].bi = bi; } a.sk = sk; }
function sohlOrt(a, S) { const A = a.bones[S.fi].matrixWorld, B = a.bones[S.bi].matrixWorld, iA = a.sk.boneInverses[S.fi], iB = a.sk.boneInverses[S.bi]; let mn = 1e9; for (const q of S) { q.p.copy(q.v).applyMatrix4(iA).applyMatrix4(A); if (S.length && q.w > .01) { _v.copy(q.v).applyMatrix4(iB).applyMatrix4(B); q.p.lerp(_v, q.w); } mn = Math.min(mn, q.p.y); } return mn; }
function setzWelt(bone, qw) { bone.parent.getWorldQuaternion(_qp).invert(); bone.quaternion.copy(_qp.multiply(qw)); bone.updateMatrixWorld(true); }
/** grund(x,z,y) liefert den sichtbaren Boden; l merkt sich den weich nachgeführten Hüftversatz */
export function figurFuesse(f, l, y, grund, dt) { const a = f.akt; if (!a || !a.sohle) return; const g = a.g, sz = ['l', 'r']; g.updateMatrixWorld(true);
  let mn = 1e9; for (const s of sz) mn = Math.min(mn, a.sohle[s].h = sohlOrt(a, a.sohle[s])); const luft = Math.max(0, Figur.luft || 0) * a.s, heb = y + (Figur.luft > .03 ? Math.min(.045, luft * .3) : 0) - mn; g.position.y += heb; g.updateMatrixWorld(true); const d = {};
  const vx = Math.sin(g.rotation.y), vz = Math.cos(g.rotation.y);
  for (const s of sz) { const S = a.sohle[s], fuss = a.bones[S.fi]; S.h += heb - y; fuss.getWorldPosition(_v); const h0 = grund(_v.x - vx * .10, _v.z - vz * .10, y), h1 = grund(_v.x + vx * .16, _v.z + vz * .16, y); let n = Math.atan2(h1 - h0, .26); if (Math.abs(n) > .75) n = 0; S.n = (S.n || 0) + (n * Math.max(0, 1 - S.h / .16) - (S.n || 0)) * Math.min(1, dt * 18);
    if (Math.abs(S.n) > .01) { _n.set(-vz, 0, vx); fuss.getWorldQuaternion(_fw); setzWelt(fuss, _fw.premultiply(_qw.setFromAxisAngle(_n, S.n))); }
    sohlOrt(a, S); let q = -1e9; for (const p of S) q = Math.max(q, grund(p.p.x, p.p.z, y) - p.p.y); d[s] = q + Math.max(0, S.h); }
  let v = Math.max(-.5, Math.min(.35, Math.min(d.l, d.r))); l.fs = l.fs === undefined || Math.abs(l.fs - v) > .6 ? v : l.fs + (v - l.fs) * Math.min(1, dt * 14); g.position.y += l.fs; g.updateMatrixWorld(true);
  for (const s of sz) { let e = d[s] - l.fs; const S = a.sohle[s], fu = a.bones[S.fi]; fu.getWorldQuaternion(_fw); for (let it = 0; it < 4; it++) { if (Math.abs(e) > .002) beinHeb(a, s, S, e, vx, vz); sohlOrt(a, S); let q = -1e9; for (const p of S) q = Math.max(q, grund(p.p.x, p.p.z, y) - p.p.y); S.rest = q; if (q < .004) break; e = q + .003; } }
  let q = Math.max(a.sohle.l.rest, a.sohle.r.rest); if (q > .004) { g.position.y += q; l.fs += q; g.updateMatrixWorld(true); } }
function beinHeb(a, s, S, e, vx, vz) { const ob = a.bones[KN.indexOf('thigh_' + s)], un = a.bones[KN.indexOf('calf_' + s)], fu = a.bones[S.fi]; ob.getWorldPosition(_S); un.getWorldPosition(_E); fu.getWorldPosition(_W); const z = _r.copy(_W); z.y += e; const la = _S.distanceTo(_E), lb = _E.distanceTo(_W), D_ = Math.max(.35 * (la + lb), Math.min(_S.distanceTo(z), (la + lb) * .998));
  _a.copy(_S).sub(_E); _b.copy(_W).sub(_E); const w0 = _a.angleTo(_b), w1 = Math.acos(Math.max(-1, Math.min(1, (la * la + lb * lb - D_ * D_) / (2 * la * lb)))); _n.crossVectors(_a, _b); if (_n.lengthSq() < 1e-5) _n.set(vz, 0, -vx); _n.normalize();
  drehWelt(un, _qw.setFromAxisAngle(_n, w1 - w0)); fu.getWorldPosition(_W); _a.copy(_W).sub(_S).normalize(); _b.copy(z).sub(_S).normalize(); drehWelt(ob, _qw.setFromUnitVectors(_a, _b)); setzWelt(fu, _fw); }
