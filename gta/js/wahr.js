/* Wahrzeichen von Oberstein als handgebaute Modelle: Felsenkirche in der Felswand, Burg Bosselstein darüber, Schloss Oberstein.
   Stufe WAHR: 1 = Kirche als Modell vor der Felswand, 2 = Kirche erhöht in der Wand mit Tunnelzugang, 3 = zusätzlich Burgruine und Schloss. */
import { pbr } from './licht.js';
import { THREE, WAHR, hash } from './core.js';
import { Hoehe, hy } from './hoehe.js';

const mat = (c, o = {}) => pbr(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o }), 'putz');
const PUTZ = mat(0xf2efe6), SCHIEFER = mat(0x4f5966, { roughness: 0.7 }), STEIN = mat(0x9c9182), STEIN2 = mat(0x857b6e), DUNKEL = mat(0x15181d), GLAS = mat(0x27364a, { roughness: 0.3 }), HOLZ = mat(0x5a4030), PFLASTER = mat(0xd2cbbb), WIESE = mat(0x5f8a3e, { roughness: 1 }), KIES = mat(0xb9ad94, { roughness: 1 });
const FELS = [0x8d8579, 0x7b746a, 0x9a8f80, 0x6f6a62, 0x86796a].map(c => mat(c, { roughness: 1, flatShading: true }));
const schatten = m => { m.castShadow = m.receiveShadow = true; return m; };

function box(g, w, h, d, m, x, y, z, ry = 0) { const b = schatten(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), m)); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); return b; }
function sattel(g, w, h, d, m, x, y, z, ry = 0) {       // Satteldach, First entlang x
  const a = w / 2, c = d / 2, v = [-a, 0, c, a, 0, c, a, h, 0, -a, 0, c, a, h, 0, -a, h, 0, a, 0, -c, -a, 0, -c, -a, h, 0, a, 0, -c, -a, h, 0, a, h, 0, a, 0, c, a, 0, -c, a, h, 0, -a, 0, -c, -a, 0, c, -a, h, 0];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  const b = schatten(new THREE.Mesh(geo, m)); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); return b;
}
function spitze(g, r, h, seg, m, x, y, z, ry = 0) { const b = schatten(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0), m)); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); return b; }
function rund(g, r, h, m, x, y, z, seg = 14) { const b = schatten(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, h, seg).translate(0, h / 2, 0), m)); b.position.set(x, y, z); g.add(b); return b; }
/** Felsstufe: gezackter Umriss (Punkte [x, z] im Rahmen des Modells), als Block der Höhe h auf y gesetzt */
function stufe(g, P, y, h, seed, mi = 0, zack = 1.3, teil = 5, m_ = null) {
  const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / teil));
    for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, j = k === 0 ? 0.4 : 1; Q.push([x + (hash(Math.round(x * 7) + seed, Math.round(z * 7)) - 0.5) * 2 * zack * j, z + (hash(Math.round(x * 5), Math.round(z * 9) + seed) - 0.5) * 2 * zack * j]); } }
  const sh = new THREE.Shape(); Q.forEach((p, i) => i ? sh.lineTo(p[0], -p[1]) : sh.moveTo(p[0], -p[1])); sh.closePath();
  const m = schatten(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), m_ || FELS[mi % FELS.length])); m.position.y = y; g.add(m); return m;
}
/** Felsnische: U-förmige Wand, die in Stufen nach hinten und zu den Seiten ansteigt; in der Mitte bleibt Platz für das Bauwerk */
function nische(g, X, zVorn, zHinten, nx, nz, H, seed) {
  H.forEach((h, i) => { const e = i * 3.1, x = X - i * 2.2, zf = zVorn - i * 4.4, a = nx + e, b = -nz - e * 0.9, u = i ? H[i - 1] : 0;
    stufe(g, [[-x, zf], [-a, zf], [-a, b], [a, b], [a, zf], [x, zf], [x, zHinten + i * 1.5], [-x, zHinten + i * 1.5]], u, h - u, seed + i * 13, [3, 1, 3, 4, 1, 0][i % 6], 0.8, 3.4); });
}

