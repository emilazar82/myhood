// myhood – Idar-Oberstein im GTA1-Stil: echte Straßen und Gebäudemaße (stadt.json), flach, in der Draufsicht
import { THREE, G, GeoB, C, M4, rng, hash, clamp, pick, GFX, WAHR } from './core.js';
import { wahrZonen, wahrBauen } from './wahr.js';
import { typVon } from './innen.js';
import { ortBauen, ortFertig } from './ort.js';
import { pbr, lampe, fleck } from './licht.js';
import { Hoehe, hy, bauen, heben, flaeche, gelaendeNetz, strassenSetzen } from './hoehe.js';

export const N = 0;
export const W = { xs: [], zs: [], blocks: [], bg: [], buildings: [], teile: [], trees: [], glows: [], lights: [], signs: [], labels: [], poi: {}, sx: 0, sz: 0, map: null, mapS: 0.5, mapO: 40, data: null, noMissions: true };
export const AVX = [], AVZ = [], STREET_X = {}, STREET_Z = {}, LANES_AV = [3.3], LANES_ST = [1.9];
const R = rng(14051405), WH = [1, 1, 1], decals = [];
/** wie GeoB, aber in Kacheln aufgeteilt: bei der ganzen Stadt zeichnet die Grafikkarte nur, was im Bild ist */
const CH = 600, ck = (x, z) => Math.floor(x / CH) * 4096 + Math.floor(z / CH);
class GeoC {
  constructor() { this.m = new Map(); }
  at(x, z) { const k = ck(x, z); let b = this.m.get(k); if (!b) this.m.set(k, b = new GeoB()); return b; }
  q(...a) { this.at(a[0], a[2]).q(...a); }
  flat(x0, z0, x1, z1, y, col, us) { this.at(x0, z0).flat(x0, z0, x1, z1, y, col, us); }
  box(x0, y0, z0, x1, y1, z1, col, us, top) { this.at(x0, z0).box(x0, y0, z0, x1, y1, z1, col, us, top); }
  tbox(cx, cy, cz, ...r) { this.at(cx, cz).tbox(cx, cy, cz, ...r); }
  add(geo, m, col, us) { this.at(m.elements[12], m.elements[14]).add(geo, m, col, us); }
}
const g = { side: new GeoC(), grass: new GeoC(), plaza: new GeoC(), mark: new GeoC(), misc: new GeoC(), water: new GeoC(), asph: new GeoC(), dirt: new GeoC(), roof: new GeoC() };

/* ---------------- Kollisionsraster: achsparallele Kästen, Kreise und gedrehte Rechtecke (Gebäude) ---------------- */
const CS = 20, grid = new Map();
function gput(o, x0, z0, x1, z1) { for (let cx = Math.floor(x0 / CS); cx <= Math.floor(x1 / CS); cx++) for (let cz = Math.floor(z0 / CS); cz <= Math.floor(z1 / CS); cz++) { const k = cx * 4096 + cz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o); } }
function addAABB(x0, z0, x1, z1) { gput({ x0, z0, x1, z1 }, x0, z0, x1, z1); }
function addCircle(x, z, r) { gput({ x, z, r, k: 1 }, x - r, z - r, x + r, z + r); }
function addOBB(x, z, w, d, rot) { const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hd = d / 2, ex = Math.abs(c) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(c) * hd; gput({ o: 1, x, z, hw, hd, c, s }, x - ex, z - ez, x + ex, z + ez); }
export const festKreis = (x, z, r) => addCircle(x, z, r);
/** feste Hindernisse im Umkreis (für die Physik der losen Dinge) */
export function nahe(x, z, r) { const S = new Set(); for (let cx = Math.floor((x - r) / CS); cx <= Math.floor((x + r) / CS); cx++) for (let cz = Math.floor((z - r) / CS); cz <= Math.floor((z + r) / CS); cz++) for (const o of grid.get(cx * 4096 + cz) || []) S.add(o); return S; }
export function collideCircle(x, z, r, out, ohneKlein) {
  let hit = false, nx = 0, nz = 0;
  for (let it = 0; it < 2; it++) {
    let any = false; const cx0 = Math.floor((x - r) / CS), cx1 = Math.floor((x + r) / CS), cz0 = Math.floor((z - r) / CS), cz1 = Math.floor((z + r) / CS);
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const a = grid.get(cx * 4096 + cz); if (!a) continue;
      for (let i = 0; i < a.length; i++) {
        const o = a[i];
        if (o.k) { if (ohneKlein && o.r < 0.5) continue; const dx = x - o.x, dz = z - o.z, rr = r + o.r, d2 = dx * dx + dz * dz; if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001; nx = dx / d; nz = dz / d; x = o.x + nx * rr; z = o.z + nz * rr; hit = any = true; } }
        else {
          // in das Rechteck-System drehen (bei achsparallelen Kästen: Einheitsdrehung)
          const ox = o.o ? o.x : (o.x0 + o.x1) / 2, oz = o.o ? o.z : (o.z0 + o.z1) / 2, hw = o.o ? o.hw : (o.x1 - o.x0) / 2, hd = o.o ? o.hd : (o.z1 - o.z0) / 2, c = o.o ? o.c : 1, s = o.o ? o.s : 0;
          const rx = x - ox, rz = z - oz; let lx = rx * c - rz * s, lz = rx * s + rz * c;
          const px = clamp(lx, -hw, hw), pz = clamp(lz, -hd, hd), dx = lx - px, dz = lz - pz, d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            let ux, uz;
            if (d2 > 1e-8) { const d = Math.sqrt(d2); ux = dx / d; uz = dz / d; lx = px + ux * r; lz = pz + uz * r; }
            else { const l = lx + hw, rt = hw - lx, t = lz + hd, b = hd - lz, m = Math.min(l, rt, t, b); ux = uz = 0; if (m === l) { lx = -hw - r; ux = -1; } else if (m === rt) { lx = hw + r; ux = 1; } else if (m === t) { lz = -hd - r; uz = -1; } else { lz = hd + r; uz = 1; } }
            x = ox + lx * c + lz * s; z = oz - lx * s + lz * c; nx = ux * c + uz * s; nz = -ux * s + uz * c; hit = any = true;
          }
        }
      }
    }
    if (!any) break;
  }
  if (W.fels) { const f = W.fels(x, z, r); if (f) { x = f.x; z = f.z; nx = f.nx; nz = f.nz; hit = true; } }
  out.x = x; out.z = z; out.nx = nx; out.nz = nz; return hit;
}
export function blockedPoint(x, z) {
  if (W.felsP && W.felsP(x, z)) return true;
  const a = grid.get(Math.floor(x / CS) * 4096 + Math.floor(z / CS)); if (!a) return false;
  for (const o of a) { if (o.k) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz < o.r * o.r) return true; } else if (o.o) { const rx = x - o.x, rz = z - o.z; if (Math.abs(rx * o.c - rz * o.s) < o.hw && Math.abs(rx * o.s + rz * o.c) < o.hd) return true; } else if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return true; }
  return false;
}
export function losClear(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 3); for (let i = 1; i < n; i++) { const t = i / n; if (blockedPoint(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; } return true; }

/* ---------------- Straßengraph aus echten Daten; ein Knoten ist [Nummer, 0] ---------------- */
const NO = [], ED = [], ngrid = new Map(), NG = 60; let CARN = [];
const AUTO = new Set(['primary', 'primary_link', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street']);
const edge = (a, b) => NO[a].em.get(b);
function graph() {
  const D = W.data;
  D.knoten.forEach((p, i) => NO.push({ i, x: p[0], z: p[1], car: [], carIn: [], all: [], em: new Map(), light: null }));
  for (const k of D.kanten) {
    const a = NO[k[0]], b = NO[k[1]], art = D.arten[k[2]], e = { a: k[0], b: k[1], art, w: k[3], name: k[4] >= 0 ? D.namen[k[4]] : '', ow: k[5], st: k[6], kv: k[7], len: Math.hypot(b.x - a.x, b.z - a.z), auto: AUTO.has(art), dx: 0, dz: 0 };
    e.dx = (b.x - a.x) / (e.len || 1); e.dz = (b.z - a.z) / (e.len || 1); ED.push(e); a.em.set(e.b, e); b.em.set(e.a, e); a.all.push(e.b); b.all.push(e.a);
    if (e.auto) { if (e.ow >= 0) { a.car.push(e.b); b.carIn.push(e.a); } if (e.ow <= 0) { b.car.push(e.a); a.carIn.push(e.b); } }
  }
  CARN = NO.filter(n => n.car.length);
  for (const n of CARN) { const k = Math.floor(n.x / NG) * 4096 + Math.floor(n.z / NG); let a = ngrid.get(k); if (!a) ngrid.set(k, a = []); a.push(n); }
}
export const nodeX = n => NO[n[0]].x, nodeZ = n => NO[n[0]].z;
export function hasH() { return false; } export function hasV() { return false; }
export function neighbors(i) { return NO[i] ? NO[i].car.map(n => [n, 0]) : []; }
export function walkNb(i) { return NO[i].all; }
export const isAv = () => false;
/** bevorzugt geradeaus weiter: der Nachbar mit dem kleinsten Knick */
export function straightest(a, b, nb) { const ea = edge(a[0], b[0]); if (!ea) return null; const s = ea.a === a[0] ? 1 : -1, dx = ea.dx * s, dz = ea.dz * s; let best = null, bd = 0.5; for (const n of nb) { const e = edge(b[0], n[0]), t = e.a === b[0] ? 1 : -1, d = dx * e.dx * t + dz * e.dz * t; if (d > bd) { bd = d; best = n; } } return best; }
function setback(n, len) { const k = NO[n], deg = new Set(k.car.concat(k.carIn)).size; return deg >= 3 ? Math.min(5.5, len * 0.3) : 0; }
export function laneLine(a, b, lane) {
  const e = edge(a[0], b[0]), A = NO[a[0]], B = NO[b[0]], s = e.a === a[0] ? 1 : -1, dx = e.dx * s, dz = e.dz * s, o = e.ow ? 0 : e.w >= 14 ? 3.3 : e.w >= 11 ? 1.9 : 1.5, ha = setback(a[0], e.len), hb = setback(b[0], e.len);
  const x0 = A.x + dx * ha - dz * o, z0 = A.z + dz * ha + dx * o, x1 = B.x - dx * hb - dz * o, z1 = B.z - dz * hb + dx * o;
  return { x0, z0, x1, z1, dx, dz, len: Math.hypot(x1 - x0, z1 - z0), av: e.art === 'primary', w: e.w };
}
export function axisOf(a, b) { const L = NO[b[0]].light; if (!L) return 0; const e = edge(a[0], b[0]); return Math.abs(e.dx * L.ux + e.dz * L.uz) > 0.7 ? 0 : 1; }
/** Navi-Führung: kürzester Weg über das Wegenetz – im Fahrzeug nur Fahrbahnen (mit Einbahnstraßen), zu Fuß auch Fußwege, Pfade und Treppen.
 *  Dijkstra rückwärts vom Ziel, je Ziel und Fortbewegungsart einmal gerechnet. */
const FB = [{ z: -1, D: null, N: null }, { z: -1, D: null, N: null }];
function fuehrBaum(zi, fuss) {
  const B = FB[fuss ? 1 : 0]; B.z = zi; const FD = B.D = new Float64Array(NO.length).fill(1e18), FN = B.N = new Int32Array(NO.length).fill(-1); FD[zi] = 0; const hp = [[0, zi]];
  const auf = e => { hp.push(e); let i = hp.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break;[hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } };
  const ab = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (; ;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < hp.length && hp[a][0] < hp[m][0]) m = a; if (b < hp.length && hp[b][0] < hp[m][0]) m = b; if (m === i) break;[hp[m], hp[i]] = [hp[i], hp[m]]; i = m; } } return t; };
  while (hp.length) { const [d, c] = ab(); if (d > FD[c]) continue; const C = NO[c]; for (const n of (fuss ? C.all : C.carIn)) { const nd = d + Math.hypot(NO[n].x - C.x, NO[n].z - C.z); if (nd < FD[n]) { FD[n] = nd; FN[n] = c; auf([nd, n]); } } }
}
function zielKnoten(tx, tz, fuss) { if (!fuss) return nearestNode(tx, tz)[0]; let b = -1, bd = 1e18; for (const n of NO) { if (!n.all.length) continue; const d = (n.x - tx) ** 2 + (n.z - tz) ** 2; if (d < bd) { bd = d; b = n.i; } } return b; }
let ZK = { x: NaN, z: NaN, f: -1, i: -1 };
let LK = null;
export function fuehrung(x, z, tx, tz, voraus, nass, fuss, kurs) {
  fuss = fuss ? 1 : 0; if (ZK.x !== tx || ZK.z !== tz || ZK.f !== fuss) ZK = { x: tx, z: tz, f: fuss, i: zielKnoten(tx, tz, fuss) };
  const zi = ZK.i, B = FB[fuss]; if (zi < 0) return null; if (zi !== B.z) fuehrBaum(zi, fuss); const FD = B.D, FN = B.N;
  // Einstieg: nächstgelegene Stelle AUF einer Straße (Lot auf die Kante), von dort der Fahrbahn entlang – nie quer durchs Gelände
  let bk = 1e18, bc = -1, bx = 0, bz = 0, bd = 0, be = null, bee = null;
  for (const e of ED) { if (!fuss && !e.auto) continue; const A = NO[e.a], ax = x - A.x, az = z - A.z; if (ax > 90 + e.len || ax < -90 - e.len || az > 90 + e.len || az < -90 - e.len) continue; const t = Math.max(0, Math.min(e.len, ax * e.dx + az * e.dz)), qx = A.x + e.dx * t, qz = A.z + e.dz * t, d = Math.hypot(x - qx, z - qz); if (d > 90) continue;
    let kb = (fuss || e.ow >= 0) && FD[e.b] < 1e17 ? d * 3 + (e.len - t) + FD[e.b] : 1e18, ka = (fuss || e.ow <= 0) && FD[e.a] < 1e17 ? d * 3 + t + FD[e.a] : 1e18;
    // nicht zwischen benachbarten Straßen hin- und herspringen: die Straße, auf der man fährt (Fahrtrichtung passt), und die zuletzt gewählte bekommen Vorrang
    if (kurs) { const al = kurs.c * e.dx + kurs.s * e.dz; ka += (1 - Math.abs(al)) * 70; kb += (1 - Math.abs(al)) * 70; if (al < -0.3) kb += 150; if (al > 0.3) ka += 150; }
    if (LK && LK.e === e) { if (LK.c === e.b) kb -= 60; else ka -= 60; }
    const k = Math.min(ka, kb); if (k >= bk) continue; be = e;
    if (nass && d > 6) { let ok = true; for (let u = 6; u < d; u += 6) if (nass(x + (qx - x) * u / d, z + (qz - z) * u / d)) { ok = false; break; } if (!ok) continue; }
    bk = k; bc = kb <= ka ? e.b : e.a; bx = qx; bz = qz; bd = d; bee = e; }
  let c, pfad, weg, ab;
  LK = bc >= 0 ? { e: bee, c: bc } : null;
  if (bc >= 0) { c = bc; ab = bd; pfad = [[bx, bz], [NO[c].x, NO[c].z]]; weg = Math.hypot(NO[c].x - bx, NO[c].z - bz); }
  else { let st = null, sb = 1e18; for (const n of (fuss ? NO : CARN)) { const dx = n.x - x, dz = n.z - z; if (dx > 260 || dx < -260 || dz > 260 || dz < -260 || FD[n.i] > 1e17) continue; const w = Math.hypot(dx, dz) * 1.6 + FD[n.i]; if (w < sb) { sb = w; st = n; } } if (!st) return null; c = st.i; ab = Math.hypot(st.x - x, st.z - z); pfad = [[st.x, st.z]]; weg = 0; }
  const ges = ab + weg + FD[c];
  while (weg < 520 && FN[c] >= 0) { const n = FN[c]; weg += Math.hypot(NO[n].x - NO[c].x, NO[n].z - NO[c].z); c = n; pfad.push([NO[c].x, NO[c].z]); }
  const amEnde = c === zi; if (amEnde) pfad.push([tx, tz]);
  // Punkt genau „voraus“ Einheiten weiter auf dem Weg
  let px = pfad[pfad.length - 1][0], pz = pfad[pfad.length - 1][1], r = voraus, amZiel = amEnde; for (let i = 1; i < pfad.length; i++) { const a = pfad[i - 1], b = pfad[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (r <= l) { px = a[0] + (b[0] - a[0]) * r / (l || 1); pz = a[1] + (b[1] - a[1]) * r / (l || 1); amZiel = false; break; } r -= l; }
  if (ab > 14) { px = pfad[0][0]; pz = pfad[0][1]; amZiel = false; }      // abseits der Straße: erst zur Straße
  return { x: px, z: pz, ges, amZiel, pfad, ab };
}
export function nearestNode(x, z) {
  let best = null, bd = 1e18; const cx = Math.floor(x / NG), cz = Math.floor(z / NG);
  for (let r = 1; r <= 6 && !best; r++) for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) { const a = ngrid.get(i * 4096 + j); if (a) for (const n of a) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } } }
  if (!best) for (const n of CARN) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } }
  return [best.i, 0];
}
/** Breitensuche rückwärts vom Ziel: nächster Knoten auf dem Weg from -> to (Einbahnstraßen beachtet) */
export function route(from, to) {
  if (from[0] === to[0]) return to; const prev = new Map([[to[0], -1]]), qu = [to[0]];
  for (let h = 0; h < qu.length; h++) { const c = qu[h]; for (const n of NO[c].carIn) { if (prev.has(n)) continue; prev.set(n, c); if (n === from[0]) return [c, 0]; qu.push(n); } }
  return to;
}
export function blockAt() { return null; }
export function districtAt(x, z) { let b = 'Oberstein', bd = 1e18; for (const [n, u, v] of W.data.viertel || []) { const d = (x - u) ** 2 + (z - v) ** 2; if (d < bd) { bd = d; b = n; } } return b; }
/** Name der Straße unter dem Punkt */
export function streetAt(x, z) { let b = '', bd = 1e18; for (const e of ED) { if (!e.name) continue; const A = NO[e.a], t = clamp((x - A.x) * e.dx + (z - A.z) * e.dz, 0, e.len), d = (x - A.x - e.dx * t) ** 2 + (z - A.z - e.dz * t) ** 2; if (d < bd && d < (e.w / 2 + 2.5) ** 2) { bd = d; b = e.name; } } return b; }
/** Punkt am Straßenrand: off>0 = auf der Fahrbahn (vom Rand nach innen), off<0 = auf dem Gehweg */
function edgeSide(e, t, side, off) { const A = NO[e.a], o = side * (e.w / 2 - off); return { x: A.x + e.dx * e.len * t - e.dz * o, z: A.z + e.dz * e.len * t + e.dx * o, h: Math.atan2(e.dz, e.dx) + (side < 0 ? Math.PI : 0) }; }
let CARE = [];
export function curb() { return randomCurb(); }
export function randomCurb(rf = Math.random, off = 1.4) { for (let i = 0; i < 40; i++) { const e = CARE[Math.floor(rf() * CARE.length)]; if (e.len < 16 || e.ow || e.st) continue; const p = edgeSide(e, 0.3 + rf() * 0.4, rf() < 0.5 ? 1 : -1, off); if (p.x < 30 || p.z < 30 || p.x > W.sx - 30 || p.z > W.sz - 30) continue; p.d = districtAt(p.x, p.z); return p; } return { x: W.poi.start.x, z: W.poi.start.z, d: '' }; }
/** Straßenrand, der einem Ort am nächsten liegt */
export function curbNear(x, z, off = 1.4, minW = 8) { let b = null, bd = 1e18, bt = 0, bs = 1; for (const e of CARE) { if (e.w < minW || e.len < 10) continue; const A = NO[e.a], t = clamp((x - A.x) * e.dx + (z - A.z) * e.dz, e.len * 0.2, e.len * 0.8), px = A.x + e.dx * t, pz = A.z + e.dz * t, d = (x - px) ** 2 + (z - pz) ** 2; if (d < bd) { bd = d; b = e; bt = t / e.len; bs = (-(x - px) * e.dz + (z - pz) * e.dx) > 0 ? 1 : -1; } } const p = edgeSide(b, bt, bs, off); p.d = districtAt(p.x, p.z); return p; }
export function lightState(L, ax) { const p = (G.t + L.off) % 20, own = ax === 0 ? p : (p + 10) % 20; return own < 8 ? 0 : own < 10 ? 1 : 2; }
export function lightAt(i) { return NO[i] ? NO[i].light : null; }
/** Kanten in der Nähe (für geparkte Autos und Passanten) */
/** Liegt der Punkt auf einer Fahrbahn (mit etwas Rand)? Für Masten, die nicht auf der Straße stehen dürfen. */
W.aufFahrbahn = (x, z, r) => aufFahrbahn(x, z, r);
function aufFahrbahn(x, z, rand) { for (const e of ED) { if (!e.auto) continue; const A = NO[e.a], rr = e.len / 2 + e.w; if (Math.abs(A.x + e.dx * e.len / 2 - x) > rr || Math.abs(A.z + e.dz * e.len / 2 - z) > rr) continue; const tt = clamp((x - A.x) * e.dx + (z - A.z) * e.dz, 0, e.len), ax = x - A.x - e.dx * tt, az = z - A.z - e.dz * tt; if (ax * ax + az * az < (e.w / 2 + rand) ** 2) return true; } return false; }
export function edgesNear(x, z, r) { const out = []; for (const e of ED) { const A = NO[e.a]; if (Math.abs(A.x + e.dx * e.len / 2 - x) < r + e.len / 2 && Math.abs(A.z + e.dz * e.len / 2 - z) < r + e.len / 2) out.push(e); } return out; }
export const nodePos = i => NO[i];
export function nearestAny(x, z) { let b = 0, bd = 1e18; for (const n of NO) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = n.i; } } return b; }

