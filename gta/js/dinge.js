// myhood – Lose Dinge mit echter Physik (Rapier): Kisten, Fässer, Tonnen, Reifen, Paletten, Stühle. Sie stehen an Gehwegen, Läden, Kneipen und in Gewerbegebieten,
// fallen um, stapeln sich, zerbrechen und fliegen bei Explosionen. Gerechnet wird nur dicht um den Spieler, weiter weg stehen sie als reine Bilder da.
import { THREE, G, GeoB, C, M4, clamp, hash } from './core.js';
import { W, edgesNear, nodePos, blockedPoint, nahe } from './world.js';
import { boden, Hoehe } from './hoehe.js';
import { FX, Sfx } from './fx.js';
import { fbm } from './licht.js';

const mobil = matchMedia('(pointer:coarse)').matches, SICHT = mobil ? 85 : 120, NAH = 34, MAXK = mobil ? 70 : 110, KAP = 72;
export const Dinge = { an: false, L: [], ruf: {}, zahl: 0 };
let R = null, welt = null, grund = null, gx = 1e9, gz = 1e9, wx = 1e9, wz = 1e9, bauten = [], felsK = null; const wagen = new Map(), weg = new Map(), MS = {};

/* ---------- Werkstoffe: Farbe, Normale und Rauheit aus Rauschen gerechnet ---------- */
export function werk(N, f, stark) {
  const c = new Uint8Array(N * N * 4), h = new Float32Array(N * N), n = new Uint8Array(N * N * 4), r = new Uint8Array(N * N * 4), o = [0, 0, 0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; f(x / N, y / N, o); for (let k = 0; k < 3; k++) c[i * 4 + k] = clamp(o[k] * 255, 0, 255); c[i * 4 + 3] = 255; h[i] = o[3]; r[i * 4 + 1] = clamp(o[4] * 255, 0, 255); r[i * 4 + 2] = clamp((o[5] || 0) * 255, 0, 255); r[i * 4 + 3] = 255; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * stark, dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * stark, l = 1 / Math.hypot(dx, dy, 1); n[i * 4] = (-dx * l * .5 + .5) * 255; n[i * 4 + 1] = (-dy * l * .5 + .5) * 255; n[i * 4 + 2] = (l * .5 + .5) * 255; n[i * 4 + 3] = 255; }
  const t = (d, s) => { const q = new THREE.DataTexture(d, N, N); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.minFilter = THREE.LinearMipmapLinearFilter; q.magFilter = THREE.LinearFilter; q.generateMipmaps = true; q.anisotropy = 4; if (s) q.colorSpace = THREE.SRGBColorSpace; q.needsUpdate = true; return q; };
  return { map: t(c, 1), normalMap: t(n), roughnessMap: t(r), roughness: 1 };
}
const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function werkstoffe() {
  const N = mobil ? 128 : 256, mas = (u, v, s) => fbm(u, v * .12 + s, 24, 3, 7) * .6 + fbm(u, v, 6, 3, 40) * .4;
  const kiste = werk(N, (u, v, o) => { const br = 5, p = Math.floor(v * br), fv = v * br - p, rand = Math.min(u, 1 - u, v, 1 - v) < .13, d = Math.abs(u - v) * .707 < .062 && !rand; const ge = rand ? (Math.min(u, 1 - u) < Math.min(v, 1 - v)) : false;
    const m = ge ? mas(u, v, 3.1) : d ? fbm(u + v, u - v, 14, 3, 5) : mas(v, u, p * .37), fu = rand || d ? 0 : st(.06, .0, Math.min(fv, 1 - fv)), k = .62 + m * .75, t = rand || d ? 1.1 : .86 + (p * 37 % 5) * .04; let na = 0; for (const [a, b] of [[.065, .065], [.935, .065], [.065, .935], [.935, .935], [.065, .5], [.935, .5]]) if (Math.hypot(u - a, v - b) < .014) na = 1;
    const dk = (1 - fu * .75) * (1 - na * .6); o[0] = .74 * k * t * dk; o[1] = .54 * k * t * dk; o[2] = .33 * k * t * dk; o[3] = (rand || d ? 1 : .55) - fu * .5 + m * .18 + na * .1; o[4] = .72 + m * .25; o[5] = 0; }, 3.2);
  const holz = werk(N, (u, v, o) => { const m = mas(u, v, 1), k = .6 + m * .8, a = st(.62, .66, fbm(u * 1, v * 1, 5, 3, 70)); o[0] = .74 * k * (1 - a * .35); o[1] = .55 * k * (1 - a * .4); o[2] = .35 * k * (1 - a * .4); o[3] = m * .6; o[4] = .8; o[5] = 0; }, 2.2);
  const metall = werk(N, (u, v, o) => { const a = fbm(u, v, 5, 5, 11), b = fbm(u, v, 22, 3, 60), ro = st(.52, .64, a * .75 + b * .25), kr = st(.60, .63, fbm(u, v * .2, 40, 2, 9)) * .3; o[0] = (.86 + b * .14) * (1 - ro) + (.42 + b * .25) * ro; o[1] = (.86 + b * .14) * (1 - ro) + (.20 + b * .13) * ro; o[2] = (.86 + b * .14) * (1 - ro) + (.08 + b * .06) * ro; o[3] = ro * (.3 + b * .6) - kr * .2; o[4] = .34 + ro * .55 + b * .1 + kr; o[5] = .75 * (1 - ro); }, 2.6);
  const kunst = werk(N, (u, v, o) => { const b = fbm(u, v, 40, 3, 21), a = fbm(u, v, 4, 4, 33), k = .86 + a * .22; o[0] = o[1] = o[2] = k; o[3] = b * .25; o[4] = .48 + a * .25; o[5] = 0; }, 1.6);
  return { kiste, holz, metall, kunst };
}
/* ---------- Bauformen ---------- */
const WE = [1, 1, 1], cyl = (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n), dreh = (x, y, z, rx, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z);
function formen() {
  const g = f => { const b = new GeoB(); f(b); return b.build(); }, profil = (p, n = 16) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n);
  const fass = profil([[0, -.62], [.4, -.62], [.42, -.6], [.4, -.57], [.4, -.24], [.425, -.21], [.4, -.18], [.4, .18], [.425, .21], [.4, .24], [.4, .57], [.42, .6], [.4, .62], [.385, .57], [0, .57]], 18);
  const reifen = profil([[.2, -.13], [.33, -.15], [.41, -.12], [.43, -.05], [.43, .05], [.41, .12], [.33, .15], [.2, .13], [.19, 0], [.2, -.13]], 18);
  const sack = new THREE.SphereGeometry(.42, 16, 11); { const p = sack.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .22 * (Math.sin(x * 11 + y * 7) * Math.sin(z * 9 + x * 5)); p.setXYZ(i, x * k * 1.05, y * k * .85 + (y > .3 ? .14 * (1 - Math.hypot(x, z) * 3) : 0), z * k); } sack.computeVertexNormals(); }
  const brocken = new THREE.IcosahedronGeometry(.4, 1); { const p = brocken.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + .5 * hash(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k, y * k * .8, z * k); } brocken.computeVertexNormals(); }
  const dk = [.16, .16, .17];
  return {
    kiste: [new THREE.BoxGeometry(1.1, 1.1, 1.1), 'kiste'], fass: [fass, 'metall'], reifen: [reifen, 'kunst'], sack: [sack, 'kunst'], brocken: [brocken, 'kunst'],
    tonne: [g(b => { b.tbox(0, -.05, 0, .52, 1.02, .5, WE, 1.18, 1.18); b.box(-.35, .46, -.34, .35, .54, .34, [.8, .8, .8]); b.tbox(0, .57, 0, .64, .07, .6, WE, .9, .9); b.box(-.4, .47, -.24, -.34, .53, .24, dk); for (const s of [-1, 1]) b.add(cyl(.12, .12, .07, 12), dreh(-.26, -.5, s * .27, Math.PI / 2), dk); }), 'kunst'],
    kegel: [g(b => { b.box(-.24, -.36, -.24, .24, -.31, .24, dk); b.add(cyl(.13, .18, .24), M4(0, -.19, 0), [1, .28, .06]); b.add(cyl(.09, .13, .18), M4(0, .02, 0), [.95, .95, .95]); b.add(cyl(.04, .09, .25), M4(0, .235, 0), [1, .28, .06]); }), 'kunst'],
    palette: [g(b => { for (let i = 0; i < 7; i++) b.box(-.75 + i * .22, .05, -.6, -.75 + i * .22 + .17, .09, .6, WE, .6); for (const z of [-.6, -.07, .46]) { b.box(-.75, -.03, z, .74, .05, z + .14, [.85, .85, .85], .6); b.box(-.75, -.1, z, .74, -.06, z + .14, WE, .6); } }), 'holz'],
    tisch: [g(b => { b.add(cyl(.5, .5, .05, 22), M4(0, .47, 0), WE); b.add(cyl(.04, .04, .9, 8), M4(0, 0, 0), dk); b.add(cyl(.27, .3, .05, 16), M4(0, -.47, 0), dk); }), 'holz'],
    stuhl: [g(b => { for (const x of [-.22, .19]) for (const z of [-.22, .19]) b.box(x, -.52, z, x + .035, x < 0 ? .52 : 0, z + .035, dk); b.box(-.23, -.02, -.23, .24, .03, .24, WE, .4); for (const y of [.18, .32, .46]) b.box(-.225, y, -.22, -.19, y + .09, .22, WE, .4); }), 'holz'],
    kasten: [g(b => { b.box(-.3, -.2, -.22, .3, -.16, .22, WE); for (const s of [-1, 1]) { b.box(-.3, -.2, s * .22 - .015, .3, .16, s * .22 + .015, WE); b.box(s * .3 - .015, -.2, -.22, s * .3 + .015, .2, .22, WE); } for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { b.add(cyl(.05, .05, .24, 7), M4(-.21 + i * .14, -.04, -.14 + k * .14), [.16, .07, .02]); b.add(cyl(.02, .045, .12, 7), M4(-.21 + i * .14, .14, -.14 + k * .14), [.2, .1, .03]); } }), 'kunst'],
    brett: [g(b => { b.box(-.5, -.025, -.09, .5, .025, .09, WE, .7); }), 'holz'],
    blech: [g(b => { b.q(-.5, 0, -.35, -.5, .02, .35, .05, .1, .35, 0, .08, -.35, WE); b.q(0, .08, -.35, .05, .1, .35, .5, -.04, .3, .45, 0, -.3, WE); b.q(-.5, 0, .35, -.5, -.02, -.35, 0, .05, -.35, .05, .07, .35, dk); b.q(.05, .07, .35, 0, .05, -.35, .45, -.03, -.3, .5, -.07, .3, dk); }), 'metall'],
    dynamit: [g(b => { for (const [x, z] of [[-.09, 0], [.09, 0], [0, .1], [0, -.1]]) b.add(cyl(.085, .085, .5, 9), M4(x, 0, z), [.8, .07, .04]); b.add(cyl(.2, .2, .07, 12), M4(0, .05, 0), dk); b.add(cyl(.015, .015, .24, 5), M4(0, .34, 0), [.8, .75, .6]); }), 'kunst'],
  };
}
/* Maße: Halbhöhe, Radius am Boden, Masse, Körper (k = Kasten mit Halbmaßen, z = Zylinder, b = Kugel), Zerbrechlichkeit (Tempo), Trümmer */
const ART = {
  kiste: { hh: .55, r: .62, m: 22, k: [.55, .55, .55], bruch: 5.5, ton: 'holz' }, fass: { hh: .62, r: .42, m: 38, z: [.62, .42], ton: 'blech' }, reifen: { hh: .15, r: .43, m: 9, z: [.15, .43], ton: 'dumpf', elast: .5 }, sack: { hh: .34, r: .4, m: 4, b: .36, ton: 'dumpf' },
  brocken: { hh: .26, r: .3, m: 30, b: .3, ton: 'stein' }, tonne: { hh: .6, r: .36, m: 14, k: [.31, .58, .31], ton: 'dumpf' }, kegel: { hh: .36, r: .24, m: 3, k: [.22, .34, .22], ton: 'dumpf' }, palette: { hh: .1, r: .75, m: 16, k: [.75, .1, .6], bruch: 9, ton: 'holz' },
  tisch: { hh: .5, r: .5, m: 14, z: [.49, .42], bruch: 9, ton: 'holz' }, stuhl: { hh: .52, r: .28, m: 6, k: [.23, .51, .23], bruch: 9, ton: 'holz' }, kasten: { hh: .2, r: .34, m: 12, k: [.3, .2, .22], bruch: 6, ton: 'glas' },
  brett: { hh: .03, r: 0, m: 2.5, k: [.5, .03, .09], ton: 'holz' }, blech: { hh: .06, r: 0, m: 6, k: [.48, .05, .33], ton: 'blech' }, dynamit: { hh: .25, r: 0, m: 2, z: [.25, .17], ton: 'dumpf' },
};
Dinge.init = function (scene) {
  const S = werkstoffe(), mt = {}; for (const k in S) mt[k] = new THREE.MeshStandardMaterial({ ...S[k], metalnessMap: S[k].roughnessMap, metalness: k === 'metall' ? .8 : 0, vertexColors: false }); const mtV = {}; for (const k in S) { mtV[k] = mt[k].clone(); mtV[k].vertexColors = true; mtV[k].side = THREE.DoubleSide; }
  const F = formen(); for (const k in F) { const [g, m] = F[k], im = new THREE.InstancedMesh(g, g.attributes.color ? mtV[m] : mt[m], KAP); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.visible = false; im.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(im); MS[k] = im; }
  Dinge.an = true; import('../vendor/rapier.js').then(async m => { const r = m.default || m; await r.init(); R = r; welt = new R.World({ x: 0, y: -15, z: 0 }); }).catch(e => console.warn('Physik nicht geladen', e));
};
Dinge.bereit = () => !!R;