function kirche(g, y0) {
  box(g, 31, 0.5, 19, PFLASTER, 1.5, y0 - 0.1, 1);                                                                            // helle Terrasse, damit sich die Kirche von oben abhebt
  box(g, 20, 7.5, 10.5, PUTZ, 2, y0, 0); sattel(g, 20.8, 5.5, 11.6, SCHIEFER, 2, y0 + 7.5, 0); box(g, 21, 0.35, 0.5, PUTZ, 2, y0 + 12.9, 0);   // Schiff mit hellem First
  box(g, 6, 6.5, 8, PUTZ, 14.6, y0, 0); spitze(g, 5.9, 4.2, 4, SCHIEFER, 14.6, y0 + 6.5, 0, Math.PI / 4);                       // Chor
  box(g, 6.4, 15, 6.4, PUTZ, -11, y0, 0.4); box(g, 7.2, 0.6, 7.2, PUTZ, -11, y0 + 15, 0.4);                                     // Turm
  spitze(g, 4.3, 10, 8, SCHIEFER, -11, y0 + 15.6, 0.4, Math.PI / 8); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) spitze(g, 0.9, 2.6, 4, SCHIEFER, -11 + dx * 2.9, y0 + 15.6, 0.4 + dz * 2.9, Math.PI / 4);
  for (const [dx, dz, ry] of [[0, 3.25, 0], [0, -3.25, 0], [3.25, 0, Math.PI / 2], [-3.25, 0, Math.PI / 2]]) box(g, 1.6, 2.6, 0.2, DUNKEL, -11 + dx, y0 + 11.4, 0.4 + dz, ry);      // Schallöffnungen
  for (let i = 0; i < 4; i++) { const x = -4.5 + i * 4.4; box(g, 1.3, 3.6, 0.25, GLAS, x, y0 + 2, 5.25); spitze(g, 0.92, 1.1, 4, GLAS, x, y0 + 5.6, 5.25, Math.PI / 4).scale.z = 0.15; }   // Spitzbogenfenster zur Stadt
  box(g, 2, 3, 0.3, HOLZ, -11, y0, 3.65);                                                                                     // Portal im Turm
}

function burg(g, x, y, z, fels) {       // Burg Bosselstein: Ruine mit Turmstumpf und Mauerresten; auf dem echten Fels (fels) nur Turm und kurze Mauerstücke, tief im Gestein verankert
  const t = fels ? 5 : 0; rund(g, 4.4, 7 + t, STEIN, x, y - t, z); const innen = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.3, 14), DUNKEL); innen.position.set(x, y + 6.95, z); g.add(innen);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; if (i === 2 || i === 5) continue; box(g, 1.5, 1.2, 1, STEIN2, x + Math.cos(a) * 3.9, y + 7, z + Math.sin(a) * 3.9, -a + Math.PI / 2); }
  if (fels) { box(g, 9, 3.2 + t, 1.5, STEIN2, x + 8, y - t, z + 1.5, 0.12); box(g, 1.5, 4 + t, 6, STEIN2, x - 5.5, y - t, z - 1.5, 0.1); box(g, 1.2, 1.4, 1.5, STEIN, x + 6, y + 3.2, z + 1.3, 0.12); return; }
  box(g, 16, 3.6, 1.6, STEIN2, x + 12, y, z + 3, 0.12); box(g, 7, 2.2, 1.6, STEIN, x + 22, y, z + 1.6, 0.4); box(g, 1.6, 4.6, 9, STEIN2, x - 7, y, z - 3, 0.1); box(g, 9, 1.8, 1.5, STEIN, x - 13, y, z - 7, -0.3);
  box(g, 1.2, 1.6, 1.5, STEIN, x + 6, y + 3.6, z + 2.3, 0.12); box(g, 1.2, 1.1, 1.5, STEIN, x + 13, y + 3.6, z + 3.1, 0.12); box(g, 22, 0.3, 14, PFLASTER, x + 6, y - 0.1, z - 1);
}