/* ---------------- Bausteine ---------------- */
function tree(x, z, t = 0, s = 1) { W.trees.push({ x, z, t, s: s * (0.85 + R() * 0.3), r: R() }); if (t < 2 && s > 0.7) addCircle(x, z, 0.38); }
function lamp(x, z, nx, nz) { addCircle(x, z, 0.22);
  const c = C(0x50555c); g.misc.box(x - 0.1, 0, z - 0.1, x + 0.1, 7.2, z + 0.1, c);
  const ex = x + nx * 2.4, ez = z + nz * 2.4; g.misc.box(Math.min(x, ex) - 0.07, 7.05, Math.min(z, ez) - 0.07, Math.max(x, ex) + 0.07, 7.2, Math.max(z, ez) + 0.07, c);
  g.misc.box(ex - 0.28, 6.92, ez - 0.28, ex + 0.28, 7.06, ez + 0.28, C(0xfff2c0)); W.glows.push(ex + nx * 1.2, ez + nz * 1.2); (W.lampen || (W.lampen = [])).push({ x: ex, z: ez });
}
const tris = (gb, a, y, col, us) => { for (let i = 0; i < a.length; i += 6) gb.q(a[i], y, a[i + 1], a[i + 2], y, a[i + 3], a[i + 4], y, a[i + 5], a[i + 4], y, a[i + 5], col, us); };
/** flaches, gedrehtes Rechteck: Mitte, Länge entlang (dx,dz), Breite quer */
const strip = (gb, x, z, dx, dz, len, wid, y, col, us = 8) => { const hx = dx * len / 2, hz = dz * len / 2, qx = -dz * wid / 2, qz = dx * wid / 2; gb.q(x - hx - qx, y, z - hz - qz, x - hx + qx, y, z - hz + qz, x + hx + qx, y, z + hz + qz, x + hx - qx, y, z + hz - qz, col, us); };
/** niedrige Mauer / Geländer entlang einer Strecke */
function wall(x0, z0, x1, z1, h, col) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, qx = -dz / l * 0.18, qz = dx / l * 0.18, m = g.misc; m.q(x0 - qx, h, z0 - qz, x0 + qx, h, z0 + qz, x1 + qx, h, z1 + qz, x1 - qx, h, z1 - qz, col); m.q(x0 + qx, 0, z0 + qz, x1 + qx, 0, z1 + qz, x1 + qx, h, z1 + qz, x0 + qx, h, z0 + qz, col); m.q(x1 - qx, 0, z1 - qz, x0 - qx, 0, z0 - qz, x0 - qx, h, z0 - qz, x1 - qx, h, z1 - qz, col); }
const PAL = {
  haus: [0xf1ede4, 0xe9e0c9, 0xf3e7c2, 0xe6d7b8, 0xdcd9d2, 0xf5f2ea, 0xe8cfc0, 0xd9c7a8, 0xc9d3d8, 0xe2d2a6, 0xf0e3d0, 0xcfc6b4],
  gewerbe: [0xb7bcc2, 0x9aa3ad, 0xcfc6b4, 0x8695a3, 0xd8d2c6, 0xa9b4b0, 0xc2b8a3, 0xd9d4cc],
  amt: [0xe6dfd0, 0xd9cdb4, 0xcbbf9f, 0xc7b299, 0xe3d9c3, 0xd8c39a],
  stein: [0xb9a98c, 0xa89a80, 0xc4b496, 0x9c8f7a],
};
function chimney(b, gb) { const c = Math.cos(b.r), s = Math.sin(b.r), lx = (R() - 0.5) * b.w * 0.5, lz = (R() < 0.5 ? -1 : 1) * b.d * 0.18, x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c; gb.box(x - 0.45, b.h, z - 0.45, x + 0.45, b.h + 1.3, z + 0.45, C(0x7a4a3a), 1, C(0x2a2a2c)); }
function flatRoof(b, gb) { const c = Math.cos(b.r), s = Math.sin(b.r), n = b.w * b.d > 500 ? 4 : b.w * b.d > 200 ? 2 : 1; for (let i = 0; i < n; i++) { const lx = (R() - 0.5) * (b.w - 3.5), lz = (R() - 0.5) * (b.d - 3.5), x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c, k = R(); if (k < 0.6) gb.box(x - 0.7, b.h, z - 0.7, x + 0.7, b.h + 0.95, z + 0.7, C(0xa9b7bd), 1, C(0x8e9ba1)); else gb.add(new THREE.CylinderGeometry(0.62, 0.62, 1.4, 8), M4(x, b.h + 0.7, z), C(0xd4d7da)); } }
function steeple(b, gb) { const c = Math.cos(b.r), s = Math.sin(b.r), lang = b.w >= b.d, off = (lang ? b.w : b.d) / 2 - 3.2, lx = lang ? off : 0, lz = lang ? 0 : off, x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c, h = b.h + 9, wc = C(b.col);
  gb.box(x - 2.6, 0, z - 2.6, x + 2.6, h, z + 2.6, wc, 1, C(0x3a3d42)); gb.add(new THREE.ConeGeometry(3.6, 9, 4).rotateY(Math.PI / 4), M4(x, h + 4.5, z), C(0x3f4348)); addAABB(x - 2.6, z - 2.6, x + 2.6, z + 2.6); }