/* ---------- ein Ding in die Welt setzen ---------- */
const FA = { tonne: [0x3c4043, 0x3c4043, 0x2b55a0, 0xd8b21c, 0x6b4526, 0x2f6b3a], reifen: [0x1b1b1d], sack: [0xe2c02a, 0xe2c02a, 0x23262b], fass: [0xc02a1c, 0x2a5fa0, 0x3f7a3a, 0xb8bcc0], kasten: [0x8a1f1a, 0x24507e, 0xb07a18], kiste: [0xffffff, 0xe8d9c4, 0xcfc4b8], brocken: [0x9a8f84, 0x7d746c, 0xa89a8a], stuhl: [0xffffff, 0xd8b48a], tisch: [0xffffff], palette: [0xffffff, 0xd8cdbd] }, _c = new THREE.Color();
function neu(t, x, y, z, h = 0, o = {}) {
  if (Dinge.L.length > 420) { const i = Dinge.L.findIndex(d => d.leben > 0); if (i >= 0) raus(i); else return null; }
  const P = FA[t] || [0xffffff], q = o.q || [0, Math.sin(h / 2), 0, Math.cos(h / 2)]; _c.set(o.col !== undefined ? o.col : P[Math.floor(hash(Math.round(x * 10), Math.round(z * 10), 5) * P.length)]);
  const d = { t, a: ART[t], x, y, z, qx: q[0], qy: q[1], qz: q[2], qw: q[3], c: [_c.r, _c.g, _c.b], b: null, key: o.key || 0, leben: o.leben || 0, hitT: 0, s: o.s || 1, rot: t === 'fass' && _c.r > _c.g * 3 && !o.blau, vx: 0, vy: 0, vz: 0, zund: o.zund || 0, v0: o.v || null, w0: o.w || null };
  Dinge.L.push(d); return d;
}
Dinge.neu = neu;
function wach(d) { if (!welt || d.b) return; const a = d.a, D = R.RigidBodyDesc.dynamic().setTranslation(d.x, d.y, d.z).setRotation({ x: d.qx, y: d.qy, z: d.qz, w: d.qw }).setLinearDamping(.12).setAngularDamping(a.b ? 2.2 : .7);
  d.b = welt.createRigidBody(D); const s = d.s, k = a.k ? R.ColliderDesc.cuboid(a.k[0] * s, a.k[1] * s, a.k[2] * s) : a.z ? R.ColliderDesc.cylinder(a.z[0] * s, a.z[1] * s) : R.ColliderDesc.ball(a.b * s);
  k.setMass(a.m * s).setFriction(.8).setRestitution(a.elast || .08); welt.createCollider(k, d.b); if (d.v0) { d.b.setLinvel({ x: d.v0[0], y: d.v0[1], z: d.v0[2] }, true); d.v0 = null; d.frei = 1; } if (d.w0) { d.b.setAngvel({ x: d.w0[0], y: d.w0[1], z: d.w0[2] }, true); d.w0 = null; } }