function schloss(g, b, y0, tor) {      // Schloss Oberstein: Palas, Querflügel, Rundturm, Ringmauer
  const L = Math.max(b.w, b.d), B = Math.min(b.w, b.d);
  box(g, B + 17, 0.4, L + 11, PFLASTER, 2, y0 - 0.1, 0);
  box(g, 13, 9, L * 0.86, STEIN, -3, y0, 0); sattel(g, L * 0.9, 5.5, 14, SCHIEFER, -3, y0 + 9, 0, Math.PI / 2);
  box(g, 16, 7, 10, STEIN2, 8, y0, -L * 0.24); sattel(g, 16.6, 4.5, 10.8, SCHIEFER, 8, y0 + 7, -L * 0.24);
  rund(g, 5.2, 13, STEIN, 9, y0, L * 0.3); spitze(g, 5.9, 6.5, 14, SCHIEFER, 9, y0 + 13, L * 0.3);
  for (let i = 0; i < 5; i++) box(g, 1.1, 2.2, 0.25, GLAS, 3.6, y0 + 4, -L * 0.3 + i * L * 0.15, Math.PI / 2);
  if (tor) { const [tx, tz, ry] = tor; box(g, 6.5, 5.2, 4, STEIN, tx, y0 - 5, tz, ry); box(g, 3.2, 3.8, 4.3, DUNKEL, tx, y0 - 5, tz, ry); spitze(g, 4.4, 2.6, 4, SCHIEFER, tx, y0 + 0.2, tz, ry + Math.PI / 4); }
  const hw = B / 2 + 8, hl = L / 2 + 5; for (const [w, d, x, z] of [[hw * 2, 1.4, 2, -hl], [hw * 2, 1.4, 2, hl], [1.4, hl * 2, 2 - hw, 0], [1.4, hl * 2 - 14, 2 + hw, -7]]) box(g, w, 3, d, STEIN2, x, y0, z);
}

/** Bereiche, in denen die gewöhnlichen Felsblöcke entfallen, weil dort die Modelle ihre eigene Felswand mitbringen */
export function wahrZonen(D) {
  if (!WAHR) return []; const out = [], k = D.geb.find(b => /Felsenkirche/i.test(b.n || '')), s = D.geb.find(b => /Schloss Oberstein/i.test(b.n || ''));
  if (k) out.push({ x: k.x, z: k.z - 14, r: 62 }); if (s && WAHR > 2) out.push({ x: s.x, z: s.z, r: 52 }); return out;
}

/** Felswand im echten Gelände: hinter und neben der Kirche wird der Hang zu einer schroffen Wand aufgesteilt (U-förmige Nische), oben läuft sie in den Hang aus.
 *  hoch(lx, lz) liefert, wie weit der Fels an dieser Stelle über dem Gelände steht – daraus entsteht ein kantiges Netz in Felsfarben. */
function felswand(scene, k, hd, welt) {
  const glatt = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, B = 30, hk = Math.min(hd, 8), zw = -hk - 3.5;
  const hoch = (lx, lz) => { const ax = Math.abs(lx), seit = 1 - glatt((ax - 52) / 46); if (seit <= 0) return 0;
    if (lz > zw) { if (ax < 20.5) return 0; return B * 0.8 * (1 - glatt((ax - 36) / 16)) * glatt((ax - 20.5) / 3) * (1 - glatt((lz - zw) / (hk * 2 + 12))); }      // Flanken links und rechts der Terrasse, zur Stadt hin auslaufend
    return B * seit * (0.55 + 0.45 * glatt((zw - lz) / 9)) * (1 - glatt((zw - lz - 16) / 50)); };      // Rückwand: steigt gleich hinter der Kirche steil an und läuft bergauf aus
  const ST = 3, x0 = -102, x1 = 102, z0 = zw - 72, z1 = hk + 14, nx = Math.round((x1 - x0) / ST), nz = Math.round((z1 - z0) / ST), V = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { let lx = x0 + i * ST, lz = z0 + j * ST; const rand = i === 0 || j === 0 || i === nx || j === nz; if (!rand) { lx += (hash(i * 7 + 3, j * 13) - 0.5) * 1.7; lz += (hash(i * 11, j * 5 + 9) - 0.5) * 1.7; }
    const h = hoch(lx, lz), [wx, wz] = welt(lx, lz), g = hy(wx, wz); V.push([wx, h > 0.3 ? g + h + (hash(i * 3 + 1, j * 17 + 2) - 0.5) * Math.min(3.2, h * 0.5) : g - 0.8, wz, h]); }
  const P = [], C = [], F = [0x8d8579, 0x7b746a, 0x9a8f80, 0x6f6a62, 0x86796a].map(c => new THREE.Color(c)), dreieck = (a, b, c, n) => { if (a[3] <= 0.3 && b[3] <= 0.3 && c[3] <= 0.3) return; P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); const f = F[Math.floor(hash(n * 31, n * 7 + 5) * F.length)]; for (let q = 0; q < 3; q++) C.push(f.r, f.g, f.b); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = V[j * (nx + 1) + i], b = V[j * (nx + 1) + i + 1], c = V[(j + 1) * (nx + 1) + i], d = V[(j + 1) * (nx + 1) + i + 1], n = j * nx + i; if ((i + j) % 2) { dreieck(a, c, b, n * 2); dreieck(b, c, d, n * 2 + 1); } else { dreieck(a, c, d, n * 2); dreieck(a, d, b, n * 2 + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); geo.computeVertexNormals();
  const m = schatten(new THREE.Mesh(geo, pbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide }), 'fels'))); scene.add(m); return hoch;
}

