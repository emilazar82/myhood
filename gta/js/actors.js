// TEHRAN 1405 – Fahrzeuge, Fahrphysik, Verkehrs-KI, Passanten, Polizei, Spielerfigur
import { pbr, lampe, fleck } from './licht.js';
import { THREE, G, GeoB, C, clamp, angDiff, hash, pick, In } from './core.js';
import { Hoehe, hy, boden, hFlach, hNeig, padNeu } from './hoehe.js';
import { Dinge } from './dinge.js';
import { Fels } from './fels.js';
import { W, N, collideCircle, blockedPoint, losClear, neighbors, laneLine, nearestNode, route, blockAt, isAv, lightAt, lightState, AVX, AVZ, hasH, hasV, walkNb, straightest, axisOf, nodeX, nodeZ, edgesNear, nodePos, nearestAny } from './world.js';
import { Innen } from './innen.js';
import { FX, Sfx } from './fx.js';
import { figurGriff, Figur, ladeFiguren, figurNeu, figurStil, figurPose, figurAus, stilAus, stilSpieler, clipDauer, clipTempo } from './figur.js';
export { ladeFiguren };

export const SPECS = {
  paykar: { name: 'Nahe 1600', kind: 'sedan', L: 4.3, Wd: 1.66, mass: 1000, max: 29, acc: 6.5, grip: 15, steer: 2.5, val: 6, cols: [0xf2efe6, 0xe9e2cf, 0xb9c4c9, 0x8a1f1f, 0x2e5d8a, 0xd7c690, 0x5f7a52] },
  saba: { name: 'Kompakt 111', kind: 'hatch', L: 3.85, Wd: 1.6, mass: 850, max: 31, acc: 7.5, grip: 15, steer: 2.8, val: 5, cols: [0xf4f4f0, 0xc9ced2, 0x9aa0a6, 0x24262b, 0xb3272d, 0xf4f4f0] },
  soren: { name: 'Hunsrück LX', kind: 'sedan', L: 4.5, Wd: 1.74, mass: 1200, max: 37, acc: 8.5, grip: 16, steer: 2.6, val: 12, cols: [0xf4f4f0, 0xbfc5cb, 0x1d1f24, 0x1f2f4f, 0x6d7278] },
  parsa: { name: 'Achat 405', kind: 'sedan', L: 4.45, Wd: 1.72, mass: 1150, max: 40, acc: 9.5, grip: 17, steer: 2.6, val: 14, cols: [0xf4f4f0, 0xa9b0b6, 0x2a2c31, 0x7b1c24, 0x3a4d3f] },
  taxi: { name: 'Taxi', kind: 'taxi', L: 4.5, Wd: 1.74, mass: 1200, max: 36, acc: 8.5, grip: 16, steer: 2.7, val: 8, cols: [0xe9dfb0, 0xe9dfb0, 0xe9dfb0] },
  vanet: { name: 'Pritsche', kind: 'pickup', L: 4.8, Wd: 1.72, mass: 1500, max: 27, acc: 6, grip: 13, steer: 2.3, val: 9, cols: [0x2767b0, 0x2767b0, 0x2f77c4] },
  alborz: { name: 'Felsen X7', kind: 'suv', zaeh: 0.8, L: 4.8, Wd: 1.95, mass: 1900, max: 42, acc: 10.5, grip: 16, steer: 2.4, val: 45, cols: [0x16171a, 0xf1f1ee, 0x5a1220, 0x39424e, 0x2f4a3a] },
  gt: { name: 'Jaspis GT', kind: 'sport', L: 4.45, Wd: 1.9, mass: 1300, max: 54, acc: 15, grip: 22, steer: 2.9, val: 90, cols: [0xd4a017, 0xc21d2b, 0x1b1b1f, 0xf5f5f5, 0x0d7a6f] },
  bus: { name: 'Linienbus', kind: 'bus', zaeh: 0.5, L: 11, Wd: 2.5, mass: 9000, max: 21, acc: 3.6, grip: 11, steer: 1.5, val: 20, cols: [0xc22a2a] },
  khavar: { name: 'Laster', kind: 'truck', zaeh: 0.5, L: 7.2, Wd: 2.3, mass: 6000, max: 23, acc: 4, grip: 11, steer: 1.7, val: 18, cols: [0x2f6f4f, 0xb5572a, 0x3b5f8f] },
  mini: { name: 'Knirps', kind: 'hatch', L: 3.3, Wd: 1.5, mass: 700, max: 27, acc: 8.5, grip: 16, steer: 3.3, val: 4, cols: [0xe2574c, 0xf2b01e, 0x4c9be2, 0xf4f4f0, 0x58b368] },
  kombi: { name: 'Hunsrück Kombi', kind: 'hatch', L: 4.7, Wd: 1.76, mass: 1350, max: 36, acc: 8, grip: 15, steer: 2.4, val: 11, cols: [0x2f5fa8, 0xbfc5cb, 0x39424e, 0x8a2f2f, 0xf4f4f0] },
  van: { name: 'Transporter', kind: 'van', L: 5.2, Wd: 1.95, mass: 2100, max: 30, acc: 6, grip: 13, steer: 2.1, val: 13, zaeh: 0.7, cols: [0xf4f4f0, 0xf4f4f0, 0xd9a21e, 0x2f6fd0, 0x8b9097] },
  cabrio: { name: 'Nahe Cabrio', kind: 'cabrio', L: 4.2, Wd: 1.72, mass: 1050, max: 46, acc: 12, grip: 19, steer: 2.9, val: 38, cols: [0xc21d2b, 0xf5f5f5, 0x1b1b1f, 0x1f5fa8, 0xd4a017] },
  oldi: { name: 'Maureen ’67', kind: 'sport', L: 4.2, Wd: 1.8, mass: 1100, max: 46, acc: 11, grip: 17, steer: 2.5, val: 95, cols: [0x7fb7a8, 0xe9d9a6, 0x8a1f1f, 0x1c1c1f, 0xd7b9c4] },
  traktor: { name: 'Traktor', kind: 'tractor', L: 3.8, Wd: 1.9, mass: 3200, max: 13, acc: 5, grip: 14, steer: 2.4, val: 16, zaeh: 0.4, cols: [0x2e7d32, 0xc62828, 0x1f5fa8] },
  motorrad: { name: 'Motorrad', kind: 'bike', sub: 'motorrad', L: 2.15, Wd: 0.75, mass: 240, max: 60, acc: 19, grip: 20, steer: 3.1, val: 22, zaeh: 2.2, cols: [0x16171a, 0xc21d2b, 0x1f5fa8, 0xf2b01e, 0x2e7d32] },
  roller: { name: 'Roller', kind: 'bike', sub: 'roller', L: 1.8, Wd: 0.7, mass: 130, max: 24, acc: 8, grip: 15, steer: 3.4, val: 5, zaeh: 2.2, cols: [0x9fd3c7, 0xe9dfb0, 0xc21d2b, 0xf4f4f0, 0x6fa8dc] },
  fahrrad: { name: 'Fahrrad', kind: 'bike', sub: 'rad', L: 1.8, Wd: 0.6, mass: 90, max: 14, acc: 5.5, grip: 14, steer: 3.6, val: 1, zaeh: 2.5, still: 1, cols: [0x2f6fd0, 0xc21d2b, 0x2e7d32, 0xf2b01e, 0x16171a, 0xf4f4f0] },
  escooter: { name: 'E-Scooter', kind: 'bike', sub: 'scooter', L: 1.25, Wd: 0.55, mass: 80, max: 11, acc: 6, grip: 13, steer: 3.8, val: 1, zaeh: 2.5, still: 1, cols: [0x35e06a, 0xf4f4f0, 0xff5fa2] },
  polis2: { name: 'Autobahnpolizei', kind: 'police', L: 4.6, Wd: 1.8, mass: 1400, max: 57, acc: 15.5, grip: 21, steer: 2.9, val: 0, cols: [0xc9ced2] },
  polis: { name: 'Streifenwagen', kind: 'police', L: 4.5, Wd: 1.74, mass: 1300, max: 45, acc: 12, grip: 18, steer: 2.8, val: 0, cols: [0xf7f7f5] },
};
/* Größe: die Figuren sind 2,55 hoch (1,75 m) – damit ein Wagen daneben stimmt, wachsen alle Fahrzeuge im selben Maß; Busse und Laster etwas weniger, damit sie durch die Kurven kommen */
for (const k in SPECS) { const f = SPECS[k].kind === 'bus' || SPECS[k].kind === 'truck' ? 1.2 : 1.42; SPECS[k].L *= f; SPECS[k].Wd *= f; SPECS[k].gr = f; SPECS[k].max *= 2.08; SPECS[k].acc *= 1.95; }      // alle Fahrzeuge 30 % schneller und spritziger
const TR_N = ['alborz', 'gt', 'parsa', 'soren', 'cabrio', 'taxi', 'saba', 'alborz', 'parsa', 'motorrad', 'kombi'], TR_S = ['paykar', 'mini', 'vanet', 'saba', 'taxi', 'van', 'khavar', 'saba', 'paykar', 'oldi', 'roller'], TR_M = ['saba', 'soren', 'parsa', 'paykar', 'taxi', 'kombi', 'vanet', 'soren', 'alborz', 'bus', 'khavar', 'mini', 'polis', 'van', 'motorrad', 'roller'];
const ZWEI = ['fahrrad', 'fahrrad', 'escooter', 'roller', 'motorrad', 'fahrrad', 'traktor', 'oldi', 'cabrio', 'escooter', 'mini'];      // was zusätzlich am Straßenrand steht
const out = { x: 0, z: 0, nx: 0, nz: 0 };

/* ---------------- Fahrzeugmodelle ---------------- */
const geoCache = {};
/* ---- Fertige Automodelle (Free Low Poly Vehicles Pack von rgsdev, CC0), aus autos.json: je Modell Lack als eigene Gruppe, alles Übrige mit festen Farben ---- */
const MODELL = { paykar: 'Sedan', soren: 'Sedan', parsa: 'Muscle_2', saba: 'Hatchback', mini: 'Hatchback', kombi: 'Hatchback', taxi: 'Taxi', vanet: 'Pickup', alborz: 'SUV', gt: 'Sports', cabrio: 'Roadster', oldi: 'Muscle', bus: 'Bus', khavar: 'Truck', van: 'Van', polis: 'Police_Sedan', polis2: 'Police_Sports' };
const M3 = {}, BREIT = { Bus: 1.0, Truck: 1.0 }, FARBE = { '82,5,5': [0.6, 0.02, 0.02], '5,5,5': [0.012, 0.012, 0.014], '24,30,48': [0.03, 0.045, 0.07], '168,159,202': [0.55, 0.56, 0.6], '255,242,255': [0.9, 0.9, 0.9], '5,12,128': [0.03, 0.12, 0.8] };
let restMat3 = null;
/* ---- Neuere Automodelle mit aufgemalten Details (PSX Style Cars von GGBot, CC0), aus autos2.json; sie haben Vorrang, wo es ein passendes gibt ---- */
const PSXM = { paykar: 'Limo', soren: 'Gross', saba: 'Golf', mini: 'Golf', kombi: 'Kombi', taxi: 'Taxi', van: 'Kasten', alborz: 'Minivan', oldi: 'Oldi', polis: 'Polizei', polis2: 'Polizei' }, P3 = {}, PTEX = {};
async function ladeAutos2() {
  try { const d = await (await fetch('autos2.json')).json(), b = s => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
    await Promise.all(Object.keys(d.t).map(k => new Promise(ok => new THREE.TextureLoader().load(d.t[k], x => { x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; PTEX[k] = x; ok(); }, undefined, () => ok()))));
    for (const k in d.m) { const m = d.m[k], q = new Int16Array(b(m.p).buffer), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / 16000; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b(m.nr).buffer), 3, true)); geo.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b(m.uv).buffer), 2, true)); geo.computeBoundingSphere(); const tx = m.t.filter(n => PTEX[n]), achsen = (m.achsen || []).map(a => { const q2 = new Int16Array(b(a.p).buffer), p2 = new Float32Array(q2.length); for (let i = 0; i < q2.length; i++) p2[i] = q2[i] / 16000; const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(p2, 3)); g2.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b(a.nr).buffer), 3, true)); g2.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b(a.uv).buffer), 2, true)); g2.computeBoundingSphere(); return { geo: g2, c: a.c, r: a.r }; }); if (tx.length) P3[k] = { geo, b: m.b, h: m.h, t: tx, achsen }; }
  } catch (e) { console.warn('Neue Automodelle nicht geladen – es bleiben die bisherigen', e); }
}
/* ---- Detailmodelle mit vier einzelnen Rädern (Low-Poly-Autos von Daniel Zhabotinsky, CC-BY 4.0, sketchfab.com/DanielZhabotinsky), aus autos3.json; höchster Vorrang ---- */
const STRASSE = 0.09;      // Höhe der Fahrbahn über null: die Räder stehen darauf, nicht darin
const SFM = { oldi: 'Maureen', paykar: 'Murphy', soren: 'Tozzo', parsa: 'Phoenix', saba: 'Kiri', mini: 'Kiri', kombi: 'Kombi', taxi: 'Taxi', vanet: 'Pickup', alborz: 'Canyon', gt: 'Stinger', van: 'Van', khavar: 'Pritsche', polis: 'Streife', polis2: 'Thunder', cabrio: 'Roadster', fahrrad: 'Rad', escooter: 'EScooter', roller: 'Vespa', motorrad: 'Chopper' }, S3 = {};
const NAH = () => (G.isTouch ? 120 : 260);      // bis hierhin das Detailmodell, dahinter das einfache – ein Detailwagen hat gut 12 000 Dreiecke
async function ladeAutos3() {
  try { const d = await (await fetch('autos3.json')).json(), by = s => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }, tx = u => new Promise(ok => new THREE.TextureLoader().load(u, x => { if (G.isTouch && x.image && x.image.width > 256) { const c = document.createElement('canvas'); c.width = x.image.width >> 1; c.height = x.image.height >> 1; c.getContext('2d').drawImage(x.image, 0, 0, c.width, c.height); x.dispose(); x = new THREE.CanvasTexture(c); }      // am Handy halbe Texturgröße: ein Viertel des Speichers
      x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = G.isTouch ? 2 : 8; x.flipY = false; ok(x); }, undefined, () => ok(null)));
    const geo = e => { const q = new Int16Array(by(e.p).buffer), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / 30000; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(by(e.nr).buffer), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(by(e.uv).buffer), 2, true)); g.setIndex(new THREE.BufferAttribute(e.i32 ? new Uint32Array(by(e.ix).buffer) : new Uint16Array(by(e.ix).buffer), 1)); e.grp.forEach(([s, n, m]) => g.addGroup(s, n, m)); g.computeBoundingSphere(); return g; };
    const T = {}; await Promise.all(Object.keys(d.t || {}).map(async k => { T[k] = await tx(d.t[k]); }));
    for (const k in d.m) { const m = d.m[k], mats = []; for (const a of m.mats) { const map = a.tex ? T[a.tex] || null : null; mats.push(a.art === 'glas' ? new THREE.MeshStandardMaterial({ color: 0x0e1820, roughness: 0.06, metalness: 0, envMapIntensity: 1.8 }) : new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : a.farbe, roughness: a.art === 'lack' ? 0.4 : Math.max(0.45, a.rau), metalness: 0, alphaTest: a.art === 'alpha' ? 0.5 : 0, polygonOffset: a.art === 'alpha', polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
      S3[k] = { geo: geo(m.koerper), mats, lack: m.mats.findIndex(a => a.art === 'lack' && (!a.tex || a.toen)), b: m.b, h: m.h, arts: m.mats.map(a => a.art), raeder: m.raeder.map(r => ({ geo: geo(r), c: r.c, r: r.r })) }; }
  } catch (e) { console.warn('Detailmodelle nicht geladen – es bleiben die bisherigen', e); }
}
const psxNr = (m, col) => (((col >>> 0) % 9973) + (col >>> 16)) % m.t.length;
/** Weiche Übergänge: mittelt die Flächennormalen an gemeinsamen Ecken, solange die Flächen weniger als rund 50° gegeneinander geneigt sind – harte Kanten bleiben hart */
function glatt(pos, nor) { const n = pos.length / 3, gr = new Map(), roh = nor.slice(); for (let i = 0; i < n; i++) { const k = Math.round(pos[i * 3] * 4000) + ',' + Math.round(pos[i * 3 + 1] * 4000) + ',' + Math.round(pos[i * 3 + 2] * 4000); let a = gr.get(k); if (!a) gr.set(k, a = []); a.push(i); }
  for (const ids of gr.values()) { if (ids.length < 2) continue; for (const i of ids) { let x = 0, y = 0, z = 0; const ax = roh[i * 3], ay = roh[i * 3 + 1], az = roh[i * 3 + 2]; for (const j of ids) { const bx = roh[j * 3], by = roh[j * 3 + 1], bz = roh[j * 3 + 2]; if (ax * bx + ay * by + az * bz > 0.64) { x += bx; y += by; z += bz; } } const l = Math.hypot(x, y, z) || 1; nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l; } } }
export async function ladeAutos() {
  if (new URLSearchParams(location.search).get('a') === '0') return;
  if (new URLSearchParams(location.search).get('a') !== '1') await Promise.all([ladeAutos2(), ladeAutos3()]);
  try { const b64 = (await (await fetch('autos.json')).json()).daten, roh = atob(b64), u8 = new Uint8Array(roh.length); for (let i = 0; i < roh.length; i++) u8[i] = roh.charCodeAt(i); const buf = u8.buffer, dv = new DataView(buf), hl = dv.getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); let nv = 0; for (const k of kopf) for (const g of k.g) nv += g[1];
    const P = new Int16Array(buf, 4 + hl, nv * 3), N = new Int8Array(buf, 4 + hl + nv * 6, nv * 3); let o = 0;
    for (const k of kopf) { let n = 0; for (const g of k.g) n += g[1]; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { pos[i] = P[o * 3 + i] / 16000; nor[i] = N[o * 3 + i] / 127; }
      const geo = new THREE.BufferGeometry(); let s = 0, lack = 0; for (const [key, cnt] of k.g) { if (key === 'LACK') lack = cnt; const c = key === 'LACK' ? [1, 1, 1] : FARBE[key] || key.split(',').map(x => x / 255); for (let i = s; i < s + cnt; i++) { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; } s += cnt; }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (lack) geo.addGroup(0, lack, 0); geo.addGroup(lack, n - lack, 1); glatt(pos, nor); geo.computeBoundingSphere(); M3[k.n] = { geo, b: k.b, h: k.h }; o += n; }
    restMat3 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.1, envMapIntensity: 1.4 });
  } catch (e) { console.warn('Automodelle nicht geladen – es bleiben die einfachen Wagen', e); }
}
/** Modell für einen Fahrzeugtyp: Länge wie im Fahrverhalten, Breite etwas schmaler als im Original, damit der Wagen zur Fahrspur und zur Kollision passt */
let taxiNeg = false; const sfVon = type => type === 'taxi' && taxiNeg && S3.Neg ? 'Neg' : SFM[type];      // jedes zweite Taxi ist der Negotiator '80
function modell3(type, col) {
  const sm = S3[sfVon(type)]; if (sm) { const sp = SPECS[type], kb = Math.min(sm.b * sp.L, sp.Wd * 1.12) / (sm.b * sp.L), lack = sm.lack >= 0 ? sm.mats[sm.lack].clone() : null, mm = lack ? sm.mats.map((x, i) => i === sm.lack ? lack : x) : sm.mats, mesh = new THREE.Mesh(sm.geo, mm); if (lack) { lack.color.set(col); mesh.userData.lack = lack; } mesh.scale.set(sp.L, sp.L * (0.9 + 0.1 * kb), sp.L * kb); mesh.castShadow = true;
    const raeder = sm.raeder.map(a => { const lenk = new THREE.Group(); lenk.position.set(a.c[0], a.c[1], a.c[2]); const w = new THREE.Mesh(a.geo, sm.mats); w.castShadow = true; lenk.add(w); mesh.add(lenk); return { w, lenk, vorn: a.c[0] > 0 && sp.kind !== 'bike', rr: a.r * sp.L * (0.9 + 0.1 * kb) }; }); mesh.position.y = STRASSE; mesh.userData.sf = { raeder }; mesh.userData.hoch = sm.h + STRASSE / (sp.L * (0.9 + 0.1 * kb)); return mesh; }
  const pm = P3[PSXM[type]]; if (pm) { const sp = SPECS[type], kb = Math.min(pm.b * sp.L, sp.Wd * 1.2) / (pm.b * sp.L), nr = psxNr(pm, col), mat = new THREE.MeshStandardMaterial({ map: PTEX[pm.t[nr]], roughness: 0.30, metalness: 0.12, envMapIntensity: 1.5 }), mesh = new THREE.Mesh(pm.geo, mat); mesh.scale.set(sp.L, sp.L * (0.86 + 0.14 * kb), sp.L * kb); mesh.castShadow = true; const raeder = pm.achsen.map(a => { const w = new THREE.Mesh(a.geo, mat); w.position.set(a.c[0], a.c[1], 0); w.castShadow = true; mesh.add(w); return w; }); mesh.position.y = STRASSE; mesh.userData.psx = { m: pm, nr, mat, raeder, rr: (pm.achsen[0] ? pm.achsen[0].r : 0.08) * sp.L }; mesh.userData.hoch = pm.h; return mesh; }
  return modellM(type, col);
}
/** Fernansicht eines Detailwagens: derselbe Wagen, nur grob – Ecken in einem Raster zusammengelegt, Farben aus Lack und Textur.
 *  So sieht das Auto von weitem aus wie aus der Nähe und wechselt beim Näherkommen nicht die Gestalt. */