function schlaf(d) { if (d.b) { welt.removeRigidBody(d.b); d.b = null; } }
function raus(i) { const d = Dinge.L[i]; schlaf(d); Dinge.L.splice(i, 1); }
/* ---------- wo etwas steht: fest aus der Karte abgeleitet, bei jedem Besuch gleich ---------- */
const ortG = new Map(); let ortDa = false; const laeden = [], KN = /pub|bar|cafe|restaurant|fast_food|biergarten|ice_cream/, TA = /fuel|car_repair|tyres|car/, LA = /super|bakery|butcher|shop|convenience|doityourself|hardware|department|beverages|kiosk|trade|mall|gift|florist|furniture|electronics|clothes|hairdresser/;
function orteBauen() { ortDa = true; for (const o of W.buildings) { const k = o.pk || ''; const a = KN.test(k) ? 'kneipe' : TA.test(k) ? 'tanke' : LA.test(k) || (o.n && k) ? 'laden' : ''; if (a) laeden.push({ o, a }); } for (const o of (W.data && W.data.orte) || []) { const k = Math.floor(o.x / 60) * 4096 + Math.floor(o.z / 60); let L = ortG.get(k); if (!L) ortG.set(k, L = []); L.push(o); } }
function ortBei(x, z, r, re) { const cx = Math.floor(x / 60), cz = Math.floor(z / 60); for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const o of ortG.get(i * 4096 + j) || []) if (Math.hypot(o.x - x, o.z - z) < r && re.test(o.k)) return o; return null; }
const artK = (x, z) => { if (!Hoehe.an) return 0; const i = clamp(Math.round(x / Hoehe.g), 0, Hoehe.nx - 1), j = clamp(Math.round(z / Hoehe.g), 0, Hoehe.nz - 1); return Hoehe.K[j * Hoehe.nx + i]; };
Dinge.bodenart = artK;
function gruppe(key, x, z, dx, dz, nx, nz, r1, r2, art) {      // dx,dz = entlang der Straße, nx,nz = von der Straße weg
  const h = Math.atan2(-dz, dx), set = (t, u, w, hoch = 0, o = {}) => { const px = x + dx * u + nx * w, pz = z + dz * u + nz * w; return neu(t, px, boden(px, pz) + ART[t].hh + hoch + .01, pz, h + (o.dreh || 0), { key, ...o }); };
  if (art === 'kneipe') { for (const u of [-1.7, 1.7]) { set('tisch', u, .2); set('stuhl', u - .85, .2, 0, { dreh: 0 }); set('stuhl', u + .85, .2, 0, { dreh: Math.PI }); if (r1 > .5) set('stuhl', u, 1.05, 0, { dreh: Math.PI / 2 }); } if (r2 > .6) { set('kasten', 3.6, .3); set('kasten', 3.6, .3, .41, { dreh: .2 }); } }
  else if (art === 'tanke') { for (let i = 0; i < 4; i++) set('reifen', -.6, 0, i * .305, { dreh: i }); for (let i = 0; i < 3; i++) set('reifen', .4, .1, i * .305, { dreh: i * 2 }); set('fass', 1.5, 0); set('fass', 2.4, .15, 0, { col: 0x2a5fa0 }); }
  else if (art === 'laden') { set('palette', 0, .2); set('kiste', -.05, .2, .21, { dreh: .1 }); if (r1 > .4) set('kiste', .02, .2, 1.32, { dreh: -.25 }); set('kasten', 1.35, .1); set('kasten', 1.35, .1, .41, { dreh: .15 }); if (r2 > .5) set('sack', -1.4, .1); }
  else if (art === 'gewerbe') { if (r1 < .34) { for (const u of [-1.15, 0, 1.15]) set('kiste', u, 0); for (const u of [-.58, .58]) set('kiste', u, 0, 1.11, { dreh: .08 }); set('kiste', 0, 0, 2.22, { dreh: .3 }); } else if (r1 < .67) { for (const [u, w] of [[-.9, 0], [0, 0], [.9, .05], [-.45, .85], [.45, .85]]) set('fass', u, w); if (r2 > .4) set('fass', 0, .42, 1.26); } else { for (let i = 0; i < 5; i++) set('palette', 0, 0, i * .21, { dreh: (hash(i, x | 0) - .5) * .12 }); set('reifen', 1.6, .1); set('reifen', 1.6, .1, .31); set('fass', -1.5, .1); } }
  else if (art === 'bau') { for (let i = 0; i < 5; i++) set('kegel', -3 + i * 1.5, -.2); set('palette', -.5, .9); for (let i = 0; i < 2; i++) set('sack', -.75 + i * .6, .9, .22, { col: 0xb9b2a4 }); set('fass', 1.4, .9, 0, { col: 0xb8bcc0 }); }
  else { const n = 1 + Math.floor(r1 * 3.2); for (let i = 0; i < n; i++) set('tonne', i * .78, 0, 0, { dreh: -Math.PI / 2 * 1 + (hash(i, key % 9999) - .5) * .3 }); if (r2 > .55) { set('sack', -.85, .1, 0, { col: 0xe2c02a }); set('sack', -1.6, 0, 0, { col: 0xe2c02a }); } }
}
function streuen(px, pz) {
  wx = px; wz = pz; if (!ortDa) orteBauen(); const nahG = edgesNear(px, pz, SICHT), da = new Set(); for (const d of Dinge.L) if (d.key) da.add(d.key); let neuN = 0;
  for (const e of nahG) { if (!e.auto || e.st || e.len < 14) continue; const A = nodePos(e.a);
    for (let u = 9, i = 0; u < e.len - 7; u += 11, i++) { const h0 = hash(e.a, e.b, i); if (h0 > .75) continue; const s = hash(i, e.a, e.b) < .5 ? 1 : -1, w = s * (e.w / 2 + 2.3), nx = -e.dz * s, nz = e.dx * s, x = A.x + e.dx * u - e.dz * w, z = A.z + e.dz * u + e.dx * w; if (Math.hypot(x - px, z - pz) > SICHT) continue; const key = 1 + Math.floor(hash(e.b, i, e.a) * 2e9); if (da.has(key)) continue; const we = weg.get(key); if (we && G.t - we < 240) continue;
      const kn = ortBei(x, z, 24, /pub|bar|cafe|restaurant|fast_food|biergarten|ice_cream/), ta = !kn && ortBei(x, z, 34, /fuel|car_repair|tyres|car/), la = !kn && !ta && ortBei(x, z, 26, /super|bakery|butcher|shop|convenience|doityourself|hardware|department|beverages|kiosk|trade/), k = artK(x, z);
      const art = kn ? 'kneipe' : ta ? 'tanke' : la ? 'laden' : k === 5 ? 'gewerbe' : h0 < .022 ? 'bau' : 'haus'; if (art === 'haus') { if (k === 1 || k === 2 || k === 3 || h0 > .5) continue; let nh = false; for (let q = 4; q < 16 && !nh; q += 3) nh = blockedPoint(x + nx * q, z + nz * q); if (!nh) continue; }
      if (W.spur && W.spur(x, z, 3)) continue; let frei = true; for (const [a, b] of [[0, 0], [-1.8, 0], [1.8, 0], [0, .9], [3, 0], [-3, 0]]) if (blockedPoint(x + e.dx * a + nx * b, z + e.dz * a + nz * b)) { frei = false; break; } if (!frei) continue; if (Math.abs(boden(x + e.dx * 1.5, z + e.dz * 1.5) - boden(x - e.dx * 1.5, z - e.dz * 1.5)) > .75) continue;
      for (const q of nahG) { if (q === e || !q.auto) continue; const B = nodePos(q.a), t = clamp((x - B.x) * q.dx + (z - B.z) * q.dz, 0, q.len); if (Math.hypot(x - B.x - q.dx * t, z - B.z - q.dz * t) < q.w / 2 + 2.2) { frei = false; break; } } if (!frei) continue;
      if (Dinge.L.length > 330) break; gruppe(key, x, z, e.dx, e.dz, nx, nz, hash(e.a, i, 7), hash(e.b, i, 9), art); neuN++; } }
  const strassenFrei = (x, z, r) => { for (const q of nahG) { if (!q.auto) continue; const B = nodePos(q.a), t = clamp((x - B.x) * q.dx + (z - B.z) * q.dz, 0, q.len); if (Math.hypot(x - B.x - q.dx * t, z - B.z - q.dz * t) < q.w / 2 + r) return false; } return true; };
  for (const { o, a } of laeden) { if (Math.abs(o.x - px) > SICHT || Math.abs(o.z - pz) > SICHT || Dinge.L.length > 330) continue; const key = 4e9 + o.i; if (da.has(key) || (weg.get(key) && G.t - weg.get(key) < 240)) continue;      // vor Kneipen, Läden und Tankstellen: neben der Tür an der Hauswand
    for (const s of [1, -1, 1.6, -1.6]) { const u = s * Math.min(o.Wc * .27 + 1.4, 7), v = o.Dc / 2 + 1.5, x = o.x + v * o.sR + u * o.cR, z = o.z + v * o.cR - u * o.sR; if (W.spur && W.spur(x, z, 3)) continue; let ok = true; for (const w of [-2.4, 0, 2.4]) if (blockedPoint(x + o.cR * w, z - o.sR * w) || !strassenFrei(x + o.cR * w, z - o.sR * w, .7)) ok = false; if (!ok || Math.abs(boden(x + o.cR * 1.5, z - o.sR * 1.5) - boden(x - o.cR * 1.5, z + o.sR * 1.5)) > .75) continue; gruppe(key, x, z, o.cR, -o.sR, -o.sR, -o.cR, hash(o.i, 3), hash(o.i, 4), a); break; } }
  for (const f of Dinge.fest || []) if (Math.hypot(f.x - px, f.z - pz) < SICHT && !da.has(f.key) && !(weg.get(f.key) && G.t - weg.get(f.key) < 180)) gruppe(f.key, f.x, f.z, f.dx, f.dz, f.nx, f.nz, f.r1, f.r2, f.art);
}
/* ---------- Boden, Häuser und Fels als feste Körper rund um den Spieler ---------- */
function umgebung(px, pz) {
  const n = 28, g = 3.2, P = new Float32Array((n + 1) * (n + 1) * 3), I = new Uint32Array(n * n * 6); gx = Math.round(px / g) * g; gz = Math.round(pz / g) * g; let k = 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = gx + (i - n / 2) * g, z = gz + (j - n / 2) * g; P[k++] = x; P[k++] = boden(x, z) + .02; P[k++] = z; } k = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I[k++] = a; I[k++] = a + n + 1; I[k++] = a + n + 2; I[k++] = a; I[k++] = a + n + 2; I[k++] = a + 1; }
  if (grund) welt.removeCollider(grund, false); grund = welt.createCollider(R.ColliderDesc.trimesh(P, I).setFriction(.95));
  for (const c of bauten) welt.removeCollider(c, false); bauten.length = 0;
  for (const o of nahe(px, pz, 42)) { let c; if (o.k) c = R.ColliderDesc.cylinder(4, o.r).setTranslation(o.x, boden(o.x, o.z) + 3, o.z); else { const x = o.o ? o.x : (o.x0 + o.x1) / 2, z = o.o ? o.z : (o.z0 + o.z1) / 2, a = o.o ? Math.atan2(o.s, o.c) : 0; c = R.ColliderDesc.cuboid(o.o ? o.hw : (o.x1 - o.x0) / 2, 9, o.o ? o.hd : (o.z1 - o.z0) / 2).setTranslation(x, boden(x, z) + 6, z).setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }); } bauten.push(welt.createCollider(c)); if (bauten.length > 260) break; }
}
Dinge.fels = function (geo) { if (!welt) return; if (felsK) { welt.removeCollider(felsK, true); felsK = null; } if (geo && geo.index && geo.index.count) felsK = welt.createCollider(R.ColliderDesc.trimesh(new Float32Array(geo.attributes.position.array), new Uint32Array(geo.index.array)).setFriction(.9)); };

