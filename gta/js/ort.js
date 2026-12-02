// myhood – Orientierung: Straßennamen auf der Fahrbahn, Straßenschilder, Ortstafeln, Hausnummern, Namen auf den Häusern, Wahrzeichen
import { THREE, G, C, M4, clamp, hash } from './core.js';
import { W, blockedPoint } from './world.js';

/* ---------------- Schriftatlas: alle Tafeln teilen sich wenige Texturen ---------------- */
const AS = 2048, ATL = [], CACHE = new Map();
const STIL = {
  strasse: { f: '800 34px Rubik, sans-serif', h: 46, fg: '#f1eee2', pad: 4 },
  zone: { f: '800 34px Rubik, sans-serif', h: 46, fg: '#4a4234', pad: 4 },
  schild: { f: '700 30px Rubik, sans-serif', h: 48, fg: '#ffffff', bg: '#1b4c9c', rim: '#ffffff', pad: 18 },
  name: { f: '700 30px Rubik, sans-serif', h: 48, fg: '#ffe2a0', bg: '#151a25', rim: '#c9962b', pad: 18 },
  gross: { f: '36px Bungee, Rubik, sans-serif', h: 60, fg: '#ffffff', out: '#0e1118', pad: 10 },
  nr: { f: '800 30px Rubik, sans-serif', h: 44, fg: '#16306b', bg: '#f6f3e8', rim: '#16306b', pad: 12 },
  wasser: { f: 'italic 700 34px Rubik, sans-serif', h: 46, fg: '#d3f1f9', pad: 4 },
};
function neuerAtlas() { const cv = document.createElement('canvas'); cv.width = cv.height = AS; const a = { cv, c: cv.getContext('2d'), x: 0, y: 0, h: 0, p: [], u: [], ix: [], n: 0, mesh: null }; ATL.push(a); return a; }
function platz(w, h) {
  let a = ATL[ATL.length - 1] || neuerAtlas();
  if (a.x + w > AS) { a.y += a.h + 2; a.x = 0; a.h = 0; }
  if (a.y + h > AS) a = neuerAtlas();
  const r = { a, x: a.x, y: a.y, w, h }; a.x += w + 2; a.h = Math.max(a.h, h); return r;
}
const rund = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
function eintrag(text, stil) {
  const key = stil + '|' + text; let e = CACHE.get(key); if (e) return e;
  const S = STIL[stil], m = document.createElement('canvas').getContext('2d'); m.font = S.f; const w = Math.min(AS - 4, Math.ceil(m.measureText(text).width) + S.pad * 2), r = platz(w, S.h), c = r.a.c;
  if (S.bg) { rund(c, r.x + 1, r.y + 1, w - 2, S.h - 2, 9); c.fillStyle = S.rim; c.fill(); rund(c, r.x + 4, r.y + 4, w - 8, S.h - 8, 6); c.fillStyle = S.bg; c.fill(); }
  c.font = S.f; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (S.out) { c.strokeStyle = S.out; c.lineWidth = 9; c.strokeText(text, r.x + w / 2, r.y + S.h / 2 + 2, w - 8); }
  c.fillStyle = S.fg; c.fillText(text, r.x + w / 2, r.y + S.h / 2 + 2, w - S.pad);
  e = { a: r.a, u0: r.x / AS, u1: (r.x + w) / AS, v0: 1 - (r.y + S.h) / AS, v1: 1 - r.y / AS, asp: w / S.h }; CACHE.set(key, e); return e;
}
/** gelbe Ortstafel mit zwei Zeilen */
function ortstafel(l1, l2) {
  const key = 'ort|' + l1 + '|' + l2; let e = CACHE.get(key); if (e) return e;
  const m = document.createElement('canvas').getContext('2d'); m.font = '800 50px Rubik, sans-serif'; let w = m.measureText(l1).width; m.font = '600 24px Rubik, sans-serif'; w = Math.ceil(Math.max(w, m.measureText(l2).width)) + 56; const h = 132, r = platz(w, h), c = r.a.c;
  rund(c, r.x + 1, r.y + 1, w - 2, h - 2, 14); c.fillStyle = '#f7d417'; c.fill(); rund(c, r.x + 7, r.y + 7, w - 14, h - 14, 9); c.strokeStyle = '#111'; c.lineWidth = 5; c.stroke();
  c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 50px Rubik, sans-serif'; c.fillText(l1, r.x + w / 2, r.y + 50); c.fillRect(r.x + 24, r.y + 82, w - 48, 3); c.font = '600 24px Rubik, sans-serif'; c.fillText(l2, r.x + w / 2, r.y + 105);
  e = { a: r.a, u0: r.x / AS, u1: (r.x + w) / AS, v0: 1 - (r.y + h) / AS, v1: 1 - r.y / AS, asp: w / h }; CACHE.set(key, e); return e;
}
/** liegende Tafel: Mitte, Leserichtung (wird so gedreht, dass man sie bei Norden-oben lesen kann), Schrifthöhe */
function flach(e, x, y, z, dx, dz, h, maxLen = 1e9, drehen = true) {
  if (drehen && (dx < -0.25 || (Math.abs(dx) <= 0.25 && dz > 0))) { dx = -dx; dz = -dz; }
  let len = e.asp * h; if (len > maxLen) { h *= maxLen / len; len = maxLen; }
  const ux = dz, uz = -dx, a = e.a, hx = dx * len / 2, hz = dz * len / 2, qx = ux * h / 2, qz = uz * h / 2, v = a.n;
  a.p.push(x - hx - qx, y, z - hz - qz, x + hx - qx, y, z + hz - qz, x + hx + qx, y, z + hz + qz, x - hx + qx, y, z - hz + qz);
  a.u.push(e.u0, e.v0, e.u1, e.v0, e.u1, e.v1, e.u0, e.v1); a.ix.push(v, v + 1, v + 2, v, v + 2, v + 3); a.n += 4; return { a, v, len, h };
}