/** Quader im Türsystem eines Hauses (x quer zur Türwand, z zur Tür hin) */
function obox(gb, o, x0, z0, x1, z1, y0, y1, col, top = col) {
  const v0_ = gb.v !== undefined ? gb.v : -1, P = (x, z) => [o.x + x * o.cR + z * o.sR, o.z - x * o.sR + z * o.cR], a = P(x0, z0), b = P(x0, z1), c = P(x1, z1), d = P(x1, z0);
  gb.q(a[0], y1, a[1], b[0], y1, b[1], c[0], y1, c[1], d[0], y1, d[1], top);
  for (const [m, n] of [[c, d], [a, b], [b, c], [d, a]]) gb.q(m[0], y0, m[1], n[0], y0, n[1], n[0], y1, n[1], m[0], y1, m[1], col);
  if (o.y0 !== undefined && v0_ >= 0 && y1 > 0.4) heben(gb, v0_, gb.v, o.y0);      // Hausteile (Tür, Vordach, Dachaufbauten) stehen auf der Höhe ihres Hauses
}
/** Sockel: steht ein Haus am Hang, reicht das Mauerwerk auf der Talseite bis zum Boden */
function sockel(q, col) { if (!Hoehe.an) return; const c = Math.cos(q.r), s = Math.sin(q.r), hw = q.w / 2, hd = q.d / 2; let mn = 1e9; for (const [lx, lz] of [[-hw, -hd], [-hw, hd], [hw, hd], [hw, -hd], [0, 0]]) mn = Math.min(mn, hy(q.x + lx * c + lz * s, q.z - lx * s + lz * c)); const t = q.y0 - mn; if (t < 0.2) return;
  const k = C(col), f = [k[0] * 0.62, k[1] * 0.62, k[2] * 0.62]; obox(g.misc.at(q.x, q.z), { x: q.x, z: q.z, cR: c, sR: s, y0: mn - 0.4 }, -hw, -hd, hw, hd, 0, t + 0.46, f, f); }
const TG = 24, tgrid = new Map();
W.tuerenBei = (x, z) => tgrid.get(Math.floor(x / TG) * 4096 + Math.floor(z / TG));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
/** Haus samt Dachaufbauten aus- und wieder einblenden (beim Betreten hebt das Dach ab) */
/** Dachwerte eines Hauses oder Hausteils: Art (1 Sattel, 2 Walm, 3 Pult, 4 Zelt, 5 Krüppelwalm, 6 Mansard-Sattel, 7 Mansard-Walm), Höhe, Drehung und Maße längs/quer zum First.
    Grundlage sind die Vermessungsdaten (dx = [Art, Achse, Höhe in m, Walmanteil]); fehlen sie, wird ein Satteldach längs der langen Seite geschätzt. */
function dachWerte(b) {
  const x = b.dx;
  if (x) {
    if (x[0] === 0) { if (b.style === 3) b.style = 1; return; }
    if (b.style !== 3 && !b.teil) return;                                   // Kirchen, Schloss und Sonderbauten behalten ihr eigenes Dach
    b.dt = x[0]; b.dm = x[3] || 0;
    b.dg = x[4];
    if (b.dt === 3) { const quer = x[1] < 2; b.dr_ = b.r + [Math.PI / 2, -Math.PI / 2, 0, Math.PI][x[1]]; b.dl = quer ? b.d : b.w; b.dk = quer ? b.w : b.d; }
    else { const z = x[1] === 1; b.dr_ = b.r + (z ? Math.PI / 2 : 0); b.dl = z ? b.d : b.w; b.dk = z ? b.w : b.d; }
    b.dh = clamp(x[2] * 1.25, 0.9, Math.max(1.2, Math.min(b.h * 0.62, b.dk * (b.dt === 3 ? 0.7 : 0.55))));
  } else {
    if (b.style !== 3) return; const vw = b.vw ?? b.w, vd = b.vd ?? b.d, lx = vw >= vd;
    b.dt = 1; b.dm = 0; b.dr_ = (b.vr ?? b.r ?? 0) + (lx ? 0 : Math.PI / 2); b.dl = lx ? vw : vd; b.dk = lx ? vd : vw; b.dh = clamp(b.dk * 0.34, 1.2, 4.6);
  }
  b.hw = Math.max(1.8, b.h - b.dh);
}
export function gebZeigen(o, an) {
  if (!!o.aus === !an) return; o.aus = !an;
  if (o.modell) o.modell.visible = an;
  for (const q of [o, ...(o.teile || [])]) { if (an && !q.eigen) _m.compose(_p.set(q.x, 0.06 + (q.y0 || 0), q.z), _q.setFromAxisAngle(_y, q.vr ?? q.r ?? 0), _s.set(q.vw ?? q.w, q.hw ?? q.h, q.vd ?? q.d)); else _m.makeScale(0, 0, 0).setPosition(q.x, -50, q.z); q.mesh.setMatrixAt(q.mi, _m); q.mesh.instanceMatrix.needsUpdate = true; }
  if (GFX > 1) for (const q of [o, ...(o.teile || [])]) for (const e of q.extra || []) { const [m, i, mx] = e; if (an) m.setMatrixAt(i, _m.fromArray(mx)); else m.setMatrixAt(i, _m.makeScale(0, 0, 0).setPosition(q.x, -50, q.z)); m.instanceMatrix.needsUpdate = true; }
  for (const [gb, v0_, v1_, i0, i1] of o.rr) { if (!gb.mesh) continue; const pa = gb.mesh.geometry.attributes.position, tm = gb.tmap, v0 = tm && i1 !== undefined ? tm[i0 / 3] : v0_, v1 = tm && i1 !== undefined ? tm[i1 / 3] : v1_; for (let v = v0; v < v1; v++) pa.array[v * 3 + 1] += an ? 900 : -900; pa.needsUpdate = true; }
}
const VORDACH = { wohnung: 0x6b5b4f, laden: 0xb23a2e, friseur: 0x8e44ad, lokal: 0x2e7d4f, hotel: 0x8a1f2a, amt: 0x2f4f8f, polizei: 0x1f3f7a, klinik: 0xe9edf0, kirche: 0x8a7d68, moschee: 0x1f8a8a, schule: 0xd99a12, museum: 0x7a5a2e, theater: 0x7a1f2a, halle: 0x6e747b, garage: 0x6e747b, schuppen: 0x6e5a44, sport: 0xd9772b };
function tex(size, draw, rep) { const cv = document.createElement('canvas'); cv.width = cv.height = size; draw(cv.getContext('2d'), size); if (GFX > 0) weich(cv); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/* Pixelmuster glätten: klein rechnen und weich wieder hochziehen (kachelbar durch 3×3-Vorlage) */
function weich(cv, f = 5) { const s = cv.width, k = Math.max(8, Math.round(s / f)), a = document.createElement('canvas'); a.width = a.height = k * 3; const ac = a.getContext('2d'); ac.imageSmoothingQuality = 'high'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ac.drawImage(cv, i * k, j * k, k, k); const c = cv.getContext('2d'), alt = document.createElement('canvas'); alt.width = alt.height = s; alt.getContext('2d').drawImage(cv, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(a, k, k, k, k, 0, 0, s, s); c.globalAlpha = 0.22; c.drawImage(alt, 0, 0); c.globalAlpha = 1; }
const speck = (c, s, n, cols, a = 1, sz = 1.6) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[i % cols.length]; c.globalAlpha = a * Math.random(); c.fillRect(Math.random() * s, Math.random() * s, Math.random() * sz + 0.6, Math.random() * sz + 0.6); } c.globalAlpha = 1; };

