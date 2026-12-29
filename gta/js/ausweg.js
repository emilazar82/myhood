// myhood – der Weg nach draußen: Wegfeld von jeder Stelle im Haus zur Tür, grüne Pfeile auf dem Boden,
// leuchtendes Schild über der Tür und der Grundriss für die Minikarte. Rechnet im Türsystem des Hauses (Tür bei x = 0, z = +hd).
import { THREE, G, clamp } from './core.js';
import { lampe } from './licht.js';

const NP = 44, ABST = 1.15;      // Zahl der Pfeile und ihr Abstand
let A = null, pfG = null, pfM = null, schM = null;
const D = new THREE.Object3D(), GRUEN = '#2fe07a';

/** Wegfeld: Entfernung jeder freien Stelle bis zur Tür (Dijkstra mit Eimern auf einem Raster) */
export function feld(o, K) {
  const hw = o.Wc / 2, hd = o.Dc / 2, g = Math.max(0.35, Math.max(o.Wc, o.Dc) / 240), nx = Math.ceil(o.Wc / g), nz = Math.ceil(o.Dc / g), zu = new Uint8Array(nx * nz), eng = new Uint8Array(nx * nz), d = new Float32Array(nx * nz).fill(1e9);
  const male = (F, r) => { for (const k of K) { const i0 = Math.max(0, Math.ceil((k.x0 - r + hw) / g - .5)), i1 = Math.min(nx - 1, Math.floor((k.x1 + r + hw) / g - .5)), j0 = Math.max(0, Math.ceil((k.z0 - r + hd) / g - .5)), j1 = Math.min(nz - 1, Math.floor((k.z1 + r + hd) / g - .5)); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) F[i * nz + j] = 1; } };
  male(zu, 0.43); male(eng, 0.85);
  const E = [], rein = (n, w) => { d[n] = w; const q = Math.floor(w / g * 2); (E[q] || (E[q] = [])).push(n); }, si = clamp(Math.floor(hw / g), 0, nx - 1), sj = clamp(Math.floor((o.Dc - 0.9) / g), 0, nz - 1); zu[si * nz + sj] = 0; rein(si * nz + sj, 0.9);
  for (let q = 0; q < E.length; q++) { const L = E[q]; if (!L) continue; for (let h = 0; h < L.length; h++) { const n = L[h], w = d[n]; if (Math.floor(w / g * 2) < q) continue; const i = n / nz | 0, j = n % nz;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const m = u * nz + v; if (zu[m] || (a && b && (zu[u * nz + j] || zu[i * nz + v]))) continue; const s = w + g * (a && b ? 1.414 : 1) * (eng[m] ? 1.5 : 1); if (s < d[m] - 1e-4) rein(m, s); } } E[q] = null; }
  return { g, nx, nz, hw, hd, d, zu };
}
const zelle = (f, x, z) => [clamp(Math.floor((x + f.hw) / f.g), 0, f.nx - 1), clamp(Math.floor((z + f.hd) / f.g), 0, f.nz - 1)];
const mitte = (f, i, j) => [-f.hw + (i + .5) * f.g, -f.hd + (j + .5) * f.g];
function sicht(f, a, b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / f.g * 2); for (let k = 1; k < n; k++) { const [i, j] = zelle(f, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (f.zu[i * f.nz + j]) return false; } return true; }
/** kürzester Weg von (x, z) zur Tür als Eckpunkte, dazu seine Länge; null, wenn es keinen gibt */
export function pfad(f, x, z) {
  let [i, j] = zelle(f, x, z);
  if (f.d[i * f.nz + j] > 1e8) { let b = null, bd = 1e9; const R = Math.ceil(2 / f.g); for (let a = -R; a <= R; a++) for (let c = -R; c <= R; c++) { const u = i + a, v = j + c; if (u < 0 || v < 0 || u >= f.nx || v >= f.nz || f.d[u * f.nz + v] > 1e8) continue; const e = a * a + c * c; if (e < bd) { bd = e; b = [u, v]; } } if (!b) return null; [i, j] = b; }
  const Z = [[x, z], mitte(f, i, j)]; for (let s = 0; s < 2000; s++) { let b = null, bw = f.d[i * f.nz + j] - 1e-5; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const u = i + a, v = j + c; if (u < 0 || v < 0 || u >= f.nx || v >= f.nz) continue; if (a && c && (f.zu[u * f.nz + j] || f.zu[i * f.nz + v])) continue; const w = f.d[u * f.nz + v]; if (w < bw) { bw = w; b = [u, v]; } } if (!b) break; [i, j] = b; Z.push(mitte(f, i, j)); }
  Z.push([0, f.hd - 0.9]); const P = [Z[0]]; let k = 0; while (k < Z.length - 1) { let n = k + 1; for (let m = Math.min(Z.length - 1, k + 90); m > k + 1; m--) if (sicht(f, Z[k], Z[m])) { n = m; break; } P.push(Z[n]); k = n; }
  P.push([0, f.hd + 0.1]); let l = 0; for (let m = 1; m < P.length; m++) l += Math.hypot(P[m][0] - P[m - 1][0], P[m][1] - P[m - 1][1]); return { P, l };
}