export function ortBauen(X) {
  const { g, NO, ED, addCircle, obox } = X, D = W.data, grau = C(0x596069);
  const strasse = e => e.name && e.st !== 2 && (e.auto || e.art === 'pedestrian') && e.w >= 8;
  /* ---- Straßennamen auf der Fahrbahn: lange Stücke zuerst, je Straße etwa alle 110 Einheiten ---- */
  const gesetzt = new Map(); let nNamen = 0;
  for (const pass of [0, 1]) for (const e of ED.filter(strasse).sort((a, b) => b.len - a.len)) {
    const L = gesetzt.get(e.name) || []; if (pass === 1 && L.length) continue;
    const A = NO[e.a], mx = A.x + e.dx * e.len / 2, mz = A.z + e.dz * e.len / 2, en = eintrag(e.name, e.auto ? 'strasse' : 'zone'), frei = e.len - (pass ? 1.5 : 6);
    let h = Math.min(2.7, e.w * 0.3), len = en.asp * h; if (len > frei) { h = frei / en.asp; len = frei; } if (h < (pass ? 1.0 : 1.6)) continue;
    if (L.some(p => Math.hypot(p[0] - mx, p[1] - mz) < 110)) continue;
    let dx = e.dx, dz = e.dz; if (dx < -0.25 || (Math.abs(dx) <= 0.25 && dz > 0)) { dx = -dx; dz = -dz; }
    const o = e.auto && !e.ow && e.w >= 11 ? e.w / 4 : 0; flach(en, mx - dz * o, 0.13, mz + dx * o, dx, dz, h); L.push([mx, mz]); gesetzt.set(e.name, L); nNamen++;
  }
  /* ---- Straßenschilder an Ecken, an denen zwei benannte Straßen zusammentreffen ---- */
  const pfosten = []; let nSchild = 0;
  for (const n of NO) {
    if (n.all.length < 3) continue;
    const arme = n.all.map(m => { const e = n.em.get(m), s = e.a === n.i ? 1 : -1; return { e, dx: e.dx * s, dz: e.dz * s, w: Math.atan2(e.dz * s, e.dx * s) }; }).sort((a, b) => a.w - b.w);
    if (new Set(arme.filter(a => strasse(a.e)).map(a => a.e.name)).size < 2 || pfosten.some(p => Math.hypot(p[0] - n.x, p[1] - n.z) < 42)) continue;
    for (let i = 0; i < arme.length; i++) {
      const a1 = arme[i], a2 = arme[(i + 1) % arme.length]; if (!strasse(a1.e) || !strasse(a2.e) || a1.e.name === a2.e.name) continue;
      const lue = (a2.w - a1.w + Math.PI * 2) % (Math.PI * 2); if (lue < 0.6 || lue > 2.7) continue;
      const bis = a1.w + lue / 2, ab = clamp((Math.max(a1.e.w, a2.e.w) / 2 + 1.5) / Math.sin(lue / 2), 0, 15), x = n.x + Math.cos(bis) * ab, z = n.z + Math.sin(bis) * ab;
      if (blockedPoint(x, z) || x < 4 || z < 4 || x > W.sx - 4 || z > W.sz - 4) continue;
      g.misc.box(x - 0.13, 0, z - 0.13, x + 0.13, 3.9, z + 0.13, grau); pfosten.push([n.x, n.z]); nSchild++;
      [a1, a2].forEach((a, k) => { const en = eintrag(a.e.name, 'schild'), h = 1.75, len = Math.min(en.asp * h, 13); flach(en, x + a.dx * (len / 2 + 0.25), 3.6 + k * 0.32, z + a.dz * (len / 2 + 0.25), a.dx, a.dz, h, 13); });
      break;
    }
  }
  /* ---- Häuser: Hausnummer auf dem Vordach, Name des Ortes auf dem Dach ---- */
  const gross = new Set(D.orte.filter(p => p.big).map(p => p.n)), hatGross = new Set(); let nNr = 0;
  for (const o of W.buildings) {
    o.tf = []; const wx = (x, z) => [o.x + x * o.cR + z * o.sR, o.z - x * o.sR + z * o.cR];
    const nr = o.a ? o.a.split(' ').pop() : ''; if (/^\d/.test(nr) && o.Wc >= 3.4) { const [x, z] = wx(0, o.Dc / 2 + 0.8); o.tf.push(flach(eintrag(nr, 'nr'), x, 3.02, z, o.cR, -o.sR, 1.25, 3.0)); nNr++; }
    if (!o.n) continue;
    if (gross.has(o.n)) { if (hatGross.has(o.n)) continue; const best = W.buildings.filter(q => q.n === o.n).sort((a, b) => b.w * b.d - a.w * a.d)[0]; if (best !== o) continue; hatGross.add(o.n); o.tf.push(flach(eintrag(o.n, 'gross'), o.x, o.h + 1.2, o.z, 1, 0, 3.4, 46)); continue; }
    const t = o.n.length > 26 ? o.n.slice(0, 25) + '…' : o.n, [x, z] = wx(0, Math.max(0, o.Dc / 2 - 1.7)); o.tf.push(flach(eintrag(t, 'name'), x, o.h + 0.3, z, o.cR, -o.sR, 2.1, Math.max(4, o.Wc - 0.5)));
  }
  /* ---- Wahrzeichen ---- */
  const stein = C(0xa89a80), steinD = C(0x8a7d68), ziegel = C(0x7a3324);
  for (const o of W.buildings) if (/Schloss Oberstein/i.test(o.n)) {      // Ecktürme mit Zinnen
    const v0 = g.roof.v, hw = o.Wc / 2, hd = o.Dc / 2, th = o.h + 6;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = sx * hw, cz = sz * hd; obox(g.roof, o, cx - 2.3, cz - 2.3, cx + 2.3, cz + 2.3, 0, th, stein, steinD); for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) obox(g.roof, o, cx + ax * 1.85 - 0.45, cz + az * 1.85 - 0.45, cx + ax * 1.85 + 0.45, cz + az * 1.85 + 0.45, th, th + 1.1, stein, stein); }
    for (let x = -hw + 3.4; x < hw - 3; x += 2.2) for (const s of [-1, 1]) obox(g.roof, o, x, s * hd - 0.4, x + 1.1, s * hd + 0.4, o.h, o.h + 1.0, stein, stein);
    o.rr.push([v0, g.roof.v]);
  }
  for (const p of D.orte) {
    if (!p.big || hatGross.has(p.n)) continue;
    if (/Burg|Ruine/i.test(p.n) && !blockedPoint(p.x, p.z)) {      // Burgruine: Turmstumpf und Mauerreste
      g.misc.add(new THREE.CylinderGeometry(3.3, 3.9, 13, 12, 1, true), M4(p.x, 6.5, p.z), stein); g.misc.add(new THREE.CircleGeometry(3.3, 12).rotateX(-Math.PI / 2), M4(p.x, 9, p.z), steinD); addCircle(p.x, p.z, 3.9);
      const ro = { x: p.x, z: p.z, cR: Math.cos(0.5), sR: Math.sin(0.5) }; for (const [a, b, c, d, h] of [[-13, -6, -4.5, -5, 5], [-13, -6, -12, 6, 3.4], [5, 4, 13, 5, 4.2], [12, -7, 13, 5, 6], [-6, 8, 2, 9, 2.4]]) { obox(g.misc, ro, a, b, c, d, 0, h, stein, steinD); X.addOBB(p.x + ((a + c) / 2) * ro.cR + ((b + d) / 2) * ro.sR, p.z - ((a + c) / 2) * ro.sR + ((b + d) / 2) * ro.cR, c - a, d - b, 0.5); }
      flach(eintrag(p.n, 'gross'), p.x, 13.6, p.z - 6, 1, 0, 3.4, 46);
    } else flach(eintrag(p.n, 'gross'), p.x, blockedPoint(p.x, p.z) ? 16 : 0.5, p.z, 1, 0, 3.0, 46);
  }
  /* ---- Ortstafeln, wo Straßen in den Ausschnitt hereinkommen ---- */
  let nOrt = 0; const tafel = ortstafel('Oberstein', 'Stadt Idar-Oberstein');
  for (const n of NO) {
    const nb = [...new Set(n.car.concat(n.carIn))]; if (nb.length !== 1 || (n.x > 45 && n.z > 45 && n.x < W.sx - 45 && n.z < W.sz - 45)) continue;
    const e = n.em.get(nb[0]); if (e.w < 11 || e.st === 2) continue; const s = e.a === n.i ? 1 : -1, dx = e.dx * s, dz = e.dz * s, u = Math.min(e.len * 0.7, 26), x = n.x + dx * u - dz * (e.w / 2 + 3.4), z = n.z + dz * u + dx * (e.w / 2 + 3.4);
    if (blockedPoint(x, z) || x < 6 || z < 6 || x > W.sx - 6 || z > W.sz - 6) continue;
    const h = 4.4, len = tafel.asp * h; for (const k of [-1, 1]) g.misc.box(x + k * (len / 2 - 0.6) - 0.14, 0, z - 0.14, x + k * (len / 2 - 0.6) + 0.14, 2.9, z + 0.14, grau); flach(tafel, x, 3.0, z, 1, 0, h); nOrt++;
  }
  /* ---- die Nahe beschriften ---- */
  const wa = D.wasser, nahe = [], aufStr = (x, z) => ED.some(e => { if (!e.auto) return false; const A = NO[e.a], t = clamp((x - A.x) * e.dx + (z - A.z) * e.dz, 0, e.len); return (x - A.x - e.dx * t) ** 2 + (z - A.z - e.dz * t) ** 2 < (e.w / 2 + 2) ** 2; });
  for (let i = 0; i < wa.length; i += 6) {
    const x = (wa[i] + wa[i + 2] + wa[i + 4]) / 3, z = (wa[i + 1] + wa[i + 3] + wa[i + 5]) / 3, ar = Math.abs((wa[i + 2] - wa[i]) * (wa[i + 5] - wa[i + 1]) - (wa[i + 4] - wa[i]) * (wa[i + 3] - wa[i + 1])) / 2;
    if (ar < 40 || nahe.some(p => Math.hypot(p[0] - x, p[1] - z) < 170) || aufStr(x, z)) continue;
    let bl = 0, dx = 1, dz = 0; for (const [a, b] of [[0, 2], [2, 4], [4, 0]]) { const ex = wa[i + b] - wa[i + a], ez = wa[i + b + 1] - wa[i + a + 1], l = Math.hypot(ex, ez); if (l > bl) { bl = l; dx = ex / l; dz = ez / l; } }
    nahe.push([x, z]); flach(eintrag('Nahe', 'wasser'), x, 0.05, z, dx, dz, 3.0);
  }
  W.marken = D.orte.filter(p => p.big).map(p => ({ n: p.n, x: p.x, z: p.z }));
  console.log('Orientierung: Fahrbahnnamen', nNamen, 'von', new Set(ED.filter(strasse).map(e => e.name)).size, 'Straßen · Schilder', nSchild, '· Hausnummern', nNr, '· Ortstafeln', nOrt, '· Nahe', nahe.length);
}

export function ortFertig(scene) {
  W.tafelMats = [];
  for (const a of ATL) {
    if (!a.n) continue; const t = new THREE.CanvasTexture(a.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2)); geo.setIndex(a.ix);
    const mat = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    a.mesh = new THREE.Mesh(geo, mat); a.mesh.frustumCulled = false; scene.add(a.mesh); W.tafelMats.push(mat);
  }
}
/** Tafeln eines Hauses verstecken, solange man drin ist */
export function tafelZeigen(o, an) {
  if (!o.tf || !!o.tfAus === !an) return; o.tfAus = !an;
  for (const t of o.tf) { const pa = t.a.mesh.geometry.attributes.position; for (let i = 0; i < 4; i++) pa.array[(t.v + i) * 3 + 1] += an ? 900 : -900; pa.needsUpdate = true; }
}