export function buildWorld(scene) {
  const vorher = new Set(scene.children);
  const D = W.data; W.sx = D.sx; W.sz = D.sz; W.mapS = D.sx > 12000 ? 0.2 : D.sx > 4000 ? 0.25 : 0.5; graph(); CARE = ED.filter(e => e.auto);
  /* ---- Boden: Wiese als Grund, darauf Wald, Wasser, Plätze, Gehwege, Fahrbahn ---- */
  strassenSetzen(D); W.h = hy; const HO = Hoehe.an;      // mit Höhendaten kommen Wiese, Wald, Acker und Gewerbeflächen als Farbe ins Geländenetz statt als eigene Flächen
  if (!HO) { g.grass.flat(-600, -600, W.sx + 600, W.sz + 600, -0.04, [0.6, 0.62, 0.46], 8);
  tris(g.grass, D.wald, -0.02, [0.36, 0.5, 0.36], 8); tris(g.grass, D.gruen, -0.01, [0.8, 0.9, 0.62], 8); }
  // Stadt und Land: Äcker als Flickenteppich in zwei Tönen, Gewerbeflächen grau, Steinbruch felsig, Kleingärten hell, Bauernhöfe erdig
  if (D.acker1) { if (!HO) { tris(g.dirt, D.acker1, -0.016, [1.1, 0.98, 0.6], 26); tris(g.dirt, D.acker2, -0.015, [0.84, 0.74, 0.5], 26); tris(g.side, D.gewerbe, -0.014, [0.6, 0.6, 0.6], 5); } tris(g.dirt, D.bruch, -0.013, [0.82, 0.8, 0.8], 30); tris(g.grass, D.garten, -0.012, [1.25, 1.3, 0.85], 5); tris(g.dirt, D.hof, -0.011, [0.78, 0.7, 0.58], 30); }
  tris(g.water, D.wasser, 0.0, C(0x2f7f96)); if (D.bach) tris(g.water, D.bach, 0.03, C(0x3d93aa));      // Bäche: sichtbar, aber kein Hindernis tris(g.dirt, D.weg, 0.02, [1.05, 1.02, 0.95], 40);
  tris(g.plaza, D.zone, 0.04, WH, 4); tris(g.side, D.geh, 0.06, WH, 3); tris(g.asph, D.asph, 0.09, WH, 12);
  // Kartenrand
  const rail = C(0x9da3a8); for (const [a, b, c, d] of [[-0.3, -0.3, W.sx + 0.3, 0], [-0.3, W.sz, W.sx + 0.3, W.sz + 0.3], [-0.3, 0, 0, W.sz], [W.sx, 0, W.sx + 0.3, W.sz]]) { g.misc.box(a, 0, b, c, 0.9, d, rail); addAABB(a - 2, b - 2, c + 2, d + 2); }

  /* ---- Markierungen, Brückengeländer, Laternen ---- */
  const wh = C(0xd9d9d6), Y = 0.115; let lampN = 0;
  for (const e of ED) {
    const A = NO[e.a], mx = A.x + e.dx * e.len / 2, mz = A.z + e.dz * e.len / 2;
    if (e.auto && !e.ow && e.w >= 11 && /^(primary|secondary|tertiary)/.test(e.art)) { const a0 = setback(e.a, e.len) + 1.5, a1 = e.len - setback(e.b, e.len) - 1.5; for (let u = a0; u + 3 < a1; u += 7) strip(g.mark, A.x + e.dx * (u + 1.5), A.z + e.dz * (u + 1.5), e.dx, e.dz, 3, 0.16, Y, wh); }
    if (e.auto && e.w >= 14) for (const s of [-1, 1]) strip(g.mark, mx - e.dz * s * (e.w / 2 - 0.5), mz + e.dx * s * (e.w / 2 - 0.5), e.dx, e.dz, e.len, 0.14, Y, wh);
    if (e.st === 1 && e.len > 6) for (let u = 4; u < e.len - 2; u += 16) for (const s of [-1, 1]) { const o = s * (e.w / 2 + 1.3), x = A.x + e.dx * u - e.dz * o, z = A.z + e.dz * u + e.dx * o; if (aufFahrbahn(x, z, 1.0)) continue; addAABB(x - 0.8, z - 0.8, x + 0.8, z + 0.8); g.misc.box(x - 0.8, 0, z - 0.8, x + 0.8, 0.7, z + 0.8, C(0x8f8d86), 1, C(0xa9a79f)); }
    if (e.st === 1 && e.len > 12) {      // Brückengeländer: nur dort, wo keine andere Fahrbahn kreuzt oder einmündet
      const nah = edgesNear(mx, mz, e.len / 2 + 14).filter(q => q !== e), N = Math.max(1, Math.round(e.len / 2.2));
      for (const s of [-1, 1]) { const o = s * (e.w / 2 + 0.25); let von = -1; for (let i = 0; i <= N; i++) { let frei = i < N; if (frei) { const um = (i + 0.5) / N * e.len, px = A.x + e.dx * um - e.dz * o, pz = A.z + e.dz * um + e.dx * o; for (const q of nah) { const B = NO[q.a], tt = clamp((px - B.x) * q.dx + (pz - B.z) * q.dz, 0, q.len), ax = px - B.x - q.dx * tt, az = pz - B.z - q.dz * tt; if (ax * ax + az * az < (q.w / 2 + 0.9) ** 2) { frei = false; break; } } }
          if (frei && von < 0) von = i; else if (!frei && von >= 0) { const u0 = von / N * e.len, u1 = i / N * e.len; if (u1 - u0 >= 6.5) wall(A.x + e.dx * u0 - e.dz * o, A.z + e.dz * u0 + e.dx * o, A.x + e.dx * u1 - e.dz * o, A.z + e.dz * u1 + e.dx * o, 1.1, C(0xb9b7b0)); von = -1; } } }
    }
    if (e.auto && e.w >= 11 && !e.st) for (let u = 12 + (lampN % 2) * 19; u < e.len - 10; u += 38) { const s = lampN++ % 2 ? 1 : -1, o = s * (e.w / 2 + 0.9), x = A.x + e.dx * u - e.dz * o, z = A.z + e.dz * u + e.dx * o; if (!blockedPoint(x, z) && !aufFahrbahn(x, z, 0.35)) lamp(x, z, e.dz * s, -e.dx * s); }
  }
  for (const [x, z] of D.zebra) { let b = null, bd = 144, bt = 0; for (const e of CARE) { const A = NO[e.a], t = clamp((x - A.x) * e.dx + (z - A.z) * e.dz, 2, e.len - 2), d = (x - A.x - e.dx * t) ** 2 + (z - A.z - e.dz * t) ** 2; if (d < bd) { bd = d; b = e; bt = t; } } if (!b) continue; const A = NO[b.a]; for (let o = -b.w / 2 + 0.7; o < b.w / 2 - 0.5; o += 1.2) strip(g.mark, A.x + b.dx * bt - b.dz * o, A.z + b.dz * bt + b.dx * o, b.dx, b.dz, 3.2, 0.6, Y, wh); }
  /* ---- Bahn ---- */
  for (const l of D.bahn) for (let i = 0; i < l.length - 1; i++) { const dx = l[i + 1][0] - l[i][0], dz = l[i + 1][1] - l[i][1], len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, mx = (l[i][0] + l[i + 1][0]) / 2, mz = (l[i][1] + l[i + 1][1]) / 2;
    strip(g.dirt, mx, mz, ux, uz, len, 5.2, 0.03, [0.55, 0.52, 0.5], 40); for (const s of [-1, 1]) strip(g.mark, mx - uz * s * 1.1, mz + ux * s * 1.1, ux, uz, len, 0.18, 0.1, C(0x6f747a)); for (let u = 1; u < len; u += 2.2) strip(g.mark, l[i][0] + ux * u, l[i][1] + uz * u, ux, uz, 0.45, 3.4, 0.07, C(0x4a3b2e)); }

  /* ---- Gebäude: echte Maße, Aussehen nach Nutzung ---- */
  const SHOP = /shop|supermarket|bakery|restaurant|cafe|pub|bar|fast_food|bank|pharmacy|jewel|gift|hairdresser|clothes|books|florist|optician|butcher|kiosk|variety|second_hand|toys|hotel/;
  // Stadt oder Dorf? Anteil bebauter Fläche je 90er-Zelle: dicht bebaut = gepflasterte Höfe, sonst Gärten ums Haus
  const DZ = 90, dicht = new Map(); for (const b of D.geb) { const k = Math.floor(b.x / DZ) * 4096 + Math.floor(b.z / DZ); let fl = b.w * b.d; for (const p of b.p || []) fl += p[2] * p[3]; dicht.set(k, (dicht.get(k) || 0) + fl); }
  const istDicht = (x, z) => { let s = 0; const cx = Math.floor(x / DZ), cz = Math.floor(z / DZ); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s += dicht.get((cx + i) * 4096 + cz + j) || 0; return s / (9 * DZ * DZ) > 0.2; };
  const gaerten = [];
  for (const b of D.geb) {
    const f = b.f || '', a = b.w * b.d, kirche = /^304[0135]/.test(f) || (b.pk === 'place_of_worship') || /kirche/i.test(b.n || ''), wohn = f === '' || f[0] === '1', klein = f === '2463' || (a < 45 && b.h < 5);
    let style, col, shop = 0, lit = 0.4;
    if (kirche) { style = 3; col = pick(PAL.stein, R()); }
    else if (/schloss|burg/i.test(b.n || '')) { style = 1; col = pick(PAL.stein, R()); }
    else if (klein) { style = R() < 0.5 ? 0 : 1; col = pick([0xbfc2c4, 0xa9a7a0, 0xd4cfc4, 0x9a9790], R()); lit = 0.05; }
    else if (wohn) { style = R() < 0.88 ? 3 : 1; col = pick(PAL.haus, R()); lit = 0.45; }
    else if (f[0] === '3') { style = a > 500 && R() < 0.5 ? 1 : 3; col = pick(PAL.amt, R()); lit = 0.3; }
    else { style = a > 420 ? (R() < 0.6 ? 0 : 1) : 3; col = pick(a > 420 ? PAL.gewerbe : PAL.haus, R()); lit = 0.5; }
    // Dachform aus den amtlichen Daten: flach oder geneigt; Scheunen auf Höfen, Hallen im Gewerbegebiet
    const hof = b.u === 'h' && !wohn && !kirche, gew = b.u === 'g' && !wohn && !kirche;
    if (hof) { col = pick([0x6b4a32, 0x7a5a3c, 0x5a4030, 0x8a6a4a, 0x94785a], R()); lit = 0.03; } else if (gew && !klein) { col = pick(PAL.gewerbe, R()); lit = 0.3; }
    if (!kirche && !/schloss|burg/i.test(b.n || '')) { if (b.df) { if (style === 3) style = a > 420 || gew ? 0 : 1; } else style = 3; }
    if (!kirche && !klein && !hof && ((b.pk && SHOP.test(b.pk)) || (f === '2000' && a < 600 && R() < 0.4))) { shop = 1; lit = 0.7; }
    const t = WAHR && /Felsenkirche/i.test(b.n || '') ? 0 : WAHR > 2 && /Schloss Oberstein/i.test(b.n || '') ? 3 : b.t || 0, RR = b.r + t * Math.PI / 2;      // die Felsenkirche betritt man von der Stadtseite (Tunnel)
    const o = { i: W.buildings.length, x: b.x, z: b.z, w: b.w, d: b.d, h: b.h + (hash(b.x * 10, b.z * 10) - 0.5) * 0.3, r: b.r, col, seed: R() * 100, shop, style, lit, n: b.n || '', a: b.a || '', pk: b.pk || '', f, t, R: RR, cR: Math.cos(RR), sR: Math.sin(RR), Wc: t % 2 ? b.d : b.w, Dc: t % 2 ? b.w : b.d, rr: [], teile: [] }; o.y0 = HO ? hy(o.x + o.Dc / 2 * o.sR, o.z + o.Dc / 2 * o.cR) : 0;
    // Firstrichtung: bei länglichen Häusern entlang der langen Seite, sonst wie in den Daten (g = quer zur w-Achse)
    if (style === 3 && Math.max(b.w, b.d) / Math.min(b.w, b.d) < 1.6 && (b.g ? b.w >= b.d : b.d > b.w)) { o.vw = b.d; o.vd = b.w; o.vr = b.r + Math.PI / 2; }
    if (/Felsenkirche/i.test(o.n)) o.col = 0xf3efe4; if (/b(ö|oe)rse/i.test(o.n)) { o.h = 62; o.style = 0; o.col = 0x8fa6b8; o.lit = 0.85; } if (/theater/i.test(o.n)) { o.style = 1; }
    const pflaster = !(wohn || klein || hof) || shop || istDicht(b.x, b.z); o.garten = !pflaster;
    W.buildings.push(o); addOBB(b.x, b.z, b.w, b.d, b.r); sockel(o, o.col);
    // Anbauten und Flügel: der echte Grundriss besteht aus mehreren Rechtecken
    o.dx = b.dx; o.dc = b.dc;
    if (b.p) { const c = Math.cos(b.r), s = Math.sin(b.r); for (const [lx, lz, tw, td, tdx] of b.p) { const q = { y0: o.y0, dx: tdx, dc: b.dc, teil: 1, x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c, w: tw, d: td, h: o.h * (tw * td < a * 0.35 ? 0.9 : 1), r: b.r, col: o.col, seed: o.seed + 1.7, shop: o.shop, style: o.style, lit: o.lit }; o.teile.push(q); W.teile.push(q); addOBB(q.x, q.z, tw, td, b.r); sockel(q, o.col);
      const hw = tw / 2 + 2.2, hd = td / 2 + 2.2, P = (ax, az) => [q.x + ax * c + az * s, q.z - ax * s + az * c], p0 = P(-hw, -hd), p1 = P(-hw, hd), p2 = P(hw, hd), p3 = P(hw, -hd); if (pflaster) g.side.q(p0[0], 0.034, p0[1], p1[0], 0.034, p1[1], p2[0], 0.034, p2[1], p3[0], 0.034, p3[1], [0.9, 0.9, 0.88], 3); } }
    { const c = Math.cos(b.r), s = Math.sin(b.r), rand = pflaster ? 3.0 : 5.5, hw = b.w / 2 + rand, hd = b.d / 2 + rand, P = (lx, lz) => [b.x + lx * c + lz * s, b.z - lx * s + lz * c], p0 = P(-hw, -hd), p1 = P(-hw, hd), p2 = P(hw, hd), p3 = P(hw, -hd);
      if (pflaster) g.side.q(p0[0], 0.035, p0[1], p1[0], 0.035, p1[1], p2[0], 0.035, p2[1], p3[0], 0.035, p3[1], [0.9, 0.9, 0.88], 3);
      else { const gt = hof ? [0.95, 0.98, 0.8] : [[1.14, 1.2, 0.86], [1.05, 1.16, 0.8], [1.22, 1.22, 0.9]][Math.floor(hash(b.x, b.z) * 3)]; g.grass.q(p0[0], 0.012, p0[1], p1[0], 0.012, p1[1], p2[0], 0.012, p2[1], p3[0], 0.012, p3[1], gt, 6); if (!klein) gaerten.push(o); } }
    const rgb = g.roof.at(o.x, o.z), rv = rgb.v, ri = rgb.ix.length; if (kirche && a > 150) steeple(o, rgb); else if (style === 3) { if (!klein && R() < 0.7) chimney(o, rgb); } else if (!klein) flatRoof(o, rgb);
    if (/theater/i.test(o.n)) obox(rgb, o, -o.Wc * 0.22, -o.Dc * 0.42, o.Wc * 0.22, -o.Dc * 0.05, o.h, o.h + 6, C(0x9aa3ad), C(0x6e747b));
    heben(rgb, rv, rgb.v, o.y0); o.rr.push([rgb, rv, rgb.v, ri, rgb.ix.length]);
    // Tür zur Straße: Türblatt, Fußmatte und ein Vordach in der Farbe des Zwecks – so sieht man von oben, wo es hineingeht
    { const hd = o.Dc / 2, typ = typVon(o), vc = C(VORDACH[typ] || 0x6b5b4f), bw = Math.min(1.9, o.Wc / 2 - 0.2);
      obox(g.misc, o, -1.0, hd, 1.0, hd + 0.16, 0, 2.7, C(0x4a3424), C(0x4a3424)); obox(g.misc, o, -bw, hd, bw, hd + 1.55, 2.78, 2.96, vc, vc);
      obox(g.mark, o, -1.0, hd + 0.2, 1.0, hd + 1.7, 0.1, 0.12, C(0x2a2622), C(0x3a342e));
      const dw = [o.x + hd * o.sR, o.z + hd * o.cR], k = Math.floor(dw[0] / TG) * 4096 + Math.floor(dw[1] / TG); for (const dk of [0, 1, -1, 4096, -4096, 4097, 4095, -4095, -4097]) { let L = tgrid.get(k + dk); if (!L) tgrid.set(k + dk, L = []); L.push(o); } }
  }
  /* ---- Gärten in den Wohn- und Dorflagen: Weg zur Haustür, Obstbaum oder Busch hinterm Haus ---- */
  for (const o of gaerten) { const hd = o.Dc / 2, P = (lx, lz) => [o.x + lx * o.cR + lz * o.sR, o.z - lx * o.sR + lz * o.cR];
    obox(g.mark, o, -0.7, hd + 1.7, 0.7, hd + 5.2, 0.04, 0.06, C(0xb9b2a3), C(0xb9b2a3));
    const hz = hash(o.x * 3, o.z * 7); for (const [lx, lz, mind] of [[-(o.Wc / 2 + 3.2), -(hd + 2.6), 0.25], [o.Wc / 2 + 3.4, -(hd + 3.4), 0.6], [-(o.Wc / 2 + 3.6), hd + 2.2, 0.8]]) { if (hz < mind) continue; const [x, z] = P(lx, lz); if (x < 4 || z < 4 || x > W.sx - 4 || z > W.sz - 4 || blockedPoint(x, z) || streetAt(x, z)) continue; tree(x, z, hash(x, z) < 0.5 ? 0 : 1, 0.5 + hash(z, x) * 0.18); } }
  /* ---- Sportplätze: gemähte Streifen, Linien, Mittelkreis, Tore ---- */
  for (const [px, pz, pw, pd, pr] of D.platz || []) {
    const rr = pr + (pd > pw ? Math.PI / 2 : 0), L = Math.max(pw, pd), B = Math.min(pw, pd), o = { x: px, z: pz, cR: Math.cos(rr), sR: Math.sin(rr) }, li = C(0xf2f2ea), hl = L / 2 - 2, hb = B / 2 - 2, lw = 0.4;
    const fl = (a, b, c, d, col, y) => obox(g.mark, o, a, b, c, d, y - 0.01, y, col, col);
    for (let k = 0; k < 10; k++) fl(-L / 2 + k * L / 10, -B / 2, -L / 2 + (k + 1) * L / 10, B / 2, C(k % 2 ? 0x4f9a3c : 0x5fae48), 0.05);
    for (const [a, b, c, d] of [[-hl, -hb, hl, -hb + lw], [-hl, hb - lw, hl, hb], [-hl, -hb, -hl + lw, hb], [hl - lw, -hb, hl, hb], [-lw / 2, -hb, lw / 2, hb]]) fl(a, b, c, d, li, 0.062);
    if (L > 120) {
      g.mark.add(new THREE.RingGeometry(16, 16 + lw, 28).rotateX(-Math.PI / 2), M4(px, 0.064, pz), li);
      for (const s of [-1, 1]) { const sw = Math.min(hb - 4, 36), st = 30; for (const [a, b, c, d] of [[hl - st, -sw, hl - st + lw, sw], [hl - st, -sw, hl, -sw + lw], [hl - st, sw - lw, hl, sw]]) fl(Math.min(s * a, s * c), b, Math.max(s * a, s * c), d, li, 0.062);
        obox(g.misc, o, s * hl - 0.2, -6.6, s * hl + 0.2, -6.2, 0, 4.2, li, li); obox(g.misc, o, s * hl - 0.2, 6.2, s * hl + 0.2, 6.6, 0, 4.2, li, li); obox(g.misc, o, s * hl - 0.2, -6.6, s * hl + 0.2, 6.6, 4.0, 4.3, li, li); }
    }
  }
  { const Z = wahrZonen(D); if (Z.length) D.fels = (D.fels || []).filter(f => !Z.some(z => Math.hypot(f[0] - z.x, f[1] - z.z) < z.r)); }
  if (!Hoehe.an) for (const f of D.fels || []) addCircle(f[0], f[1], f[2] * 0.42);      // die Felsblöcke deuteten in der flachen Welt Steilhänge an; mit echtem Gelände entfallen sie
  for (const t of D.baeume) if (!blockedPoint(t[0], t[1])) tree(t[0], t[1], t[2], 0.9 + R() * 0.5);

  /* ---- Ampeln an großen Kreuzungen ---- */
  for (const n of NO) {
    const nb = [...new Set(n.car.concat(n.carIn))]; if (nb.length < 3) continue; const big = nb.filter(m => n.em.get(m).w >= 14); if (big.length < 2 || nb.some(m => n.em.get(m).kv)) continue;
    const e0 = n.em.get(big[0]), L = { i: n.i, j: 0, x: n.x, z: n.z, off: hash(n.i, 7) * 18, heads: [], ux: e0.dx, uz: e0.dz }; n.light = L;
    for (const m of n.carIn) { const e = n.em.get(m), s = e.b === n.i ? 1 : -1, dx = e.dx * s, dz = e.dz * s, sb = setback(n.i, e.len) + 0.6; let px = n.x - dx * sb - dz * (e.w / 2 + 0.7), pz = n.z - dz * sb + dx * (e.w / 2 + 0.7), frei = false;
      for (let k = 0; k < 8 && !frei; k++) { const s2 = Math.min(sb + k * 1.5, e.len - 1), o2 = e.w / 2 + 0.7 + (k > 4 ? (k - 4) * 0.8 : 0); px = n.x - dx * s2 - dz * o2; pz = n.z - dz * s2 + dx * o2; frei = !aufFahrbahn(px, pz, 0.3); }
      if (frei) { g.misc.box(px - 0.09, 0, pz - 0.09, px + 0.09, 5.2, pz + 0.09, C(0x33373c)); addCircle(px, pz, 0.2); g.misc.box(px - 0.25, 4.7, pz - 0.25, px + 0.25, 5.9, pz + 0.25, C(0x1c1e21)); L.heads.push({ x: px, z: pz, ax: Math.abs(e.dx * L.ux + e.dz * L.uz) > 0.7 ? 0 : 1 }); } else W.ampelWeg = (W.ampelWeg || 0) + 1;
      const o0 = e.ow ? -e.w / 2 + 0.6 : 0.3; strip(g.mark, n.x - dx * (sb + 0.4) - dz * (o0 + (e.w / 2 - 0.6 - o0) / 2), n.z - dz * (sb + 0.4) + dx * (o0 + (e.w / 2 - 0.6 - o0) / 2), -dz, dx, e.w / 2 - 0.6 - o0, 0.45, Y, wh); }
    W.lights.push(L);
  }

  /* ---- Orte ---- */
  const P = W.poi, ort = re => D.orte.find(p => re.test(p.n)), bei = (re, off) => { const p = ort(re); return p ? curbNear(p.x, p.z, off) : randomCurb(R, off); };
  const fest = rng(77), rc = off => randomCurb(fest, off);
  Object.assign(P, {
    start: curbNear(D.start[0], D.start[1], -1.2, 6), startCar: curbNear(D.start[0] + 14, D.start[1] + 6, 1.4, 10), hospital: bei(/Apotheke|Arzt|Klinik|Praxis/i, -1.2), police: bei(/Polizei|Amtsgericht|Rathaus|Stadtverwaltung/i, -1.2), garage: bei(/Autohaus|Werkstatt|Tankstelle|Leergut|Garage/i, 1.6),
    phones: Array.from({ length: 7 }, () => rc(-1.2)), sprays: [rc(1.6), rc(1.6), rc(1.6)], guns: [rc(-1.2), rc(-1.2), rc(-1.2)],
    bazaarLoad: rc(1.6), tajrishDrop: rc(1.6), debtStart: rc(1.6), raceCar: rc(1.6), jeweler: bei(/Edelstein|Juwel|Schmuck|Mineralien/i, 1.6), finalCar: rc(1.6), azadiEnd: rc(1.6),
    taxi: Array.from({ length: 6 }, () => rc(1.6)), race: Array.from({ length: 6 }, () => rc(3)), final: Array.from({ length: 4 }, () => rc(3)), coins: (() => { const F = D.fels || [], out = []; for (let i = 0; i < 4000 && out.length < 40 && F.length; i++) { const f = F[Math.floor(fest() * F.length)], a = fest() * 6.28, x = f[0] + Math.cos(a) * (f[2] * 0.5 + 1.6), z = f[1] + Math.sin(a) * (f[2] * 0.5 + 1.6); if (!blockedPoint(x, z) && out.every(q => Math.hypot(q.x - x, q.z - z) > 160)) out.push({ x, z }); } while (out.length < 14) out.push(rc(-1.4)); return out; })(),
  });
  P.azadi = P.milad = P.stadium = P.start;
  for (const p of D.orte) if (p.big) W.labels.push([p.n, p.x, p.z]);
  ortBauen({ g, NO, ED, addCircle, addOBB, obox });
  /* ---- Texturen & Materialien ---- */
  const tA = GFX > 0 ? tex(256, (c, s) => { c.fillStyle = '#3f4147'; c.fillRect(0, 0, s, s); speck(c, s, 2600, ['#474950', '#383a3f', '#4c4e54'], 0.5, 5); for (let i = 0; i < 9; i++) { const x = Math.random() * s, y = Math.random() * s, r = 30 + Math.random() * 50, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? 'rgba(28,29,32,.16)' : 'rgba(90,92,98,.12)'); g.addColorStop(1, 'rgba(60,62,68,0)'); c.fillStyle = g; c.fillRect(0, 0, s, s); } }) : tex(256, (c, s) => { c.fillStyle = '#3c3e44'; c.fillRect(0, 0, s, s); speck(c, s, 5000, ['#4a4c52', '#303236', '#55575c'], 0.7); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? 'rgba(30,31,34,.35)' : 'rgba(80,82,88,.25)'; c.fillRect(Math.random() * s, Math.random() * s, 20 + Math.random() * 50, 12 + Math.random() * 30); } c.strokeStyle = 'rgba(20,20,22,.5)'; for (let i = 0; i < 5; i++) { c.beginPath(); let x = Math.random() * s, y = Math.random() * s; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - .5) * 40; y += (Math.random() - .5) * 40; c.lineTo(x, y); } c.stroke(); } });
  const tS = tex(128, (c, s) => { c.fillStyle = '#b7b1a6'; c.fillRect(0, 0, s, s); for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { c.fillStyle = `rgba(${90 + Math.random() * 90},${88 + Math.random() * 85},${80 + Math.random() * 80},.22)`; c.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); } c.strokeStyle = 'rgba(70,66,60,.5)'; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16, s); c.moveTo(0, i * 16); c.lineTo(s, i * 16); c.stroke(); } });
  const tG = tex(128, (c, s) => { c.fillStyle = '#56793a'; c.fillRect(0, 0, s, s); speck(c, s, 2600, ['#4a6c32', '#67893f', '#5d8238', '#476a30'], 0.9, 3); speck(c, s, 120, ['#c59a2e', '#b8742a'], 0.9, 2); });
  const tP = tex(128, (c, s) => { c.fillStyle = '#cdc2ab'; c.fillRect(0, 0, s, s); for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? 'rgba(160,145,120,.25)' : 'rgba(235,225,205,.25)'; c.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } speck(c, s, 500, ['#b5a88e', '#ddd3bd'], 0.5); });
  const tD = tex(256, (c, s) => { c.fillStyle = '#b29a74'; c.fillRect(0, 0, s, s); speck(c, s, 5000, ['#a48b66', '#c2aa83', '#98805c', '#7f8a55'], 0.6, 4); });
  /* Speicher sparen: die Bodenflächen der ganzen Stadt lagen als lose Dreiecke mit 44 Byte je Ecke im Speicher (zusammen rund 850 MB – zu viel fürs Handy).
     Gleiche Ecken werden zusammengelegt und über einen Index angesprochen, Normalen und Farben kompakt gespeichert (Farbe halbiert, das Material gleicht es mit Faktor 2 aus). */
  const spar = (geo, index, mitUv) => {
    if (!mitUv) geo.deleteAttribute('uv');      // ohne Textur braucht es keine Texturlage
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, C = geo.attributes.color.array, U = geo.attributes.uv ? geo.attributes.uv.array : null, n = P.length / 3;
    const q8 = v => Math.max(-127, Math.min(127, Math.round(v * 127))), q16 = v => Math.max(0, Math.min(65535, Math.round(v * 32767.5)));
    if (!index || n < 3) { const N8 = new Int8Array(n * 3), C16 = new Uint16Array(n * 3); for (let i = 0; i < n * 3; i++) { N8[i] = q8(N[i]); C16[i] = q16(C[i]); } geo.setAttribute('normal', new THREE.BufferAttribute(N8, 3, true)); geo.setAttribute('color', new THREE.BufferAttribute(C16, 3, true)); return geo; }
    let gr = 1; while (gr < n * 2) gr <<= 1; const tab = new Int32Array(gr).fill(-1), ix = new Uint32Array(n), I = new Int32Array(1), F = new Float32Array(I.buffer), fb = v => { F[0] = v; return I[0]; }; let m = 0;      // Ecken sind gleich, wenn Ort, Normale, Farbe und Texturlage übereinstimmen
    for (let i = 0; i < n; i++) { const a = i * 3, b = i * 2; let h = (fb(P[a]) * 73856093) ^ (fb(P[a + 1]) * 19349663) ^ (fb(P[a + 2]) * 83492791) ^ (q8(N[a + 1]) * 2654435761) ^ (q16(C[a]) * 40503) ^ (U ? fb(U[b]) * 2246822519 : 0); h = (h ^ (h >>> 15)) & (gr - 1);
      for (;;) { const j = tab[h]; if (j < 0) { tab[h] = m; ix[i] = m; if (m !== i) { const c = m * 3, d = m * 2; P[c] = P[a]; P[c + 1] = P[a + 1]; P[c + 2] = P[a + 2]; N[c] = N[a]; N[c + 1] = N[a + 1]; N[c + 2] = N[a + 2]; C[c] = C[a]; C[c + 1] = C[a + 1]; C[c + 2] = C[a + 2]; if (U) { U[d] = U[b]; U[d + 1] = U[b + 1]; } } m++; break; }
        const c = j * 3, d = j * 2; if (P[c] === P[a] && P[c + 1] === P[a + 1] && P[c + 2] === P[a + 2] && q8(N[c]) === q8(N[a]) && q8(N[c + 1]) === q8(N[a + 1]) && q8(N[c + 2]) === q8(N[a + 2]) && q16(C[c]) === q16(C[a]) && q16(C[c + 1]) === q16(C[a + 1]) && q16(C[c + 2]) === q16(C[a + 2]) && (!U || (U[d] === U[b] && U[d + 1] === U[b + 1]))) { ix[i] = j; break; } h = (h + 1) & (gr - 1); } }
    const N8 = new Int8Array(m * 3), C16 = new Uint16Array(m * 3); for (let i = 0; i < m * 3; i++) { N8[i] = q8(N[i]); C16[i] = q16(C[i]); }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(P.slice(0, m * 3), 3)); g2.setAttribute('normal', new THREE.BufferAttribute(N8, 3, true)); g2.setAttribute('color', new THREE.BufferAttribute(C16, 3, true)); if (U) g2.setAttribute('uv', new THREE.BufferAttribute(U.slice(0, m * 2), 2));
    g2.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(ix) : ix, 1)); g2.boundingSphere = geo.boundingSphere; g2.boundingBox = geo.boundingBox; if (!g2.boundingSphere) g2.computeBoundingSphere(); spar.vor += n; spar.nach += m; geo.dispose(); return g2;
  }; spar.vor = spar.nach = 0;
  const mk = (gc, map, o = {}, schatten = false, lose = false, art = 'rau') => { const mat = pbr(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.94, metalness: 0, ...o }), art); mat.color.multiplyScalar(2); for (const gb of gc.m.values()) { if (!gb.v) continue; const m = new THREE.Mesh(spar(HO ? bauen(gb) : gb.build(), !lose, !!map), mat); m.receiveShadow = true; m.castShadow = schatten; m.matrixAutoUpdate = false; gb.mesh = m; scene.add(m); gb.p = gb.n = gb.u = gb.c = gb.ix = null; } };      // Zwischenspeicher freigeben – bei der großen Karte sonst mehrere hundert MB
  mk(g.asph, tA, { roughness: 0.88 }, false, false, 'asphalt'); mk(g.dirt, tD, {}, false, false, 'platte'); mk(g.side, tS, {}, false, false, 'platte'); mk(g.grass, tG, {}, false, false, 'gras'); mk(g.plaza, tP, {}, false, false, 'platte');
  if (HO) gelaendeNetz(scene, (m => { m.color.multiplyScalar(2); return pbr(m, 'gras'); })(new THREE.MeshStandardMaterial({ map: tG, vertexColors: true, roughness: 0.94, metalness: 0 })), [[0.6, 0.62, 0.46], [0.36, 0.5, 0.36], [1.02, 0.92, 0.52], [0.8, 0.7, 0.46], [0.8, 0.9, 0.62], [0.62, 0.62, 0.6]], -0.04, 8);
  mk(g.mark, null, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.7 }, false, false, 'farbe');
  for (const gb of g.water.m.values()) gb.wasser = true;      // Wasser bleibt auf dem gewachsenen Boden und läuft unter den Straßendämmen durch
  mk(g.water, null, { roughness: 0.1, metalness: 0, envMapIntensity: 1.5 }, false, false, 'wasser');
  mk(g.misc, null, { roughness: 0.8 }, true, true); mk(g.roof, null, { roughness: 0.85 }, true, true, 'putz');      // Hausteile bleiben lose: einzelne Häuser werden über ihre Eckenbereiche ein- und ausgeblendet
  console.log('Bodennetz: Ecken', spar.vor, '→', spar.nach);
  for (const d of decals) { const t = new THREE.CanvasTexture(d.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = HO ? new THREE.Mesh(flaeche(d.x0, d.z0, d.x1, d.z1, d.y), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })) : new THREE.Mesh(new THREE.PlaneGeometry(d.x1 - d.x0, d.z1 - d.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); if (!HO) m.position.set((d.x0 + d.x1) / 2, d.y, (d.z0 + d.z1) / 2); m.receiveShadow = true; scene.add(m); }

  /* ---- Gebäude (instanziert, Fenster/Dächer prozedural im Shader) ---- */
  const bgeo0 = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const bmat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.02 });
  bmat.defines = { GFX };
  bmat.onBeforeCompile = sh => {
    sh.uniforms.uNight = G.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSize; attribute vec4 aInfo; varying vec3 vLp; flat varying vec3 vSz; varying vec3 vNo; flat varying vec4 vInfo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position * aSize; vSz = aSize; vNo = normal; vInfo = aInfo;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uNight; varying vec3 vLp; flat varying vec3 vSz; varying vec3 vNo; flat varying vec4 vInfo;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float bGlass = 0.; vec3 bEmis = vec3(0.);
{
  vec3 base = diffuseColor.rgb; float seed = floor(vInfo.x * 4096. + 0.5) / 4096.;
  if (vNo.y > 0.5) {
#if GFX > 0
    vec2 q = vLp.xz, hs = vSz.xz * 0.5; float edge = min(hs.x - abs(q.x), hs.y - abs(q.y)); vec3 rc;
    if (vInfo.z > 2.5) {
      bool lx = vSz.x >= vSz.z; float s = lx ? q.y / hs.y : q.x / hs.x, quer = lx ? hs.y : hs.x;
      float kind = h1(vec2(seed, 3.7)); vec3 tile = kind < 0.5 ? vec3(0.50, 0.21, 0.13) : kind < 0.78 ? vec3(0.21, 0.22, 0.25) : vec3(0.40, 0.25, 0.17);
      tile *= 0.92 + 0.16 * h1(vec2(seed, 9.1)); tile *= 0.955 + 0.045 * sin(abs(s) * quer * 15.);
      tile *= 0.94 + 0.08 * vn(q * 0.4 + seed * 13.);
      tile *= s > 0. ? 1.1 : 0.76; tile *= 1.0 - 0.28 * smoothstep(0.07, 0.0, abs(s)); tile *= 1.0 - 0.2 * smoothstep(0.9, 0.97, abs(s));
      rc = tile;
    } else {
      rc = vInfo.z < 0.5 ? mix(vec3(0.33, 0.34, 0.36), base * 0.6, 0.3) : mix(vec3(0.62, 0.61, 0.57), base, 0.4);
      rc *= 0.93 + 0.1 * vn(q * 0.3 + seed * 7.);
      rc = mix(rc * 0.62, rc, smoothstep(0.42, 0.7, edge)); rc = mix(base * 1.06, rc, smoothstep(0.3, 0.42, edge));
    }
    diffuseColor.rgb = rc;
#else
    vec2 q = vLp.xz, hs = vSz.xz * 0.5; float edge = min(hs.x - abs(q.x), hs.y - abs(q.y));
    vec3 rc = vInfo.z < 0.5 ? mix(vec3(0.30, 0.31, 0.33), base * 0.6, 0.3) : vInfo.z < 1.5 ? mix(vec3(0.62, 0.61, 0.57), base, 0.4) : base * 0.82;
    rc *= 0.88 + 0.24 * h1(floor(q * 0.9) + seed);
    rc *= 1.0 - 0.14 * step(0.93, fract(q.x * 0.5 + seed)) - 0.10 * step(0.96, fract(q.y * 0.21 + seed * 3.));
    float pat = step(0.72, h1(floor(q * 0.22) + seed * 5.)); rc = mix(rc, rc * vec3(0.78, 0.8, 0.86), pat * 0.6);
    if (edge < 0.4) rc = base * 1.08; else if (edge < 0.62) rc *= 0.5;
    if (vInfo.z > 2.5) {
      bool lx = vSz.x >= vSz.z; float s = lx ? q.y / hs.y : q.x / hs.x, along = lx ? q.x : q.y;
      float kind = h1(vec2(seed, 3.7)); vec3 tile = kind < 0.52 ? vec3(0.42, 0.17, 0.11) : kind < 0.8 ? vec3(0.17, 0.18, 0.2) : vec3(0.33, 0.2, 0.15);
      tile *= 0.86 + 0.2 * h1(floor(vec2(along * 1.6, s * 9.)) + seed); tile *= s > 0. ? 1.12 : 0.66;
      tile *= 1.0 - 0.3 * smoothstep(0.1, 0.0, abs(s)); tile *= 1.0 - 0.25 * step(0.93, abs(s));
      rc = tile;
    }
    diffuseColor.rgb = rc;
#endif
  } else if (vNo.y > -0.5) {
    bool xs = abs(vNo.x) > 0.5; float u = (xs ? vLp.z + vSz.z * 0.5 : vLp.x + vSz.x * 0.5), span = xs ? vSz.z : vSz.x, y = vLp.y;
    float nw = max(1., floor(span / 3.1)), cw = span / nw; vec2 cell = floor(vec2(u / cw, y / 3.2)), f = fract(vec2(u / cw, y / 3.2));
    float side = xs ? (vNo.x > 0. ? 1. : 2.) : (vNo.z > 0. ? 3. : 4.);
    float r = h1(cell + seed * 17. + side * 7.3);
    vec3 glass = mix(vec3(0.03, 0.05, 0.08), vec3(0.16, 0.27, 0.38), r * 0.7);
    vec3 warm = mix(vec3(1.0, 0.62, 0.24), vec3(0.6, 0.78, 1.0), step(0.86, h1(cell * 1.7 + seed)));
    if (y < 3.5 && vInfo.y > 0.5) {
      float sr = h1(vec2(cell.x, side) + seed * 3.); vec3 sgn = 0.55 + 0.45 * cos(6.2831 * (sr + vec3(0., 0.33, 0.67))); sgn = mix(vec3(dot(sgn, vec3(.33))), sgn, 0.75) * vec3(0.52, 0.46, 0.44);
      if (y > 2.75) { diffuseColor.rgb = sgn * 0.75; bEmis = sgn * uNight * 3.2 * step(0.25, sr); }
      else if (f.x > 0.08 && f.x < 0.92 && y > 0.35) { diffuseColor.rgb = glass + vec3(0.1, 0.08, 0.05); bGlass = 1.; { float wa_ = vn(vec2(u * 1.9, seed * 9.)), re_ = smoothstep(0.10, 0.16, abs(fract(y * 1.35) - 0.5)); bEmis = mix(vec3(1.0, 0.70, 0.36), vec3(0.85, 0.92, 1.0), step(0.7, sr)) * uNight * 0.85 * step(0.2, sr) * (0.35 + 0.65 * wa_) * mix(0.45, 1.0, re_) * (0.55 + 0.45 * smoothstep(0.3, 2.6, y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.26, 0.21) * (0.5 + wa_), 0.55 * re_); } }
      else diffuseColor.rgb = base * 0.7;
    } else if (f.x > 0.2 && f.x < 0.8 && f.y > 0.24 && f.y < 0.8 && y < vSz.y - 0.8) {
      vec2 w = vec2((f.x - 0.2) / 0.6, (f.y - 0.24) / 0.56); float ra = min(min(w.x, 1. - w.x) * cw * 0.6, min(w.y, 1. - w.y) * 1.79), kr = min(abs(w.x - 0.5) * cw * 0.6, abs(w.y - 0.68) * 1.79);
      if (ra < 0.085 || kr < 0.035) diffuseColor.rgb = vec3(0.80, 0.79, 0.76) * (ra < 0.02 ? 0.55 : 1.);
      else { float vh = step(0.45, r) * (1. - smoothstep(0.24, 0.30, abs(fract(w.x + 0.5) - 0.5) + 0.02 * sin(w.y * 9.))); diffuseColor.rgb = mix(glass, vec3(0.42, 0.41, 0.38), vh * 0.8); bGlass = 1.; float sl = smoothstep(0.80, 1., w.y) * 0.55 + smoothstep(0.88, 1., w.x) * 0.3; diffuseColor.rgb *= 1. - sl;
        bEmis = warm * uNight * step(1. - vInfo.w, h1(cell * 1.31 + seed * 7. + side)) * (0.9 + 1.5 * r) * (0.75 + 0.35 * w.y); }
    } else { diffuseColor.rgb = base * (0.93 + 0.1 * h1(vec2(cell.y, seed))); if (f.y < 0.06) diffuseColor.rgb *= 0.86;
      bool fz = y < vSz.y - 0.8 && y > 0.7; float lx_ = abs(f.x - 0.5); if (fz && f.y > 0.195 && f.y < 0.24 && lx_ < 0.34) diffuseColor.rgb = vec3(0.60, 0.58, 0.54); else if (fz && f.y > 0.15 && f.y < 0.195 && lx_ < 0.33) diffuseColor.rgb *= 0.74;
      if (vInfo.z > 2.5 && fz && h1(vec2(seed, 5.3)) < 0.42 && f.y > 0.24 && f.y < 0.8 && lx_ > 0.31 && lx_ < 0.445) { float lf = h1(vec2(seed, 8.8)); diffuseColor.rgb = (lf < 0.4 ? vec3(0.10, 0.20, 0.13) : lf < 0.7 ? vec3(0.24, 0.12, 0.07) : vec3(0.12, 0.18, 0.28)) * (0.82 + 0.18 * step(0.35, fract(y * 9.))); }
      if (y < 0.65) diffuseColor.rgb = mix(base, vec3(0.36, 0.34, 0.32), 0.75) * 0.8; }
  }
#if GFX > 1
  if (vNo.y < 0.5) diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 3.2, vLp.y));