const _bild = new Map(); let fernRest = null;
function texFarbe(map) { if (!map || !map.image) return null; let b = _bild.get(map); if (!b) { try { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(map.image, 0, 0, 64, 64); b = x.getImageData(0, 0, 64, 64).data; } catch (e) { b = new Uint8ClampedArray(0); } _bild.set(map, b); } return b.length ? b : null; }
const _lin = c => { c /= 255; return c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
function fernGeo(sm) {
  if (sm.fern !== undefined) return sm.fern; const Z = 0.026, zellen = new Map(), P = [], C = [], N = [], tri = [[], []];
  const nimm = (geo, off) => { const pos = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index.array;
    for (const g of geo.groups) { const art = sm.arts[g.materialIndex]; if (art === 'alpha') continue; const mat = sm.mats[g.materialIndex], istLack = g.materialIndex === sm.lack, bild = texFarbe(mat.map), kl = istLack ? 0 : 1, f = mat.map ? null : mat.color;
      const ecke = i => { const x = pos.getX(i) + off[0], y = pos.getY(i) + off[1], z = pos.getZ(i) + off[2], key = kl + '|' + Math.round(x / Z) + '|' + Math.round(y / Z) + '|' + Math.round(z / Z); let k = zellen.get(key); if (k === undefined) { k = N.length; zellen.set(key, k); P.push(0, 0, 0); C.push(0, 0, 0); N.push(0); }
        let r = 1, gr = 1, b = 1; if (art === 'glas') { r = 0.004; gr = 0.009; b = 0.014; } else if (bild && uv) { const u = ((uv.getX(i) % 1) + 1) % 1, w = ((uv.getY(i) % 1) + 1) % 1, o = (Math.min(63, Math.floor(w * 64)) * 64 + Math.min(63, Math.floor(u * 64))) * 4; r = _lin(bild[o]); gr = _lin(bild[o + 1]); b = _lin(bild[o + 2]); } else if (f) { r = f.r; gr = f.g; b = f.b; }
        P[k * 3] += x; P[k * 3 + 1] += y; P[k * 3 + 2] += z; C[k * 3] += r; C[k * 3 + 1] += gr; C[k * 3 + 2] += b; N[k]++; return k; };
      for (let i = g.start; i < g.start + g.count; i += 3) { const a = ecke(ix[i]), b = ecke(ix[i + 1]), c = ecke(ix[i + 2]); if (a !== b && b !== c && a !== c) tri[kl].push(a, b, c); } } };
  nimm(sm.geo, [0, 0, 0]); for (const r of sm.raeder) nimm(r.geo, r.c);
  for (let k = 0; k < N.length; k++) for (let j = 0; j < 3; j++) { P[k * 3 + j] /= N[k]; C[k * 3 + j] /= N[k]; }
  // doppelte Dreiecke (gleiche drei Ecken) nur einmal
  const eins = L => { const seh = new Set(), o = []; for (let i = 0; i < L.length; i += 3) { const a = L[i], b = L[i + 1], c = L[i + 2], key = [a, b, c].sort((x, y) => x - y).join(','); if (seh.has(key)) continue; seh.add(key); o.push(a, b, c); } return o; }, t0 = eins(tri[0]), t1 = eins(tri[1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.setIndex(new THREE.BufferAttribute(N.length > 65535 ? new Uint32Array(t0.concat(t1)) : new Uint16Array(t0.concat(t1)), 1)); g.addGroup(0, t0.length, 0); g.addGroup(t0.length, t1.length, 1); g.computeVertexNormals(); g.computeBoundingSphere(); g.userData.tri = (t0.length + t1.length) / 3;
  return sm.fern = g;
}
function modellF(type, col) {
  const sm = S3[sfVon(type)]; if (!sm) return null; const g = fernGeo(sm), sp = SPECS[type], kb = Math.min(sm.b * sp.L, sp.Wd * 1.12) / (sm.b * sp.L); if (!fernRest) fernRest = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  const lack = new THREE.MeshStandardMaterial({ color: col, vertexColors: true, roughness: 0.27, metalness: 0.15, envMapIntensity: 1.5, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, [lack, fernRest]); mesh.scale.set(sp.L, sp.L * (0.9 + 0.1 * kb), sp.L * kb); mesh.position.y = STRASSE; mesh.castShadow = true; mesh.userData.lack = lack; mesh.userData.sfern = true; return mesh;
}
/** Einfaches Modell – allein, wo es kein besseres gibt, und als Fernansicht der Detailwagen */
function modellM(type, col) {
  const m = M3[MODELL[type]]; if (!m) return null; const sp = SPECS[type], kb = Math.min(m.b * sp.L, sp.Wd * (BREIT[MODELL[type]] || 1.22)) / (m.b * sp.L), pol = sp.kind === 'police';
  const lack = new THREE.MeshStandardMaterial({ color: pol ? 0x1f4fa0 : col, roughness: 0.27, metalness: 0.15, envMapIntensity: 1.5 }), mesh = new THREE.Mesh(m.geo, [lack, restMat3]); mesh.scale.set(sp.L, sp.L * (0.86 + 0.14 * kb), sp.L * kb); mesh.castShadow = true; mesh.position.y = STRASSE * 0.5; mesh.userData.lack = lack; mesh.userData.hoch = m.h; return mesh;
}

function carGeo(type, hex) {
  const key = type + hex; if (geoCache[key]) return geoCache[key];
  const s = SPECS[type], L = s.L, Wd = s.Wd, b = new GeoB(), l = new GeoB(), bc = C(hex), gl = C(0x0c141d), dk = C(0x1a1b1e), k = s.kind, hl = [1, 0.93, 0.7], tl = [1, 0.07, 0.04];
  const wheels = (xs, r = 0.33) => { for (const x of xs) for (const z of [-1, 1]) b.tbox(x, r, z * (Wd / 2 - 0.06), r * 2, r * 2, 0.26, dk); };
  let roofY = 1.3, cabX = 0;
  if (k === 'bus') {
    b.tbox(0, 1.75, 0, L, 2.7, Wd, bc, 1, 0.96, 0, C(0xe9e6df)); b.tbox(L / 2 - 0.02, 2.0, 0, 0.1, 1.3, Wd * 0.9, gl);
    for (const x of [-L * 0.22, L * 0.2]) b.tbox(x, 3.22, 0, 2.3, 0.24, 1.5, C(0xc5cacf)); b.tbox(0, 3.11, 0, L * 0.9, 0.02, 0.12, C(0xb0b5ba));
    wheels([L * 0.32, -L * 0.3], 0.46); for (const z of [-1, 1]) { l.tbox(L / 2 + 0.01, 0.9, z * Wd * 0.36, 0.08, 0.2, 0.4, hl); l.tbox(-L / 2 - 0.01, 1.0, z * Wd * 0.38, 0.08, 0.3, 0.3, tl); } roofY = 3.3;
  } else if (k === 'truck') {
    b.tbox(L / 2 - 0.95, 1.4, 0, 1.9, 2.0, Wd * 0.95, bc, 0.9, 0.94); b.tbox(L / 2 - 0.3, 1.95, 0, 0.5, 0.7, Wd * 0.84, gl, 0.5, 0.92);
    b.tbox(-0.85, 1.9, 0, L - 2.3, 2.6, Wd, C(0xd9d4c8), 1, 0.98, 0, C(0xbdb7aa)); for (let x = -L / 2 + 0.9; x < L / 2 - 2.6; x += 1.2) b.tbox(x, 3.21, 0, 0.08, 0.03, Wd * 0.96, C(0xa49d8f));
    wheels([L * 0.34, -L * 0.18, -L * 0.36], 0.46); for (const z of [-1, 1]) { l.tbox(L / 2 + 0.01, 0.8, z * Wd * 0.36, 0.08, 0.2, 0.36, hl); l.tbox(-L / 2 - 0.01, 0.9, z * Wd * 0.4, 0.08, 0.2, 0.3, tl); } roofY = 3.2;
  } else if (k === 'bike') {
    const u = s.sub, r = u === 'scooter' ? 0.14 : u === 'roller' ? 0.24 : 0.33, wx = L / 2 - r, rw = u === 'motorrad' ? 0.2 : u === 'roller' ? 0.16 : 0.07, al = C(0x9aa0a6);
    for (const x of [wx, -wx]) b.tbox(x, r, 0, r * 2, r * 2, rw, dk);
    if (u === 'motorrad') { b.tbox(0.05, 0.62, 0, L * 0.5, 0.34, 0.3, dk); b.tbox(0.2, 0.86, 0, 0.62, 0.26, 0.4, bc, 0.8, 0.8); b.tbox(-0.42, 0.84, 0, 0.6, 0.12, 0.3, C(0x2a2320)); b.tbox(-0.7, 0.5, 0.2, 0.7, 0.1, 0.1, al); b.tbox(wx - 0.1, 0.85, 0, 0.12, 0.5, 0.12, al); b.tbox(wx - 0.22, 1.1, 0, 0.08, 0.06, Wd, dk); b.tbox(wx + 0.02, 0.72, 0, 0.3, 0.1, 0.24, bc); }
    else if (u === 'roller') { b.tbox(-0.05, 0.3, 0, L * 0.5, 0.1, 0.42, bc); b.tbox(-0.5, 0.52, 0, 0.75, 0.4, 0.44, bc, 0.85, 0.85); b.tbox(-0.45, 0.76, 0, 0.62, 0.1, 0.34, C(0x2a2320)); b.tbox(wx - 0.12, 0.62, 0, 0.14, 0.8, 0.4, bc, 0.7, 0.7); b.tbox(wx - 0.16, 1.04, 0, 0.08, 0.06, Wd, dk); }
    else if (u === 'rad') { b.tbox(0, 0.62, 0, L * 0.56, 0.07, 0.07, bc); b.tbox(-0.28, 0.5, 0, 0.07, 0.5, 0.07, bc); b.tbox(-0.3, 0.9, 0, 0.3, 0.07, 0.16, C(0x2a2320)); b.tbox(wx - 0.14, 0.7, 0, 0.07, 0.7, 0.07, al); b.tbox(wx - 0.16, 1.05, 0, 0.07, 0.05, Wd, dk); }
    else { b.tbox(-0.05, 0.16, 0, L * 0.62, 0.07, 0.2, bc); b.tbox(wx - 0.08, 0.62, 0, 0.07, 1.0, 0.07, al); b.tbox(wx - 0.1, 1.12, 0, 0.07, 0.05, Wd, dk); }
    l.tbox(wx + (u === 'scooter' ? 0 : 0.12), u === 'scooter' ? 0.9 : 0.86, 0, 0.08, 0.12, 0.14, hl); l.tbox(-L / 2 + 0.05, 0.5, 0, 0.06, 0.08, 0.1, tl); roofY = 1.2;
  } else if (k === 'tractor') {
    for (const z of [-1, 1]) { b.tbox(-L * 0.24, 0.75, z * (Wd / 2 - 0.2), 1.5, 1.5, 0.42, dk); b.tbox(L * 0.34, 0.4, z * (Wd / 2 - 0.3), 0.8, 0.8, 0.26, dk); b.tbox(-L * 0.24, 1.55, z * (Wd / 2 - 0.2), 1.2, 0.08, 0.5, bc); }
    b.tbox(L * 0.18, 0.95, 0, L * 0.52, 0.6, 0.72, bc, 0.92, 0.9); b.tbox(-L * 0.2, 0.8, 0, 1.3, 0.5, 0.9, dk); b.tbox(-L * 0.2, 1.75, 0, 1.25, 1.3, 1.05, gl, 0.9, 0.9, 0, C(0xe9e6df)); b.tbox(L * 0.3, 1.6, 0.24, 0.1, 0.7, 0.1, dk);
    for (const z of [-1, 1]) { l.tbox(L / 2 - 0.04, 1.0, z * 0.24, 0.08, 0.14, 0.16, hl); l.tbox(-L / 2 + 0.3, 1.5, z * 0.5, 0.06, 0.1, 0.14, tl); } roofY = 2.4; cabX = -L * 0.2;
  } else if (k === 'van') {
    b.tbox(-0.3, 1.2, 0, L - 0.6, 1.8, Wd, bc, 1, 0.95, 0, C(0xdfe2e4)); b.tbox(L / 2 - 0.5, 0.75, 0, 1.0, 0.9, Wd * 0.98, bc, 0.9, 0.95); b.tbox(L / 2 - 0.62, 1.55, 0, 0.5, 0.75, Wd * 0.88, gl, 0.4, 0.92);
    b.tbox(L / 2 - 0.03, 0.42, 0, 0.16, 0.24, Wd * 0.96, dk); b.tbox(-L / 2 + 0.03, 0.42, 0, 0.16, 0.24, Wd * 0.96, dk); wheels([L * 0.32, -L * 0.3], 0.36);
    for (const z of [-1, 1]) { l.tbox(L / 2 - 0.01, 0.75, z * Wd * 0.36, 0.1, 0.16, 0.34, hl); l.tbox(-L / 2 + 0.01, 1.0, z * Wd * 0.42, 0.1, 0.4, 0.14, tl); } roofY = 2.1;
  } else if (k === 'cabrio') {
    const bh = 0.5, top = 0.28 + bh; b.tbox(0, 0.28 + bh / 2, 0, L, bh, Wd, bc, 0.965, 0.93); b.tbox(L / 2 - 0.03, 0.42, 0, 0.16, 0.24, Wd * 0.96, dk); b.tbox(-L / 2 + 0.03, 0.42, 0, 0.16, 0.24, Wd * 0.96, dk);
    b.tbox(-0.25, top + 0.01, 0, L * 0.4, 0.04, Wd * 0.78, C(0x2a2320)); for (const z of [-0.36, 0.36]) b.tbox(-0.3, top + 0.2, z, 0.5, 0.4, 0.5, C(0x8a5a3a)); b.tbox(L * 0.14, top + 0.2, 0, 0.1, 0.4, Wd * 0.86, gl, 0.3, 0.9); b.tbox(-L * 0.36, top + 0.06, 0, 0.5, 0.12, Wd * 0.8, C(0x1c1c1f));
    wheels([L * 0.3, -L * 0.3]); for (const z of [-1, 1]) { l.tbox(L / 2 - 0.01, 0.3 + bh * 0.62, z * Wd * 0.33, 0.1, 0.14, 0.34, hl); l.tbox(-L / 2 + 0.01, 0.3 + bh * 0.62, z * Wd * 0.33, 0.1, 0.14, 0.34, tl); } roofY = top + 0.4;
  } else {
    const bh = k === 'suv' ? 0.72 : k === 'sport' ? 0.46 : 0.56, top = 0.28 + bh;
    b.tbox(0, 0.28 + bh / 2, 0, L, bh, Wd, bc, 0.965, 0.93);
    b.tbox(L / 2 - 0.03, 0.42, 0, 0.16, 0.24, Wd * 0.96, dk); b.tbox(-L / 2 + 0.03, 0.42, 0, 0.16, 0.24, Wd * 0.96, dk);
    const cl = { hatch: 0.56, sport: 0.38, suv: 0.6, pickup: 0.3 }[k] || 0.44, cx = { hatch: -0.1, sport: -0.07, suv: -0.07, pickup: 0.1 }[k] ?? -0.04, ch = k === 'sport' ? 0.34 : k === 'suv' ? 0.5 : 0.44;
    cabX = cx * L; roofY = top + ch;
    b.tbox(cabX, top + ch / 2, 0, cl * L, ch, Wd * 0.9, gl, 0.72, 0.8, k === 'hatch' || k === 'suv' ? -cl * L * 0.05 : 0, bc);
    for (const z of [-1, 1]) b.tbox(cabX + cl * L * 0.36, top + 0.07, z * (Wd / 2 + 0.05), 0.14, 0.1, 0.16, bc);
    if (k === 'pickup') { b.tbox(-L * 0.24, top + 0.02, 0, L * 0.46, 0.05, Wd * 0.8, C(0x23272e)); for (const z of [-1, 1]) b.tbox(-L * 0.24, top + 0.14, z * Wd * 0.43, L * 0.48, 0.26, 0.07, bc); b.tbox(-L / 2 + 0.06, top + 0.14, 0, 0.07, 0.26, Wd * 0.9, bc); for (let i = 0; i < 4; i++) b.tbox(-L * 0.12 - i * 0.5, top + 0.2, (i % 2 - 0.5) * 0.6, 0.55, 0.3, 0.6, C(i % 2 ? 0xc9b48a : 0xb59b6a)); }
    if (k === 'taxi') b.tbox(cabX, roofY + 0.1, 0, 0.34, 0.18, 0.86, C(0xfff4c2));
    if (k === 'police') { for (const x of [L * 0.3, -L * 0.36]) b.tbox(x, top + 0.012, 0, 0.5, 0.02, Wd * 0.9, C(0x1f6b45)); b.tbox(cabX, roofY + 0.012, 0, cl * L * 0.6, 0.02, 0.3, C(0x1f6b45)); }
    if (k === 'sport') { for (const z of [-0.2, 0.2]) { b.tbox(L * 0.28, top + 0.012, z, L * 0.36, 0.02, 0.15, C(0xf5f5f5)); b.tbox(cabX, roofY + 0.012, z, cl * L * 0.7, 0.02, 0.15, C(0xf5f5f5)); } b.tbox(-L / 2 + 0.2, top + 0.2, 0, 0.3, 0.05, Wd * 0.9, dk); }
    if (k === 'suv') for (const z of [-1, 1]) b.tbox(cabX - 0.1, roofY + 0.05, z * Wd * 0.28, cl * L * 0.6, 0.06, 0.07, dk);
    wheels([L * 0.3, -L * 0.3], k === 'suv' ? 0.38 : 0.33);
    for (const z of [-1, 1]) { l.tbox(L / 2 - 0.01, 0.3 + bh * 0.62, z * Wd * 0.33, 0.1, 0.14, 0.34, hl); l.tbox(-L / 2 + 0.01, 0.3 + bh * 0.62, z * Wd * 0.33, 0.1, 0.14, 0.34, tl); }
  }
  return geoCache[key] = { body: b.build(), lights: l.build(), roofY, cabX };
}
let scheinMat; const SCHEIN = new Map();
/** Rücklichter und Scheinwerfer als kleine leuchtende Punkte, je Fahrzeugart nur eine Geometrie */
function scheinGeo(type) { let g = SCHEIN.get(type); if (g) return g; const s = SPECS[type], P = [], U = [], C = [], I = [], q = (x, y, z, w, h, f, c) => { const o = P.length / 3; P.push(x, y - h, z - w, x, y - h, z + w, x, y + h, z + w, x, y + h, z - w); U.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) C.push(...c); I.push(...(f > 0 ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3])); }, bike = s.kind === 'bike', y = s.L > 6 ? 1.0 : bike ? 0.75 : 0.72 * s.L / 4.6;
  for (const z of bike ? [0] : [-0.37, 0.37]) { q(-s.L / 2 - 0.10, y * 1.12, z * s.Wd, 0.30, 0.17, -1, [9, 0.5, 0.25]); q(s.L / 2 + 0.10, y, z * s.Wd, 0.34, 0.24, 1, [9, 8, 6]); }
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); SCHEIN.set(type, g); return g; }
let bodyMat, wreckMat, lightMat, coneGeo, coneMat, glowGeo;
export function initActors(scene) {
  bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.4 });
  wreckMat = new THREE.MeshStandardMaterial({ color: 0x191614, roughness: 1 }); lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); scheinMat = lampe(new THREE.MeshBasicMaterial({ map: W.glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), gr = c.createRadialGradient(0, 64, 2, 0, 64, 128); gr.addColorStop(0, 'rgba(255,240,200,.95)'); gr.addColorStop(0.5, 'rgba(255,235,190,.35)'); gr.addColorStop(1, 'rgba(255,230,180,0)');
  c.fillStyle = gr; c.beginPath(); c.moveTo(0, 50); c.lineTo(128, 0); c.lineTo(128, 128); c.lineTo(0, 78); c.fill();
  const t = new THREE.CanvasTexture(cv); coneMat = fleck(lampe(new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.42 })), 0.5, 34);
  coneGeo = new THREE.PlaneGeometry(17, 11).rotateX(-Math.PI / 2); glowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  initPeds(scene);
}

