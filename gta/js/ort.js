// myhood – Orientierung: Straßennamen auf der Fahrbahn, Straßenschilder, Ortstafeln, Hausnummern, Namen auf den Häusern, Wahrzeichen
import { THREE, G, C, M4, clamp, hash, WAHR } from './core.js';
import { W, blockedPoint, districtAt } from './world.js';
import { Hoehe, hy } from './hoehe.js';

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
function neuerAtlas() { const cv = document.createElement('canvas'), K = G.isTouch ? 0.5 : 1; cv.width = cv.height = AS * K; const cx = cv.getContext('2d'); cx.scale(K, K);      // am Handy halbe Auflösung der Schrifttafeln: ein Viertel des Speichers
  const a = { cv, c: cx, x: 0, y: 0, h: 0, p: [], u: [], ix: [], n: 0, mesh: null }; ATL.push(a); return a; }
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
let BAS = null;
function flach(e, x, y, z, dx, dz, h, maxLen = 1e9, drehen = true) {
  if (drehen && (dx < -0.25 || (Math.abs(dx) <= 0.25 && dz > 0))) { dx = -dx; dz = -dz; }
  let len = e.asp * h; if (len > maxLen) { h *= maxLen / len; len = maxLen; }
  const ux = dz, uz = -dx, a = e.a, hx = dx * len / 2, hz = dz * len / 2, qx = ux * h / 2, qz = uz * h / 2, v = a.n;
  const Y = (px, pz) => y + (BAS !== null ? BAS : hy(px, pz));      // am Haus auf Haushöhe, sonst auf dem Gelände
  a.p.push(x - hx - qx, Y(x - hx - qx, z - hz - qz), z - hz - qz, x + hx - qx, Y(x + hx - qx, z + hz - qz), z + hz - qz, x + hx + qx, Y(x + hx + qx, z + hz + qz), z + hz + qz, x - hx + qx, Y(x - hx + qx, z - hz + qz), z - hz + qz);
  a.u.push(e.u0, e.v0, e.u1, e.v0, e.u1, e.v1, e.u0, e.v1); a.ix.push(v, v + 1, v + 2, v, v + 2, v + 3); a.n += 4; return { a, v, len, h };
}