#endif
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.14, bGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += bEmis;');
  };
  pbr(bmat, 'wand', { def: { HELL: '' }, env: 0.8 });
  const mt = new THREE.Matrix4(), col = new THREE.Color(), bq = new THREE.Quaternion(), bp = new THREE.Vector3(), bs = new THREE.Vector3(), bY = new THREE.Vector3(0, 1, 0);
  const kacheln = list => { const by = new Map(); for (const t of list) { const k = ck(t.x, t.z); let L = by.get(k); if (!L) by.set(k, L = []); L.push(t); } return [...by.values()]; };
  for (const L of kacheln(W.buildings.concat(W.teile))) {
    const n = L.length, bgeo = bgeo0.clone(), aS = new Float32Array(n * 3), aI = new Float32Array(n * 4), bm = new THREE.InstancedMesh(bgeo, bmat, n);
    L.forEach((b, i) => { const vw = b.vw ?? b.w, vd = b.vd ?? b.d; if (GFX > 2) dachWerte(b); const bh = b.hw ?? b.h; mt.compose(bp.set(b.x, (b.y0 || 0) + 0.06, b.z), bq.setFromAxisAngle(bY, b.vr ?? b.r ?? 0), bs.set(vw, bh, vd)); bm.setMatrixAt(i, mt); bm.setColorAt(i, col.set(b.col)); aS.set([vw, bh, vd], i * 3); aI.set([b.seed, b.shop, b.style, b.lit], i * 4); b.mesh = bm; b.mi = i; });
    bgeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(aS, 3)); bgeo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aI, 4));
    bm.userData.fest = true; bm.castShadow = bm.receiveShadow = true; bm.computeBoundingSphere(); bm.boundingSphere.radius += 40; scene.add(bm);
  }
  /* ---- Grafikstufe 2: weicher Schatten am Hausfuß ---- */
  const merk = (b, m, i) => { (b.extra || (b.extra = [])).push([m, i, new Float32Array(mt.elements)]); };
  if (GFX > 1) {
    const RAND = 2.6, sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const smat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'attribute vec2 aSz; varying vec2 vP; varying vec2 vS; void main(){ vP = position.xz * (aSz + ' + (RAND * 2).toFixed(1) + '); vS = aSz * 0.5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vP; varying vec2 vS; void main(){ vec2 d = abs(vP) - vS; float e = length(max(d, 0.0)); float a = 1.0 - smoothstep(0.0, ' + RAND.toFixed(1) + ', e); gl_FragColor = vec4(0.03, 0.04, 0.07, a * a * 0.30); }' });
    for (const L of kacheln(W.buildings.concat(W.teile))) { const geo = sg.clone(), aZ = new Float32Array(L.length * 2), m = new THREE.InstancedMesh(geo, smat, L.length);
      L.forEach((b, i) => { const vw = b.vw ?? b.w, vd = b.vd ?? b.d; mt.compose(bp.set(b.x, (b.y0 || 0) + 0.1, b.z), bq.setFromAxisAngle(bY, b.vr ?? b.r ?? 0), bs.set(vw + RAND * 2, 1, vd + RAND * 2)); m.setMatrixAt(i, mt); aZ[i * 2] = vw; aZ[i * 2 + 1] = vd; merk(b, m, i); });
      geo.setAttribute('aSz', new THREE.InstancedBufferAttribute(aZ, 2)); m.userData.fest = true; m.computeBoundingSphere(); m.renderOrder = 1; scene.add(m); }
  }
  /* ---- Grafikstufe 3: Dächer nach den Vermessungsdaten – Sattel-, Walm-, Zelt- und Pultdach mit gemessener Höhe und Firstrichtung, dazu Schornsteine ---- */
  if (GFX > 2) {
    const U = 0.5, tri = (L, a, b, c) => L.push(...a, ...b, ...c);
    const mkG = v => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const uv = []; for (let i = 0; i < v.length; i += 3) uv.push(v[i] + 0.5, v[i + 1]); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
    const A = [-U, 0, U], B = [U, 0, U], Cc = [U, 0, -U], D = [-U, 0, -U];
    const walm = t => { const F0 = [-U + t, 1, 0], F1 = [U - t, 1, 0], v = []; if (t < 0.49) { tri(v, A, B, F1); tri(v, A, F1, F0); tri(v, Cc, D, F0); tri(v, Cc, F0, F1); } else { tri(v, A, B, F0); tri(v, Cc, D, F0); } if (t > 0.01) { tri(v, B, Cc, F1); tri(v, D, A, F0); } return mkG(v); };
    const giebel = (() => { const v = []; tri(v, B, Cc, [U, 1, 0]); tri(v, D, A, [-U, 1, 0]); return mkG(v); })();
    const pult = (() => { const v = [], H0 = [-U, 1, -U], H1 = [U, 1, -U]; tri(v, A, B, H1); tri(v, A, H1, H0); return mkG(v); })();
    const pultW = (() => { const v = [], H0 = [-U, 1, -U], H1 = [U, 1, -U]; tri(v, Cc, D, H0); tri(v, Cc, H0, H1); tri(v, B, Cc, H1); tri(v, D, A, H0); return mkG(v); })();
    const kY = 0.55, kZ = U * (1 - kY), kT = 0.12, P1 = [U, kY, kZ], P2 = [U, kY, -kZ], P3 = [-U, kY, kZ], P4 = [-U, kY, -kZ], K0 = [-U + kT, 1, 0], K1 = [U - kT, 1, 0];
    const krueppel = (() => { const v = []; tri(v, A, B, P1); tri(v, A, P1, K1); tri(v, A, K1, K0); tri(v, A, K0, P3); tri(v, Cc, D, P4); tri(v, Cc, P4, K0); tri(v, Cc, K0, K1); tri(v, Cc, K1, P2); tri(v, P1, P2, K1); tri(v, P4, P3, K0); return mkG(v); })();
    const krueppelW = (() => { const v = []; tri(v, B, Cc, P2); tri(v, B, P2, P1); tri(v, D, A, P3); tri(v, D, P3, P4); return mkG(v); })();
    const mY = 0.62, mZ = 0.3, M1 = [U, mY, mZ], M2 = [U, mY, -mZ], M3 = [-U, mY, mZ], M4 = [-U, mY, -mZ], R0 = [-U, 1, 0], R1 = [U, 1, 0];
    const mansard = (() => { const v = []; tri(v, A, B, M1); tri(v, A, M1, M3); tri(v, M3, M1, R1); tri(v, M3, R1, R0); tri(v, Cc, D, M4); tri(v, Cc, M4, M2); tri(v, M2, M4, R0); tri(v, M2, R0, R1); return mkG(v); })();
    const mansardW = (() => { const v = []; tri(v, B, Cc, M2); tri(v, B, M2, R1); tri(v, B, R1, M1); tri(v, D, A, M3); tri(v, D, M3, R0); tri(v, D, R0, M4); return mkG(v); })();
    const mansardWalm = (() => { const xi = U - 0.12, I1 = [xi, mY, mZ], I2 = [xi, mY, -mZ], I3 = [-xi, mY, mZ], I4 = [-xi, mY, -mZ], S0 = [-xi + 0.28, 1, 0], S1 = [xi - 0.28, 1, 0], v = [];
      tri(v, A, B, I1); tri(v, A, I1, I3); tri(v, Cc, D, I4); tri(v, Cc, I4, I2); tri(v, B, Cc, I2); tri(v, B, I2, I1); tri(v, D, A, I3); tri(v, D, I3, I4);
      tri(v, I3, I1, S1); tri(v, I3, S1, S0); tri(v, I2, I4, S0); tri(v, I2, S0, S1); tri(v, I1, I2, S1); tri(v, I4, I3, S0); return mkG(v); })();
    const dmat = new THREE.MeshStandardMaterial({ roughness: 0.82 }), gmat = new THREE.MeshStandardMaterial({ roughness: 0.9 }), kg = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), kmat = new THREE.MeshStandardMaterial({ color: 0x8c5a48, roughness: 0.9 });
    dmat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDu = uv;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vDu;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= (0.94 + 0.06 * sin(vDu.y * 70.)) * (1.0 - 0.3 * smoothstep(0.93, 1.0, vDu.y)) * (1.0 - 0.18 * smoothstep(0.08, 0.0, vDu.y));'); };
    pbr(dmat, 'dach'); pbr(gmat, 'putz'); pbr(kmat, 'rau');
    const ZIEGEL = [0xa8452c, 0x9c3f2a, 0xb5513a, 0x46484e, 0x3a3c42, 0x7d4a36, 0x8a3a2a], WG = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45], GEO = { s: walm(0), z: walm(0.5), p: pult, k: krueppel, m: mansard, n: mansardWalm }, WAND = { s: giebel, p: pultW, k: krueppelW, m: mansardW }; WG.forEach((t, k) => GEO['w' + k] = walm(t));
    /* Dachfarbe: wo ein Luftbild vorliegt, stammt der Farbton von dort (auf Ziegelrot, Braun oder Schiefergrau beruhigt), sonst Zufall je Haus */
    const hsl = {}, dachFarbe = b => { if (b.dc) { col.set('#' + b.dc).getHSL(hsl); const rot = hsl.s > 0.1 && (hsl.h < 0.11 || hsl.h > 0.93); if (rot) col.setHSL(hsl.h, clamp(hsl.s * 2.2, 0.38, 0.62), clamp(hsl.l * 0.72, 0.26, 0.42)); else col.setHSL(hsl.h, Math.min(hsl.s, 0.12), clamp(hsl.l * 0.55, 0.16, 0.4)); return col; } return col.set(pick(ZIEGEL, hash(b.seed * 613 | 0, 2))).multiplyScalar(0.9 + hash(b.seed * 331 | 0, 7) * 0.2); };
    for (const L0 of kacheln(W.buildings.concat(W.teile))) {
      const nach = new Map(), KL = [], GL = [];
      for (const b of L0) { if (!b.dt) continue; let k = b.dt === 1 ? 's' : b.dt === 4 ? 'z' : b.dt === 3 ? 'p' : b.dt === 5 ? 'k' : b.dt === 6 ? 'm' : b.dt === 7 ? 'n' : 'w' + WG.reduce((m, t, i) => Math.abs(t - b.dm) < Math.abs(WG[m] - b.dm) ? i : m, 0); let l = nach.get(k); if (!l) nach.set(k, l = []); l.push(b);
        if (b.dt !== 3 && !b.teil && hash(b.seed * 977 | 0, 5) < 0.75 && Math.min(b.w, b.d) > 4) KL.push(b);
        if (b.dg && b.dt !== 3) for (const g of b.dg) GL.push([b, g[0], g[1]]); }
      const fertig = m => { m.userData.fest = true; m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.boundingSphere.radius += 40; scene.add(m); };
      for (const [k, L] of nach) {
        const md = new THREE.InstancedMesh(GEO[k], dmat, L.length), wg = WAND[k] || null, mg = wg ? new THREE.InstancedMesh(wg, gmat, L.length) : null;
        L.forEach((b, i) => { const r = b.dr_, ueb = k === 'p' ? 0.5 : 0.9;
          mt.compose(bp.set(b.x, (b.y0 || 0) + 0.06 + b.hw - 0.12, b.z), bq.setFromAxisAngle(bY, r), bs.set(b.dl + (k === 's' ? 0.5 : ueb), b.dh + 0.12, b.dk + ueb)); md.setMatrixAt(i, mt); md.setColorAt(i, dachFarbe(b)); merk(b, md, i);
          if (mg) { mt.compose(bp.set(b.x, (b.y0 || 0) + 0.06 + b.hw, b.z), bq, bs.set(b.dl, b.dh, b.dk)); mg.setMatrixAt(i, mt); mg.setColorAt(i, col.set(b.col)); merk(b, mg, i); } });
        fertig(md); if (mg) fertig(mg); }
      if (KL.length) { const mk_ = new THREE.InstancedMesh(kg, kmat, KL.length);
        KL.forEach((b, i) => { const r = b.dr_, frei = b.dl * (b.dt === 1 ? 0.6 : Math.max(0.05, 0.9 - 2 * (b.dt === 4 ? 0.5 : b.dm)) * 0.6), ox = (hash(b.seed * 127 | 0, 1) - 0.5) * frei, oz = (hash(b.seed * 53 | 0, 4) < 0.5 ? -1 : 1) * b.dk * 0.14, c = Math.cos(r), s = Math.sin(r);
          mt.compose(bp.set(b.x + ox * c + oz * s, (b.y0 || 0) + 0.06 + b.hw + b.dh * 0.5, b.z - ox * s + oz * c), bq.setFromAxisAngle(bY, r), bs.set(0.6, b.dh * 0.5 + 0.9, 0.6)); mk_.setMatrixAt(i, mt); merk(b, mk_, i); });
        fertig(mk_); }
      if (GL.length) { const gk = new THREE.InstancedMesh(kg, gmat, GL.length), gd = new THREE.InstancedMesh(GEO.s, dmat, GL.length);      // Gauben und Zwerchgiebel an ihren vermessenen Orten
        GL.forEach(([b, lx, lz], i) => { const c = Math.cos(b.r), s = Math.sin(b.r), laengsX = Math.abs(Math.sin(b.dr_ - b.r)) < 0.5, quer = laengsX ? lz : lx, f = clamp(Math.abs(quer) / (b.dk / 2), 0.12, 0.85), ys = b.hw + b.dh * (1 - f), tief = Math.min(2.8, b.dk * 0.3), breit = 2.3, hk = b.dh * 0.3 + 1.0;
          const px = b.x + lx * c + lz * s, pz = b.z - lx * s + lz * c;
          mt.compose(bp.set(px, (b.y0 || 0) + 0.06 + ys - b.dh * 0.3, pz), bq.setFromAxisAngle(bY, b.dr_), bs.set(breit, hk, tief)); gk.setMatrixAt(i, mt); gk.setColorAt(i, col.set(b.col)); merk(b, gk, i);
          mt.compose(bp.set(px, (b.y0 || 0) + 0.06 + ys - b.dh * 0.3 + hk - 0.05, pz), bq.setFromAxisAngle(bY, b.dr_ + Math.PI / 2), bs.set(tief + 0.4, 0.75, breit + 0.5)); gd.setMatrixAt(i, mt); gd.setColorAt(i, dachFarbe(b)); merk(b, gd, i); });
        fertig(gk); fertig(gd); }
    }
  }

  /* ---- Fels: Steilhänge aus dem Geländemodell als Blöcke; Hangschattierung über dem flachen Boden ---- */
  const FE = HO ? [] : (D.fels || []).map(f => ({ x: f[0], z: f[1], f })); if (FE.length) {
    const fgeo = new THREE.CylinderGeometry(0.36, 0.62, 1, 6).translate(0, 0.5, 0), fmat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), FC = [0x8d8579, 0x7b746a, 0x9a8f80, 0x6f6a62, 0x86796a];
    for (const L of kacheln(FE)) { const fm = new THREE.InstancedMesh(fgeo, fmat, L.length); L.forEach((e, i) => { const f = e.f, h = Math.round(f[0] * 3 + f[1]); mt.makeRotationY(f[4]).scale(bs.set(f[2], f[3], f[2])).setPosition(f[0], 0, f[1]); fm.setMatrixAt(i, mt); fm.setColorAt(i, col.set(pick(FC, hash(h, 5))).multiplyScalar(0.85 + hash(h, 9) * 0.3)); }); fm.castShadow = fm.receiveShadow = true; fm.computeBoundingSphere(); scene.add(fm); }
  }
  wahrBauen(scene, W, addOBB); for (const o of W.buildings) if (o.eigen) { o.aus = true; gebZeigen(o, true); }
  if (!HO) new THREE.TextureLoader().load('relief.jpg', rt => { rt.colorSpace = THREE.SRGBColorSpace; rt.anisotropy = 4;
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(W.sx, W.sz).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor }));
    rm.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = max(0.5 + (diffuseColor.rgb - 0.5) * 0.85, vec3(0.3));'); };      // Steilhänge nicht bis ins Schwarze abdunkeln
    rm.position.set(W.sx / 2, 0.075, W.sz / 2); rm.renderOrder = -1; scene.add(rm); });

  /* ---- Bäume ---- */
  const T0 = W.trees.filter(t => t.t === 0), T1 = W.trees.filter(t => t.t === 1), T2 = W.trees.filter(t => t.t === 2);
  const leaf = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: GFX < 1 }), aut = [0x4f7a2f, 0x5d8a33, 0x6b8f2e, 0x8a9a2e, 0xc9a227, 0xd08a1f, 0xc8641f, 0x55803a, 0xb5522a];
  const inst = (geo, mat, list, f) => { for (const L of kacheln(list)) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((t, i) => f(t, i, m)); m.castShadow = true; m.computeBoundingSphere(); scene.add(m); } };
  const ico = new THREE.IcosahedronGeometry(1, GFX > 0 ? 2 : G.isTouch ? 0 : 1); { const p = ico.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.36 * hash(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } ico.computeVertexNormals(); if (GFX > 0) { const nn = ico.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) + 0.25, p.getZ(i)).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } } }
  /* Laubkrone aus mehreren Ballen, Tanne aus vier Lagen: dieselbe Zahl an Bäumen, aber mit Form; dunkler zum Inneren und nach unten */
  const vb = L => { let n = 0; for (const g of L) n += g.attributes.position.count; const P = new Float32Array(n * 3), N_ = new Float32Array(n * 3), F = new Float32Array(n * 3); let o = 0; for (const g of L) { const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++, o++) { P.set([p.getX(i), p.getY(i), p.getZ(i)], o * 3); N_.set([q.getX(i), q.getY(i), q.getZ(i)], o * 3); const k = g.userData.k(p.getX(i), p.getY(i), p.getZ(i)); F.set([k, k, k], o * 3); } g.dispose(); } const G_ = new THREE.BufferGeometry(); G_.setAttribute('position', new THREE.BufferAttribute(P, 3)); G_.setAttribute('normal', new THREE.BufferAttribute(N_, 3)); G_.setAttribute('color', new THREE.BufferAttribute(F, 3)); return G_; };
  const kroneBau = fein => vb([[0, 0.18, 0, 0.74], [0.52, -0.12, 0.18, 0.54], [-0.46, -0.06, 0.34, 0.56], [-0.18, -0.16, -0.54, 0.55], [0.34, 0.24, -0.34, 0.50], [0.02, 0.66, 0.10, 0.46]].map(([x, y, z, r], k) => { const g = new THREE.IcosahedronGeometry(r, k === 0 || fein ? 1 : 0), p = g.attributes.position, q = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), f = 0.86 + 0.28 * hash(Math.round(a * 60) + k * 7, Math.round(b * 60), Math.round(c * 60)); v.set(a, b, c).normalize().multiplyScalar(0.8).add(new THREE.Vector3(a * f + x, b * f + y + 0.2, c * f + z).normalize()).normalize(); p.setXYZ(i, a * f + x, b * f + y, c * f + z); q.setXYZ(i, v.x, v.y, v.z); } g.userData.k = (a, b, c) => clamp(0.42 + 0.42 * (b + 0.5) + 0.25 * Math.hypot(a, c), 0.4, 1.15); return g; })), krone = kroneBau(GFX > 1 && !matchMedia('(pointer:coarse)').matches), busch = kroneBau(false);
  const tanne = vb([[0, 0.42, 1.55], [0.2, 0.40, 1.22], [0.42, 0.34, 0.90], [0.66, 0.34, 0.56]].map(([y, h, r]) => { const g = new THREE.ConeGeometry(r, h, 11, 1, true).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.13 * Math.cos(a * 11 + y * 9) * 1.0; p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f); } g.computeVertexNormals(); g.translate(0, y + h / 2, 0); g.userData.k = (a, b, c) => clamp(0.35 + 0.75 * Math.hypot(a, c) / r, 0.35, 1.1); return g; }));
  leaf.vertexColors = true; leaf.side = THREE.DoubleSide; pbr(leaf, 'laub');
  inst(krone, leaf, T0, (t, i, m) => { const r = 2.5 * t.s; mt.makeRotationY(t.r * 6).scale(new THREE.Vector3(r, r * 0.7, r)).setPosition(t.x, 3.2 + r * 0.5, t.z); m.setMatrixAt(i, mt); m.setColorAt(i, col.set(pick(aut, t.r)).multiplyScalar(0.8 + hash(i, 3) * 0.4)); });
  inst(new THREE.CylinderGeometry(0.16, 0.26, 1, 5, 1, true).translate(0, 0.5, 0), pbr(new THREE.MeshStandardMaterial({ color: 0x5d4a3a, roughness: 1 }), 'rau'), T0.concat(T1), (t, i, m) => { mt.makeScale(t.s, t.t ? 1.2 : 3.6 + t.s, t.s).setPosition(t.x, 0.15, t.z); m.setMatrixAt(i, mt); });
  inst(tanne, leaf, T1, (t, i, m) => { mt.makeScale(1.25 * t.s, 8.5 * t.s, 1.25 * t.s).setPosition(t.x, 0.9, t.z); m.setMatrixAt(i, mt); m.setColorAt(i, col.set(0x2c4f30).multiplyScalar(0.8 + t.r * 0.4)); });
  inst(busch, leaf, T2, (t, i, m) => { mt.makeScale(1.05 * t.s, 0.8 * t.s, 1.05 * t.s).setPosition(t.x, 0.7, t.z); m.setMatrixAt(i, mt); m.setColorAt(i, col.set(pick([0x4c7a34, 0x3f6b2e, 0x7a8f2e], t.r))); });

  /* ---- Laternen-Lichtkegel, Ampeln, Leuchtreklamen ---- */
  const gt = tex(64, (c, s) => { const gr = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(0.35, 'rgba(255,190,110,.42)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, s, s); });
  W.glowTex = gt; const gm = fleck(lampe(new THREE.MeshBasicMaterial({ map: gt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false })), 1.3, 60);
  { const GL = [], ggeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); for (let i = 0; i < W.glows.length; i += 2) GL.push({ x: W.glows[i], z: W.glows[i + 1] }); for (const L of kacheln(GL)) { const gl = new THREE.InstancedMesh(ggeo, gm, L.length); L.forEach((e, i) => { const gx = (hy(e.x + 3, e.z) - hy(e.x - 3, e.z)) / 6, gz = (hy(e.x, e.z + 3) - hy(e.x, e.z - 3)) / 6; mt.set(19, 0, 0, e.x, 19 * gx, 1, 19 * gz, 0.24, 0, 0, 19, e.z, 0, 0, 0, 1); gl.setMatrixAt(i, mt); }); gl.renderOrder = 2; gl.computeBoundingSphere(); scene.add(gl); } }
  { const lb = W.lampMat = lampe(new THREE.MeshBasicMaterial({ color: 0xffc070 }), 7); lb.visible = false; const lg = new THREE.BoxGeometry(0.5, 0.1, 0.5).translate(0, 6.88, 0); for (const L of kacheln(W.lampen || [])) { const m = new THREE.InstancedMesh(lg, lb, L.length); L.forEach((e, i) => { mt.makeTranslation(e.x, 0, e.z); m.setMatrixAt(i, mt); }); m.computeBoundingSphere(); scene.add(m); } } W.glowMat = gm;
  const heads = []; for (const L of W.lights) for (const h of L.heads) heads.push({ L, h });
  const lm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.30, 10, 8), lampe(new THREE.MeshBasicMaterial({ toneMapped: false }), 6), heads.length); heads.forEach((o, i) => { mt.makeTranslation(o.h.x, 5.9, o.h.z); lm.setMatrixAt(i, mt); lm.setColorAt(i, col.set(0xff0000)); }); lm.frustumCulled = false; scene.add(lm);
  const LC = [new THREE.Color(0x22ff66), new THREE.Color(0xffc21a), new THREE.Color(0xff2a1a)];
  W.updateLights = () => { heads.forEach((o, i) => lm.setColorAt(i, LC[lightState(o.L, o.h.ax)])); lm.instanceColor.needsUpdate = true; };
  if (W.signs.length) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d');
    const S = [['Achat', 'EDELSTEINE', '#7a1830', '#f2b01e'], ['Braten', 'SPIESSBRATEN', '#3a1410', '#f2b01e'], ['Brot', 'BÄCKEREI', '#f4ead2', '#7a3b1a'], ['Gold', 'SCHMUCK', '#1c2a5a', '#f2d27a'], ['Kaffee', 'CAFÉ NAHE', '#2e8b57', '#fff'], ['myhood', 'IDAR-OBERSTEIN', '#0b1020', '#19b5a5'], ['Markt', 'WOCHENMARKT', '#c8203a', '#f4ead2'], ['Kino', 'LICHTSPIELE', '#19b5a5', '#0b1020']];
    S.forEach((s, i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; c.fillStyle = s[2]; c.fillRect(x, y, 256, 256); c.strokeStyle = s[3]; c.lineWidth = 8; c.strokeRect(x + 10, y + 10, 236, 236); c.fillStyle = s[3]; c.textAlign = 'center'; c.font = '800 64px Rubik, sans-serif'; c.fillText(s[0], x + 128, y + 130, 216); c.font = '700 30px Rubik, sans-serif'; c.fillText(s[1], x + 128, y + 200, 216); });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const p = [], u = [], ix = [];
    W.signs.forEach((s, k) => { const hw = s.w / 2, u0 = (s.i % 4) / 4, v0 = 1 - (Math.floor(s.i / 4) + 1) / 2; const sy_ = s.y; s = { ...s, y: sy_ + hy(s.x, s.z) }; p.push(s.x - hw, s.y + 0.5, s.z + hw * 0.55, s.x + hw, s.y + 0.5, s.z + hw * 0.55, s.x + hw, s.y + 3.4, s.z - hw * 0.55, s.x - hw, s.y + 3.4, s.z - hw * 0.55); u.push(u0, v0, u0 + 0.25, v0, u0 + 0.25, v0 + 0.5, u0, v0 + 0.5); ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); sg.setIndex(ix);
    W.signMat = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); scene.add(new THREE.Mesh(sg, W.signMat));
  }


  /* ---- Gelände: alles, was als Instanz frei in der Welt steht (Bäume, Felsen, Lichtkegel, Ampellichter), auf seine Geländehöhe setzen ---- */
  if (HO) { const hm = new THREE.Matrix4(); for (const o of scene.children) { if (vorher.has(o) || !o.isInstancedMesh || o.userData.fest) continue; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, hm); hm.elements[13] += hy(hm.elements[12], hm.elements[14]); o.setMatrixAt(i, hm); } o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); } }

  /* ---- Stadtplan ---- */
  const S = W.mapS, O = W.mapO, mc = document.createElement('canvas'); mc.width = Math.ceil((W.sx + O * 2) * S); mc.height = Math.ceil((W.sz + O * 2) * S); const c = mc.getContext('2d');
  c.fillStyle = '#1a1d24'; c.fillRect(0, 0, mc.width, mc.height); c.fillStyle = '#2b3a2c'; c.fillRect(O * S, O * S, W.sx * S, W.sz * S);
  const poly = (a, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < a.length; i += 6) { c.moveTo((a[i] + O) * S, (a[i + 1] + O) * S); c.lineTo((a[i + 2] + O) * S, (a[i + 3] + O) * S); c.lineTo((a[i + 4] + O) * S, (a[i + 5] + O) * S); c.closePath(); } c.fill(); };
  if (D.acker1) { poly(D.acker1, '#6b6a3a'); poly(D.acker2, '#57552f'); poly(D.gewerbe, '#3c3f45'); poly(D.bruch, '#5a5856'); poly(D.garten, '#4f7a42'); poly(D.hof, '#5e5340'); }
  poly(D.wald, '#24512d'); poly(D.gruen, '#3b6b3c'); poly(D.wasser, '#2a6d8f'); if (D.bach) poly(D.bach, '#3a86a8'); poly(D.zone, '#8a7f6a');
  c.lineCap = 'round'; for (const pass of [0, 1]) for (const e of ED) { const A = NO[e.a], B = NO[e.b]; if (pass === 0 ? e.auto : !e.auto) continue; c.strokeStyle = e.auto ? (e.w >= 14 ? '#a9b0bd' : '#737a88') : '#5b5f55'; c.lineWidth = Math.max(1, (e.auto ? e.w : 2.2) * S); c.beginPath(); c.moveTo((A.x + O) * S, (A.z + O) * S); c.lineTo((B.x + O) * S, (B.z + O) * S); c.stroke(); }
  for (const b of W.buildings.concat(W.teile)) { c.save(); c.translate((b.x + O) * S, (b.z + O) * S); c.rotate(-b.r); c.fillStyle = b.style === 3 ? '#8a6a55' : b.style === 1 ? '#7d8087' : '#5c606b'; c.fillRect(-b.w / 2 * S, -b.d / 2 * S, b.w * S, b.d * S); c.restore(); }
  W.map = mc; ortFertig(scene);
}