let FZID = 0;
export function spawnVehicle(type, x, z, h, o = {}) {
  const spec = SPECS[type], col = o.col || pick(spec.cols, Math.random()), gg = carGeo(type, col), grp = new THREE.Group();
  taxiNeg = Math.random() < 0.5; const m3 = modell3(type, col), body = m3 || new THREE.Mesh(gg.body, bodyMat); body.castShadow = true; grp.add(body); const lights = new THREE.Mesh(gg.lights, lightMat); grp.add(lights); if (m3) lights.visible = false; let fern = null; if (m3 && m3.userData.sf) { fern = modellF(type, col) || modellM(type, col); if (fern) { fern.visible = false; grp.add(fern); } }
  const cone = new THREE.Mesh(coneGeo, coneMat); cone.position.set(spec.L / 2 + 8.3, 0.3, 0); cone.visible = false; cone.renderOrder = 3; grp.add(cone); { const sl = new THREE.Mesh(scheinGeo(type), scheinMat); sl.position.set(-cone.position.x, -0.3, 0); sl.renderOrder = 4; cone.add(sl); }
  const n = spec.L > 6 ? 5 : 3, r = spec.Wd * 0.54, offs = []; for (let i = 0; i < n; i++) offs.push(-(spec.L / 2 - r) + (spec.L - 2 * r) * i / (n - 1));
  const v = { id: ++FZID, type, spec, col, x, z, h, vx: 0, vz: 0, av: 0, steer: 0, steerIn: 0, throttle: 0, brake: 0, hb: false, health: 100, driver: o.driver || null, ai: o.ai || null, grp, body, lights, cone, offs, cr: r, pristine: true, wreck: false, burn: 0, hitT: 9, sk: null, horn: false, roll: 0, fern };
  if (spec.kind === 'bike') {      // Fahrer sitzt sichtbar drauf, sobald jemand fährt
    const rd = new THREE.Group(), jc = pick([0x2f3b55, 0x8a3b3b, 0x1c1c1f, 0xd9a21e, 0x4a7a4a, 0xf4f4f0], Math.random()), steh = spec.sub === 'scooter', sx = spec.sub === 'scooter' ? 0 : -0.25;
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, steh ? 0.8 : 0.62, 0.52), new THREE.MeshStandardMaterial({ color: jc, roughness: 0.8 })); t1.position.set(sx + 0.08, steh ? 1.0 : 1.2, 0); t1.rotation.z = steh ? 0 : -0.25;
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.32), new THREE.MeshStandardMaterial({ color: spec.still ? 0xd9a47a : 0x15171b, roughness: 0.5 })); t2.position.set(sx + 0.2, steh ? 1.56 : 1.66, 0);
    t1.castShadow = true; rd.add(t1, t2); rd.visible = false; if (m3) rd.scale.setScalar(1 / m3.scale.y * (spec.gr || 1)); else rd.scale.setScalar(spec.gr || 1); body.add(rd); v.rider = rd;
  }
  if (spec.kind === 'police') {
    v.bar = [0x2060ff, 0x2060ff].map((cc, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.5), lampe(new THREE.MeshBasicMaterial({ color: cc, toneMapped: false }))); m.position.set(gg.cabX, gg.roofY + 0.09, i ? 0.3 : -0.3); grp.add(m); return m; });
    v.glow = new THREE.Mesh(glowGeo, fleck(lampe(new THREE.MeshBasicMaterial({ map: W.glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: 0xff2020 })), 0.4)); v.glow.scale.set(11, 1, 11); v.glow.position.y = 0.13; v.glow.visible = false; v.glow.renderOrder = 3; grp.add(v.glow);
  }
  if (m3 && v.bar) v.bar.forEach(b => { b.position.x = -spec.L * 0.02; b.position.y = m3.scale.y * m3.userData.hoch - (m3.userData.psx ? 0.06 : 0.03); });
  grp.rotation.order = 'YXZ'; grp.position.set(x, boden(x, z), z); grp.rotation.y = -h; G.scene.add(grp); G.vehicles.push(v); return v;
}
export function removeVehicle(v) {
  const i = G.vehicles.indexOf(v); if (i >= 0) G.vehicles.splice(i, 1); G.scene.remove(v.grp); if (v.body.userData.lack) v.body.userData.lack.dispose(); if (v.fern) v.fern.userData.lack.dispose(); if (v.body.userData.psx) { v.body.userData.psx.mat.dispose(); if (v.body.userData.psx.wrack) v.body.userData.psx.wrack.dispose(); }
  if (v.bar) { v.bar.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); v.glow.material.dispose(); }
  if (v.slot) { if (v.pristine) slotState.delete(v.slot); }
  v.gone = true;
}
export function recolor(v) { let c = v.col, k = 0; const pal = [0xc21d2b, 0x1f2f4f, 0xf4f4f0, 0x16171a, 0x0d7a6f, 0xd4a017, 0x6d7278, 0x7b1c24, 0x2e8b57]; while (c === v.col && k++ < 9) c = pick(pal, Math.random()); v.col = c; const px = v.body.userData.psx; if (px) { let nr = psxNr(px.m, c); if (nr === px.nr && px.m.t.length > 1) nr = (nr + 1) % px.m.t.length; px.nr = nr; px.mat.map = PTEX[px.m.t[nr]]; px.mat.needsUpdate = true; } else if (v.body.userData.lack) { v.body.userData.lack.color.set(c); if (v.fern && !(v.spec.kind === 'police')) v.fern.userData.lack.color.set(c); } else if (!v.body.userData.sf) v.body.geometry = carGeo(v.type, c).body; }
export function clearAround(x, z, r) { for (const v of G.vehicles.slice()) if (v.driver !== 'player' && !v.mission && Math.hypot(v.x - x, v.z - z) < r) removeVehicle(v); }

/* ---------------- Fahndung ---------------- */
const CR = [0, 16, 45, 95, 170, 290], FUNK = ['', '', 'Verstärkung rückt an – sie schießen, wenn du zu Fuß bist.', 'Straßensperren werden aufgebaut!', 'Der Polizeihubschrauber steigt auf! In einem Haus sieht er dich nicht.', 'Höchste Fahndungsstufe: Der Hubschrauber eröffnet das Feuer!'];
function stufe(n) { if (n > G.wanted) { Sfx.play('star'); if (FUNK[n] && G.started) G.ev.say(FUNK[n], 4); } G.wanted = n; G.wantedT = 0; G.jagdT = 0; }
export function addCrime(p) { G.crime += p; let s = 0; for (let i = 1; i < CR.length; i++) if (G.crime >= CR[i]) s = i; if (s > G.wanted) stufe(s); }
export function setWanted(n) { stufe(n); G.crime = CR[n]; }

/* ---------------- Physik ---------------- */
export function hurt(v, d, byPlayer) { if (v.wreck) return; if (G.schild > 0 && v.driver === 'player') { G.schild = Math.max(0.01, G.schild - Math.min(3, d * 0.04)); FX.schildHit(v.x + Math.cos(v.h) * 3, v.z + Math.sin(v.h) * 3); return; } if (d > 26 && d < 900 && v.driver === 'player' && !v.ueb && Math.hypot(v.vx, v.vz) > v.spec.max * 0.5 && Math.random() < 0.45) kippen(v, Math.random() < 0.5 ? 1 : -1, 'Harter Aufprall – der Wagen überschlägt sich!'); if (byPlayer) v.hitT = 0; d *= (v.spec.zaeh || 1) * (G.isTouch && v.driver === 'player' ? 0.65 : 1); v.health = Math.max(0, v.health - d); if (v.health <= 0 && v.spec.still) {      // Fahrrad und Tretroller brennen und explodieren nicht: sie gehen kaputt, der Fahrer muss absteigen
    v.wreck = true; v.burn = 0; v.vx *= 0.3; v.vz *= 0.3; v.ai = null; v.kaputt = true; Sfx.play('crash', 0.5); FX.sparks(v.x, 0.6, v.z, 6);
    if (v.driver === 'player') { const p = G.player; v.driver = null; p.inVeh = null; p.onFoot = true; p.x = v.x - Math.sin(v.h) * 1.1; p.z = v.z + Math.cos(v.h) * 1.1; p.vx = p.vz = 0; G.ev.exit(v); G.ev.say(v.type === 'fahrrad' ? 'Das Fahrrad ist hin.' : 'Der Roller ist hin.', 2.5); } else v.driver = null; return; }
  if (v.health <= 0 && v.burn <= 0) { v.burn = v.driver === 'player' ? 5 : 3.5; if (v.driver === 'player') G.ev.say(v.spec.kind === 'bike' ? 'Das Ding ist hin – runter da! (F)' : 'Der Wagen brennt – raus hier! (F)', 3); } }
function explode(v) {
  v.wreck = true; v.burn = 0; if (v.body.userData.sf) { v.body.material = wreckMat; if (v.fern) v.fern.material = wreckMat; for (const r of v.body.userData.sf.raeder) r.w.material = wreckMat; } else if (v.body.userData.psx) { const px = v.body.userData.psx; px.wrack = px.wrack || new THREE.MeshStandardMaterial({ map: px.mat.map, color: 0x3a342f, roughness: 0.95 }); v.body.material = px.wrack; for (const w of px.raeder) w.material = px.wrack; } else v.body.material = wreckMat; v.lights.visible = false; v.cone.visible = false; if (v.bar) { v.bar.forEach(m => m.visible = false); v.glow.visible = false; }
  FX.boom(v.x, v.z, 1.15); Dinge.wrackteile(v); Dinge.knall(v.x, v.z, 11, 1); const p = G.player, d = Math.hypot(p.x - v.x, p.z - v.z); Sfx.play('boom'); G.shake = Math.max(G.shake || 0, clamp(1.4 - d / 40, 0, 1));
  if (v.driver === 'player') { hurtPlayer(200); } else if (p.onFoot && d < 8) hurtPlayer(80 - d * 6);
  if (v.hitT < 6 && v.driver !== 'player') { addCrime(12); if (v.driver === 'cop' && v.spec.kind === 'police') addCrime(20); }
  v.driver = v.driver === 'player' ? 'player' : null; v.ai = null;
  for (const o of G.vehicles) if (o !== v && !o.wreck) { const dd = Math.hypot(o.x - v.x, o.z - v.z); if (dd < 9) { hurt(o, 70 - dd * 5, v.hitT < 6); const k = 9 / (dd + 1); o.vx += (o.x - v.x) / (dd + 0.1) * k; o.vz += (o.z - v.z) / (dd + 0.1) * k; } }
  for (const q of G.peds) if (!q.isPlayer && Math.hypot(q.x - v.x, q.z - v.z) < 9) knock(q, (q.x - v.x) * 1.2, (q.z - v.z) * 1.2, 8, 7);
}
/** Sprengung ohne Auto: Fässer und Dynamit. Wirkt auf Dinge, Wagen, Passanten, den Spieler und den Fels am Steinkaulenberg */
export function sprengung(x, z, r, hoch) {
  const p = G.player, d = Math.hypot(p.x - x, p.z - z), y = clamp((hoch === undefined ? 0 : hoch - boden(x, z)) - 0.6, 0, 6), n = Fels.sprengen(x, z, r * 0.36); FX.boom(x, z, r / 9, y, n > 0); Sfx.play('boom'); G.shake = Math.max(G.shake || 0, clamp(1.3 - d / 38, 0, 1)); Dinge.knall(x, z, r, 1.05);
  for (const o of G.vehicles) { const dd = Math.hypot(o.x - x, o.z - z); if (dd > r || o.wreck) continue; hurt(o, (1 - dd / r) * 95, true); const k = 11 * (1 - dd / r); o.vx += (o.x - x) / (dd + 0.1) * k; o.vz += (o.z - z) / (dd + 0.1) * k; o.av += (Math.random() - 0.5) * 3; if (o.driver === 'ai' && o.ai) o.ai.flee = 10; }
  for (const q of G.peds) if (!q.isPlayer && !q.innen) { const dd = Math.hypot(q.x - x, q.z - z); if (dd < r * 0.85) knock(q, (q.x - x) / (dd + 0.2) * 9 * (1 - dd / r), (q.z - z) / (dd + 0.2) * 9 * (1 - dd / r), 8, 8 * (1 - dd / r) + 2); }
  if (p.onFoot && d < r * 0.8 && !Innen.b) { hurtPlayer(70 * (1 - d / (r * 0.8))); if (!(G.schild > 0)) { p.stun = Math.max(p.stun, 0.7); p.kx = (p.x - x) / (d + 0.2) * 9; p.kz = (p.z - z) / (d + 0.2) * 9; } } scare(x, z, 45); if (n <= 0) addCrime(5);
}
Dinge.ruf.sprengung = sprengung; Dinge.ruf.knock = (...a) => knock(...a);
/* Zu schnell in die Kurve, quer am Steilhang, über eine Kuppe geschossen oder hart aufgeprallt: der Wagen überschlägt sich, nimmt bei jeder halben Drehung Schaden
   und bleibt manchmal auf dem Dach liegen – dann fängt er Feuer. Zweiräder stürzen, der Fahrer fliegt herunter. */