function schildBild() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const c = cv.getContext('2d'); c.fillStyle = '#0c7a43'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#d9ffe8'; c.lineWidth = 8; c.strokeRect(10, 10, 492, 140); c.fillStyle = '#f2fff7';
  // offene Tür mit Pfeil nach unten, daneben die Schrift
  c.fillRect(34, 34, 62, 92); c.fillStyle = '#0c7a43'; c.beginPath(); c.moveTo(65, 112); c.lineTo(43, 82); c.lineTo(57, 82); c.lineTo(57, 48); c.lineTo(73, 48); c.lineTo(73, 82); c.lineTo(87, 82); c.fill();
  c.fillStyle = '#f2fff7'; c.font = '800 72px Rubik, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AUSGANG', 304, 84, 380); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export const Ausweg = {
  an: false, l: 0, naechst: null, fehlt: false,
  /** beim Betreten: Feld rechnen, Pfeile und Schild ins Haus stellen, Grundriss zeichnen */
  bauen(o, P, grp, drei) {
    const K = P.K.filter(k => k.solid && k.y0 < 1.2), f = feld(o, K); if (!pfG) {
      const s = new THREE.Shape(); s.moveTo(-.34, -.3); s.lineTo(0, .06); s.lineTo(.34, -.3); s.lineTo(.34, -.04); s.lineTo(0, .32); s.lineTo(-.34, -.04); s.closePath(); pfG = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);      // Spitze zeigt nach +z
      pfM = lampe(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); schM = new THREE.MeshBasicMaterial({ map: schildBild(), toneMapped: false }); }
    const im = new THREE.InstancedMesh(pfG, pfM, NP); im.count = 0; im.frustumCulled = false; im.renderOrder = 3; im.userData.dauer = true; grp.add(im); for (let i = 0; i < NP; i++) im.setColorAt(i, new THREE.Color(0, 0, 0));
    if (drei) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.92, .6), schM); s.position.set(0, .1 + 3.72, o.Dc / 2 - .4 - .16); s.rotation.y = Math.PI; s.userData.dauer = true; grp.add(s); }
    A = { o, f, im, t: 0, P: null, plan: grundriss(o, P) }; this.an = false; this.l = 0; this.naechst = null; this.fehlt = false; this.steckt = 0;
  },
  weg() { if (A) A.im.dispose(); A = null; this.an = false; },
  /** je Bild: Weg auffrischen, Pfeile laufen lassen. (x, z) = Figur im Türsystem */
  schritt(x, z, dt) {
    if (!A) return; A.t -= dt; if (A.t <= 0) { A.t = this.an ? .12 : .2; A.P = pfad(A.f, x, z); this.fehlt = !A.P; this.l = A.P ? A.P.l : 0; }
    const im = A.im, W = A.P && A.P.P; if (!W || this.l < 3.2) { im.count = 0; return; } let n = 0, rest = 1.3 + (G.t * 1.1 % 1) * ABST * 0, s = 0; const licht = G.t * 7;
    for (let k = 1; k < W.length && n < NP; k++) { const a = W[k - 1], b = W[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (; rest <= l && n < NP; rest += ABST) { const px = a[0] + ux * rest, pz = a[1] + uz * rest, w = s + rest; D.position.set(px, .155, pz); D.rotation.set(0, Math.atan2(ux, uz), 0); D.scale.setScalar(clamp((w - .9) * 1.4, .3, 1)); D.updateMatrix(); im.setMatrixAt(n, D.matrix);
      const q = .5 + .5 * Math.sin(w / ABST * .9 - licht), e = (.3 + q * q * 1.1) * (this.an ? 1.25 : 1) * clamp(1.5 - w / 34, .35, 1); FA.setRGB(.05 * e, .92 * e, .32 * e); im.setColorAt(n, FA); n++; } rest -= l; s += l; }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  },
  /** Richtung, in die es jetzt weitergeht (Türsystem) */
  richtung(x, z) { if (!A || !A.P) return null; for (const q of A.P.P.slice(1)) { const dx = q[0] - x, dz = q[1] - z; if (Math.hypot(dx, dz) > .5) return [dx, dz]; } return [0, 1]; },
  neu() { if (A) A.t = 0; },
  /** Minikarte im Haus: Grundriss mit der Tür immer unten; (x, z) Figur, h Blickrichtung im Türsystem, ziel = Auftragspunkt */
  karte(c, sz, x, z, h, ziele) {
    if (!A) return; const q = A.plan, k = q.k * sz / 264, X = u => sz / 2 + u * k, Z = v => q.my * sz / 264 + v * k; c.fillStyle = '#12151b'; c.fillRect(0, 0, sz, sz); c.drawImage(q.cv, 0, 0, sz, sz);
    if (A.P) { c.strokeStyle = GRUEN; c.lineWidth = 4.5; c.lineJoin = c.lineCap = 'round'; c.setLineDash([9, 8]); c.lineDashOffset = -G.t * 22; c.beginPath(); A.P.P.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(x), Z(z))); c.stroke(); c.setLineDash([]); }
    for (const m of ziele) { c.fillStyle = '#000'; c.beginPath(); c.arc(X(m[0]), Z(m[1]), 9, 0, 7); c.fill(); c.fillStyle = m[2]; c.beginPath(); c.arc(X(m[0]), Z(m[1]), 7, 0, 7); c.fill(); }
    c.save(); c.translate(X(x), Z(z)); c.rotate(h + Math.PI / 2); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
  },
};
const FA = new THREE.Color();
function grundriss(o, P) {
  const cv = document.createElement('canvas'), S = 264; cv.width = cv.height = S; const c = cv.getContext('2d'), hw = o.Wc / 2, hd = o.Dc / 2, k = Math.min((S - 24) / o.Wc, (S - 74) / o.Dc), mx = S / 2, my = 30 + (S - 74) / 2, X = u => mx + u * k, Z = v => my + v * k;
  c.fillStyle = '#d8cdb8'; c.fillRect(X(-hw), Z(-hd), o.Wc * k, o.Dc * k); c.fillStyle = '#a08d72'; for (const q of P.K) if (q.solid && !q.wand && !q.aussen && q.y0 < 1.2 && q.h > .3) c.fillRect(X(q.x0), Z(q.z0), Math.max(1.5, (q.x1 - q.x0) * k), Math.max(1.5, (q.z1 - q.z0) * k));
  c.fillStyle = '#2a2622'; for (const q of P.K) if (q.wand || q.aussen) { const w = Math.max(3.5, (q.x1 - q.x0) * k), h = Math.max(3.5, (q.z1 - q.z0) * k); c.fillRect(X((q.x0 + q.x1) / 2) - w / 2, Z((q.z0 + q.z1) / 2) - h / 2, w, h); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.font = '700 17px Rubik, sans-serif'; for (const r of P.raeume || []) { if (c.measureText(r.n).width > r.w * k - 4) continue; c.strokeStyle = 'rgba(244,234,210,.9)'; c.strokeText(r.n, X(r.x), Z(r.z)); c.fillStyle = '#1d1a17'; c.fillText(r.n, X(r.x), Z(r.z)); }
  const b = Math.max(16, 2.2 * k), y = Z(hd); c.fillStyle = GRUEN; c.fillRect(mx - b / 2, y - 4, b, 8); c.font = '800 21px Rubik, sans-serif'; c.strokeStyle = '#08110c'; c.lineWidth = 5; c.strokeText('AUSGANG', mx, y + 20); c.fillText('AUSGANG', mx, y + 20);
  return { cv, k, my };
}