/* ---------- Schläge, Brüche, Explosionen ---------- */
let tonT = 0; function ton(a, v, x, z) { if (G.t - tonT < .05) return; const p = G.player, l = clamp(1.1 - Math.hypot(p.x - x, p.z - z) / 45, 0, 1) * clamp(v, .1, 1); if (l < .06) return; tonT = G.t; Sfx.play(a, l); }
function kaputt(d, vx = 0, vz = 0, hoch = 2) {
  const i = Dinge.L.indexOf(d); if (i < 0) return; const { x, y, z, t } = d; if (d.key) weg.set(d.key, G.t); raus(i); const rn = a => (Math.random() - .5) * 2 * a;
  if (t === 'kasten') { ton('glas', .9, x, z); FX.splitter(x, y, z, 16, 0x5a3512); for (let k = 0; k < 2; k++) neu('blech', x + rn(.2), y + .1, z + rn(.2), rn(3), { leben: 7, s: .4, col: 0x8a1f1a, v: [vx * .5 + rn(3), hoch + 1, vz * .5 + rn(3)], w: [rn(9), rn(9), rn(9)] }); return; }
  ton('holz', 1, x, z); FX.staubwolke(x, y, z, 5); FX.splitter(x, y, z, 14, 0xb98a55); const n = t === 'kiste' ? 10 : t === 'palette' ? 6 : 4;
  for (let k = 0; k < n; k++) neu('brett', x + rn(.4), y + rn(.4) + .1, z + rn(.4), rn(3.1), { leben: 7 + Math.random() * 5, s: .55 + Math.random() * .5, v: [vx * (.5 + Math.random() * .5) + rn(3.4), hoch + Math.random() * 3.5, vz * (.5 + Math.random() * .5) + rn(3.4)], w: [rn(12), rn(12), rn(12)] });
}
function stoss(d, vx, vy, vz, dreh = 6) { if (d.key) weg.set(d.key, G.t); wach(d); if (!d.b) return; d.frei = 1; const v = d.b.linvel(); d.b.setLinvel({ x: v.x + vx, y: v.y + vy, z: v.z + vz }, true); d.b.setAngvel({ x: (Math.random() - .5) * dreh, y: (Math.random() - .5) * dreh, z: (Math.random() - .5) * dreh }, true); }
/** Druckwelle auf lose Dinge; rote Fässer gehen mit hoch */
Dinge.knall = function (x, z, r, kraft = 1) { for (const d of Dinge.L.slice()) { const dx = d.x - x, dz = d.z - z, l = Math.hypot(dx, dz); if (l > r) continue; const f = (1 - l / r) * kraft, ux = dx / (l + .2), uz = dz / (l + .2); if (d.rot && !d.zund) { d.zund = .12 + Math.random() * .35; } if (d.t === 'dynamit') { d.zund = Math.min(d.zund, .1 + Math.random() * .2); continue; } if (d.a.bruch && f > .42) kaputt(d, ux * 13 * f, uz * 13 * f, 4 * f); else stoss(d, ux * 17 * f, 4 + 9 * f, uz * 17 * f, 14); } };
/** Schuss oder Schlag: trifft das erste Ding am Punkt; gibt true zurück, wenn etwas da war */
Dinge.treffer = function (x, z, dx, dz, kraft, r = .12) { for (const d of Dinge.L) { if (d.a.r === 0 || d.leben > 0) continue; const ex = d.x - x, ez = d.z - z, q = d.a.r + r; if (ex * ex + ez * ez > q * q) continue; FX.sparks(x, d.y - boden(x, z) + .3, z, d.a.ton === 'blech' ? 5 : 2); if (d.rot && kraft > 4) { d.lp = (d.lp || 2) - 1; if (d.lp <= 0) d.zund = d.zund || .02; else d.leck = 1; } if (d.a.bruch && kraft > 5) { d.lp = (d.lp || (kraft > 7 ? 1 : 2)) - 1; if (d.lp <= 0) { kaputt(d, dx * kraft * .5, dz * kraft * .5); return true; } } ton(d.a.ton, .7, d.x, d.z); stoss(d, dx * kraft * 14 / (d.a.m + 6), 1.2 + kraft * .18, dz * kraft * 14 / (d.a.m + 6), 5); return true; } return false; };
/** Autoteile nach einer Explosion */
Dinge.wrackteile = function (v) { if (!Dinge.an) return; const y = boden(v.x, v.z), rn = a => (Math.random() - .5) * 2 * a; for (let i = 0; i < 6; i++) neu('blech', v.x + rn(1.2), y + 1 + Math.random(), v.z + rn(1.2), rn(3), { leben: 14 + Math.random() * 8, s: .7 + Math.random() * .8, col: i < 4 ? v.col : 0x2a2a2c, v: [rn(9) + (v.vx || 0) * .5, 7 + Math.random() * 7, rn(9) + (v.vz || 0) * .5], w: [rn(12), rn(12), rn(12)] }); for (let i = 0; i < 2; i++) neu('reifen', v.x + rn(1.4), y + 1, v.z + rn(1), rn(3), { leben: 22, s: .82, v: [rn(10), 6 + Math.random() * 5, rn(10)], w: [rn(14), rn(6), rn(14)] }); };
Dinge.brocken = function (x, y, z, n, kraft) { const rn = a => (Math.random() - .5) * 2 * a; for (let i = 0; i < n; i++) neu('brocken', x + rn(1.3), y + rn(.8), z + rn(1.3), rn(3), { leben: 9 + Math.random() * 7, s: .35 + Math.random() * .9, v: [rn(kraft), 2 + Math.random() * kraft * .7, rn(kraft)], w: [rn(8), rn(8), rn(8)] }); };
Dinge.wurf = function (p, h, weit = 11) { const y = boden(p.x, p.z) + 1.7; return neu('dynamit', p.x + Math.cos(h) * .7, y, p.z + Math.sin(h) * .7, 0, { zund: 2.1, v: [Math.cos(h) * weit + (p.vx || 0) * .5, 5.2, Math.sin(h) * weit + (p.vz || 0) * .5], w: [5, 2, 7] }); };
/** Ausweichen: Hindernisse in der Nähe für Fußgänger */
Dinge.imWeg = function (x, z, r, f) { for (const d of Dinge.L) { if (d.a.r < .2 || d.leben > 0) continue; const dx = d.x - x, dz = d.z - z; if (dx < r && dx > -r && dz < r && dz > -r) f(d.x, d.z, d.a.r); } };