function kippen(v, dir, wucht) {
  if (v.ueb || v.dach || v.wreck || v.spec.kind === 'bus' || v.spec.kind === 'truck') return; const sp = Math.hypot(v.vx, v.vz), P = G.player;
  if (v.spec.still || v.spec.kind === 'bike' || v.fq) { if (v.driver !== 'player') return; const ch = Math.cos(v.h), sh = Math.sin(v.h); P.inVeh = null; P.onFoot = true; P.x = v.x + sh * 1.6 * dir; P.z = v.z - ch * 1.6 * dir; P.vx = P.vz = 0; P.schnell = false; P.autoGas = false; P.stun = 1.6; P.kx = v.vx * 0.35; P.kz = v.vz * 0.35; v.driver = null; G.ev.exit(v); v.vx *= 0.25; v.vz *= 0.25; v.throttle = 0; hurt(v, 30); hurtPlayer(10 + sp * 0.35); G.shake = Math.max(G.shake || 0, 0.5); Sfx.play('crash', 0.7); G.ev.say('Gestürzt! Das war zu schnell.', 3); return; }
  const n = (sp > v.spec.max * 0.75 ? 2 : 1) + (Math.random() < 0.38 ? 0.5 : 0); v.ueb = { t: 0, T: 0.75 * n + 0.35, dir: dir || 1, n, halb: 0 }; v.uebW = 0; G.shake = Math.max(G.shake || 0, 0.6); Sfx.play('crash', 0.9); if (v.driver === 'player') G.ev.say(wucht || 'Zu schnell – der Wagen überschlägt sich!', 3);
}
function ueberschlag(v, dt, vf) {
  if (v.dach) return true; const u = v.ueb;
  if (u) { u.t += dt; const f = Math.min(1, u.t / u.T), k = 1 - 1.9 * dt; v.vx *= k; v.vz *= k; v.av *= k; const halb = Math.floor(f * u.n * 2);
    if (halb > u.halb) { u.halb = halb; hurt(v, 17, v.driver === 'player'); FX.sparks(v.x, 0.8, v.z, 8); Sfx.play('crash', 0.6); if (v.driver === 'player') { G.shake = Math.max(G.shake || 0, 0.45); hurtPlayer(6); } }
    if (f >= 1) { v.ueb = null; if (u.n % 1) { v.dach = u.dir; v.vx = v.vz = 0; hurt(v, 999, v.driver === 'player'); if (v.driver === 'player') G.ev.say('Der Wagen liegt auf dem Dach und brennt – raus hier! (F)', 3.5); } } return true; }
  if (v.wreck || (v.driver !== 'player' && v.driver !== 'cop')) return false; const sp = Math.abs(vf), mx = v.spec.max;
  let w = 0; if (sp > mx * 0.78 && Math.abs(v.steer) > 0.8 && !v.hb) w += dt * (sp / mx);      // volle Lenkung bei hohem Tempo
  const kp = v.kipp || 0, nk = v.nick || 0, dn = (nk - (v.nick0 === undefined ? nk : v.nick0)) / Math.max(dt, 1e-3); v.nick0 = nk;
  if (Math.abs(kp) > 0.3 && sp > mx * 0.55) w += dt * 0.9 * (sp / mx);      // schnell quer am Steilhang – langsam am Hang passiert nichts
  if (nk < -0.13 && sp > mx * 0.8 && Math.abs(v.steer) > 0.35) w += dt * 0.8;      // zu schnell bergab und dabei lenken
  if (dn < -1.1 && sp > mx * 0.7) w += dt * 3;      // mit viel Schwung über eine Kuppe
  v.uebW = w > 0 ? (v.uebW || 0) + w : Math.max(0, (v.uebW || 0) - dt * (v.throttle > 0 ? 0.7 : 1.5));      // vom Gas gehen fängt den Wagen schneller wieder
  const wk = v.wack = clamp((v.uebW - 0.25) / 0.85, 0, 1);      // erst schlingert der Wagen spürbar, dann erst kippt er
  if (wk > 0) { v.wackT = (v.wackT || 0) + dt * (9 + wk * 5); v.steer = clamp(v.steer + Math.sin(v.wackT) * wk * 3.2 * dt, -1, 1); const k = 1 - 0.5 * wk * dt; v.vx *= k; v.vz *= k;
    if (v.driver === 'player') { G.shake = Math.max(G.shake || 0, 0.12 + wk * 0.2); if (!v.wackS) { v.wackS = 1; G.ev.say('Der Wagen schlingert – runter vom Gas!', 2); } } } else v.wackS = 0;
  if (v.uebW > 1.1) { v.wack = 0; kippen(v, Math.abs(kp) > 0.3 ? Math.sign(kp) : (Math.sign(v.steer) || 1)); return !!v.ueb; } return false;
}
function stepVehicle(v, dt) {
  const s = v.spec, ch = Math.cos(v.h), sh = Math.sin(v.h); let vf = v.vx * ch + v.vz * sh, vr = -v.vx * sh + v.vz * ch;
  let thr = v.throttle, brk = v.brake, hb = v.hb; if (v.wreck || v.burn > 0 || !v.driver) { thr = 0; brk = v.driver ? 0 : 0.5; if (!v.driver) hb = Math.abs(vf) < 3; }
  { const zur = Math.abs(v.steerIn) < Math.abs(v.steer) || v.steerIn * v.steer < 0, r = zur ? 7 : 5 / (1 + Math.abs(vf) / 55); v.steer += clamp(v.steerIn - v.steer, -dt * r, dt * r); }      // bei hohem Tempo lenkt der Wagen weicher ein, zurück zur Mitte geht es schneller
  if (thr > 0) { v.gasS = Math.min(thr, (v.gasS || 0) + dt * 3.5); thr = v.gasS; } else v.gasS = 0;      // das Gas kommt weich statt schlagartig
  const dmg = 0.6 + 0.4 * clamp(v.health / 100, 0, 1);
  if (ueberschlag(v, dt, vf)) { thr = 0; brk = 0; hb = false; v.steer = 0; }
  if (thr > 0) { if (vf < -0.5) vf += 18 * dt * thr; else vf += s.acc * thr * (1 - vf / (s.max * dmg)) * dt; }
  else if (thr < 0) { if (vf > 0.5) vf += 20 * dt * thr; else vf += s.acc * 0.7 * thr * (1 + vf / (s.max * 0.3)) * dt; }
  if (brk > 0) { const d = 20 * brk * dt; vf = Math.abs(vf) < d ? 0 : vf - Math.sign(vf) * d; }
  const roll = (0.5 + (thr === 0 ? 3.4 + Math.abs(vf) * 0.085 : 0)) * dt; vf = Math.abs(vf) < roll ? 0 : vf - Math.sign(vf) * roll;      // Fuß vom Gas: Motorbremse und Fahrtwind bremsen spürbar, je schneller desto stärker
  if (hb) { const d = 9 * dt; vf = Math.abs(vf) < d ? 0 : vf - Math.sign(vf) * d; }
  const slide = Math.abs(vr), gl = (hb ? s.grip * 0.26 : (s.grip + 3) * (G.nass || 1) * (G.isTouch && v.driver === 'player' ? 1.2 : 1)) * dt, sp0 = Math.hypot(vf, vr); vr = slide < gl ? 0 : vr - Math.sign(vr) * gl;
  if (slide > 0.01 && Math.abs(vf) > 1) { const sp1 = Math.hypot(vf, vr), want = sp1 + (sp0 - sp1) * (hb ? 0.45 : 0.72); vf = Math.sign(vf) * Math.sqrt(Math.max(0, want * want - vr * vr)); }
  const sf = clamp(Math.abs(vf) / 5, 0, 1), rate = s.steer / (1 + Math.abs(vf) / 17);
  v.h += v.steer * rate * sf * (vf < 0 ? -1 : 1) * dt * (hb ? 1.45 : 1) + v.av * dt; v.av *= Math.exp(-3.2 * dt);
  v.vx = vf * ch - vr * sh; v.vz = vf * sh + vr * ch; v.x += v.vx * dt; v.z += v.vz * dt; { const a = (vf - (v.vf || 0)) / Math.max(dt, 1e-3); v.nickV = (v.nickV || 0) + (clamp(a * 0.0026, -0.07, 0.045) - (v.nickV || 0)) * Math.min(1, dt * 5); }      // Karosserie taucht beim Bremsen ein und hebt sich beim Gasgeben
  v.vf = vf; v.slide = slide; v.roll += (clamp(-vr * 0.02 - v.steer * vf * 0.0016, -0.11, 0.11) - v.roll) * Math.min(1, dt * 5);
  // statische Hindernisse
  for (const off of v.offs) {
    const wx = v.x + ch * off, wz = v.z + sh * off;
    const leicht = G.isTouch && v.driver === 'player';      // am Handy: an Wänden entlanggleiten, dünne Bäume zählen nicht
    if (collideCircle(wx, wz, v.cr, out, leicht)) {
      const px = out.x - wx, pz = out.z - wz, pl = Math.hypot(px, pz) || 1, nx = px / pl, nz = pz / pl; v.x += px; v.z += pz; const vn = v.vx * nx + v.vz * nz;
      if (v.geist) { if (vn < 0) { v.vx -= vn * nx; v.vz -= vn * nz; } continue; }
      if (leicht && vn < 0) { const sg = Math.sign((v.vf || 0)) || 1, d = (-nz * ch + nx * sh) * sg, k = Math.abs(d) > 0.2 ? Math.sign(d) : (v.lk > 0.2 ? 1 : v.lk < -0.2 ? -1 : v.ausw || 1); v.ausw = k; if (k) { v.h += angDiff(v.h, Math.atan2(nx * k * sg, -nz * k * sg)) * Math.min(1, dt * 7); v.vx -= vn * nx - -nz * k * sg * -vn * 0.4 * sg; v.vz -= vn * nz - nx * k * sg * -vn * 0.4 * sg; if (-vn > 9) impact(v, -vn * 0.5, wx - nx * v.cr, wz - nz * v.cr, true); continue; } }
      if (vn < 0) { v.vx -= 1.22 * vn * nx; v.vz -= 1.22 * vn * nz; v.vx *= 0.99; v.vz *= 0.99; v.av += clamp((ch * off * nz - sh * off * nx) * -vn * 0.035, -2.5, 2.5); impact(v, -vn, wx - nx * v.cr, wz - nz * v.cr, v.driver === 'player'); }
    }
  }
  const B = 9.4; if (v.x < -B) { v.x = -B; v.vx = Math.abs(v.vx) * 0.3; } if (v.x > W.sx + B) { v.x = W.sx + B; v.vx = -Math.abs(v.vx) * 0.3; } if (v.z < -B) { v.z = -B; v.vz = Math.abs(v.vz) * 0.3; } if (v.z > W.sz + B) { v.z = W.sz + B; v.vz = -Math.abs(v.vz) * 0.3; }
  // Bremsspuren, Rauch, Feuer
  if ((slide > 5 || (hb && Math.abs(vf) > 6)) && !v.wreck) {
    const pts = []; for (const z of [-1, 1]) pts.push(v.x - ch * s.L * 0.3 - sh * z * s.Wd * 0.42, v.z - sh * s.L * 0.3 + ch * z * s.Wd * 0.42);
    if (v.sk) { FX.skid(v.sk[0], v.sk[1], pts[0], pts[1]); FX.skid(v.sk[2], v.sk[3], pts[2], pts[3]); if (Math.random() < 0.3) FX.dust(pts[0], pts[1], 1); } v.sk = pts;
  } else v.sk = null;
  v.hitT += dt;
  if (!v.wreck && v.health < 45 && Math.random() < dt * (v.health < 20 ? 14 : 6)) FX.smoke(v.x + ch * s.L * 0.32, 1.2, v.z + sh * s.L * 0.32, v.health < 20 ? 0.08 : 0.5);
  if (v.burn > 0) { v.burn -= dt; if (Math.random() < dt * 30) FX.fire(v.x + ch * s.L * 0.3, 1.3, v.z + sh * s.L * 0.3); if (v.burn <= 0) explode(v); }
  else if (v.wreck && !v.kaputt && Math.random() < dt * 3) FX.smoke(v.x, 1.5, v.z, 0.08, 1.4);
}
function impact(v, sp, x, z, pl, noHurt) {
  if (sp < 2.5) return; if (sp > 4 && !noHurt) hurt(v, (sp - 4) * (v.driver === 'player' ? 1.5 : 2.2)); FX.sparks(x, 0.8, z, Math.min(10, 2 + sp * 0.5));
  if (pl || Math.hypot(G.player.x - x, G.player.z - z) < 40) Sfx.play('crash', clamp(sp / 22, 0.15, 1) * (pl ? 1 : 0.5)); if (pl) G.shake = Math.max(G.shake || 0, clamp(sp / 30, 0, 0.8));
}
function collideVehicles() {
  const V = G.vehicles;
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
    const a = V[i], b = V[j], dx = a.x - b.x, dz = a.z - b.z, R = (a.spec.L + b.spec.L) / 2 + 0.5; if (a.geist || b.geist || dx * dx + dz * dz > R * R) continue;
    let best = 0, bnx = 0, bnz = 0, bax = 0, baz = 0, bbx = 0, bbz = 0; const ca = Math.cos(a.h), sa = Math.sin(a.h), cb = Math.cos(b.h), sb = Math.sin(b.h), rr = a.cr + b.cr;
    for (const oa of a.offs) for (const ob of b.offs) { const ax = a.x + ca * oa, az = a.z + sa * oa, bx = b.x + cb * ob, bz = b.z + sb * ob, ex = ax - bx, ez = az - bz, d = Math.hypot(ex, ez); if (d < rr && rr - d > best) { best = rr - d; bnx = ex / (d || 1); bnz = ez / (d || 1); bax = ax - a.x; baz = az - a.z; bbx = bx - b.x; bbz = bz - b.z; } }
    if (best <= 0) continue;
    const ma = a.spec.mass, mb = b.spec.mass, ia = 1 / ma, ib = 1 / mb, tot = ia + ib;
    a.x += bnx * best * ia / tot; a.z += bnz * best * ia / tot; b.x -= bnx * best * ib / tot; b.z -= bnz * best * ib / tot;
    const vrel = (a.vx - b.vx) * bnx + (a.vz - b.vz) * bnz; if (vrel >= 0) continue;
    const jj = -1.3 * vrel / tot; a.vx += jj * ia * bnx; a.vz += jj * ia * bnz; b.vx -= jj * ib * bnx; b.vz -= jj * ib * bnz;
    a.av += clamp((bax * bnz - baz * bnx) * jj * ia * 0.06, -3, 3); b.av -= clamp((bbx * bnz - bbz * bnx) * jj * ib * 0.06, -3, 3);
    const sp = -vrel, pa = a.driver === 'player', pb = b.driver === 'player';
    if (sp > 3) {
      const cx = b.x + bbx + bnx * b.cr, cz = b.z + bbz + bnz * b.cr; hurt(a, (sp - 3) * 1.5 * (pa ? 0.7 : 1) * Math.min(2, mb / ma), pb); hurt(b, (sp - 3) * 1.5 * (pb ? 0.7 : 1) * Math.min(2, ma / mb), pa); impact(pa ? a : b, sp, cx, cz, pa || pb, true);
      if (pa || pb) { const o = pa ? b : a; o.pristine = false; if (o.spec.kind === 'police' && !o.wreck && G.wanted === 0 && sp > 3.5 && o.driver !== 'player') { setWanted(sp > 11 ? 2 : 1); G.ev.say('Du hast einen Streifenwagen gerammt – jetzt ist die Polizei sauer!', 3.5); }      // auch geparkte und Streife fahrende Wagen
        if (o.driver === 'cop') { if (o.spec.kind === 'police') addCrime(sp * 0.5); } else if (o.driver === 'ai' || o.driver === 'kunde') { addCrime(sp > 9 ? 1.5 : 0.3); if (sp > 7 && o.ai) o.ai.flee = 8; } }
    }
    if (a.slot && (pa || pb)) a.pristine = false; if (b.slot && (pa || pb)) b.pristine = false;
  }
}

/* ---------------- Fahr-KI ---------------- */
function driveTo(v, tx, tz, spd) {
  const d = angDiff(v.h, Math.atan2(tz - v.z, tx - v.x)), vf = v.vf || 0, err = spd - vf; v.steerIn = clamp(d * 2.4, -1, 1);
  if (spd <= 0.05) { v.throttle = 0; v.brake = 1; } else if (err > 0.5) { v.throttle = clamp(err * 0.4, 0.15, 1); v.brake = 0; } else if (err < -1.5) { v.throttle = 0; v.brake = clamp(-err * 0.2, 0, 1); } else { v.throttle = 0.08; v.brake = 0; }
  return d;
}
function setEdge(v, a, b, lane) { const ai = v.ai; ai.a = a; ai.b = b; ai.line = laneLine(a, b, lane); ai.light = lightAt(b[0], b[1]); ai.ax = axisOf(a, b); }
export function trafficAI(a, b, lane, cs) { return { mode: 'traffic', a, b, lane, line: laneLine(a, b, lane), light: lightAt(b[0], b[1]), ax: axisOf(a, b), cs: cs || 8.5 + Math.random() * 3, stuck: 0, rev: 0, flee: 0, wait: 0 }; }
function aiTraffic(v, dt) {
  const ai = v.ai; let L = ai.line, t = (v.x - L.x0) * L.dx + (v.z - L.z0) * L.dz;
  if (t > L.len - 1.5) {
    const nb = neighbors(ai.b[0], ai.b[1]).filter(n => !(n[0] === ai.a[0] && n[1] === ai.a[1])); let nx;
    if (!nb.length) nx = ai.a; else { const st = straightest(ai.a, ai.b, nb); nx = st && Math.random() < 0.72 ? st : nb[Math.floor(Math.random() * nb.length)]; }
    setEdge(v, ai.b, nx, isAv(ai.b, nx) ? (Math.random() < 0.5 ? 0 : 1) : 0); L = ai.line; t = (v.x - L.x0) * L.dx + (v.z - L.z0) * L.dz;
  }
  const vf = v.vf || 0, ch = Math.cos(v.h), sh = Math.sin(v.h), flee = ai.flee > 0; if (flee) ai.flee -= dt;
  if (ai.rev > 0) { ai.rev -= dt; v.throttle = -0.7; v.brake = 0; v.steerIn = ai.revS; return; }
  const la = clamp(t + 5 + vf * 0.55, 3, L.len), tx = L.x0 + L.dx * la, tz = L.z0 + L.dz * la;
  let tgt = flee ? (ai.fs || 21) : ai.cs * (L.av ? 1.45 : 1); const dEnd = L.len - t;
  const want = angDiff(v.h, Math.atan2(tz - v.z, tx - v.x)); if (Math.abs(want) > 0.35) tgt = Math.min(tgt, flee ? 10 : 5.5); else if (dEnd < 10) tgt *= 0.75;
  if (ai.light && !flee && dEnd < 14 && dEnd > 1.2) { const st = lightState(ai.light, ai.ax); if (st === 2 || (st === 1 && dEnd > 6)) tgt = 0; }
  const gap = 7 + vf * 1.25; let blocked = false;
  for (const o of G.vehicles) {
    if (o === v) continue; const rx = o.x - v.x, rz = o.z - v.z, f = rx * ch + rz * sh; if (f < 1 || f > gap + o.spec.L / 2) continue; if (ai.durch > 0 && (Math.abs(angDiff(o.h, v.h)) > 0.5 || (o.ai && o.ai.wait > 1.5 && o.id > v.id))) continue;      // Stau auflösen: wer dran ist, fährt an Querverkehr und Wartenden vorbei if (Math.abs(-rx * sh + rz * ch) > (v.spec.Wd + o.spec.Wd) / 2 + 0.4) continue;
    const free = f - (v.spec.L + o.spec.L) / 2, of = o.vx * ch + o.vz * sh; if (flee && free > 2) continue; tgt = Math.min(tgt, free < 2.4 ? 0 : Math.max(0, of) + (free - 2.4) * 0.8); if (free < 2.4) blocked = true;
  }
  if (!flee) for (const q of G.peds) { if (q.state === 'down' || q.inVeh) continue; const rx = q.x - v.x, rz = q.z - v.z, f = rx * ch + rz * sh; if (f < 1 || f > gap) continue; if (Math.abs(-rx * sh + rz * ch) > 1.7) continue; tgt = 0; blocked = true; }
  driveTo(v, tx, tz, tgt);
  if (ai.durch > 0) ai.durch -= dt;
  if (blocked && Math.abs(vf) < 0.5 && ai.wait > 3.5 + (v.id % 5) * 0.7 && !(ai.durch > 0)) { ai.durch = 4; ai.staus = (ai.staus || 0) + 1; }
  if (blocked && Math.abs(vf) < 0.5) { ai.wait += dt; if (ai.wait > 2.5 && Math.random() < dt * 0.5) { v.hornT = 0.35; } } else ai.wait = 0;
  if (tgt > 2 && Math.abs(vf) < 0.4) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt * 2);
  if (ai.stuck > 3.5) { ai.rev = 1.1; ai.revS = Math.sign(want) || 1; ai.stuck = 0; ai.stuckN = (ai.stuckN || 0) + 1; }
}
function aiCop(v, dt) {
  const p = G.player, ai = v.ai, d = Math.hypot(p.x - v.x, p.z - v.z), vf = v.vf || 0, ps = Math.hypot(p.vx, p.vz);
  ai.rt -= dt; if (ai.rt <= 0) { ai.rt = 0.45; ai.direct = d < 60 && losClear(v.x, v.z, p.x, p.z); if (!ai.direct) { const cur = nearestNode(v.x, v.z), dst = nearestNode(p.x, p.z); if (cur[0] === dst[0] && cur[1] === dst[1]) ai.direct = true; else ai.nx = route(cur, dst); } }
  if (ai.rev > 0) { ai.rev -= dt; v.throttle = -1; v.brake = 0; v.steerIn = ai.revS; return; }
  let tx, tz, spd = v.spec.max;
  if (ai.direct || !ai.nx) { const lead = clamp(d / 28, 0, 1) * 0.75; tx = p.x + p.vx * lead; tz = p.z + p.vz * lead; if (d < 7.5 && ps < 3) spd = 0; else if (p.onFoot && d < 16) spd = 7; }
  else { tx = nodeX(ai.nx); tz = nodeZ(ai.nx); spd = Math.min(spd, 30); }
  const ang = driveTo(v, tx, tz, spd); if (Math.abs(ang) > 0.9 && vf > 11) { v.brake = 0.9; v.throttle = 0; v.hb = Math.abs(ang) > 1.5; } else v.hb = false;
  if (spd > 2 && Math.abs(vf) < 0.7) ai.stuck += dt; else ai.stuck = 0;
  if (ai.stuck > 1.2) { ai.rev = 1.0; ai.revS = -(Math.sign(ang) || 1); ai.stuck = 0; }
  // Schüsse ab 2 Sternen (zu Fuß) bzw. 3 Sternen (im Auto)
  ai.shot = (ai.shot || 1) - dt;
  if (ai.shot <= 0 && d < 30 && !Innen.b && G.wanted >= (p.onFoot ? 2 : 3) && losClear(v.x, v.z, p.x, p.z)) {
    ai.shot = 0.7 + Math.random() * 0.8; const hit = Math.random() < (p.onFoot ? 0.4 : 0.55), mx = hit ? 0 : (Math.random() - 0.5) * 6; FX.tracer(v.x, v.z, p.x + mx, p.z + mx); Sfx.play('shot', 0.6);
    if (hit) { if (p.onFoot) hurtPlayer(9); else { hurt(p.inVeh, 5); FX.sparks(p.x, 1, p.z, 3); } }
  }
}

/* ---------------- Niemand läuft durch Autos oder andere Menschen ---------------- */
/** Schiebt eine Figur aus stehenden oder langsam rollenden Fahrzeugen heraus (schnelle Wagen fahren weiterhin an). */
function ausAutos(q, r) { let hit = false;
  for (const v of G.vehicles) { const dx = q.x - v.x, dz = q.z - v.z; if (dx > 9 || dx < -9 || dz > 9 || dz < -9 || v === q.inVeh) continue; if (Math.hypot(v.vx || 0, v.vz || 0) > 3.5) continue;
    const ch = Math.cos(v.h), sh = Math.sin(v.h), lx = dx * ch + dz * sh, lz = -dx * sh + dz * ch, hw = v.spec.L / 2, hd = v.spec.Wd / 2, px = clamp(lx, -hw, hw), pz = clamp(lz, -hd, hd), ex = lx - px, ez = lz - pz, d2 = ex * ex + ez * ez; if (d2 >= r * r) continue; let nx, nz, t;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = ex / d; nz = ez / d; t = r - d; } else { const a = hw - Math.abs(lx), b = hd - Math.abs(lz); if (a < b) { nx = Math.sign(lx) || 1; nz = 0; t = a + r; } else { nx = 0; nz = Math.sign(lz) || 1; t = b + r; } }
    q.x += (nx * ch - nz * sh) * t; q.z += (nx * sh + nz * ch) * t; hit = true; }
  return hit; }
