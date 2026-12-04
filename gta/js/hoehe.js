// myhood – Gelände: Vermessungshöhen als Dreiecksraster. Jede Bodenfläche wird an den Rasterkanten zerschnitten, damit sie exakt auf dem Gelände liegt.
import { THREE } from './core.js';

export const Hoehe = { innen: null, an: false, g: 1, nx: 0, nz: 0, H: null, K: null, GX: null, GZ: null, quelle: '' };
/** lädt hoehe.json (PNG: rot/grün = Höhe in cm über der Basis, blau = Bodenart); fehlt die Datei, bleibt die Welt flach */
export async function ladeHoehe() {
  if (new URLSearchParams(location.search).get('h') === '0') return;
  try {
    const d = await (await fetch('hoehe.json')).json(), im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = d.bild; });
    const cv = document.createElement('canvas'); cv.width = d.nx; cv.height = d.nz; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0); const px = cx.getImageData(0, 0, d.nx, d.nz).data, n = d.nx * d.nz;
    const H = new Float32Array(n), K = new Uint8Array(n); let mn = 1e9; for (let i = 0; i < n; i++) { H[i] = (px[i * 4] * 256 + px[i * 4 + 1]) * d.f; K[i] = px[i * 4 + 2]; if (H[i] < mn) mn = H[i]; }
    for (let i = 0; i < n; i++) H[i] -= mn;
    let HW = H; if (d.damm) { try { const im2 = new Image(); await new Promise((ok, no) => { im2.onload = ok; im2.onerror = no; im2.src = d.damm; }); cx.drawImage(im2, 0, 0); const p2 = cx.getImageData(0, 0, d.nx, d.nz).data; HW = new Float32Array(n); for (let i = 0; i < n; i++) HW[i] = H[i] - p2[i * 4] * 10 * d.f; } catch (e) { HW = H; } }      // Wasserhöhe: der gewachsene Boden ohne die Dämme der Straßen      // der tiefste Punkt der Karte liegt auf null
    const GX = new Float32Array(n), GZ = new Float32Array(n), g = d.g; for (let j = 0; j < d.nz; j++) for (let i = 0; i < d.nx; i++) { const a = j * d.nx + i, il = Math.max(0, i - 1), ir = Math.min(d.nx - 1, i + 1), ju = Math.max(0, j - 1), jo = Math.min(d.nz - 1, j + 1); GX[a] = (H[j * d.nx + ir] - H[j * d.nx + il]) / ((ir - il) * g); GZ[a] = (H[jo * d.nx + i] - H[ju * d.nx + i]) / ((jo - ju) * g); }
    Object.assign(Hoehe, { kh: d.kh || null, mn, f: d.f, an: true, g, nx: d.nx, nz: d.nz, H, HW, K, GX, GZ, quelle: d.quelle, null0: d.basis + mn / (d.f * 100) });
  } catch (e) { console.warn('Höhendaten nicht geladen – die Welt bleibt flach', e); }
}
/** Geländehöhe an einem Punkt: eben innerhalb jedes Rasterdreiecks (Diagonale von links oben nach rechts unten) */
/* ---- Fahrbahnen: jede Straße hat ihr eigenes glattes Längsprofil (Höhe je Knoten, dazwischen gerade, quer eben). In ihrem Bereich gilt dieses Profil, nicht das grobe Geländenetz – so gibt es keine Knicke quer über die Fahrbahn. ---- */
const SZ = 48, sgrid = new Map(), AUTOS = new Set(['primary', 'primary_link', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street']), NEBEN = new Set(['service', 'pedestrian', 'track']); let SE = 0;
export function strassenSetzen(D) {
  sgrid.clear(); SE = 0; if (!Hoehe.an || !Hoehe.kh) return; const kh = Hoehe.kh, K = D.knoten;
  for (const k of D.kanten) { const art = D.arten[k[2]], auto = AUTOS.has(art); if (!auto && !NEBEN.has(art)) continue; if (kh[k[0]] < 0 || kh[k[1]] < 0) continue;
    const ax = K[k[0]][0], az = K[k[0]][1], bx = K[k[1]][0], bz = K[k[1]][1], len = Math.hypot(bx - ax, bz - az); if (len < 0.01) continue; const rim = k[3] / 2 + (auto ? 10.5 : 3.5), fall = auto ? 7 : 4;
    const e = { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len, ha: kh[k[0]] * Hoehe.f - Hoehe.mn, hb: kh[k[1]] * Hoehe.f - Hoehe.mn, rim, fall, gw: auto ? 1 : 0.002 }; SE++;
    for (let cx = Math.floor((Math.min(ax, bx) - rim) / SZ); cx <= Math.floor((Math.max(ax, bx) + rim) / SZ); cx++) for (let cz = Math.floor((Math.min(az, bz) - rim) / SZ); cz <= Math.floor((Math.max(az, bz) + rim) / SZ); cz++) { const key = cx * 8192 + cz; let L = sgrid.get(key); if (!L) sgrid.set(key, L = []); L.push(e); } }
}
const _st = { h: 0, s: 0 };
/** Fahrbahnhöhe und Zugehörigkeit (0 = freies Gelände, 1 = auf Fahrbahn oder Gehweg) an einem Punkt */
export function strasse(x, z) { _st.s = 0; if (!SE) return _st; const L = sgrid.get(Math.floor(x / SZ) * 8192 + Math.floor(z / SZ)); if (!L) return _st; let sw = 0, sh = 0, sm = 0;
  for (let i = 0; i < L.length; i++) { const e = L[i], px = x - e.ax, pz = z - e.az; let t = px * e.dx + pz * e.dz; if (t < 0) t = 0; else if (t > e.len) t = e.len; const qx = px - e.dx * t, qz = pz - e.dz * t, d2 = qx * qx + qz * qz; if (d2 >= e.rim * e.rim) continue;
    let gg = (e.rim - Math.sqrt(d2)) / e.fall; if (gg > 1) gg = 1; const w = gg * gg * e.gw; sw += w; sh += w * (e.ha + (e.hb - e.ha) * t / e.len); if (gg > sm) sm = gg; }
  if (sw > 0) { _st.h = sh / sw; _st.s = sm * sm * (3 - 2 * sm); } return _st; }
export function hy(x, z, H_) { const r = hyRoh(x, z, H_); if (H_ || !SE) return r; const st = strasse(x, z); return st.s > 0 ? r + (st.h - r) * st.s : r; }
function hyRoh(x, z, H_) {
  if (!Hoehe.an) return 0; const g = Hoehe.g, nx = Hoehe.nx; let fx = x / g, fz = z / g; if (fx < 0) fx = 0; else if (fx > nx - 1.0001) fx = nx - 1.0001; if (fz < 0) fz = 0; else if (fz > Hoehe.nz - 1.0001) fz = Hoehe.nz - 1.0001;
  const i = fx | 0, j = fz | 0, a = j * nx + i, H = H_ || Hoehe.H, h00 = H[a]; fx -= i; fz -= j;
  return fx >= fz ? h00 + fx * (H[a + 1] - h00) + fz * (H[a + nx + 1] - H[a + 1]) : h00 + fx * (H[a + nx + 1] - H[a + nx]) + fz * (H[a + nx] - h00);
}
/** Höhe, auf der gerade gespielt wird: im Haus der Hausboden, sonst das Gelände */
/* Befestigte Flächen über dem Gelände (Einfahrten am Hang): ebene Platte mit Stützmauer, auf der Wagen und Leute stehen */
const PADS = new Map(), PZ = 12;
export function padNeu(pd) { const r = Math.hypot(pd.hl, pd.hw) + 0.5; for (let i = Math.floor((pd.x - r) / PZ); i <= Math.floor((pd.x + r) / PZ); i++) for (let j = Math.floor((pd.z - r) / PZ); j <= Math.floor((pd.z + r) / PZ); j++) { const k = i * 4096 + j; let L = PADS.get(k); if (!L) PADS.set(k, L = []); L.push(pd); } }
function padH(x, z, h) { const L = PADS.get(Math.floor(x / PZ) * 4096 + Math.floor(z / PZ)); if (!L) return h; for (const p of L) { const dx = x - p.x, dz = z - p.z, u = dx * p.c + dz * p.s, w = -dx * p.s + dz * p.c; if (u >= -p.hl && u <= p.hl && w >= -p.hw && w <= p.hw) { const t = p.hm + p.sl * u; if (t > h) h = t; } } return h; }
export function boden(x, z) { return Hoehe.innen !== null && Hoehe.innen !== undefined ? Hoehe.innen : PADS.size ? padH(x, z, hy(x, z)) : hy(x, z); }
/** geglättete Neigung (dh/dx, dh/dz) – für Schattierung und für die Lage von Fahrzeugen */
export function hNeig(x, z, out) {
  if (!Hoehe.an) { out.x = 0; out.z = 0; return out; } const g = Hoehe.g, nx = Hoehe.nx; let fx = x / g, fz = z / g; if (fx < 0) fx = 0; else if (fx > nx - 1.0001) fx = nx - 1.0001; if (fz < 0) fz = 0; else if (fz > Hoehe.nz - 1.0001) fz = Hoehe.nz - 1.0001;
  const i = fx | 0, j = fz | 0, a = j * nx + i; fx -= i; fz -= j; const w00 = (1 - fx) * (1 - fz), w10 = fx * (1 - fz), w01 = (1 - fx) * fz, w11 = fx * fz, X = Hoehe.GX, Z = Hoehe.GZ;
  out.x = X[a] * w00 + X[a + 1] * w10 + X[a + nx] * w01 + X[a + nx + 1] * w11; out.z = Z[a] * w00 + Z[a + 1] * w10 + Z[a + nx] * w01 + Z[a + nx + 1] * w11; return out;
}
/** Neigung des einen Rasterdreiecks unter dem Punkt (ungeglättet) – so liegt ein Wagen genau auf der Fläche */
export function hFlach(x, z, out) {
  if (!Hoehe.an) { out.x = 0; out.z = 0; return out; } const g = Hoehe.g, nx = Hoehe.nx; let fx = x / g, fz = z / g; if (fx < 0) fx = 0; else if (fx > nx - 1.0001) fx = nx - 1.0001; if (fz < 0) fz = 0; else if (fz > Hoehe.nz - 1.0001) fz = Hoehe.nz - 1.0001;
  const i = fx | 0, j = fz | 0, a = j * nx + i, H = Hoehe.H; fx -= i; fz -= j;
  if (fx >= fz) { out.x = (H[a + 1] - H[a]) / g; out.z = (H[a + nx + 1] - H[a + 1]) / g; } else { out.x = (H[a + nx + 1] - H[a + nx]) / g; out.z = (H[a + nx] - H[a]) / g; } return out;
}

/* ---- Zerschneiden: ein Dreieck (x,z) wird an Rasterlinien und Diagonalen geteilt; jede Ecke trägt ihre Gewichte im Ausgangsdreieck ---- */
const PA = new Float64Array(5 * 24), PB = new Float64Array(5 * 24), PC = new Float64Array(5 * 24);
function halb(src, n, dst, a, c, d) {      // behält a*x + c*z + d >= 0
  let m = 0; for (let i = 0; i < n; i++) { const o = i * 5, p = ((i + 1) % n) * 5, s0 = a * src[o] + c * src[o + 1] + d, s1 = a * src[p] + c * src[p + 1] + d;
    if (s0 >= 0) { for (let k = 0; k < 5; k++) dst[m * 5 + k] = src[o + k]; m++; }
    if ((s0 > 0 && s1 < 0) || (s0 < 0 && s1 > 0)) { const t = s0 / (s0 - s1); for (let k = 0; k < 5; k++) dst[m * 5 + k] = src[o + k] + (src[p + k] - src[o + k]) * t; m++; } }
  return m;
}
/** ruft stueck(poly, n) für jedes Teilvieleck auf, das ganz in einem Rasterdreieck liegt */
export function schneide(ax, az, bx, bz, cx, cz, stueck) {
  const g = Hoehe.g, e = 1e-7, mnx = Math.min(ax, bx, cx), mxx = Math.max(ax, bx, cx), mnz = Math.min(az, bz, cz), mxz = Math.max(az, bz, cz);
  const i0 = Math.min(Hoehe.nx - 2, Math.max(0, Math.floor(mnx / g + e))), i1 = Math.max(i0, Math.min(Hoehe.nx - 2, Math.floor(mxx / g - e))), j0 = Math.min(Hoehe.nz - 2, Math.max(0, Math.floor(mnz / g + e))), j1 = Math.max(j0, Math.min(Hoehe.nz - 2, Math.floor(mxz / g - e)));
  PA[0] = ax; PA[1] = az; PA[2] = 1; PA[3] = 0; PA[4] = 0; PA[5] = bx; PA[6] = bz; PA[7] = 0; PA[8] = 1; PA[9] = 0; PA[10] = cx; PA[11] = cz; PA[12] = 0; PA[13] = 0; PA[14] = 1;
  if (i1 === i0 && j1 === j0) { const x0 = i0 * g, z0 = j0 * g, da = (ax - x0) - (az - z0), db = (bx - x0) - (bz - z0), dc = (cx - x0) - (cz - z0); if ((da >= -1e-6 && db >= -1e-6 && dc >= -1e-6) || (da <= 1e-6 && db <= 1e-6 && dc <= 1e-6)) { stueck(PA, 3); return; } }
  for (let i = i0; i <= i1; i++) { const x0 = i * g; let n = 3, src = PA;      // die erste und die letzte Spalte bleiben nach außen offen: was über den Kartenrand ragt, gehört zur Randzelle
    if (i > i0) { n = halb(src, n, PB, 1, 0, -x0); src = PB; if (n < 3) continue; }
    if (i < i1) { const dst = src === PB ? PC : PB; n = halb(src, n, dst, -1, 0, x0 + g); src = dst; if (n < 3) continue; }
    for (let k = 0; k < n * 5; k++) SXB[k] = src[k]; const nS = n;
    for (let j = j0; j <= j1; j++) { const z0 = j * g; n = nS; src = SXB;
      if (j > j0) { n = halb(src, n, PB, 0, 1, -z0); src = PB; if (n < 3) continue; }
      if (j < j1) { const dst = src === PB ? PC : PB; n = halb(src, n, dst, 0, -1, z0 + g); src = dst; if (n < 3) continue; }
      for (let k = 0; k < n * 5; k++) TB[k] = src[k];
      let m = halb(TB, n, PB, 1, -1, -x0 + z0); if (m >= 3) stueck(PB, m);
      m = halb(TB, n, PC, -1, 1, x0 - z0); if (m >= 3) stueck(PC, m);
    } }
}
const SXB = new Float64Array(5 * 24), TB = new Float64Array(5 * 24);

/* ---- wachsender Puffer für fertige Dreiecke ---- */
class Aus { constructor(n) { this.n = 0; this.cap = Math.max(64, n); this.p = new Float32Array(this.cap * 3); this.no = new Float32Array(this.cap * 3); this.u = new Float32Array(this.cap * 2); this.c = new Float32Array(this.cap * 3); }
  platz(k) { if (this.n + k <= this.cap) return; const cap = Math.max(this.cap * 2, this.n + k); for (const [f, s] of [['p', 3], ['no', 3], ['u', 2], ['c', 3]]) { const a = new Float32Array(cap * s); a.set(this[f].subarray(0, this.n * s)); this[f] = a; } this.cap = cap; }
  geo() { const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.no.slice(0, n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, n * 3), 3)); return g; } }