export function wahrBauen(scene, W, addOBB) {
  if (!WAHR) return;
  const k = W.buildings.find(b => /Felsenkirche/i.test(b.n || ''));
  if (k) {
    const nah = new THREE.Group(), fern = new THREE.Group(), hd = k.d / 2; let y0 = WAHR > 1 ? 8 : 0;
    if (Hoehe.an && y0) { const c_ = Math.cos(k.r), s_ = Math.sin(k.r); for (let lx = -15; lx <= 18; lx += 5.5) for (let lz = -9; lz <= 11; lz += 5) y0 = Math.max(y0, hy(k.x + lx * c_ + lz * s_, k.z - lx * s_ + lz * c_) - (k.y0 || 0) + 0.5); y0 = Math.min(y0, 26); }      // die Terrasse liegt überall über dem Hang
    for (const g of [nah, fern]) { g.position.set(k.x, 0.06 + (k.y0 || 0), k.z); g.rotation.y = k.r; scene.add(g); }
    kirche(nah, y0);
    const c = Math.cos(k.r), s = Math.sin(k.r), welt = (lx, lz) => [k.x + lx * c + lz * s, k.z - lx * s + lz * c];
    const dx = (k.Dc / 2) * k.sR, dz = (k.Dc / 2) * k.cR, tx = dx * c - dz * s;                                              // Tür im Rahmen der Kirche (Stadtseite)
    const HO = Hoehe.an;      // mit echtem Gelände steht der wirkliche Hang hinter der Kirche: keine gebaute Felswand, keine Wiesenplatte (die flimmerte gegen das Gelände)
    const hoch = HO ? felswand(scene, k, hd, welt) : null;
    if (!HO) nische(fern, 54, hd + (WAHR > 1 ? 9 : 5), -hd - 40, 20, hd + 3, [y0 + 5, y0 + 9, y0 + 13, y0 + 17, y0 + 21, y0 + 24], 5);                    // Felswand, die die Kirche von hinten und von den Seiten umschließt
    if (!HO) { addOBB(...welt(0, -hd - 22), 108, 36, k.r); for (const sx of [-1, 1]) addOBB(...welt(sx * 38, 2), 32, k.d + 14, k.r); } else { addOBB(...welt(0, -24), 150, 24, k.r); for (const sx of [-1, 1]) addOBB(...welt(sx * 32, 0), 20, 26, k.r); }
    if (WAHR > 1) {
      stufe(nah, [[-19.5, -hd - 3], [19.5, -hd - 3], [19.5, hd + 4.5], [-19.5, hd + 4.5]], HO ? -16 : 0, y0 - 0.1 + (HO ? 16 : 0), 31, 1, 0.5);               // Felssockel unter der Terrasse
      for (const sx of [-1, 1]) { const a = tx + sx * 3.2, b = sx * 19.5; stufe(nah, sx < 0 ? [[b, hd + 4], [a, hd + 4], [a, hd + 12], [b, hd + 14]] : [[a, hd + 4], [b, hd + 4], [b, hd + 14], [a, hd + 12]], HO ? -16 : 0, y0 * 0.5 + (HO ? 16 : 0), 41 + sx, 3, 0.9); addOBB(...welt((a + b) / 2, hd + 8.5), Math.abs(b - a), 9, k.r); }
      box(nah, 39, 1.1, 0.7, STEIN, 0, y0, hd + 4.2); box(nah, 5, y0 * 0.5 + 1.6, 1.2, STEIN, tx, 0, hd + 4.8); box(nah, 3, 3.6, 1.4, DUNKEL, tx, 0, hd + 4.95);     // Brüstung und Tunnelportal
    }
    if (!HO) stufe(fern, [[-46, hd + 3], [48, hd + 3], [44, hd + 30], [-40, hd + 32]], 0, 0.1, 71, 0, 2.2, 6, WIESE);                    // Wiese am Fuß der Wand (deckt die sehr dunkle Hangschattierung ab)
    if (!HO) { box(fern, 3.4, 0.16, 26, KIES, tx, 0.02, hd + 18); box(fern, 30, 0.16, 3, KIES, tx - 13, 0.02, hd + 29.5); }
    if (WAHR > 2) { const [bx, bz] = welt(2, -hd - 24); burg(fern, 2, HO ? hy(bx, bz) + hoch(2, -hd - 24) - (k.y0 || 0) - 1 : y0 + 24, -hd - 24, HO); }
    k.modell = nah; for (const q of [k, ...(k.teile || [])]) q.eigen = true;
    for (const b of W.buildings) { if (b === k || b.n) continue; const ox = b.x - k.x, oz = b.z - k.z, lx = ox * c - oz * s, lz = ox * s + oz * c; if (Math.abs(lx) < 56 && lz > -hd - 42 && lz < hd + 10) for (const q of [b, ...(b.teile || [])]) q.eigen = true; }      // Schuppen und Nebengebäude, die sonst im Fels stecken würden
  }
  const s = WAHR > 2 && W.buildings.find(b => /Schloss Oberstein/i.test(b.n || ''));
  if (s) {
    const g = new THREE.Group(), lang = s.d >= s.w; g.position.set(s.x, 0.06 + (s.y0 || 0), s.z); g.rotation.y = s.r + (lang ? 0 : Math.PI / 2); scene.add(g);
    const L = Math.max(s.w, s.d), B = Math.min(s.w, s.d), a = B / 2 + 15, b = L / 2 + 12;
    stufe(g, [[2 - a, -b], [2 + a, -b], [2 + a, b], [2 - a, b]], Hoehe.an ? -14 : 0, 2.5 + (Hoehe.an ? 14 : 0), 51, 3, 2.2); stufe(g, [[5 - a, 3 - b], [-1 + a, 3 - b], [-1 + a, b - 3], [5 - a, b - 3]], 2.5, 2.5, 57, 1, 1.4);
    const gr = g.rotation.y, c = Math.cos(gr), sn = Math.sin(gr), dx = (s.Dc / 2 + 1.5) * s.sR, dz = (s.Dc / 2 + 1.5) * s.cR, ux = dx / Math.hypot(dx, dz), uz = dz / Math.hypot(dx, dz), lok = (x, z) => [x * c - z * sn, x * sn + z * c];
    const [tx, tz] = lok(dx + ux * 9, dz + uz * 9), [wx, wz] = lok(dx + ux * 18, dz + uz * 18); schloss(g, s, 5, [tx, tz, Math.atan2(ux, uz) - gr]);
    const weg = box(g, 3.6, 0.16, 26, KIES, wx, 0.02, wz, Math.atan2(ux, uz) - gr); weg.castShadow = false;
    if (!Hoehe.an) stufe(g, [[-a - 14, -b - 12], [a + 18, -b - 12], [a + 18, b + 14], [-a - 14, b + 14]], 0, 0.1, 77, 0, 3, 7, WIESE);
    s.modell = g; for (const q of [s, ...(s.teile || [])]) q.eigen = true;
  }
}