/** Schiebt die Figur q aus anderen Menschen heraus; teil = Anteil, um den der andere nachgibt. */
function ausMenschen(q, r, teil) { let hit = false; const drin = !!q.innen || (q.isPlayer && !!Innen.b);
  for (const o of G.peds) { if (o === q || o.inVeh) continue; let ox = o.x, oz = o.z, or_ = 0.38, weich = teil;
    if (o.state === 'down') { if (Math.abs(q.x - o.x) > 3.6 || Math.abs(q.z - o.z) > 3.6) continue; const ux = -Math.cos(o.h), uz = -Math.sin(o.h), tt = clamp((q.x - o.x) * ux + (q.z - o.z) * uz, -0.3, 1.8); ox = o.x + ux * tt; oz = o.z + uz * tt; or_ = 0.32; weich = 0; }      // liegt: Körper als Strecke von den Füßen bis zum Kopf
    const dx = q.x - ox, dz = q.z - oz; if (dx > 1.2 || dx < -1.2 || dz > 1.2 || dz < -1.2) continue; if (!!o.innen !== drin) continue; const rr = r + or_, d2 = dx * dx + dz * dz; if (d2 >= rr * rr) continue; const d = Math.sqrt(d2) || 0.01, t = rr - d, nx = d > 0.02 ? dx / d : Math.cos(q.h + 1.57), nz = d > 0.02 ? dz / d : Math.sin(q.h + 1.57);
    q.x += nx * t * (1 - weich); q.z += nz * t * (1 - weich); if (weich > 0 && !o.innen) { o.x -= nx * t * weich; o.z -= nz * t * weich; } hit = true; }
  return hit; }
/* ---------------- Passanten ---------------- */
const PMAX = 72, pedM = {}, pm = new THREE.Matrix4(), pb = new THREE.Matrix4(), pq = new THREE.Quaternion(), pe = new THREE.Euler(), pv = new THREE.Vector3(), ps1 = new THREE.Vector3(1, 1, 1), pc = new THREE.Color();
const CLOTH = [0x2b2f3a, 0x4a5568, 0x7b6a58, 0x8a2f3a, 0x2f5d50, 0xc9b79c, 0x1f2a44, 0x6b4e71, 0x9aa0a6, 0xd8d2c4, 0x355e7a, 0x8c5a2b], HEAD = [0x1a1410, 0x2a1e16, 0x3a3a3a, 0x0f0f10, 0x7a1830, 0x2f5d8a, 0xd8c9a8, 0x355e3b, 0x101014, 0x5b3a8a, 0x6e6e6e], LEG = [0x1c1f26, 0x2a3140, 0x3b3b3b, 0x4a3f35, 0x202838];
let ring;
function initPeds(scene) { figScene = scene;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }), mk = (g) => { const m = new THREE.InstancedMesh(g, mat, PMAX); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  pedM.torso = mk(new THREE.BoxGeometry(0.3, 0.62, 0.56)); pedM.head = mk(new THREE.SphereGeometry(0.17, 8, 6));
  pedM.arm = mk(new THREE.BoxGeometry(0.13, 0.56, 0.13).translate(0, -0.28, 0)); pedM.leg = mk(new THREE.BoxGeometry(0.17, 0.78, 0.18).translate(0, -0.39, 0));
  ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x19f5d5, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); ring.position.y = 0.25; ring.renderOrder = 4; scene.add(ring);
}
const FSLOT = [], FMAX = (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches) ? 8 : 16, fnah = []; let figT = 0, figScene = null;
function figAnim(q, dt) { if (q.rad) { const an = q.an || (q.an = { c: 'fahr', t: 0, pc: 'fahr', pt: 0, bl: 0, kipp: 0 }); const ty = q.rad.type; an.c = an.pc = ty === 'escooter' ? 'roll' : ty === 'fahrrad' ? 'rad' : ty === 'motorrad' ? 'mot' : 'rol'; an.t += ty === 'fahrrad' ? dt * clamp(Math.hypot(q.rad.vx || 0, q.rad.vz || 0) / 5, 0, 2.2) : dt; an.pt += dt; return an; } const an = q.an || (q.an = { c: 'steh', t: Math.random() * 3, pc: 'steh', pt: 0, bl: 0 }), sp = q.sp || 0, unten = q.state === 'down' || q.dead, rueck = sp > 0.35 && ((q.vx || 0) * Math.cos(q.h) + (q.vz || 0) * Math.sin(q.h)) < -0.3 ? -1 : 1;
  if (an.c === 'tot' && !unten && !an.auf) { an.auf = true; an.t = Math.min(an.t, 1.75); }      // wieder aufstehen: die Sturzbewegung läuft rückwärts
  if (unten) an.auf = false;
  const c = unten || an.auf ? 'tot' : q.sitz && sp < 0.35 ? 'sitz' : sp < 0.35 ? 'steh' : sp < 2.5 ? 'geh' : sp < 5.6 ? 'jog' : 'renn';
  if (c !== an.c) { const gang = x => x === 'geh' || x === 'jog' || x === 'renn'; an.pc = an.c; an.pt = an.t; an.t = c === 'tot' ? 0.25 : gang(c) && gang(an.c) ? (an.t / clipDauer(an.c) % 1) * clipDauer(c) : an.t; an.c = c; an.bl = 1; }
  if (an.auf) { an.t -= dt * 2.6; if (an.t <= 0.3) { an.auf = false; an.pc = 'tot'; an.pt = 0.3; an.c = 'steh'; an.t = 0; an.bl = 1; } }
  else an.t += dt * (c === 'tot' ? 1.55 : c === 'steh' || c === 'sitz' ? 1 : rueck * clamp(sp / clipTempo(c), c === 'geh' ? 0.8 : 0.75, c === 'geh' ? 2.0 : 1.5));
  if (q.akt) { const k = q.akt, d = clipDauer(k.c); k.t += dt * (k.r || 1); if (k.t >= d || unten) q.akt = null; else { k.w = clamp(Math.min((k.t - (k.t0 || 0)) / 0.07, (d - k.t) / 0.18), 0, 1); k.oben = sp > 0.6 || k.nurOben; } }
  an.kipp = 0; an.pt += dt; an.bl = Math.max(0, an.bl - dt * 5); return an; }
const GRIFF = { fahrrad: [0.135, 0.47, 0.11], escooter: [0.225, 1.0, 0.18], roller: [0.16, 0.48, 0.13], motorrad: [0.07, 0.45, 0.17] }, _gl = new THREE.Vector3(), _gr = new THREE.Vector3();      // Lenkergriffe je Modell: vor der Mitte, Höhe, halbe Breite (Anteile der Länge)
const SITZ = { fahrrad: [-0.2, 0.02], roller: [-0.12, -0.24], motorrad: [-0.21, -0.32], escooter: [-0.14, 0.1] };      // Sitz: Anteil der Länge hinter der Mitte, Höhe
function figuren() { for (const q of G.peds) q.fz = 0; if (!Figur.bereit || !figScene) return; const p = G.player, dt = clamp(G.t - figT, 0, 0.1); figT = G.t; fnah.length = 0;
  for (const q of G.peds) { if (q.inVeh) continue; const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (q.isPlayer || d < 7225) { q.fd = q.isPlayer ? -1 : d; fnah.push(q); } }
  for (const v of G.vehicles) { if (!v.rider) continue; const q = v.fq || (v.fq = { rad: v, c0: pick([0x2f3b55, 0x8a3b3b, 0x1c1c1f, 0xd9a21e, 0x4a7a4a, 0xf4f4f0], Math.random()), c2: pick([0x23262d, 0x2f3b55, 0x4a4036], Math.random()) }); q.fz = 0; if (!v.driver || v.wreck) continue;      // wer auf einem Zweirad sitzt, bekommt eine richtige Figur statt der Klötze
    const spieler = v.driver === 'player'; if (q.isPlayer !== spieler) { q.isPlayer = spieler; q.stil = null; } const c = Math.cos(v.h), s = Math.sin(v.h), sp = SITZ[v.type] || SITZ.roller; q.x = v.x + c * sp[0] * v.spec.L; q.z = v.z + s * sp[0] * v.spec.L; q.h = v.h; q.sy = sp[1]; const d = (v.x - p.x) ** 2 + (v.z - p.z) ** 2; if (spieler || d < 7225) { q.fd = spieler ? -1 : d; fnah.push(q); } }
  fnah.sort((a, b) => a.fd - b.fd); if (fnah.length > FMAX) fnah.length = FMAX;
  for (let i = 0; i < fnah.length; i++) { const q = fnah[i], f = FSLOT[i] || (FSLOT[i] = figurNeu(figScene)); q.fz = 1; if (!q.stil) q.stil = q.isPlayer ? stilSpieler() : stilAus(1 + Math.floor(Math.random() * 1e9), q.c0, q.c2); figurStil(f, q.stil); const an = figAnim(q, dt), liegt = an.kipp * an.kipp * (3 - 2 * an.kipp);
    const sz = an.c === 'sitz' ? 1 : 0; figurPose(f, q.x + Math.cos(q.h) * 0.43 * sz, boden(q.x, q.z) + (q.fy || 0) + 0.15 + 0.1 * sz + (q.rad ? q.sy : 0), q.z + Math.sin(q.h) * 0.43 * sz, -q.h + Math.PI / 2, an.c, an.t, an.pc, an.pt, an.bl, liegt, q.akt);
    if (q.rad) { const v = q.rad, gr = GRIFF[v.type]; if (gr) { const c = Math.cos(v.h), s = Math.sin(v.h), L = v.spec.L, y = v.grp.position.y + STRASSE + gr[1] * L + 0.05, fx = v.x + c * (gr[0] * L - 0.09), fz = v.z + s * (gr[0] * L - 0.09), b = gr[2] * L; figurGriff(f, _gl.set(fx + s * b, y, fz - c * b), _gr.set(fx - s * b, y, fz + c * b)); } } }
  for (let i = fnah.length; i < FSLOT.length; i++) figurAus(FSLOT[i]); }
function renderPeds() {
  let n = 0, na = 0, nl = 0; const S = 1.3; figuren();
  for (const q of G.peds) {
    if (q.inVeh || q.fz || n >= PMAX) continue; const down = q.state === 'down';
    pe.set(0, -q.h, down ? Math.PI / 2 : 0, 'YXZ'); pq.setFromEuler(pe); pb.compose(pv.set(q.x, (down ? 0.45 : 0.16) + (q.fy || 0) + boden(q.x, q.z), q.z), pq, ps1.set(S, S, S));
    const sw = down ? 0.5 : Math.sin(q.ph) * clamp(q.sp / 3, 0, 1) * 0.75;
    pm.makeTranslation(0, 1.1, 0).premultiply(pb); pedM.torso.setMatrixAt(n, pm); pedM.torso.setColorAt(n, pc.set(q.c0));
    pm.makeTranslation(0.02, 1.58, 0).premultiply(pb); pedM.head.setMatrixAt(n, pm); pedM.head.setColorAt(n, pc.set(q.c1)); n++;
    for (const s of [-1, 1]) { pm.makeRotationZ(s * sw).setPosition(0, 1.4, s * 0.345).premultiply(pb); pedM.arm.setMatrixAt(na, pm); pedM.arm.setColorAt(na++, pc.set(q.c0)); pm.makeRotationZ(-s * sw).setPosition(0, 0.79, s * 0.14).premultiply(pb); pedM.leg.setMatrixAt(nl, pm); pedM.leg.setColorAt(nl++, pc.set(q.c2)); }
  }
  pedM.torso.count = pedM.head.count = n; pedM.arm.count = na; pedM.leg.count = nl;
  for (const k in pedM) { pedM[k].instanceMatrix.needsUpdate = true; if (pedM[k].instanceColor) pedM[k].instanceColor.needsUpdate = true; }
  const p = G.player; ring.visible = p.onFoot && G.started; ring.position.set(p.x, 0.25 + boden(p.x, p.z), p.z); ring.scale.setScalar(1 + 0.12 * Math.sin(G.t * 5));
}
function pedSnap(q) { const n = nearestAny(q.x, q.z); q.na = n; q.nb = n; if (!q.side) q.side = Math.random() < 0.5 ? 1 : -1; }
/** Ziel eines Passanten: der nächste Knoten, seitlich auf den Gehweg versetzt */
function pedGoal(q) { const B = nodePos(q.nb); if (q.na === q.nb) return [B.x, B.z]; const A = nodePos(q.na), e = B.em.get(q.na), dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1, o = (e ? (e.auto ? e.w / 2 + 1.1 : Math.max(0.3, e.w / 2 - 1)) : 1) * q.side; return [B.x - dz / l * o, B.z + dx / l * o]; }
export function spawnPed(x, z, b, ci) { const r = Math.random(); const q = { x, z, h: 0, vx: 0, vz: 0, sp: 0, ph: Math.random() * 6, state: 'walk', t: 0, b, ci, dir: Math.random() < 0.5 ? 1 : -1, ws: 1.4 + Math.random() * 0.5, c0: pick(CLOTH, r), c1: pick(HEAD, Math.random()), c2: pick(LEG, Math.random()), wait: 0 }; G.peds.push(q); return q; }
export function knock(q, vx, vz, t = 7, hoch = 0) { if (q.isPlayer) return; if (hoch > 0) { q.vy = hoch; q.fy = Math.max(0.01, q.fy || 0); } q.state = 'down'; q.t = t; q.vx = vx; q.vz = vz; }
export function scare(x, z, r) { if (G.ev && G.ev.zeuge) G.ev.zeuge(x, z, r); for (const q of G.peds) if (!q.isPlayer && q.state !== 'down' && q.state !== 'hol' && !(q.state === 'wut' && r <= 16)) { const d = Math.hypot(q.x - x, q.z - z); if (d < r) { q.state = 'flee'; q.t = 3 + Math.random() * 2; q.h = Math.atan2(q.z - z, q.x - x) + (Math.random() - 0.5); } } }
/** Vorausschauend ausweichen: Menschen, abgestellte Wagen und lose Dinge im Weg werden seitlich umgangen, die Drehung bleibt weich */
function ausweichen(q, h, weit, dt) {
  const c = Math.cos(h), s = Math.sin(h); let st = 0; const pr = (ox, oz, r, ent) => { const dx = ox - q.x, dz = oz - q.z, vor = dx * c + dz * s; if (vor < -0.2 || vor > weit + r) return; const quer = -dx * s + dz * c, br = r + 0.55; if (quer > br || quer < -br) return; const k = (1 - Math.max(0, vor - r) / weit) * (1 - Math.abs(quer) / br * 0.6) * (ent ? 0.55 : 1); st += (Math.abs(quer) < 0.06 ? (q.seit || (q.seit = Math.random() < 0.7 ? 1 : -1)) : quer > 0 ? -1 : 1) * k; };
  for (const o of G.peds) { if (o === q || o.inVeh || o.innen || o.state === 'down' && o.fy > 0) continue; const dx = o.x - q.x, dz = o.z - q.z; if (dx > 4 || dx < -4 || dz > 4 || dz < -4) continue; pr(o.x, o.z, 0.4, Math.cos(o.h) * c + Math.sin(o.h) * s > 0.5 && o.sp > 0.5); }
  for (const v of G.vehicles) { const dx = v.x - q.x, dz = v.z - q.z; if (dx > 8 || dx < -8 || dz > 8 || dz < -8 || Math.hypot(v.vx, v.vz) > 3) continue; const cv = Math.cos(v.h), sv = Math.sin(v.h); for (const o of v.offs) pr(v.x + cv * o, v.z + sv * o, v.cr + 0.1); }
  Dinge.imWeg(q.x, q.z, 4, pr); const ziel = h + clamp(st, -1.15, 1.15); if (!isFinite(q.h)) return ziel; return q.h + angDiff(q.h, ziel) * Math.min(1, dt * 7);
}
function updatePeds(dt) {
  const P = G.player;
  for (let i = G.peds.length - 1; i >= 0; i--) {
    const q = G.peds[i]; if (q.isPlayer) continue;
    if (q.innen) { if (q.state === 'down') { q.t -= dt; if (q.t <= 0) q.state = 'walk'; } q.sp = 0; continue; }
    if (!q.mis && Math.hypot(q.x - P.x, q.z - P.z) > Math.max(150, G.viewR + 65)) { G.peds.splice(i, 1); continue; }
    if (q.state === 'down') { if (q.fy > 0) { q.vy -= 17 * dt; q.fy += q.vy * dt; if (q.fy <= 0) { q.fy = 0; if (q.vy < -5) { FX.dust(q.x, q.z, 2); q.vy = 0; } } } q.x += q.vx * dt; q.z += q.vz * dt; const k = Math.exp(-(q.fy > 0 ? 0.3 : 4) * dt); q.vx *= k; q.vz *= k; q.sp = 0; q.t -= dt; if (collideCircle(q.x, q.z, 0.4, out)) { q.x = out.x; q.z = out.z; } if (q.t <= 0) { if (q.wut) { q.state = 'wut'; q.t = 9; } else { q.state = 'flee'; q.t = 5; q.h = Math.random() * 6.28; } } continue; }
    if (q.stoss > 0) { q.stoss -= dt; q.x += q.vx * dt; q.z += q.vz * dt; const k = Math.exp(-6 * dt); q.vx *= k; q.vz *= k; q.sp = 0; if (collideCircle(q.x, q.z, 0.4, out)) { q.x = out.x; q.z = out.z; } continue; }
    let sp = q.ws;
    if (q.state === 'wut') {      // wehrt sich: läuft dir nach und schlägt zurück
      q.t -= dt; const dx = P.x - q.x, dz = P.z - q.z, d = Math.hypot(dx, dz); if (q.t <= 0 || P.inVeh || P.dead || d > 40 || Innen.b) { q.state = 'flee'; q.t = 4; q.wut = false; q.h = Math.atan2(-dz, -dx); sp = 5.2; } else { q.h = Math.atan2(dz, dx); sp = d > 1.1 ? 4.8 : 0; q.hauT = (q.hauT || 0) - dt; if (q.hauP > 0) { q.hauP -= dt; if (q.hauP <= 0 && d < 1.9) { hurtPlayer(q.hauK ? 10 : 7); Sfx.play('ped'); G.shake = Math.max(G.shake || 0, 0.2); if (P.stun <= 0) { P.stun = 0.22; P.kx = dx / (d || 1) * 3; P.kz = dz / (d || 1) * 3; } } } else if (d < 1.5 && q.hauT <= 0) { q.hauT = 0.75 + Math.random() * 0.5; q.hauK = Math.random() < 0.3; q.hauP = q.hauK ? 0.3 : 0.2; q.akt = q.hauK ? { c: 'kreuz', t: 0.22, t0: 0.22, r: 1.8 } : { c: 'schlag', t: 0.12, t0: 0.12, r: 1.8 }; } }
    } else if (q.state === 'hol') {      // dem wurde der Wagen geklaut: er rennt hinterher und holt ihn sich zurück, wenn er ihn erwischt
      const v = q.auto, dx = v.x - q.x, dz = v.z - q.z, d = Math.hypot(dx, dz); q.t -= dt; q.holT -= dt; q.h = Math.atan2(dz, dx); sp = q.holT > 0 ? 0 : 7.6;
      if (q.t <= 0 || d > 70 || v.wreck || !G.vehicles.includes(v) || (v.driver && v.driver !== 'player') || Innen.b) { q.mis = false; q.auto = null; q.state = 'flee'; q.t = 2; if (d > 30 && G.ev.ruf) G.ev.ruf(q, 'Wart nur, dich krie ich noch!'); }
      else if (q.holT <= 0 && Math.hypot(v.vx, v.vz) < 5.5 && (() => { const c = Math.cos(v.h), s_ = Math.sin(v.h), lx = clamp(-dx * c - dz * s_, -v.spec.L / 2, v.spec.L / 2); return Math.hypot(-dx - c * lx, -dz - s_ * lx) < v.spec.Wd / 2 + 1.2; })()) {
        if (v.driver === 'player') { const ch = Math.cos(v.h), sh = Math.sin(v.h), o = v.spec.Wd / 2 + 1.1; let x = v.x + sh * o, z = v.z - ch * o; if (blockedPoint(x, z)) { x = v.x - sh * o; z = v.z + ch * o; } P.inVeh = null; P.onFoot = true; P.x = x; P.z = z; P.vx = P.vz = 0; P.schnell = false; P.autoGas = false; P.stun = 0.9; P.kx = (x - v.x) * 2; P.kz = (z - v.z) * 2; G.ev.exit(v); G.shake = Math.max(G.shake || 0, 0.35); Sfx.play('ped'); G.ev.say('Der Besitzer hat dich aus dem Wagen gezerrt und fährt davon!', 3.5); }
        Sfx.play('door'); const n = nearestNode(v.x, v.z), nb = neighbors(n[0], n[1]); v.throttle = 0; v.steerIn = 0; if (nb.length) { v.driver = 'ai'; v.ai = trafficAI(n, nb[Math.floor(Math.random() * nb.length)], 0, 15); v.ai.flee = 12; } else v.driver = null; G.peds.splice(i, 1); continue; }
    } else if (q.state === 'flee') { q.t -= dt; sp = q.lahm ? 4.1 : 5.2; if (q.t <= 0) { q.state = 'walk'; pedSnap(q); } }
    else if (q.geh) { const dx = q.geh.x - q.x, dz = q.geh.z - q.z, d = Math.hypot(dx, dz); q.h = Math.atan2(dz, dx); sp = d > 0.5 ? 2.9 : 0; }      // Anhalter geht zum Wagen
    else if (q.wait > 0) { q.wait -= dt; sp = 0; }
    else {
      if (q.nb === undefined) pedSnap(q);
      const tp = pedGoal(q), dx = tp[0] - q.x, dz = tp[1] - q.z, d = Math.hypot(dx, dz);
      if (d < 0.9) { const nb = walkNb(q.nb).filter(n => n !== q.na), nx = nb.length ? nb[Math.floor(Math.random() * nb.length)] : q.na; q.na = q.nb; q.nb = nx; if (Math.random() < 0.08) q.side = -q.side; if (Math.random() < 0.06) q.wait = 1 + Math.random() * 4; }
      else q.h = ausweichen(q, Math.atan2(dz, dx), 2.8, dt);
    }
    if (q.state === 'flee') q.h = ausweichen(q, q.h, 3.4, dt);
    q.sp = sp; q.ph += sp * dt * 5.2; q.x += Math.cos(q.h) * sp * dt; q.z += Math.sin(q.h) * sp * dt;
    if (q.state === 'flee' && collideCircle(q.x, q.z, 0.4, out)) { q.x = out.x; q.z = out.z; q.h += 1.2 * dt * 8; }
    if (!q.innen) { const amAuto = ausAutos(q, 0.4); q.stauT = (q.stauT || 0) + dt; if (q.stauT > 3) q.stau = 0;      // steht ein Wagen im Weg: kurz warten, dann umdrehen und auf der anderen Seite weiter – nicht dagegen anlaufen
      if (amAuto && q.state === 'walk' && sp > 0) { q.stauT = 0; q.stau = (q.stau || 0) + 1; if (q.stau === 1) q.wait = 0.7 + Math.random() * 0.8; else { const t = q.na; q.na = q.nb; q.nb = t; q.side = -q.side; q.stau = 0; q.wait = 0.2; } }
      if (ausMenschen(q, 0.38, 0.5) && collideCircle(q.x, q.z, 0.4, out)) { q.x = out.x; q.z = out.z; } }
    q.x = clamp(q.x, -9, W.sx + 9); q.z = clamp(q.z, -9, W.sz + 9);
  }
  // Fahrzeuge gegen Passanten/Spieler
  for (const v of G.vehicles) {
    const sp = Math.hypot(v.vx, v.vz), ch = Math.cos(v.h), sh = Math.sin(v.h), hl = v.spec.L / 2 + 0.35, hw = v.spec.Wd / 2 + 0.35;
    for (const q of v.geist ? [] : G.peds) {
      if (q.inVeh || (q.state === 'down' && !q.isPlayer)) continue; const dx = q.x - v.x, dz = q.z - v.z; if (Math.abs(dx) > hl + 1 || Math.abs(dz) > hl + 1) continue; const lx = dx * ch + dz * sh, lz = -dx * sh + dz * ch; if (Math.abs(lx) > hl || Math.abs(lz) > hw) continue;
      const toward = (v.vx * dx + v.vz * dz) > 0;
      if (sp > 3.5 && toward) {
        if (q.isPlayer) { if (P.stun <= 0) { hurtPlayer(sp * 2.4); P.stun = 0.9; P.kx = v.vx * 0.8; P.kz = v.vz * 0.8; Sfx.play('ped'); } }
        else { knock(q, v.vx * 1.1 + (Math.random() - 0.5) * 3, v.vz * 1.1 + (Math.random() - 0.5) * 3, sp > 14 ? 12 : 6); if (Math.hypot(P.x - q.x, P.z - q.z) < 60) Sfx.play('ped'); if (v.driver === 'player') { addCrime(6); G.stats.hits++; scare(q.x, q.z, 18); } v.vx *= 0.97; v.vz *= 0.97; }
      } else { const s = lz >= 0 ? 1 : -1, push = hw - Math.abs(lz) + 0.02; q.x += -sh * s * push; q.z += ch * s * push; }
    }
    if (sp > 9 && v.driver) for (const q of G.peds) { if (q.isPlayer || q.state !== 'walk') continue; const dx = q.x - v.x, dz = q.z - v.z, f = dx * ch + dz * sh; if (f > 0 && f < 9 + sp * 0.4 && Math.abs(-dx * sh + dz * ch) < 2.2) { q.state = 'flee'; q.t = 1.6; q.h = v.h + ((-dx * sh + dz * ch) > 0 ? 1.3 : -1.3); } }
  }
}