/* ---------- ein Schritt ---------- */
const _p = { x: 0, y: 0, z: 0 }, _q = { x: 0, y: 0, z: 0, w: 1 };
Dinge.schritt = function (dt) {
  if (!Dinge.an || !G.started || Hoehe.innen !== null && Hoehe.innen !== undefined) return; const p = G.player, ve = p.inVeh, L = Dinge.L; if (Math.hypot(p.x - wx, p.z - wz) > 16) streuen(p.x, p.z);
  if (!welt) return; if (Math.hypot(p.x - gx, p.z - gz) > 10) umgebung(p.x, p.z);
  let k = 0; for (const d of L) if (d.b) k++;
  for (let i = L.length - 1; i >= 0; i--) { const d = L[i], l = Math.hypot(d.x - p.x, d.z - p.z); if (l > SICHT + 25 || (d.leben > 0 && (d.leben -= dt) <= 0)) { raus(i); continue; } if (d.zund > 0) { d.zund -= dt; if (d.t === 'dynamit' && Math.random() < dt * 40) FX.sparks(d.x, d.y - boden(d.x, d.z) + .35, d.z, 1); if (d.zund <= 0) { const dy = d.t === 'dynamit'; if (d.key) weg.set(d.key, G.t); raus(i); Dinge.ruf.sprengung(d.x, d.z, dy ? 11 : 9, d.y); continue; } }
    if (d.leck) { d.leckT = (d.leckT || 0) + dt; if (Math.random() < dt * 25) FX.fire(d.x, d.y - boden(d.x, d.z) + .7, d.z); if (d.leckT > 2.6) d.zund = .02; }
    if (!d.b) { if (l < NAH && k < MAXK) { wach(d); if (!d.frei) d.b.sleep(); k++; } } else if (l > NAH + 8) schlaf(d); }
  // Autos schieben und rammen
  for (const [v, b] of wagen) if (v.gone || !G.vehicles.includes(v) || Math.hypot(v.x - p.x, v.z - p.z) > 38) { welt.removeRigidBody(b); wagen.delete(v); }
  for (const v of G.vehicles) { if (v.geist || Math.hypot(v.x - p.x, v.z - p.z) > 34) continue; let b = wagen.get(v); const y = boden(v.x, v.z) + .85, a = -v.h; _p.x = v.x; _p.y = y; _p.z = v.z; _q.y = Math.sin(a / 2); _q.w = Math.cos(a / 2);
    if (!b) { b = welt.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(v.x, y, v.z).setRotation(_q)); welt.createCollider(R.ColliderDesc.cuboid(v.spec.L / 2, .65, v.spec.Wd / 2).setFriction(.3), b); wagen.set(v, b); } else { b.setNextKinematicTranslation(_p); b.setNextKinematicRotation(_q); }
    const sp = Math.hypot(v.vx, v.vz); if (sp < 2) continue; const ch = Math.cos(v.h), sh = Math.sin(v.h);
    for (let i = L.length - 1; i >= 0; i--) { const d = L[i]; if (!d || d.hitT > G.t || d.a.r === 0) continue; const ex = d.x - v.x, ez = d.z - v.z, lx = ex * ch + ez * sh, lz = -ex * sh + ez * ch; if (Math.abs(lx) > v.spec.L / 2 + d.a.r + .15 || Math.abs(lz) > v.spec.Wd / 2 + d.a.r + .1 || d.y - boden(d.x, d.z) > 2.2) continue; if ((d.vx - v.vx) * ex + (d.vz - v.vz) * ez > 0) continue;
      d.hitT = G.t + .35; if (d.key) weg.set(d.key, G.t); d.frei = 1; const br = 1 - clamp(d.a.m / v.spec.mass * 1.6, 0, .08); v.vx *= br; v.vz *= br; ton(d.a.ton, sp / 16, d.x, d.z); if (v === ve) G.shake = Math.max(G.shake || 0, clamp(sp * d.a.m / 2600, 0, .25)); if (d.rot && sp > 13) d.zund = d.zund || .05; if (d.a.bruch && sp > d.a.bruch) kaputt(d, v.vx * .8, v.vz * .8, 1.5 + sp * .12); else if (d.b && sp > 5) stoss(d, v.vx * .35, 1 + sp * .16, v.vz * .35, 8); } }
  // Spieler zu Fuß schiebt und stolpert nicht hindurch
  if (p.onFoot && !p.dead) { const py = boden(p.x, p.z); for (const d of L) { if (!d.b || d.a.r === 0 && d.t !== 'brett') continue; const ex = d.x - p.x, ez = d.z - p.z, q = (d.a.r || .3) + .42, l2 = ex * ex + ez * ez; if (l2 > q * q || d.y - d.a.hh - py > 1.9) continue; const l = Math.sqrt(l2) || .01, nx = ex / l, nz = ez / l, sp = Math.max(0, p.vx * nx + p.vz * nz), leicht = clamp(9 / d.a.m, .12, 1); if (d.a.r) { p.x -= nx * (q - l) * (1 - leicht * .6); p.z -= nz * (q - l) * (1 - leicht * .6); }
      if (sp > .5) { d.frei = 1; if (d.key) weg.set(d.key, G.t); const v = d.b.linvel(), vn = v.x * nx + v.z * nz, z = sp * leicht * .9; if (vn < z) d.b.setLinvel({ x: v.x + nx * (z - vn), y: v.y + (leicht > .6 && sp > 5 ? 1.6 : 0), z: v.z + nz * (z - vn) }, true); if (sp > 6 && G.t > d.hitT) { d.hitT = G.t + .5; ton(d.a.ton, .3, d.x, d.z); } } } }
  welt.timestep = clamp(dt, 1 / 240, 1 / 30); welt.step();
  for (let i = L.length - 1; i >= 0; i--) { const d = L[i]; if (!d || !d.b || d.b.isSleeping()) continue; const t = d.b.translation(), q = d.b.rotation(), v = d.b.linvel(); d.x = t.x; d.y = t.y; d.z = t.z; d.qx = q.x; d.qy = q.y; d.qz = q.z; d.qw = q.w; const dv = Math.hypot(v.x - d.vx, v.y - d.vy, v.z - d.vz), sp = Math.hypot(v.x, v.y, v.z);
    const by = boden(d.x, d.z); if (d.y < by - .3) { d.y = by + d.a.hh; d.b.setTranslation({ x: d.x, y: d.y, z: d.z }, true); d.b.setLinvel({ x: v.x * .3, y: 0, z: v.z * .3 }, true); }
    if (sp > 30) d.b.setLinvel({ x: v.x * 30 / sp, y: v.y * 30 / sp, z: v.z * 30 / sp }, true); d.vx = v.x; d.vy = v.y; d.vz = v.z; if (dv > 3.2 && G.t > d.hitT) { d.hitT = G.t + .18; ton(d.a.ton, dv / 13, d.x, d.z); if (d.a.bruch && dv > d.a.bruch + 2.5) { kaputt(d, v.x, v.z, 1.5); continue; } if (d.rot && dv > 15) d.zund = d.zund || .05; }
    if (sp > 6 && d.a.m > 5) for (const o of G.peds) if (!o.isPlayer && o.state !== 'down' && !o.innen && Math.abs(o.x - d.x) < .8 && Math.abs(o.z - d.z) < .8 && d.y - by < 2.3) Dinge.ruf.knock(o, v.x * .5, v.z * .5, 6, 2); }
};
/* ---------- Zeichnen ---------- */
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _Q = new THREE.Quaternion(), _s = new THREE.Vector3();
Dinge.zeichnen = function () { if (!Dinge.an) return; for (const k in MS) MS[k].count = 0; for (const d of Dinge.L) { const im = MS[d.t]; if (im.count >= KAP) continue; const s = d.s * (d.leben > 0 && d.leben < .8 ? d.leben / .8 : 1), i = im.count++; _m.compose(_v.set(d.x, d.y, d.z), _Q.set(d.qx, d.qy, d.qz, d.qw), _s.set(s, s, s)); _m.toArray(im.instanceMatrix.array, i * 16); im.instanceColor.array.set(d.c, i * 3); }
  for (const k in MS) { const im = MS[k]; im.visible = im.count > 0; if (im.count) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } } Dinge.zahl = Dinge.L.length; };