const nv = { x: 0, z: 0 };
/** baut aus einem GeoB die fertige Geometrie: Bodenflächen zerschnitten aufs Gelände, alles Übrige Ecke für Ecke angehoben; gb.fx markiert Ecken, die schon ihre Endhöhe haben */
export function bauen(gb) {
  const HA = gb.wasser ? Hoehe.HW : Hoehe.H, P = gb.p, N = gb.n, U = gb.u, Cc = gb.c, IX = gb.ix, fx = gb.fx || [], A = new Aus(IX.length * 2), tm = gb.tmap = new Uint32Array(IX.length / 3 + 1);
  for (let t = 0; t < IX.length; t += 3) { tm[t / 3] = A.n; const a = IX[t], b = IX[t + 1], c = IX[t + 2], ya = P[a * 3 + 1], yb = P[b * 3 + 1], yc = P[c * 3 + 1];
    if (!fx[a] && N[a * 3 + 1] > 0.9 && ya < 0.4 && yb < 0.4 && yc < 0.4 && ya > -0.5) {
      const ecke = (x, z, w0, w1, w2) => { A.platz(1); const o = A.n; hNeig(x, z, nv); const l = 1 / Math.hypot(nv.x, 1, nv.z);
        A.p[o * 3] = x; A.p[o * 3 + 1] = ya * w0 + yb * w1 + yc * w2 + hy(x, z, gb.wasser ? HA : undefined); A.p[o * 3 + 2] = z; A.no[o * 3] = -nv.x * l; A.no[o * 3 + 1] = l; A.no[o * 3 + 2] = -nv.z * l;
        A.u[o * 2] = U[a * 2] * w0 + U[b * 2] * w1 + U[c * 2] * w2; A.u[o * 2 + 1] = U[a * 2 + 1] * w0 + U[b * 2 + 1] * w1 + U[c * 2 + 1] * w2; A.c[o * 3] = Cc[a * 3]; A.c[o * 3 + 1] = Cc[a * 3 + 1]; A.c[o * 3 + 2] = Cc[a * 3 + 2]; A.n++; };
      const noetig = (u, v) => { const l = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2; return l > 16 && Math.abs(hy((u[0] + v[0]) / 2, (u[1] + v[1]) / 2) - (hy(u[0], u[1]) + hy(v[0], v[1])) / 2) > 0.03 ? l : 0; };      // ob eine Kante geteilt wird, hängt nur von der Kante ab – so teilen beide Nachbarn gleich und es bleibt kein Spalt
      const teil = (p, q, r, fein, tiefe) => {      // im Straßenbereich dort unterteilen, wo das Profil gekrümmt ist; gerade Rampen bleiben große Flächen
        if (fein && tiefe < 10) { const l0 = noetig(q, r), l1 = noetig(r, p), l2 = noetig(p, q), mx = Math.max(l0, l1, l2);
          if (mx > 0) { const [u, v, w] = mx === l0 ? [q, r, p] : mx === l1 ? [r, p, q] : [p, q, r], m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2, (u[3] + v[3]) / 2, (u[4] + v[4]) / 2]; teil(w, u, m, fein, tiefe + 1); teil(w, m, v, fein, tiefe + 1); return; } }
        ecke(p[0], p[1], p[2], p[3], p[4]); ecke(q[0], q[1], q[2], q[3], q[4]); ecke(r[0], r[1], r[2], r[3], r[4]); };
      schneide(P[a * 3], P[a * 3 + 2], P[b * 3], P[b * 3 + 2], P[c * 3], P[c * 3 + 2], (Q, n) => { let fein = false; if (!gb.wasser) { let mx_ = 0, mz_ = 0; for (let k = 0; k < n; k++) { mx_ += Q[k * 5]; mz_ += Q[k * 5 + 1]; if (strasse(Q[k * 5], Q[k * 5 + 1]).s > 0) fein = true; } if (!fein && strasse(mx_ / n, mz_ / n).s > 0) fein = true; }
        const V0 = [Q[0], Q[1], Q[2], Q[3], Q[4]]; for (let k = 1; k < n - 1; k++) { const e1 = k * 5, e2 = (k + 1) * 5; if (Math.abs((Q[e1] - Q[0]) * (Q[e2 + 1] - Q[1]) - (Q[e2] - Q[0]) * (Q[e1 + 1] - Q[1])) < 1e-5) continue; teil(V0, [Q[e1], Q[e1 + 1], Q[e1 + 2], Q[e1 + 3], Q[e1 + 4]], [Q[e2], Q[e2 + 1], Q[e2 + 2], Q[e2 + 3], Q[e2 + 4]], fein, 0); } });
    } else { A.platz(3); for (const v of [a, b, c]) { const o = A.n, x = P[v * 3], z = P[v * 3 + 2]; A.p[o * 3] = x; A.p[o * 3 + 1] = P[v * 3 + 1] + (fx[v] ? 0 : hy(x, z)); A.p[o * 3 + 2] = z; A.no[o * 3] = N[v * 3]; A.no[o * 3 + 1] = N[v * 3 + 1]; A.no[o * 3 + 2] = N[v * 3 + 2]; A.u[o * 2] = U[v * 2]; A.u[o * 2 + 1] = U[v * 2 + 1]; A.c[o * 3] = Cc[v * 3]; A.c[o * 3 + 1] = Cc[v * 3 + 1]; A.c[o * 3 + 2] = Cc[v * 3 + 2]; A.n++; } }
  }
  tm[IX.length / 3] = A.n; return A.geo();
}
/** hebt die Ecken v0..v1 eines GeoB um dy an und merkt sie als fertig (Hausteile stehen auf der Höhe ihres Hauses, nicht auf dem Hang darunter) */
export function heben(gb, v0, v1, dy) { if (!Hoehe.an) return; const fx = gb.fx || (gb.fx = []); for (let v = v0; v < v1; v++) if (!fx[v]) { gb.p[v * 3 + 1] += dy; fx[v] = 1; } }
/** rechteckige Fläche (z. B. aufgemalter Straßenname) aufs Gelände gelegt; UV läuft über das ganze Rechteck */
export function flaeche(x0, z0, x1, z1, y) {
  const A = new Aus(64), W_ = x1 - x0, D_ = z1 - z0;
  for (const [ax, az, bx, bz, cx, cz] of [[x0, z0, x0, z1, x1, z1], [x0, z0, x1, z1, x1, z0]]) schneide(ax, az, bx, bz, cx, cz, (Q, n) => { A.platz((n - 2) * 3); for (let k = 1; k < n - 1; k++) for (const e of [0, k * 5, (k + 1) * 5]) { const x = Q[e], z = Q[e + 1], o = A.n; A.p[o * 3] = x; A.p[o * 3 + 1] = y + hy(x, z); A.p[o * 3 + 2] = z; A.no[o * 3 + 1] = 1; A.u[o * 2] = (x - x0) / W_; A.u[o * 2 + 1] = 1 - (z - z0) / D_; A.c[o * 3] = A.c[o * 3 + 1] = A.c[o * 3 + 2] = 1; A.n++; } });
  return A.geo();
}
/** Grundgelände in Kacheln: ein Netz genau auf dem Raster, Farbe je Rasterpunkt nach Bodenart, rundum ein Rand bis zum Horizont */
export function gelaendeNetz(scene, mat, farben, y0, us) {
  // Das Grundnetz folgt dem Vermessungsraster; wo eine Straße in der Nähe ist, wird die Zelle so fein unterteilt, dass das Netz der an die Fahrbahn herangeführten Geländefläche hy() folgt –
  // so gibt es weder Gelände, das durch die Fahrbahn stößt, noch Fahrbahnen, die als Rampe über einem zu tiefen Netz stehen.
  const g = Hoehe.g, nx = Hoehe.nx, nz = Hoehe.nz, H = Hoehe.H, K = Hoehe.K, GX = Hoehe.GX, GZ = Hoehe.GZ, KA = 32, netze = []; let nFein = 0, nDrei = 0;
  const nah = (ci, cj) => { for (let a = Math.floor(ci * g / SZ); a <= Math.floor((ci + 1) * g / SZ); a++) for (let b = Math.floor(cj * g / SZ); b <= Math.floor((cj + 1) * g / SZ); b++) if (sgrid.has(a * 8192 + b)) return true; return false; };
  for (let cj = 0; cj < nz - 1; cj += KA) for (let ci = 0; ci < nx - 1; ci += KA) { const w = Math.min(KA, nx - 1 - ci), d = Math.min(KA, nz - 1 - cj), P = [], NO = [], U = [], C = [], IX = [], vm = new Map();
    const ecke = (x, z) => { const key = Math.round(x * 16) * 1048576 + Math.round(z * 16); let i = vm.get(key); if (i !== undefined) return i; i = P.length / 3; vm.set(key, i);
      const gi = Math.min(nx - 1, Math.round(x / g)), gj = Math.min(nz - 1, Math.round(z / g)), a = gj * nx + gi, f = farben[K[a]] || farben[0], amKnoten = Math.abs(x - gi * g) < 0.01 && Math.abs(z - gj * g) < 0.01, st = SE ? strasse(x, z).s : 0; let h, gx, gz;
      if (amKnoten && st <= 0) { h = H[a]; gx = GX[a]; gz = GZ[a]; } else { h = hy(x, z); gx = (hy(x + 0.8, z) - hy(x - 0.8, z)) / 1.6; gz = (hy(x, z + 0.8) - hy(x, z - 0.8)) / 1.6; }
      const l = 1 / Math.hypot(gx, 1, gz); P.push(x, h + y0 - 0.18 * st, z); NO.push(-gx * l, l, -gz * l); U.push(x / us, z / us); C.push(f[0], f[1], f[2]); return i; };
    const noetig = (ax, az, bx, bz) => { const l = (ax - bx) ** 2 + (az - bz) ** 2; if (l <= 14) return 0; const ha = hy(ax, az), hb = hy(bx, bz); for (const t of [0.5, 0.25, 0.75]) if (Math.abs(hy(ax + (bx - ax) * t, az + (bz - az) * t) - (ha + (hb - ha) * t)) > 0.12) return l; return 0; };      // hängt nur von der Kante ab: beide Nachbarn teilen gleich, es bleibt kein Spalt
    const teil = (ax, az, bx, bz, cx, cz, tiefe) => { if (tiefe < 9) { const l0 = noetig(bx, bz, cx, cz), l1 = noetig(cx, cz, ax, az), l2 = noetig(ax, az, bx, bz), mx = Math.max(l0, l1, l2);
        if (mx > 0) { if (mx === l0) { const mx_ = (bx + cx) / 2, mz = (bz + cz) / 2; teil(ax, az, bx, bz, mx_, mz, tiefe + 1); teil(ax, az, mx_, mz, cx, cz, tiefe + 1); } else if (mx === l1) { const mx_ = (cx + ax) / 2, mz = (cz + az) / 2; teil(bx, bz, cx, cz, mx_, mz, tiefe + 1); teil(bx, bz, mx_, mz, ax, az, tiefe + 1); } else { const mx_ = (ax + bx) / 2, mz = (az + bz) / 2; teil(cx, cz, ax, az, mx_, mz, tiefe + 1); teil(cx, cz, mx_, mz, bx, bz, tiefe + 1); } return; } }
      IX.push(ecke(ax, az), ecke(bx, bz), ecke(cx, cz)); nDrei++; };
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const x0 = (ci + i) * g, z0 = (cj + j) * g, x1 = x0 + g, z1 = z0 + g;      // Diagonale wie in hy()
      if (SE && nah(ci + i, cj + j)) { nFein++; teil(x0, z0, x1, z1, x1, z0, 0); teil(x0, z0, x0, z1, x1, z1, 0); } else { IX.push(ecke(x0, z0), ecke(x1, z1), ecke(x1, z0), ecke(x0, z0), ecke(x0, z1), ecke(x1, z1)); nDrei += 2; } }
    const n = P.length / 3, N8 = new Int8Array(n * 3), C16 = new Uint16Array(n * 3); for (let i = 0; i < n * 3; i++) { N8[i] = Math.round(NO[i] * 127); C16[i] = Math.min(65535, Math.round(C[i] * 32767.5)); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('normal', new THREE.BufferAttribute(N8, 3, true)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); ge.setAttribute('color', new THREE.BufferAttribute(C16, 3, true)); ge.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(IX) : new Uint32Array(IX), 1));
    const m = new THREE.Mesh(ge, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); netze.push(m); }
  console.log('Grundnetz: Zellen an Straßen', nFein, '· Dreiecke', nDrei);
  // Rand: die äußerste Rasterreihe wird waagerecht nach außen gezogen
  { const R = 2400, P = [], f = farben[0], rand = (xa, za, xb, zb, ox, oz) => { const ha = hy(xa, za) + y0, hb = hy(xb, zb) + y0; P.push(xa, ha, za, xb, hb, zb, xb + ox, hb, zb + oz, xa, ha, za, xb + ox, hb, zb + oz, xa + ox, ha, za + oz); }, X = (nx - 1) * g, Z = (nz - 1) * g;
    for (let i = 0; i < nx - 1; i++) { rand((i + 1) * g, 0, i * g, 0, 0, -R); rand(i * g, Z, (i + 1) * g, Z, 0, R); } for (let j = 0; j < nz - 1; j++) { rand(0, j * g, 0, (j + 1) * g, -R, 0); rand(X, (j + 1) * g, X, j * g, R, 0); }
    for (const [x, z, sx, sz] of [[0, 0, -1, -1], [X, 0, 1, -1], [0, Z, -1, 1], [X, Z, 1, 1]]) { const h = hy(x, z) + y0; const q4 = [[x, z], [x + sx * R, z], [x + sx * R, z + sz * R], [x, z + sz * R]]; const ord = sx * sz > 0 ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]; for (const k of ord) P.push(q4[k][0], h, q4[k][1]); }
    const n = P.length / 3, no = new Float32Array(n * 3), u = new Float32Array(n * 2), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { no[i * 3 + 1] = 1; u[i * 2] = P[i * 3] / us; u[i * 2 + 1] = P[i * 3 + 2] / us; c[i * 3] = f[0]; c[i * 3 + 1] = f[1]; c[i * 3 + 2] = f[2]; }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('normal', new THREE.BufferAttribute(no, 3)); ge.setAttribute('uv', new THREE.BufferAttribute(u, 2)); ge.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(ge, new THREE.MeshStandardMaterial({ map: mat.map, vertexColors: true, roughness: 0.94, side: THREE.DoubleSide })); m.matrixAutoUpdate = false; scene.add(m); }
  return netze;
}