/* ---------------- Spieler ---------------- */
export function hurtPlayer(d) { const p = G.player; if (p.dead || G.godT > 0) return; if (G.schild > 0) { G.schild = Math.max(0.01, G.schild - Math.min(3, d * 0.05)); const a = Math.random() * 6.28; FX.schildHit(p.x + Math.cos(a) * 3, p.z + Math.sin(a) * 3); return; } p.health -= d; G.hurtFlash = 1; if (!p.akt) p.akt = { c: 'treffer', t: 0, r: 1.2 }; if (p.health <= 0) { p.health = 0; p.dead = true; G.ev.wasted(); } }
export function initPlayer(x, z) { const p = G.player = { x, z, h: -Math.PI / 2, vx: 0, vz: 0, sp: 0, ph: 0, health: 100, onFoot: true, inVeh: null, isPlayer: true, state: 'walk', c0: 0xf2b01e, c1: 0x15110e, c2: 0x2b4a7a, ammo: 0, stun: 0, kx: 0, kz: 0, shootT: 0, dead: false }; G.peds.push(p); return p; }
export function placePlayer(x, z) { const p = G.player; if (p.inVeh) { p.inVeh.driver = null; p.inVeh = null; } p.onFoot = true; p.x = x; p.z = z; p.vx = p.vz = 0; p.health = 100; p.dead = false; p.stun = 0; }
export function enterVehicle(v) { const p = G.player; p.autoGas = false; p.schnell = false; p.inVeh = v; p.onFoot = false; v.driver = 'player'; v.ai = null; v.pristine = false; v.hb = false; Sfx.play('door'); G.ev.enter(v); }
function tryEnterExit() {
  const p = G.player;
  if (p.inVeh) {
    const v = p.inVeh; if (Math.hypot(v.vx, v.vz) > 7) { G.ev.say('Zu schnell zum Aussteigen!', 1.5); return; }
    const ch = Math.cos(v.h), sh = Math.sin(v.h), o = v.spec.Wd / 2 + 0.95; let x = v.x + sh * o, z = v.z - ch * o; if (blockedPoint(x, z)) { x = v.x - sh * o; z = v.z + ch * o; }
    v.driver = null; v.throttle = 0; v.steerIn = 0; p.inVeh = null; p.onFoot = true; p.x = x; p.z = z; p.vx = p.vz = 0; Sfx.play('door'); G.ev.exit(v); return;
  }
  if (Innen.b) { Innen.taste(p); return; }
  let best = null, bd = 1e9;
  for (const v of G.vehicles) { if (v.wreck || v.burn > 0) continue; const dx = p.x - v.x, dz = p.z - v.z, ch = Math.cos(v.h), sh = Math.sin(v.h), lx = clamp(dx * ch + dz * sh, -v.spec.L / 2, v.spec.L / 2), d = Math.hypot(dx - ch * lx, dz - sh * lx) - v.spec.Wd / 2; if (d < 2.3 && d < bd) { bd = d; best = v; } }
  if (!best) { Innen.taste(p); return; } const v = best;
  if (v.driver && Math.hypot(v.vx, v.vz) > 6) { G.ev.say('Der fährt zu schnell – stell dich ihm in den Weg.', 2); return; }
  if (v.driver === 'kunde') { v.driver = 'ai'; v.mission = false; }      // Kunde aus der Drive-in-Schlange: verhält sich ab hier wie jeder andere Fahrer
  if (v.driver === 'ai' || v.driver === 'cop') { const ch = Math.cos(v.h), sh = Math.sin(v.h), alt = v.wer && !G.peds.includes(v.wer) ? v.wer : null, q = alt || spawnPed(v.x - sh * 2.2, v.z + ch * 2.2, blockAt(v.x, v.z) || W.blocks[0], 0); if (alt) { alt.x = v.x - sh * 2.2; alt.z = v.z + ch * 2.2; alt.vx = alt.vz = 0; alt.nb = undefined; alt.geh = null; alt.wait = 0; alt.mis = false; G.peds.push(alt); } else if (v.fq && v.fq[0]) { const f = v.fq[0]; q.c0 = f.c0; q.c1 = f.c1; q.c2 = f.c2; if (f.stil) q.stil = f.stil; if (f.sv !== undefined) q.sv = f.sv; } v.wer = q;      // aus demselben Wagen steigt immer derselbe Mensch
    q.state = 'flee'; q.t = 6; q.h = v.h + Math.PI / 2; if (v.driver === 'ai' && !v.mission && Math.random() < 0.6) { q.state = 'hol'; q.t = 16; q.auto = v; q.mis = true; q.holT = 1.7; if (G.ev.ruf) G.ev.ruf(q, pick(['Halt! Dat isch mei Auto!', 'Ei, bischte noch ze redde? Raus do!', 'Dat isch mei Kischt, du Lumbes!'], Math.random())); } addCrime(v.driver === 'cop' ? 30 : 4); scare(v.x, v.z, 12); G.stats.jacked++; }
  enterVehicle(v);
}
/* ---------------- Waffen: Fäuste, Baseballschläger, Pistole, Schrotflinte, Maschinenpistole ---------------- */
export const WAFFEN = { faust: { name: 'Fäuste', cd: 0.42 }, schlaeger: { name: 'Baseballschläger', cd: 0.55 }, pistole: { name: 'Pistole', cd: 0.26, mun: 1 }, schrot: { name: 'Schrotflinte', cd: 0.85, mun: 1 }, mp: { name: 'Maschinenpistole', cd: 0.085, mun: 1 }, dynamit: { name: 'Dynamit', cd: 0.7, mun: 1 } };
const WF = ['faust', 'schlaeger', 'pistole', 'schrot', 'mp', 'dynamit'];
G.ars = G.ars || { wf: {}, mun: { pistole: 0, schrot: 0, mp: 0 }, akt: 'faust' };
export const waffeHat = k => k === 'faust' || (!!G.ars.wf[k] && (!WAFFEN[k].mun || G.ars.mun[k] > 0));
export function waffeGeben(k, mun = 0) { const A = G.ars; A.wf[k] = 1; if (WAFFEN[k].mun) A.mun[k] = Math.min(999, (A.mun[k] || 0) + mun); A.akt = k; if (G.ev && G.ev.hud) G.ev.hud(); }
export function waffeWechsel() { const A = G.ars; let i = WF.indexOf(A.akt); for (let n = 0; n < WF.length; n++) { i = (i + 1) % WF.length; if (waffeHat(WF[i])) break; } if (WF[i] !== A.akt) { A.akt = WF[i]; G.ev.say(WAFFEN[A.akt].name + (WAFFEN[A.akt].mun ? ' · ' + A.mun[A.akt] + ' Schuss' : ''), 1.4); } }
function strahl(h, reich, k) {
  const p = G.player, dx = Math.cos(h), dz = Math.sin(h); let ex = p.x + dx * reich, ez = p.z + dz * reich;
  outer: for (let d = 1; d < reich; d += 0.6) {
    const x = p.x + dx * d, z = p.z + dz * d; if (blockedPoint(x, z)) { ex = x; ez = z; FX.sparks(x, 1.4, z, 3); break; } if (Dinge.treffer(x, z, dx, dz, k === 'schrot' ? 9 : 6)) { ex = x; ez = z; break; }
    for (const v of G.vehicles) { const rx = x - v.x, rz = z - v.z, ch = Math.cos(v.h), sh = Math.sin(v.h); if (Math.abs(rx * ch + rz * sh) < v.spec.L / 2 && Math.abs(-rx * sh + rz * ch) < v.spec.Wd / 2) { ex = x; ez = z; hurt(v, k === 'pistole' ? 15 : 9, true); FX.sparks(x, 1.2, z, 5); if (v.ai && v.driver === 'ai') v.ai.flee = 10; if (v.driver === 'cop') addCrime(k === 'pistole' ? 8 : 4); break outer; } }
    for (const q of G.peds) if (!q.isPlayer && q.state !== 'down' && Math.hypot(q.x - x, q.z - z) < 0.6) { ex = x; ez = z; knock(q, dx * (k === 'schrot' ? 7 : 4), dz * (k === 'schrot' ? 7 : 4), 60); q.wut = false; addCrime(14); G.stats.hits++; break outer; }
  }
  FX.tracer(p.x + dx * 0.6, p.z + dz * 0.6, ex, ez);
}
/** Ein Passant steckt einen Schlag ein: Er taumelt, statt sofort umzufallen. Mutige schlagen zurück, die anderen laufen weg.
 *  Erst wenn seine Kraft aufgebraucht ist, geht er zu Boden. Auftragsfiguren fallen wie bisher sofort. */
function getroffen(q, dx, dz, bat, tritt) {
  if (q.mis) { knock(q, dx * (bat ? 6.5 : 3.6), dz * (bat ? 6.5 : 3.6), bat ? 14 : 4.5); q.wut = false; return; }
  if (q.lp === undefined) { q.mut = Math.random() < 0.6; q.lp = q.mut ? 4 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 2); }
  q.lp -= bat ? 3 : tritt ? 1.5 : 1;
  if (q.lp <= 0) { knock(q, dx * (bat ? 6.5 : 4), dz * (bat ? 6.5 : 4), bat ? 14 : 7); q.wut = false; q.am = (q.am || 0) + 1; q.lp = undefined; q.mutAus = true; return; }
  q.stoss = tritt ? 0.45 : 0.3; q.vx = dx * (tritt ? 5 : 2.6); q.vz = dz * (tritt ? 5 : 2.6); q.akt = { c: Math.random() < 0.5 ? 'kopf' : 'treffer', t: 0, r: 1.1 }; q.h = Math.atan2(-dz, -dx);
  if (q.mut && !q.mutAus) { q.state = 'wut'; q.t = 16; q.wut = true; q.hauT = 0.35 + Math.random() * 0.4; q.hauP = 0; } else { q.state = 'flee'; q.t = 6; q.h = Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.6; }
}
function nahkampf(bat) {
  const p = G.player, r = bat ? 2.4 : 1.7, dx = Math.cos(p.h), dz = Math.sin(p.h); let hit = false;
  for (const q of G.peds) { if (q.isPlayer || q.state === 'down' || q.innen) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > r || Math.abs(angDiff(p.h, Math.atan2(q.z - p.z, q.x - p.x))) > 1.05) continue; getroffen(q, dx, dz, bat, !!(p.akt && p.akt.c === 'tritt')); addCrime(bat ? 6 : 3); G.stats.hits++; hit = true; }
  const x = p.x + dx * 1.3, z = p.z + dz * 1.3; for (const v of G.vehicles) { const rx = x - v.x, rz = z - v.z, ch = Math.cos(v.h), sh = Math.sin(v.h); if (Math.abs(rx * ch + rz * sh) < v.spec.L / 2 + 0.3 && Math.abs(-rx * sh + rz * ch) < v.spec.Wd / 2 + 0.3) { hurt(v, bat ? 10 : 2, true); FX.sparks(x, 1.1, z, bat ? 5 : 2); if (v.ai && v.driver === 'ai') v.ai.flee = 8; if (v.driver === 'cop') addCrime(8); else addCrime(bat ? 2 : 0.5); hit = true; break; } }
  if (Dinge.treffer(p.x + dx * 1.1, p.z + dz * 1.1, dx, dz, bat ? 9 : 6, 0.45)) hit = true;
  if (bat) FX.tracer(p.x - dz * 0.9 + dx * 0.9, p.z + dx * 0.9 + dz * 0.9, p.x + dz * 0.9 + dx * 1.5, p.z - dx * 0.9 + dz * 1.5);
  p.vx += dx * 2; p.vz += dz * 2; if (hit) { Sfx.play(bat ? 'crash' : 'ped'); scare(p.x, p.z, bat ? 16 : 8); FX.dust(x, z, 1); G.shake = Math.max(G.shake || 0, bat ? 0.5 : 0.25); }
}
function shoot() {
  const p = G.player, A = G.ars; let k = A.akt; const w = WAFFEN[k];
  if (w.mun && A.mun[k] <= 0) { A.akt = A.wf.schlaeger ? 'schlaeger' : 'faust'; p.shootT = 0.4; G.ev.say(w.name + ' ist leer.', 1.6); G.ev.hud(); return; }
  p.shootT = w.cd; if (!w.mun) { p.hauN = ((p.hauN || 0) + 1) % 3; const c = k === 'schlaeger' ? 'kreuz' : ['schlag', 'kreuz', 'tritt'][p.hauN]; p.akt = c === 'tritt' ? { c, t: 0.12, t0: 0.12, r: 1.5 } : { c, t: c === 'kreuz' ? 0.22 : 0.12, t0: c === 'kreuz' ? 0.22 : 0.12, r: 1.9 }; nahkampf(k === 'schlaeger'); return; }
  if (k === 'dynamit') { A.mun[k]--; p.akt = { c: 'kreuz', t: 0.2, t0: 0.2, r: 1.6, nurOben: true }; Dinge.wurf(p, p.h); if (!G.dynT) { G.dynT = 1; G.ev.say('Lunte brennt – zwei Sekunden! Abstand halten.', 2.5); } G.ev.hud(); return; }
  p.akt = { c: 'schuss', t: 0.02, t0: 0.02, r: 1.6, nurOben: true };
  A.mun[k]--; const reich = k === 'schrot' ? 24 : 45;
  let h = p.h, bestA = 0.5; for (const v of G.vehicles) if (v.driver === 'cop' || v.target) { const a = angDiff(p.h, Math.atan2(v.z - p.z, v.x - p.x)); if (Math.abs(a) < bestA && Math.hypot(v.x - p.x, v.z - p.z) < 40) { bestA = Math.abs(a); h = p.h + a; } }
  if (bestA === 0.5) { let bq = 0.35; for (const q of G.peds) { if (q.isPlayer || q.state === 'down' || q.innen) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > reich * 0.7) continue; const a = angDiff(p.h, Math.atan2(q.z - p.z, q.x - p.x)); if (Math.abs(a) < bq) { bq = Math.abs(a); h = p.h + a; } } }
  if (k === 'schrot') for (let i = 0; i < 6; i++) strahl(h + (i - 2.5) * 0.07 + (Math.random() - 0.5) * 0.04, reich, k); else strahl(h + (k === 'mp' ? (Math.random() - 0.5) * 0.09 : 0), reich, k);
  Sfx.play(k === 'schrot' ? 'boom' : 'shot'); addCrime(k === 'mp' ? 1.2 : 3); scare(p.x, p.z, 32); if (k === 'schrot') G.shake = Math.max(G.shake || 0, 0.5); G.ev.hud();
}
/** Schnellfahrt: auf Knopfdruck folgt der Wagen der blauen Navi-Linie von selbst mit hohem Tempo, bis kurz vor das Ziel.
 *  Verkehr und Passanten werden dabei umfahren. Bremsen oder Lenken beendet sie. */