export function ortBauen(X) {
  const { g, NO, ED, addCircle, addOBB, obox } = X, D = W.data, grau = C(0x596069);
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
  { // Bahnhof: Empfangsgebäude benennen, Bahnsteige mit Dach am Gleis
    const bf = D.orte.find(p => p.n === 'Bahnhof'); if (bf) {
      let b = null, bd = 130 * 130; for (const o of W.buildings) { const d = (o.x - bf.x) ** 2 + (o.z - bf.z) ** 2; if (d < bd) { bd = d; b = o; } } if (b) { b.n = 'Bahnhof'; b.pk = 'station'; b.typ = 'bahnhof'; }
      let best = null, be = 200 * 200; for (const l of D.bahn) for (let i = 0; i < l.length - 1; i++) { const ax = l[i][0], az = l[i][1], dx = l[i + 1][0] - ax, dz = l[i + 1][1] - az, len = Math.hypot(dx, dz) || 1, t = clamp(((bf.x - ax) * dx + (bf.z - az) * dz) / (len * len), 0, 1), px = ax + dx * t, pz = az + dz * t, d = (px - bf.x) ** 2 + (pz - bf.z) ** 2; if (d < be) { be = d; best = { x: px, z: pz, ux: dx / len, uz: dz / len }; } }
      if (best) { const R_ = Math.atan2(-best.uz, best.ux), o = { x: best.x, z: best.z, cR: Math.cos(R_), sR: Math.sin(R_) }, st = C(0xb9b7b0), ka = C(0xf2f2ea), da = C(0x5a6b7a), si = eintrag('Idar-Oberstein', 'schild');
        for (const s of [-1, 1]) { const z0 = s * 4.4, z1 = s * 9.0, a = Math.min(z0, z1), b_ = Math.max(z0, z1); obox(g.misc, o, -62, a, 62, b_, 0, 0.4, st, C(0xc9c6bd)); obox(g.mark, o, -62, s * 4.5 - 0.2, 62, s * 4.5 + 0.2, 0.4, 0.42, ka, ka);
          obox(g.misc, o, -34, s * 5.6 - 1.9, 34, s * 5.6 + 1.9 + s * 1.2, 3.6, 3.8, da, C(0x74889a)); for (let u = -32; u <= 32; u += 8) obox(g.misc, o, u - 0.12, s * 7 - 0.12, u + 0.12, s * 7 + 0.12, 0.4, 3.6, grau, grau);
          for (const u of [-20, -4, 12, 28]) obox(g.misc, o, u - 1.2, s * 7.8 - 0.3, u + 1.2, s * 7.8 + 0.3, 0.4, 1.0, C(0x7a5a3c), C(0x9a7a55));
          const [sx, sz] = [o.x + (-44) * o.cR + s * 6.5 * o.sR, o.z - (-44) * o.sR + s * 6.5 * o.cR]; flach(si, sx, 2.9, sz, o.cR, -o.sR, 1.9, 14); g.misc.box(sx - 0.1, 0.4, sz - 0.1, sx + 0.1, 2.8, sz + 0.1, grau); }
        W.bahnsteig = { x: best.x, z: best.z }; }
    }
  }
  /* ---- Häuser: Hausnummer auf dem Vordach, Name des Ortes auf dem Dach ---- */
  const gross = new Set(D.orte.filter(p => p.big).map(p => p.n)), hatGross = new Set(); let nNr = 0;
  for (const o of W.buildings) {
    o.tf = []; BAS = Hoehe.an ? o.y0 : null; const wx = (x, z) => [o.x + x * o.cR + z * o.sR, o.z - x * o.sR + z * o.cR];
    const nr = o.a ? o.a.split(' ').pop() : ''; if (/^\d/.test(nr) && o.Wc >= 3.4) { const [x, z] = wx(0, o.Dc / 2 + 0.8); o.tf.push(flach(eintrag(nr, 'nr'), x, 3.02, z, o.cR, -o.sR, 1.25, 3.0)); nNr++; }
    if (!o.n) continue;
    if (gross.has(o.n)) { if (hatGross.has(o.n)) continue; const best = W.buildings.filter(q => q.n === o.n).sort((a, b) => b.w * b.d - a.w * a.d)[0]; if (best !== o) continue; hatGross.add(o.n); o.tf.push(flach(eintrag(o.n, 'gross'), o.x, o.h + 1.2, o.z, 1, 0, 3.4, 46)); continue; }
    const t = o.n.length > 26 ? o.n.slice(0, 25) + '…' : o.n, [x, z] = wx(0, Math.max(0, o.Dc / 2 - 1.7)); o.tf.push(flach(eintrag(t, 'name'), x, o.h + 0.3, z, o.cR, -o.sR, 2.1, Math.max(4, o.Wc - 0.5)));
  }
  BAS = null;
  /* ---- Wahrzeichen ---- */
  const stein = C(0xa89a80), steinD = C(0x8a7d68), ziegel = C(0x7a3324);
  for (const o of W.buildings) if (/Schloss Oberstein/i.test(o.n)) {      // Ecktürme mit Zinnen
    const gr = g.roof.at(o.x, o.z), v0 = gr.v, i0 = gr.ix.length, hw = o.Wc / 2, hd = o.Dc / 2, th = o.h + 6;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = sx * hw, cz = sz * hd; obox(gr, o, cx - 2.3, cz - 2.3, cx + 2.3, cz + 2.3, 0, th, stein, steinD); for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) obox(gr, o, cx + ax * 1.85 - 0.45, cz + az * 1.85 - 0.45, cx + ax * 1.85 + 0.45, cz + az * 1.85 + 0.45, th, th + 1.1, stein, stein); }
    for (let x = -hw + 3.4; x < hw - 3; x += 2.2) for (const s of [-1, 1]) obox(gr, o, x, s * hd - 0.4, x + 1.1, s * hd + 0.4, o.h, o.h + 1.0, stein, stein);
    o.rr.push([gr, v0, gr.v, i0, gr.ix.length]);
  }
  for (const o of W.buildings) if (!WAHR && /Felsenkirche/i.test(o.n)) {      // die Kirche steht in der Felswand: Fels an Rückseite und Flanken, höher als das Dach
    const hw = o.Wc / 2, hd = o.Dc / 2, fels = [0x8d8579, 0x7b746a, 0x9a8f80, 0x6f6a62];
    for (let k = 0; k < 26; k++) { const r1 = hash(k, 3), r2 = hash(k, 7), r3 = hash(k, 11), seite = k % 3, gr = 4 + r1 * 5, x = seite === 0 ? (r2 - 0.5) * (o.Wc + 14) : (seite === 1 ? -1 : 1) * (hw + 2 + r2 * 6), z = seite === 0 ? -hd - 2 - r3 * 9 : -hd + r3 * (o.Dc * 0.75), h = o.h + 4 + r1 * 14 - (seite ? r3 * 8 : 0);
      obox(g.misc, o, x - gr / 2, z - gr / 2, x + gr / 2, z + gr / 2, 0, h, C(fels[k % 4]), C(fels[(k + 1) % 4])); addOBB(o.x + x * o.cR + z * o.sR, o.z - x * o.sR + z * o.cR, gr, gr, o.R); }
  }
  { // Wochenmarkt auf dem Marktplatz: Stände mit gestreiften Dächern
    const ms = ED.filter(e => e.name === 'Marktplatz'); if (ms.length) { let mx = 0, mz = 0; for (const e of ms) { const A = NO[e.a]; mx += A.x + e.dx * e.len / 2; mz += A.z + e.dz * e.len / 2; } mx /= ms.length; mz /= ms.length;
      const FB = [[0xc8203a, 0xf4ead2], [0x2e7d4f, 0xf4ead2], [0x1f5fa8, 0xf4ead2], [0xd9a21e, 0xf4ead2]], WA = [0xd9342b, 0xf2b01e, 0x6fbf3a, 0xe07b2a, 0x8e44ad, 0xf4f1e6]; let n = 0;
      for (let k = 0; k < 14 && n < 8; k++) { const a = k * 2.4, r = 9 + (k % 4) * 5, x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r * 0.7; if (blockedPoint(x, z) || blockedPoint(x + 2, z + 1.5) || blockedPoint(x - 2, z - 1.5)) continue; const f = FB[n % 4]; n++;
        g.misc.box(x - 1.9, 0, z - 1.0, x + 1.9, 1.3, z + 1.0, C(0x7a5a3c), 1, C(0x9a7a55)); for (let i = 0; i < 6; i++) g.misc.box(x - 1.7 + i * 0.58, 1.3, z - 0.7, x - 1.2 + i * 0.58, 1.55, z + 0.7, C(WA[(i + n) % 6]));
        for (let i = 0; i < 6; i++) g.misc.box(x - 2.2 + i * 0.74, 2.9, z - 1.5, x - 2.2 + (i + 1) * 0.74, 3.05, z + 1.5, C(f[i % 2])); for (const [px, pz] of [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]]) g.misc.box(x + px - 0.06, 0, z + pz - 0.06, x + px + 0.06, 2.9, z + pz + 0.06, grau);
        addOBB(x, z, 3.8, 2.0, 0); }
      W.markt = { x: mx, z: mz }; }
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
  let nOrt = 0; 
  // … und an den Ortsteilgrenzen entlang der größeren Straßen: je Fahrtrichtung eine Tafel mit dem Ortsteil, in den man hineinfährt
  { const STADT = new Set(['Oberstein', 'Idar', 'Tiefenstein', 'Algenrodt', 'Göttschied', 'Regulshausen', 'Hammerstein', 'Enzweiler', 'Struth-Neuweg', 'Nahbollenbach', 'Mittelbollenbach', 'Kirchenbollenbach', 'Weierbach', 'Georg-Weierbach']), gesetzt = [];
    for (const e of ED) { if (!e.auto || !/^(primary|secondary|tertiary)$/.test(e.art) || e.st || e.len < 14) continue; const A = NO[e.a], B = NO[e.b], da = districtAt(A.x, A.z), db = districtAt(B.x, B.z); if (da === db) continue;
      for (const [P, d, s] of [[B, db, 1], [A, da, -1]]) { const x = P.x - e.dz * s * (e.w / 2 + 3.4), z = P.z + e.dx * s * (e.w / 2 + 3.4); if (blockedPoint(x, z) || x < 30 || z < 30 || x > W.sx - 30 || z > W.sz - 30 || gesetzt.some(q => q[2] === d && Math.hypot(q[0] - x, q[1] - z) < 500)) continue; gesetzt.push([x, z, d]);
        const tafel = ortstafel(d, STADT.has(d) ? 'Stadt Idar-Oberstein' : 'Kreis Birkenfeld'), h = 4.4, len = tafel.asp * h; for (const k of [-1, 1]) g.misc.box(x + k * (len / 2 - 0.6) - 0.14, 0, z - 0.14, x + k * (len / 2 - 0.6) + 0.14, 2.9, z + 0.14, grau); flach(tafel, x, 3.0, z, 1, 0, h); nOrt++; } } }
  for (const n of NO) {
    const nb = [...new Set(n.car.concat(n.carIn))]; if (nb.length !== 1 || (n.x > 45 && n.z > 45 && n.x < W.sx - 45 && n.z < W.sz - 45)) continue;
    const e = n.em.get(nb[0]); if (e.w < 11 || e.st === 2) continue; const s = e.a === n.i ? 1 : -1, dx = e.dx * s, dz = e.dz * s, u = Math.min(e.len * 0.7, 26), x = n.x + dx * u - dz * (e.w / 2 + 3.4), z = n.z + dz * u + dx * (e.w / 2 + 3.4);
    if (blockedPoint(x, z) || x < 6 || z < 6 || x > W.sx - 6 || z > W.sz - 6) continue;
    const tafel = ortstafel(districtAt(x, z), 'Kreis Birkenfeld'), h = 4.4, len = tafel.asp * h; for (const k of [-1, 1]) g.misc.box(x + k * (len / 2 - 0.6) - 0.14, 0, z - 0.14, x + k * (len / 2 - 0.6) + 0.14, 2.9, z + 0.14, grau); flach(tafel, x, 3.0, z, 1, 0, h); nOrt++;
  }
  /* ---- die Nahe beschriften ---- */
  const wa = D.wasser, nahe = [], aufStr = (x, z) => ED.some(e => { if (!e.auto) return false; const A = NO[e.a], t = clamp((x - A.x) * e.dx + (z - A.z) * e.dz, 0, e.len); return (x - A.x - e.dx * t) ** 2 + (z - A.z - e.dz * t) ** 2 < (e.w / 2 + 2) ** 2; });
  for (let i = 0; i < wa.length; i += 6) {
    const x = (wa[i] + wa[i + 2] + wa[i + 4]) / 3, z = (wa[i + 1] + wa[i + 3] + wa[i + 5]) / 3, ar = Math.abs((wa[i + 2] - wa[i]) * (wa[i + 5] - wa[i + 1]) - (wa[i + 4] - wa[i]) * (wa[i + 3] - wa[i + 1])) / 2;
    if (ar < 40 || nahe.some(p => Math.hypot(p[0] - x, p[1] - z) < 420) || aufStr(x, z)) continue;
    let bl = 0, dx = 1, dz = 0; for (const [a, b] of [[0, 2], [2, 4], [4, 0]]) { const ex = wa[i + b] - wa[i + a], ez = wa[i + b + 1] - wa[i + a + 1], l = Math.hypot(ex, ez); if (l > bl) { bl = l; dx = ex / l; dz = ez / l; } }
    nahe.push([x, z]); flach(eintrag('Nahe', 'wasser'), x, 0.05, z, dx, dz, 3.0);
  }
  W.marken = D.orte.filter(p => p.big).map(p => ({ n: p.n, x: p.x, z: p.z }));
  console.log('Orientierung: Fahrbahnnamen', nNamen, 'von', new Set(ED.filter(strasse).map(e => e.name)).size, 'Straßen · Hausnummern', nNr, '· Ortstafeln', nOrt, '· Nahe', nahe.length);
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