function schnellfahrt(p, v, dt) {
  const f = G.fuP, will = In.press.tempo; if (will) In.press.tempo = false;
  const grund = () => !f || !f.pfad || f.pfad.length < 2 ? 'Schnellfahrt braucht ein Ziel: Auftrag annehmen oder im NAVI eines eingeben.' : f.ges < 150 ? 'Das Ziel ist gleich da.' : G.wanted > 0 ? 'Solange die Polizei dich sucht, geht keine Schnellfahrt.' : G.zeitLaeuft || G.keinSchnell ? 'Bei diesem Auftrag musst du selbst fahren.' : v.wreck || v.spec.still ? 'Mit diesem Fahrzeug geht das nicht.' : f.ab > 25 ? 'Fahr erst auf die Straße mit der blauen Linie.' : '';
  if (will) { if (p.schnell) p.schnell = false; else { const g = grund(); if (g) G.ev.say(g, 3); else { p.schnell = true; G.ev.say('Schnellfahrt – Bremsen oder Lenken beendet sie.', 2.5); } } }
  if (p.schnell && (grund() || In.held.brems || In.held.links || In.held.rechts || (In.ky || 0) < -0.5 || In.jOn || Math.abs(In.kx || 0) > 0.5)) { p.schnell = false; if (f && f.ges < 150) G.ev.say('Gleich da – das letzte Stück fährst du selbst.', 2.5); }
  if (!p.schnell) { p.ausw = 0; if (v.geist) { v.geist = false; const sp = Math.hypot(v.vx, v.vz); if (sp > 16) { v.vx *= 16 / sp; v.vz *= 16 / sp; } p.autoGas = true; } return false; }
  // nächstgelegene Stelle auf der Route suchen und 16 Einheiten voraus zielen
  const P = f.pfad; let bi = 0, bt = 0, bd = 1e18; for (let i = 0; i < Math.min(P.length - 1, 8); i++) { const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, l2 = dx * dx + dz * dz || 1, t = clamp(((v.x - ax) * dx + (v.z - az) * dz) / l2, 0, 1), d = (v.x - ax - dx * t) ** 2 + (v.z - az - dz * t) ** 2; if (d < bd) { bd = d; bi = i; bt = t; } }
  let rest = 16, i = bi, t = bt, zx = P[P.length - 1][0], zz = P[P.length - 1][1]; for (; i < P.length - 1; i++, t = 0) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), frei = l * (1 - t); if (rest <= frei) { const u = t + rest / (l || 1); zx = P[i][0] + dx * u; zz = P[i][1] + dz * u; break; } rest -= frei; }
  // Überholen: was voraus im Weg ist, wird umfahren – der Wagen zieht rechtzeitig zur freien Seite hinüber und nimmt dabei etwas Tempo heraus
  let eng = false; { const ch = Math.cos(v.h), sh = Math.sin(v.h); let bv = 1e9, ziel = 0;
    const pruef = (ox, oz, breit, weit) => { const rx = ox - v.x, rz = oz - v.z, vor = rx * ch + rz * sh; if (vor < 1 || vor > weit || vor > bv) return; const lat = -rx * sh + rz * ch, frei = v.spec.Wd / 2 + breit + 1.0; if (Math.abs(lat) >= frei) return; let ps = lat > 0 ? -1 : 1; if (blockedPoint(ox - sh * ps * (frei + 1), oz + ch * ps * (frei + 1)) && !blockedPoint(ox + sh * ps * (frei + 1), oz - ch * ps * (frei + 1))) ps = -ps; bv = vor; ziel = lat + ps * frei; };
    for (const o of G.vehicles) if (o !== v) pruef(o.x, o.z, o.spec.Wd / 2 + (Math.abs(Math.sin(o.h - v.h)) > 0.5 ? o.spec.L / 2 : 0), 95);
    for (const q of G.peds) if (!q.isPlayer && !q.inVeh && !q.innen) pruef(q.x, q.z, 0.4, 70);
    eng = bv < 60; const soll_ = bv < 1e8 ? clamp((p.ausw || 0) + ziel, -9, 9) : 0, r = dt * (bv < 1e8 ? 20 : 7); p.ausw = (p.ausw || 0) + clamp(soll_ - (p.ausw || 0), -r, r); zx += -sh * p.ausw; zz += ch * p.ausw; }
  const soll = Math.atan2(zz - v.z, zx - v.x), da = angDiff(v.h, soll); v.h += da * Math.min(1, dt * 9); const S = Math.abs(da) > 0.45 ? 55 : eng ? 85 : 130;
  v.vx = Math.cos(v.h) * S; v.vz = Math.sin(v.h) * S; v.av = 0; v.steerIn = 0; v.throttle = 0; v.brake = 0; v.hb = false; v.geist = true; v.festT = 0; return true;
}
function updatePlayer(dt) {
  const p = G.player; if (!G.started) return; if (p.dead) { if (p.inVeh) { const w = p.inVeh; w.throttle = 0; w.brake = 1; w.steerIn = 0; w.horn = false; p.x = w.x; p.z = w.z; p.vx = w.vx; p.vz = w.vz; } else p.vx = p.vz = p.sp = 0; return; }
  if (In.press.enter) { In.press.enter = false; tryEnterExit(); }
  const v = p.inVeh;
  if (v) {
    if (schnellfahrt(p, v, dt)) { /* Schnellfahrt: der Wagen folgt der Navi-Route von selbst */ } else
    if (G.isTouch && G.strg !== 'einfach') {      // Lenkschieber links, Gas und Bremse rechts
      const vf = v.vf || 0, sp = Math.abs(vf), emp = 1 / (1 + sp / 26);
      if (G.strg === 'dreh' || G.strg === 'tasten') {      // Links/Rechts-Tasten: Links/Rechts, Gas von selbst
        const soll = (In.held.rechts ? 1 : 0) - (In.held.links ? 1 : 0); v.lk = (v.lk || 0) + (soll - (v.lk || 0)) * Math.min(1, G.dt * (soll ? 5 : 9) || 0.1); v.steerIn = v.lk * (0.55 + 0.45 * emp);
        if (In.held.gas || In.held.links || In.held.rechts) p.autoGas = true; if (In.held.brems && sp < 1.5 && !In.held.gas) p.autoGas = false;
        const ziel = v.spec.max * 0.8 * (1 - 0.45 * Math.abs(v.lk)); v.throttle = In.held.brems ? -1 : In.held.gas ? 1 : 0;      // kein Gas von selbst mehr: Finger vom Gas heißt langsamer werden
      } else { const roh = Math.abs(In.jx) < 0.1 ? 0 : (In.jx - Math.sign(In.jx) * 0.1) / 0.9; v.steerIn = clamp(roh * Math.abs(roh) * 0.45 + roh * 0.55, -1, 1) * emp * (vf < -0.5 ? -1 : 1) * (vf < -0.5 ? 1 / emp : 1); v.throttle = In.held.gas ? 1 : In.held.brems ? -1 : 0; }
      // festgefahren? Nach kurzer Zeit setzt das Spiel den Wagen zurück auf die nächste Straße
      if (Math.abs(v.throttle) > 0.5 && sp < 1.5) { v.festT = (v.festT || 0) + (G.dt || 0.016); if (v.festX === undefined || Math.hypot(v.x - v.festX, v.z - v.festZ) > 4) { v.festX = v.x; v.festZ = v.z; v.festT = 0; } } else { v.festT = 0; v.festX = undefined; }
      if (v.festT > 2.2) { v.festT = 0; v.festX = undefined; const n = nearestNode(v.x, v.z), nb = neighbors(n[0], n[1]), x = nodeX(n), z = nodeZ(n); if (Math.hypot(x - v.x, z - v.z) < 90) { v.x = x; v.z = z; v.vx = v.vz = 0; v.av = 0; if (nb.length) v.h = Math.atan2(nodeZ(nb[0]) - z, nodeX(nb[0]) - x); p.autoGas = false; G.ev.say('Festgefahren – zurück auf die Straße gesetzt.', 2.5); } }
    } else if (In.jOn) {
      const m = Math.hypot(In.jx, In.jy);
      if (m > 0.22) { const d = angDiff(v.h, Math.atan2(-In.jy, In.jx)), vf = v.vf || 0, tempo = G.isTouch ? clamp(1.15 - Math.abs(d) * 0.55, 0.3, 1) : 1; if (Math.abs(d) > 2.25 && vf < 5) { v.throttle = -1; v.steerIn = Math.abs(d) > 2.75 ? 0 : -Math.sign(d); } else { v.steerIn = clamp(d * (G.isTouch ? 1.6 : 2.3), -1, 1) * (vf < -0.5 ? -1 : 1); v.throttle = Math.abs(d) > 0.9 && vf > v.spec.max * 0.45 * tempo ? 0 : (G.isTouch ? 1 : m) * (Math.abs(d) > 1.3 && vf > 8 ? 0.35 : 1); } }
      else { v.throttle = 0; v.steerIn = 0; }
    } else { v.throttle = In.ky; v.steerIn = In.kx; }
    v.brake = 0; v.hb = In.kHb || (G.isTouch && G.strg !== 'einfach' ? !!(In.held.gas && In.held.brems) : In.hb); v.horn = In.kHorn || In.horn;
    if (v.horn && !v.hornOn) scare(v.x + Math.cos(v.h) * 8, v.z + Math.sin(v.h) * 8, 11); v.hornOn = v.horn;
    p.x = v.x; p.z = v.z; p.vx = v.vx; p.vz = v.vz; p.h = v.h;
    G.k3yaw = v.h;
  } else {
    let mx = In.jOn ? In.jx : In.kx, mz = In.jOn ? -In.jy : -In.ky; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    let blick = null;      // Ansicht von hinten: links/rechts dreht die Blickrichtung, vor/zurück läuft in Blickrichtung
    if (G.k3 && (!Innen.b || Innen.drei)) { const dreh = (In.jOn ? In.jx : In.kx) || 0, vor = (In.jOn ? In.jy : In.ky) || 0; if (!isFinite(G.k3yaw)) G.k3yaw = isFinite(p.h) ? p.h : 0; const zu = dreh * 2.5 * dt; if (isFinite(zu)) G.k3yaw += zu; const g = Math.abs(vor) < 0.12 ? 0 : vor * (vor < 0 ? 0.55 : 1); mx = Math.cos(G.k3yaw) * g; mz = Math.sin(G.k3yaw) * g; blick = G.k3yaw; }
    const heim = Innen.b ? Innen.geh(p, Math.hypot(In.jOn ? In.jx : In.kx, In.jOn ? In.jy : In.ky) > 0.2, dt) : null; if (heim !== null) { if (!isFinite(G.k3yaw)) G.k3yaw = p.h || 0; const d = angDiff(blick !== null ? G.k3yaw : heim, heim), g = Math.max(0, Math.cos(d)) ** 2; if (blick !== null) { G.k3yaw += clamp(d, -4.2 * dt, 4.2 * dt); blick = G.k3yaw; } mx = Math.cos(heim) * g; mz = Math.sin(heim) * g; }
    if (p.stun > 0) { p.stun -= dt; p.x += p.kx * dt; p.z += p.kz * dt; p.kx *= 0.9; p.kz *= 0.9; mx = mz = 0; }
    const sp = 8.7; p.vx = mx * sp; p.vz = mz * sp; p.sp = Math.hypot(p.vx, p.vz);
    { const bh = boden(p.x, p.z), fall = p.bh0 === undefined ? 0 : (bh - p.bh0) / Math.max(dt, 1e-3); p.bh0 = bh; if (p.sp > 7 && fall < -p.sp * 0.8 && !Innen.b && !(p.stun > 0)) p.stolp = (p.stolp || 0) + dt; else p.stolp = Math.max(0, (p.stolp || 0) - dt);      // im vollen Lauf den Steilhang hinunter: irgendwann stolpert man
      if (p.stolp > 1.2) { p.stolp = 0; p.stun = 1.3; p.kx = mx * 5; p.kz = mz * 5; hurtPlayer(5); Sfx.play('ped'); G.shake = Math.max(G.shake || 0, 0.3); G.ev.say('Gestolpert! Die Felswand runter geht es nicht im vollen Lauf.', 3); } } if (blick !== null) p.h = blick; else if (p.sp > 0.3) p.h = Math.atan2(mz, mx); p.ph += p.sp * dt * 2.5; p.state = p.stun > 0.3 ? 'down' : 'walk';
    p.x += p.vx * dt; p.z += p.vz * dt; if (Innen.b) { if (heim === null || !(Innen.festT() > 0.7)) ausMenschen(p, 0.42, 0); Innen.schritt(p); } else { const m1 = ausMenschen(p, 0.42, 0.25), m2 = ausAutos(p, 0.45); if (collideCircle(p.x, p.z, 0.45, out)) { p.x = out.x; p.z = out.z; if (m1 || m2) { ausAutos(p, 0.45); } } if (p.stun <= 0) Innen.tuer(p, dt); } p.x = clamp(p.x, -9.5, W.sx + 9.5); p.z = clamp(p.z, -9.5, W.sz + 9.5);
    if (In.press.waffe && !G.beimHaendler) { In.press.waffe = false; waffeWechsel(); G.ev.hud(); }
    p.shootT -= dt; if (!Innen.b && !G.keinSchuss && !G.aktLabel && (In.press.act || ((In.kAct || In.act) && p.shootT <= 0)) && p.shootT <= 0) shoot();
    if (p.health < 100 && G.wanted === 0) p.health = Math.min(100, p.health + dt * 1.5);
  }
}

/* ---------------- Bevölkerung: Verkehr, parkende Autos, Passanten ---------------- */
const slotState = new Map(); let popT = 0, parkT = 0, pedT = 0;
function typeFor(z, av) { let t = pick(Math.random() < 0.2 ? TR_N : Math.random() < 0.3 ? TR_S : TR_M, Math.random()); if ((t === 'bus' || t === 'khavar') && !av) t = 'saba'; if (t === 'polis' && Math.random() < 0.5) t = 'soren'; return t; }
function freeSpot(x, z, r) { for (const v of G.vehicles) if (Math.abs(v.x - x) < r && Math.abs(v.z - z) < r) return false; return true; }
function spawnTraffic(force) {
  const p = G.player, a = Math.random() * 6.283, d = force ? 25 + Math.random() * 110 : G.viewR + 12 + Math.random() * 50, n = nearestNode(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d), nb = neighbors(n[0], n[1]); if (!nb.length) return;
  const m = nb[Math.floor(Math.random() * nb.length)], av = isAv(n, m), lane = av ? (Math.random() < 0.5 ? 0 : 1) : 0, L = laneLine(n, m, lane), t = 4 + Math.random() * (L.len - 8), x = L.x0 + L.dx * t, z = L.z0 + L.dz * t, pd = Math.hypot(x - p.x, z - p.z);
  if ((!force && pd < G.viewR + 8) || pd > 185 || pd < 18 || !freeSpot(x, z, 9)) return;
  const type = typeFor(z, L.av), v = spawnVehicle(type, x, z, Math.atan2(L.dz, L.dx), { driver: 'ai', ai: trafficAI(n, m, lane) }); v.vx = L.dx * 8; v.vz = L.dz * 8;
}
/* Abgestellte Wagen stehen nicht mehr am Fahrbahnrand, sondern quer auf einer gepflasterten Einfahrt vor einem Haus – dort kann man sie holen, und die Straße bleibt frei */
let einfMat = null, einfGeo = null; const einfahrten = new Map();
function einfahrt(key, x, z, h, lang) { if (einfahrten.has(key)) return einfahrten.get(key) !== 0; if (!G.scene) return true; einfMat = einfMat || new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); einfGeo = einfGeo || new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  if (!Hoehe.an) { const m = new THREE.Mesh(einfGeo, einfMat); m.scale.set(lang, 1, 3.3); m.position.set(x, 0.05, z); m.rotation.y = -h; m.receiveShadow = true; G.scene.add(m); einfahrten.set(key, m); return true; }
  // am Hang: eine fast ebene Platte (höchstens 10 % Gefälle), die überall über dem Gelände liegt, mit Stützmauer an den Seiten – der Wagen steht darauf statt schräg im Hang
  const c = Math.cos(h), s = Math.sin(h), hl = lang / 2, hw = 1.75, t0 = hy(x - c * hl, z - s * hl), t1 = hy(x + c * hl, z + s * hl), sl = clamp((t1 - t0) / lang, -0.1, 0.1); let hm = -1e9, tief = 1e9;
  for (let i = 0; i <= 6; i++) for (const w of [-hw, 0, hw]) { const u = -hl + lang * i / 6, t = hy(x + c * u - s * w, z + s * u + c * w); hm = Math.max(hm, t - sl * u); tief = Math.min(tief, t); } hm += 0.07;
  if (hm - sl * hl - t0 > 0.25 || Math.max(hm + sl * hl, hm - sl * hl) - tief > 0.9) { einfahrten.set(key, 0); return false; }      // Stufe zur Straße oder Mauer zu hoch: hier parkt niemand
  const P = (u, w, y) => [x + c * u - s * w, y, z + s * u + c * w], o = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([u, w]) => P(u, w, hm + sl * u)), un = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([u, w]) => P(u, w, tief - 0.4)), v = [], f = (a, b, d) => v.push(...a, ...b, ...d);
  f(o[0], o[2], o[1]); f(o[0], o[3], o[2]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f(o[i], o[j], un[j]); f(o[i], un[j], un[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, einfMat); m.material.side = THREE.DoubleSide; m.receiveShadow = true; G.scene.add(m); padNeu({ x, z, c, s, hl, hw, hm, sl }); einfahrten.set(key, m); return true; }
function updateParked(force) {
  const p = G.player;
  const weit = Math.max(125, G.viewR + 45);
  for (const e of edgesNear(p.x, p.z, weit)) {
    if (!e.auto || e.ow || e.st || e.w < 8 || e.w >= 17 || e.len < 22) continue; const A = nodePos(e.a), n = Math.max(1, Math.floor((e.len - 8) / 9));
    for (let k = 0; k < n; k++) for (const sd of [1, -1]) {
      const key = e.a + '_' + e.b + '_' + k + sd; if (slotState.has(key) || hash(e.a * 37 + e.b, k, sd + 5) > G.q.park * 5) continue;
      const hsh = hash(e.a, e.b * 13 + k, sd + 2); let t = pick(hsh < 0.3 ? TR_N : TR_M, hsh); if (t === 'bus' || t === 'khavar' || t === 'polis' || (t === 'taxi' && hsh > 0.5)) t = 'saba'; { const h2 = hash(e.a * 3 + 1, e.b + k * 7, sd + 9); if (h2 < 0.2) t = pick(ZWEI, h2 / 0.2); }
      const L = SPECS[t].L, nx = -e.dz * sd, nz = e.dx * sd, u = Math.min(e.len - 5, 6 + k * 9), rand = e.w / 2 + 2.7, po = rand + L / 2 + 0.5, bx = A.x + e.dx * u, bz = A.z + e.dz * u, x = bx + nx * po, z = bz + nz * po, d = Math.hypot(x - p.x, z - p.z);
      if (d > weit || (!force && d < G.viewR + 6) || !freeSpot(x, z, 4)) continue;
      let frei = true; for (let a = rand - 0.6; a <= po + L / 2 + 0.8 && frei; a += 1.1) for (const q of [-1.3, 0, 1.3]) if (blockedPoint(bx + nx * a + e.dx * q, bz + nz * a + e.dz * q)) { frei = false; break; }
      if (!frei || W.aufFahrbahn(x, z, L / 2 + 1.5)) { slotState.set(key, 0); continue; }
      let haus = false; for (let a = po + L / 2 + 1.5; a <= po + L / 2 + 26 && !haus; a += 2) for (const q of [0, -5, 5]) if (blockedPoint(bx + nx * a + e.dx * q, bz + nz * a + e.dz * q)) { haus = true; break; }
      if (!haus) { slotState.set(key, 0); continue; }      // nur wo wirklich ein Haus dahinter steht
      const h = Math.atan2(nz, nx) + (hsh > 0.45 ? Math.PI : 0); if (!einfahrt(key, bx + nx * (rand + (L + 1.6) / 2 - 0.5), bz + nz * (rand + (L + 1.6) / 2 - 0.5), Math.atan2(nz, nx), L + 1.6)) { slotState.set(key, 0); continue; }
      const v = spawnVehicle(t, x, z, h + (hsh - 0.5) * 0.05, { col: pick(SPECS[t].cols, hash(k, e.a, e.b)) }); v.slot = key; slotState.set(key, 1);
    }
  }
}
function spawnPeds(force) {
  const p = G.player, weit = Math.max(130, G.viewR + 45), L = edgesNear(p.x, p.z, weit - 15); if (!L.length) return; const e = L[Math.floor(Math.random() * L.length)]; if (e.art === 'steps' || e.st === 2 || (e.auto && e.w >= 14 && Math.random() < 0.6)) return;
  const A = nodePos(e.a), t = Math.random(), side = Math.random() < 0.5 ? 1 : -1, o = (e.auto ? e.w / 2 + 1.1 : Math.max(0.3, e.w / 2 - 1)) * side, x = A.x + e.dx * e.len * t - e.dz * o, z = A.z + e.dz * e.len * t + e.dx * o, d = Math.hypot(x - p.x, z - p.z);
  if (d > weit || (!force && d < G.viewR + 4) || d < 6 || blockedPoint(x, z)) return; const q = spawnPed(x, z); q.side = side; q.na = e.a; q.nb = e.b; if (Math.random() < 0.5) { q.na = e.b; q.nb = e.a; q.side = -side; }
}
export function populate() { for (let i = 0; i < 80; i++) { if (G.vehicles.filter(v => v.driver === 'ai').length < G.q.traffic * (G.dichte || 1)) spawnTraffic(true); if (G.peds.length < G.q.peds * (G.dichte || 1)) spawnPeds(true); } updateParked(true); }
function updatePopulation(dt) {
  const p = G.player; popT -= dt; parkT -= dt; pedT -= dt;
  if (popT <= 0) { popT = 0.25; let n = 0; for (const v of G.vehicles) if (v.driver === 'ai') n++; if (n < G.q.traffic * (G.dichte || 1)) spawnTraffic(false); }
  if (parkT <= 0) { parkT = 1.2; updateParked(false); }
  if (pedT <= 0) { pedT = 0.2; if (G.peds.length < G.q.peds * (G.dichte || 1)) spawnPeds(false); }
  for (let i = G.vehicles.length - 1; i >= 0; i--) {
    const v = G.vehicles[i]; if (v.driver === 'player' || v.mission) continue; const d = Math.hypot(v.x - p.x, v.z - p.z);
    const lim = v === G.lastCar ? 320 : v.driver === 'cop' ? 240 : v.wreck ? 150 : 200; if (d > lim || (v.ai && (v.ai.stuckN > 3 || v.ai.staus > 3) && d > G.viewR + 10) || (v.driver === 'ai' && v.ai && v.ai.wait > 20 && d > 30 && v !== G.lastCar)) removeVehicle(v);
  }
}

/* ---------------- Polizei ---------------- */
/* ---------------- Polizeihubschrauber: ab vier Sternen in der Luft, ab fünf schießt er ---------------- */
let sperrT = 0;
const _up = new THREE.Vector3(0, 1, 0), _v3 = new THREE.Vector3();
function heliBau() {
  const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3, ...o }), box = (w, h, d, m, x, y, z, par = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; par.add(b); return b; };
  const blau = M(0x1f4f9c), weiss = M(0xeef1f3), dunkel = M(0x1a1c20);
  box(5.2, 1.9, 2.1, blau, 0, 0, 0); box(1.7, 1.3, 1.9, M(0x0d1620, { roughness: 0.15 }), 2.3, 0.15, 0); box(3.0, 0.5, 2.14, weiss, -0.3, -0.3, 0); box(4.6, 0.5, 0.5, blau, -4.7, 0.35, 0); box(0.9, 1.5, 0.16, weiss, -6.8, 0.9, 0); box(1.3, 0.14, 1.6, blau, -6.6, 0.4, 0);
  for (const z of [-1.25, 1.25]) { box(4.6, 0.12, 0.14, dunkel, 0.2, -1.5, z); for (const x of [-1.2, 1.5]) box(0.1, 0.6, 0.1, dunkel, x, -1.2, z); } box(0.5, 0.5, 0.5, dunkel, 0.2, 1.15, 0);
  const rotor = new THREE.Group(); rotor.position.y = 1.5; g.add(rotor); for (const r of [0, Math.PI / 2]) { const b = box(11.5, 0.06, 0.42, dunkel, 0, 0, 0, rotor); b.rotation.y = r; b.castShadow = false; }
  const scheibe = new THREE.Mesh(new THREE.CircleGeometry(5.8, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9aa4ad, transparent: true, opacity: 0.16, depthWrite: false })); scheibe.position.y = 1.52; g.add(scheibe);
  const heck = box(0.08, 1.7, 0.2, dunkel, -6.85, 0.9, 0.2);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3070ff, toneMapped: false })); bl.position.set(-1.2, -1.05, 0); g.add(bl);
  const kegel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 9.5, 1, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xdfeaff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const fleck = new THREE.Mesh(new THREE.CircleGeometry(9.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xeaf2ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); fleck.renderOrder = 3;
  G.scene.add(g, kegel, fleck); return { g, rotor, heck, bl, kegel, fleck, x: 0, z: 0, vx: 0, vz: 0, h: 0, y: 44, lx: 0, lz: 0, t: 0, schuss: 1, ton: 0, sieht: false, weg: false };
}
function heliUpdate(dt) {
  const p = G.player; let H = G.heli;
  if (G.wanted >= 4 && !H) { H = G.heli = heliBau(); const a = Math.random() * 6.28; H.x = p.x + Math.cos(a) * 190; H.z = p.z + Math.sin(a) * 190; H.lx = H.x; H.lz = H.z; }
  if (!H) return; H.weg = G.wanted < 4; H.t += dt;
  const zx = H.weg ? H.x + Math.cos(H.h) * 80 : p.x + p.vx * 0.9 + Math.cos(H.t * 0.55) * 7, zz = H.weg ? H.z + Math.sin(H.h) * 80 : p.z + p.vz * 0.9 + Math.sin(H.t * 0.55) * 7, dx = zx - H.x, dz = zz - H.z, d = Math.hypot(dx, dz) || 1, vmax = 38, soll = Math.min(vmax, d * 1.4);
  H.vx += (dx / d * soll - H.vx) * Math.min(1, dt * 1.6); H.vz += (dz / d * soll - H.vz) * Math.min(1, dt * 1.6); H.x += H.vx * dt; H.z += H.vz * dt;
  const sp = Math.hypot(H.vx, H.vz); if (sp > 1.5) H.h += angDiff(H.h, Math.atan2(H.vz, H.vx)) * Math.min(1, dt * 2.5); else if (!H.weg) H.h += angDiff(H.h, Math.atan2(p.z - H.z, p.x - H.x)) * Math.min(1, dt * 2);
  H.lx += (p.x - H.lx) * Math.min(1, dt * 2.4); H.lz += (p.z - H.lz) * Math.min(1, dt * 2.4); const pd = Math.hypot(p.x - H.x, p.z - H.z), ld = Math.hypot(p.x - H.lx, p.z - H.lz);
  H.sieht = !H.weg && pd < 60 && ld < 9 && !Innen.b;
  H.g.position.set(H.x, boden(p.x, p.z) + H.y + Math.sin(H.t * 1.3) * 0.6, H.z); H.g.rotation.set(0, -H.h, 0); H.g.rotateZ(-clamp(sp / vmax, 0, 1) * 0.22); H.rotor.rotation.y += dt * 32; H.heck.rotation.z += dt * 40; H.bl.material.color.setHex(Math.floor(H.t * 6) % 2 ? 0x3070ff : 0x0a1840);
  const an = !H.weg && pd < 90; H.kegel.visible = H.fleck.visible = an;
  if (an) { const mx = (H.x + H.lx) / 2, mz = (H.z + H.lz) / 2, hx = H.lx - H.x, hz = H.lz - H.z, len = Math.hypot(hx, H.y, hz); H.fleck.position.set(H.lx, 0.5 + boden(H.lx, H.lz), H.lz); H.fleck.material.opacity = 0.16 + G.night * 0.3; H.kegel.position.set(mx, boden(p.x, p.z) + H.y / 2, mz); H.kegel.scale.set(1, len, 1); H.kegel.quaternion.setFromUnitVectors(_up, _v3.set(-hx, H.y, -hz).normalize()); H.kegel.material.opacity = 0.04 + G.night * 0.08; }
  H.ton -= dt; if (H.ton <= 0 && pd < 160) { H.ton = 0.1; Sfx.tone(58, 0.07, 'sawtooth', clamp(0.07 - pd / 2600, 0.008, 0.07), 40); }
  if (G.wanted >= 5 && H.sieht) { H.schuss -= dt; if (H.schuss <= 0) { H.schuss = 0.22 + (Math.random() < 0.2 ? 1.1 : 0); const treffer = Math.random() < (p.onFoot ? 0.22 : 0.3), mx = treffer ? 0 : (Math.random() - 0.5) * 7, mz = treffer ? 0 : (Math.random() - 0.5) * 7; FX.tracer(H.x, H.z, p.x + mx, p.z + mz); FX.sparks(p.x + mx, 0.6, p.z + mz, 2); Sfx.play('shot', 0.45); if (treffer) { if (p.onFoot) hurtPlayer(5); else hurt(p.inVeh, 3.5); } } }
  if (H.weg && pd > 300) { G.scene.remove(H.g, H.kegel, H.fleck); H.g.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); H.kegel.geometry.dispose(); H.fleck.geometry.dispose(); G.heli = null; }
}
let copT = 0, bustT = 0;
function updatePolice(dt) {
  const p = G.player, want = [0, 1, 2, 3, 4, 5][G.wanted]; let cops = 0, near = 1e9, seen = false, sperren = 0; const ps = Math.hypot(p.vx, p.vz); let bust = false;
  for (const v of G.vehicles) {
    if (v.spec.kind !== 'police' || v.wreck) continue; const d = Math.hypot(v.x - p.x, v.z - p.z); if (v.sperre) { sperren++; if (G.wanted === 0) v.sperre = false; else if (d < 40) seen = true; continue; }
    if (v.driver === 'ai' && G.wanted > 0 && d < 80) { v.driver = 'cop'; v.ai = { mode: 'cop', rt: 0, stuck: 0, rev: 0 }; }
    if (v.driver !== 'cop') continue;
    if (G.wanted === 0) { const a = nearestNode(v.x, v.z), nb = neighbors(a[0], a[1]); if (!nb.length) { v.driver = null; v.ai = null; continue; } v.driver = 'ai'; v.ai = trafficAI(a, nb[Math.floor(Math.random() * nb.length)], 0); v.hb = false; continue; }
    cops++; near = Math.min(near, d); if (d < 50) seen = true; if (d < 7.5 && Math.abs(v.vf || 0) < 4 && ps < 2.5) bust = true;
  }
  copT -= dt;
  if (cops < want && copT <= 0) {
    copT = 2.2; const a = Math.random() * 6.283, d = G.viewR + 25 + Math.random() * 40, n = nearestNode(p.x + p.vx * 2 + Math.cos(a) * d, p.z + p.vz * 2 + Math.sin(a) * d), x = nodeX(n), z = nodeZ(n), pd = Math.hypot(x - p.x, z - p.z);
    if (pd > G.viewR + 10 && pd < 230 && freeSpot(x, z, 8)) spawnVehicle(G.wanted >= 4 && Math.random() < 0.5 ? 'polis2' : 'polis', x, z, Math.atan2(p.z - z, p.x - x), { driver: 'cop', ai: { mode: 'cop', rt: 0, stuck: 0, rev: 0 } });
  }
  // Straßensperre ab drei Sternen: zwei Streifenwagen quer auf der Straße, auf die der Spieler zufährt
  sperrT -= dt;
  if (G.wanted >= 3 && sperrT <= 0 && p.inVeh && ps > 12 && sperren < 4) {
    sperrT = G.wanted >= 5 ? 7 : 11; const n = nearestNode(p.x + p.vx * 4.2, p.z + p.vz * 4.2), nb = neighbors(n[0], n[1]), x = nodeX(n), z = nodeZ(n), pd = Math.hypot(x - p.x, z - p.z);
    if (nb.length && pd > G.viewR + 12 && pd < 260) { const a = Math.atan2(nodeZ(nb[0]) - z, nodeX(nb[0]) - x), ux = Math.cos(a), uz = Math.sin(a); for (const k of [-1, 1]) { const sx = x + ux * 9 - uz * k * 2.5, sz = z + uz * 9 + ux * k * 2.5; if (freeSpot(sx, sz, 3) && !blockedPoint(sx, sz)) { const v = spawnVehicle('polis', sx, sz, a + Math.PI / 2 + k * 0.25); v.sperre = true; v.pristine = false; } } }
  }
  heliUpdate(dt); if (G.heli && G.heli.sieht) seen = true; if (Innen.b) seen = false;
  if (G.wanted > 0) {
    // wer sich lange jagen lässt, bekommt es mit immer mehr Polizei zu tun
    if (seen) { G.jagdT = (G.jagdT || 0) + dt; if (G.jagdT > 100 && G.wanted < 3) { G.crime = CR[G.wanted + 1]; stufe(G.wanted + 1); } }
    if (!seen) G.wantedT += dt; else G.wantedT = 0; if (!G.wanted && G.crime > 0) G.crime = Math.max(0, G.crime - dt * 0.6);   // Kleinkram verjährt
    if (G.wantedT > 7 && G.wanted > G.wantedLock) { setWanted(G.wanted - 1); G.ev.say(G.wanted ? 'Die Polizei verliert deine Spur …' : 'Abgehängt! Fahndung aufgehoben.', 2.5); }
    bustT = bust ? bustT + dt : Math.max(0, bustT - dt * 2); if (bustT > (p.onFoot ? 1.2 : 2.4) && !p.dead) { bustT = 0; G.ev.busted(); }
  } else bustT = 0;
  G.snd.siren = G.wanted > 0 ? clamp(1.1 - near / 90, 0, 1) : 0;
}

/* ---------------- Hauptschritt ---------------- */
export function stepAll(dt) {
  updatePlayer(dt);
  for (const v of G.vehicles) { if (v.wreck) continue; if (v.driver === 'ai' && v.ai) aiTraffic(v, dt); else if (v.driver === 'cop') aiCop(v, dt); if (v.hornT > 0) { v.hornT -= dt; if (v.hornT <= 0 && Math.hypot(v.x - G.player.x, v.z - G.player.z) < 45) Sfx.tone(380 + hash(v.col, 1) * 120, 0.22, 'square', 0.04); } }
  for (const v of G.vehicles) stepVehicle(v, dt);
  collideVehicles(); updatePeds(dt); updatePolice(dt); updatePopulation(dt); Dinge.schritt(dt);
  const p = G.player, pv_ = p.inVeh, S = G.snd; S.inCar = !!pv_ && !pv_.wreck && !pv_.spec.still; if (pv_) { S.frac = Math.abs(pv_.vf || 0) / pv_.spec.max; S.thr = Math.abs(pv_.throttle); S.slide = clamp(((pv_.slide || 0) - 4) / 8, 0, 1) + (pv_.hb && Math.abs(pv_.vf) > 6 ? 0.5 : 0); S.horn = pv_.horn; S.pitch = pv_.spec.kind === 'bus' || pv_.spec.kind === 'truck' ? 0.6 : pv_.spec.kind === 'sport' ? 1.25 : pv_.spec.sub === 'motorrad' ? 1.5 : pv_.spec.sub === 'roller' ? 1.7 : pv_.spec.kind === 'tractor' ? 0.5 : 1; } else { S.slide = 0; S.horn = false; }
}
let radT = 0;
export function syncVisuals() {
  const night = G.night > 0.35, fl = Math.floor(G.t * 7) % 2, radDt = clamp(G.t - radT, 0, 0.1), kx = G.camera ? G.camera.position.x : G.player.x, kz = G.camera ? G.camera.position.z : G.player.z, nah2 = NAH() * NAH(); radT = G.t;
  for (const v of G.vehicles) {
    v.grp.position.set(v.x, boden(v.x, v.z), v.z); v.grp.rotation.y = -v.h; if (Hoehe.an) { const c = Math.cos(v.h), s = Math.sin(v.h), L2 = v.spec.L * 0.32, B2 = v.spec.Wd * 0.4, hv = boden(v.x + c * L2, v.z + s * L2), hh = boden(v.x - c * L2, v.z - s * L2), hr = boden(v.x - s * B2, v.z + c * B2), hl = boden(v.x + s * B2, v.z - c * B2), nick = Math.atan2(hv - hh, 2 * L2), kipp = -Math.atan2(hr - hl, 2 * B2), k = Math.min(1, radDt * 12); v.nick = (v.nick || 0) + (nick - (v.nick || 0)) * k; v.kipp = (v.kipp || 0) + (kipp - (v.kipp || 0)) * k; v.grp.rotation.z = v.nick; v.grp.rotation.x = v.kipp; v.grp.position.y = (hv + hh + hr + hl) / 4; }
    if (v.ueb || v.dach) { const u = v.ueb, a = u ? u.dir * 6.2832 * u.n * (1 - (1 - Math.min(1, u.t / u.T)) ** 1.6) : v.dach * Math.PI, hoch = Math.abs(Math.sin(a)) * v.spec.Wd * 0.45 + (1 - Math.cos(a)) * 0.5 * (v.spec.h3 || 1.3) + (u ? Math.sin(Math.min(1, u.t / u.T) * Math.PI) * 0.9 : 0); if (!Hoehe.an) v.grp.rotation.x = 0; v.grp.rotation.x += a; v.grp.position.y += hoch; }      // Überschlag um die Längsachse      // der Wagen liegt mit allen vier Rädern auf dem Hang
    { const sf = v.body.userData.sf; if (v.fern) { const nah = G.fernTest ? G.fernTest < 0 : v.driver === 'player' || (v.x - kx) * (v.x - kx) + (v.z - kz) * (v.z - kz) < nah2; v.body.visible = nah; v.fern.visible = !nah; if (!nah) v.fern.rotation.x = v.roll; } if (sf && v.body.visible) { const vf = (v.vx || 0) * Math.cos(v.h) + (v.vz || 0) * Math.sin(v.h), d = v.wreck ? 0 : -vf * radDt, ein = clamp(-(v.steer || 0) * 0.55, -0.6, 0.6); for (const r of sf.raeder) { r.w.rotation.z += d / r.rr; if (r.vorn) r.lenk.rotation.y += (ein - r.lenk.rotation.y) * Math.min(1, radDt * 10); } } const px = v.body.userData.psx; if (px && !v.wreck) { const vf = (v.vx || 0) * Math.cos(v.h) + (v.vz || 0) * Math.sin(v.h); if (vf > 0.05 || vf < -0.05) { const d = -vf * radDt / px.rr; for (const w of px.raeder) w.rotation.z += d; } } } v.body.rotation.x = v.kaputt ? 1.4 : v.rider ? clamp(v.roll * 5, -0.5, 0.5) : v.roll + (v.wack ? Math.sin(v.wackT * 1.3) * v.wack * 0.09 : 0); v.body.rotation.z = v.kaputt || v.rider || v.wreck ? 0 : (v.nickV || 0); if (v.rider) v.rider.visible = !!v.driver && !v.wreck && !(v.fq && v.fq.fz); v.cone.visible = night && !!v.driver && !v.wreck && !v.spec.still;
    if (v.bar && !v.wreck) { const on = !!((v.driver === 'cop' && G.wanted > 0) || v.sperre); v.bar[0].material.color.setHex(on && fl ? 0x3a78ff : 0x101c55).multiplyScalar(on && fl ? 7 : 1); v.bar[1].material.color.setHex(on && !fl ? 0x3a78ff : 0x101c55).multiplyScalar(on && !fl ? 7 : 1); v.glow.visible = on; if (on) { v.glow.material.color.setHex(0x2a60ff); v.glow.material.opacity = (fl ? 1 : 0.45) * (0.1 + G.night * 0.3); } }      // Blaulicht nur im Einsatz, kleiner und blau
  }
  renderPeds();
}
