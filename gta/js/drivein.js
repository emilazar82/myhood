// myhood – Drive-in der beiden Burgerläden: Spur neben dem Haus, Einfahrtsbogen, Bestellsäule mit Quäkstimme, Ausgabefenster mit Bedienung.
// Bestellen heißt anhalten und wählen; am Fenster wird bezahlt. Essen heilt, wer fit ist, legt es ins Handschuhfach (Proviant).
import { THREE, G, GeoB, C, clamp } from './core.js';
import { W, blockedPoint, festKreis } from './world.js';
import { boden } from './hoehe.js';
import { FX, Sfx } from './fx.js';
import { lampe, pbr } from './licht.js';
import { addMarker, delMarker, say, addMoney, speichern, S } from './game.js';
import { figurNeu, figurStil, figurPose, figurAus, stilAus, Figur } from './figur.js';
import { Reiz } from './reiz.js';
import { Innen } from './innen.js';
import { Schlange } from './schlange.js';

const BR = 1.85, EUR = n => Math.round(n * 1e4), PMAX = 3, euro = n => n.toFixed(2).replace('.', ',') + ' €';
/* Gericht: Name, Preis wie auf der Tafel, Gesundheit, Spruch bei der Ausgabe */
const KARTE = {
  schorsch: { gruss: 'Beim digge Schorsch, wat derf’s sinn?', wer: 'Dicker Schorsch', L: [['Schorsch Dopplet', 8.9, 60, 'Mit zwo Händ esse, gell!'], ['Halwer Hahn', 7.2, 45, 'Die anner Hälft hat de Schorsch gess.'], ['Grumbeere mit Dip', 3.5, 25, 'Vorsicht, die sinn heiß!'], ['Schoppe Limo', 2.8, 12, 'Nit schüttele!']] },
  bappsatt: { gruss: 'Bappsatt, wat willschte? Unn sag jo nit Salat.', wer: 'Bappsatt', L: [['Doppelbapp', 10.5, 100, 'Wer den schafft, braucht drei Daach nix.'], ['Bapp-Burger', 7.9, 50, 'Guden! Serviette sinn aus.'], ['Zwiwwelring', 3.9, 25, 'Küsse kannschte heit vergesse.'], ['Verdauungsschnaps', 2.5, 5, 'Am Steuer? Nix do! Do haschte e Wasser, geht uffs Haus.', 1]] },
};
export const DriveIn = { L: [] };

/* ---------- Schildchen und Bodenschrift ---------- */
let tex = null; const F = {}, AW = 1024, AH = 1024;
function malen(MARKEN) {
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle';
  const feld = (n, x, y, w, h, tun) => { F[n] = { u0: x / AW, u1: (x + w) / AW, v0: 1 - (y + h) / AH, v1: 1 - y / AH, a: w / h }; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); tun(w, h); c.restore(); };
  const text = (t, x, y, g, w, f = 'Bungee, Rubik, sans-serif', dick = '') => { let s = g; do { c.font = `${dick} ${s}px ${f}`; s -= 2; } while (c.measureText(t).width > w && s > 10); c.fillText(t, x, y); };
  ['schorsch', 'bappsatt'].forEach((id, i) => { const m = MARKEN[id], y = i * 260;
    const schild = (n, x, yy, w, h, a, b) => feld(id + n, x, yy, w, h, (W_, H_) => { c.fillStyle = m.bg; c.fillRect(0, 0, W_, H_); c.strokeStyle = m.fg; c.lineWidth = 6; c.strokeRect(8, 8, W_ - 16, H_ - 16); c.fillStyle = m.fg; text(a, W_ / 2, H_ * (b ? .4 : .53), H_ * .5, W_ - 50); if (b) text(b, W_ / 2, H_ * .74, H_ * .2, W_ - 50, 'Rubik, sans-serif', '600'); });
    schild('bogen', 0, y, 640, 128, 'DRIVE-IN', 'Motor laufe losse, Maul uffmache'); schild('hier', 0, y + 130, 318, 126, 'BESTELLE', 'Laut unn deutlich'); schild('fenster', 320, y + 130, 320, 126, 'FENSCHTER', 'Erscht zahle, dann esse');
    schild('pfeil', 642, y, 380, 128, 'DRIVE-IN', id === 'schorsch' ? 'Do geht’s nin' : 'Ninnfahre, rausrolle'); });
  feld('hoehe', 0, 524, 640, 64, (w, h) => { c.fillStyle = '#f4c430'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1b1b'; for (let x = -h; x < w; x += 64) { if (x > 90 && x < w - 160) continue; c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 32 + h, 0); c.lineTo(x + h, 0); c.fill(); } c.fillStyle = '#f4c430'; c.fillRect(110, 0, w - 220, h); c.fillStyle = '#1b1b1b'; text('Höhe 3,80 m · Bauch egal', w / 2, h * .54, 34, w - 240, 'Rubik, sans-serif', '700'); });
  feld('boden', 0, 600, 260, 400, (w, h) => { c.fillStyle = 'rgba(255,250,235,.92)'; c.save(); c.translate(w / 2, 0); c.scale(1, 2); text('DRIVE', 0, 38, 74, w - 10); text('IN', 0, 92, 74, w - 10); c.restore(); c.fillRect(w / 2 - 14, 300, 28, 100); c.beginPath(); c.moveTo(w / 2 - 56, 318); c.lineTo(w / 2, 246); c.lineTo(w / 2 + 56, 318); c.fill(); });
  feld('pfeilb', 270, 600, 130, 260, (w, h) => { c.fillStyle = 'rgba(255,250,235,.92)'; c.fillRect(w / 2 - 14, 90, 28, 170); c.beginPath(); c.moveTo(8, 110); c.lineTo(w / 2, 6); c.lineTo(w - 8, 110); c.fill(); });
  feld('halt', 410, 600, 260, 60, (w, h) => { c.fillStyle = 'rgba(255,214,80,.95)'; for (let x = 0; x < w; x += 52) c.fillRect(x, 8, 34, 44); });
  feld('laut', 410, 670, 128, 180, (w, h) => { c.fillStyle = '#22252b'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a616b'; for (let j = 0; j < 8; j++) for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(16 + i * 16, 18 + j * 14, 4.6, 0, 7); c.fill(); } c.fillStyle = '#ffd35a'; c.beginPath(); c.arc(w / 2, 152, 15, 0, 7); c.fill(); });
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
}

/* ---------- Spur suchen: gerade neben dem Haus vorbei, das Haus auf der Fahrerseite, von Straße zu Straße ---------- */
const welt = (o, u, v) => [o.x + o.cR * u + o.sR * v, o.z - o.sR * u + o.cR * v];
/** Asphalt aus den Kartendaten rund um das Haus: zählt auch kleine Zufahrten, die nicht im Straßennetz für den Verkehr stehen */
function teerUm(o) { const A = W.data.asph, L = [], R = 75; for (let i = 0; i < A.length; i += 6) { if (Math.min(A[i], A[i + 2], A[i + 4]) > o.x + R || Math.max(A[i], A[i + 2], A[i + 4]) < o.x - R || Math.min(A[i + 1], A[i + 3], A[i + 5]) > o.z + R || Math.max(A[i + 1], A[i + 3], A[i + 5]) < o.z - R) continue; L.push([A[i], A[i + 1], A[i + 2], A[i + 3], A[i + 4], A[i + 5]]); }
  return (x, z) => L.some(([a, b, c, d, e, f]) => { const p = (x - c) * (b - d) - (a - c) * (z - d), q = (x - e) * (d - f) - (c - e) * (z - f), r = (x - a) * (f - b) - (e - a) * (z - b); return !((p < 0 || q < 0 || r < 0) && (p > 0 || q > 0 || r > 0)); }); }
function plan(o) {
  const teer = teerUm(o);
  const hd = o.Dc / 2, hw = o.Wc / 2, frei = (u, v) => !blockedPoint(...welt(o, u, v));
  for (let U = hw + 3.7; U < hw + 10.5; U += .3) {
    let ok = true; for (let v = -hd - 4; v <= hd + 2 && ok; v += .5) for (let a = -3.6; a <= 2.3; a += .49) if (!frei(U + a, v)) { ok = false; break; } if (!ok) continue;
    const ende = s => { for (let v = hd; v < hd + 34; v += .5) { if (!frei(U, s * v) || !frei(U - 1.3, s * v) || !frei(U + 1.3, s * v)) return 0; if (teer(...welt(o, U, s * v))) return v + .4; } return 0; };
    const a = ende(1), b = ende(-1); if (a && b) return { o, U, v0: a, v1: -b, hd, teer };
  }
  return null;
}
DriveIn.ort = (o, u, v) => welt(o, u, v);
/** Hilfen kommen aus marken.js: N = Leuchtschilder, H = Lichthöfe, kasten = Kiste in Hausrichtung */
DriveIn.bauen = function (scene, o, id, m, f, N, H, kasten, EINS, MARKEN) {
  const P = plan(o); if (!P) { console.warn('Drive-in: kein Platz bei', o.n); return false; } if (!tex) malen(MARKEN);
  const { U, v0, v1, hd } = P, rx = o.cR, rz = -o.sR, vx = o.sR, vz = o.cR, w = (u, v) => welt(o, u, v), y = (u, v) => { const q = w(u, v); return boden(q[0], q[1]); }, bg = C(parseInt(m.bg.slice(1), 16)), fg = C(parseInt(m.fg.slice(1), 16)), stahl = C(0x9aa1a8), dunkel = C(0x24272d), hell = C(0xe9e4d8);
  const vB = hd * .42, vF = -hd * .42; P.id = id; P.vB = vB; P.vF = vF; P.rx = rx; P.rz = rz; P.vx = vx; P.vz = vz;
  { const [x, z] = w(U, (v0 + v1) / 2), hl = (v0 - v1) / 2 + 1; const alt = W.spur; W.spur = (a, b, r = 0) => { const dx = a - x, dz = b - z; return (Math.abs(dx * rx + dz * rz) < BR + .5 + r && Math.abs(dx * vx + dz * vz) < hl + r) || (alt ? alt(a, b, r) : false); }; }
  // Fahrbahn: liegt wie eine Decke auf dem Gelände, weitet sich an beiden Enden zur Straße
  const g = new GeoB(), k = new GeoB(), weit = v => { const d = Math.min(v0 - v, v - v1); return BR + Math.max(0, 1 - d / 3.2) ** 2 * 2.2; }, n = Math.ceil((v0 - v1) / 1.2), T = (B, a, b, rand, hoch, col) => { for (let i = rand; i < n - rand; i++) { const p = v0 - (v0 - v1) * i / n, q = v0 - (v0 - v1) * (i + 1) / n, P4 = [[a(p), p], [b(p), p], [b(q), q], [a(q), q]].map(([u, v]) => { const s = w(u, v); return [s[0], boden(s[0], s[1]) + hoch, s[1]]; }); B.q(...P4[0], ...P4[1], ...P4[2], ...P4[3], col); } };
  for (const [a, b] of [[-1, -.33], [-.33, .33], [.33, 1]]) T(g, v => U + weit(v) * a, v => U + weit(v) * b, 0, .1, C(0x55565c)); for (const s of [-1, 1]) T(k, v => U + s * weit(v) + (s < 0 ? -.24 : 0), v => U + s * weit(v) + (s < 0 ? 0 : .24), 1, .125, hell);
  const mk = (B, mat) => { const e = new THREE.Mesh(B.build(), mat); e.receiveShadow = true; e.matrixAutoUpdate = false; scene.add(e); return e; }; { const a = pbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }), 'asphalt'); mk(g, a); mk(k, pbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), 'platte')); }
  // Schrift und Pfeile auf der Spur
  const D = { p: [], u: [], i: [] }, S_ = { p: [], u: [], i: [] }, maler = (v, br, q) => { const l = br / q.a, t = 6; for (let i = 0; i < t; i++) { const a = v - l * i / t + l / 2, b = v - l * (i + 1) / t + l / 2, j = D.p.length / 3, va = q.v0 + (q.v1 - q.v0) * i / t, vb = q.v0 + (q.v1 - q.v0) * (i + 1) / t; for (const [u, vv] of [[U - br / 2, a], [U + br / 2, a], [U + br / 2, b], [U - br / 2, b]]) { const s = w(u, vv); D.p.push(s[0], boden(s[0], s[1]) + .125, s[1]); } D.u.push(q.u0, va, q.u1, va, q.u1, vb, q.u0, vb); D.i.push(j, j + 1, j + 2, j, j + 2, j + 3); } };
  maler(hd - 1, 2.5, F.boden); maler(vB - .1 - 2.4, 3, F.halt); maler(vF - 2.5, 3, F.halt); maler((vB + vF) / 2 - 1, 1.2, F.pfeilb); maler(v1 + 5, 1.2, F.pfeilb);
  const tafel = (u, v, yy, wi, q, dr = 0, halo) => { const [x, z] = w(u, v), c = Math.cos(dr), s = Math.sin(dr), ax = rx * c - vx * s, az = rz * c - vz * s, h = wi / q.a, j = S_.p.length / 3, nx = -az, nz = ax; kasten(x - nx * .07, yy, z - nz * .07, ax, az, wi + .12, h + .12, .1, dunkel); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S_.p.push(x + ax * a * wi / 2, yy + b * h / 2, z + az * a * wi / 2); S_.u.push(q.u0, q.v0, q.u1, q.v0, q.u1, q.v1, q.u0, q.v1); S_.i.push(j, j + 1, j + 2, j, j + 2, j + 3); if (halo) H.q(x - nx * .1, yy, z - nz * .1, ax, az, wi * 1.6, h * 2.6, EINS, f.farbe); };
  const kst = (u, v, yy, a, b, t, c) => { const [x, z] = w(u, v); kasten(x, yy, z, rx, rz, a, b, t, c); };
  // Einfahrtsbogen: Leuchtschild über der Spur, darunter die Höhenlatte
  { const v = hd + .4, b = y(U, v); for (const s of [-1, 1]) { kst(U + s * 2.35, v, b + 2.4, .22, 5, .22, stahl); festKreis(...w(U + s * 2.35, v), .22); kst(U + s * 2.35, v, b + .5, .42, 1, .42, C(0xf4c430)); } kst(U, v, b + 4.95, 5.2, .14, .3, stahl); tafel(U, v + .2, b + 4.42, 4.4, F[id + 'bogen'], 0, 1); tafel(U, v + .2, b + 3.78, 3.6, F.hoehe); }
  // Wegweiser an der Straße
  { const v = Math.min(v0 - 1.6, hd + 7), u = U + 3.4, [x, z] = w(u, v); if (v > hd + 2 && !blockedPoint(x, z) && !P.teer(x, z)) { const b = y(u, v); for (const s of [-.9, .9]) kst(u + s, v - .08, b + .7, .1, 1.5, .1, stahl); tafel(u, v, b + 1.5, 2.4, F[id + 'pfeil']); festKreis(x, z, .3); } }
  // Bestellsäule links, große Preistafel rechts voraus
  { const u = U - 2.3, b = y(u, vB); kst(u, vB, b + .8, .5, 1.7, .4, bg); kst(u, vB, b + 1.72, .6, .16, .5, fg); festKreis(...w(u, vB), .32); tafel(u, vB + .24, b + 1.12, .42, F.laut); tafel(u + .28, vB, b + 1.12, .36, F.laut, -Math.PI / 2); tafel(u, vB + .1, b + 2.2, 1.35, F[id + 'hier'], -.35, 1); kst(u, vB, b + 1.9, .08, .5, .08, stahl); P.saeule = { x: w(u, vB)[0], z: w(u, vB)[1] };
    const ut = U + 4.1, vt = vB - 5, [x, z] = w(ut, vt), bt = y(ut, vt); if (!blockedPoint(x, z)) { const dr = .35, c = Math.cos(dr), s = Math.sin(dr), ax = rx * c + vx * s, az = rz * c + vz * s, nx = -az, nz = ax, wi = 3.5, h = wi / f.tafel.a, hs = wi / f.schild.a; kasten(x - nx * .13, bt + 2.35, z - nz * .13, ax, az, wi + .2, h + hs + .24, .24, dunkel); N.q(x, bt + 2.35 - hs / 2 - .02, z, ax, az, wi, h, f.tafel); N.q(x, bt + 2.35 + h / 2 + .02, z, ax, az, wi, hs, f.schild); H.q(x - nx * .2, bt + 2.35, z - nz * .2, ax, az, wi * 1.6, h * 2.4, EINS, f.farbe); for (const a of [-1.3, 1.3]) { kasten(x + ax * a - nx * .13, bt + .5, z + az * a - nz * .13, ax, az, .16, 1.5, .16, stahl); festKreis(x + ax * a, z + az * a, .35); } } }
  // Ausgabe: Erker mit offenem Fenster, Vordach über der Spur
  { const ur = U - 2.02; let tief = 0; while (tief < 6 && !blockedPoint(...w(ur - tief, vF))) tief += .1; const t = clamp(tief - .32, 1.1, 3.2), b = Math.max(y(ur, vF), y(ur - t, vF)) - .02, um = ur - t / 2, B = 3.4; P.fig = { u: ur - .62, y: b + .28 };
    kst(um, vF, b + .5, t, 1.3, B, bg); kst(ur - .04, vF, b + 1.19, .34, .1, B + .1, hell); for (const s of [-1, 1]) kst(um, vF + s * (B / 2 - .07), b + 2, t, 1.7, .14, bg); kst(um, vF, b + 2.98, t, .3, B, bg); kst(ur - t + .06, vF, b + 2, .1, 1.7, B - .2, C(0xffe2b0));
    kst(U - .9, vF, b + 3.75, 3.9, .16, B + 1, fg); kst(U - .9, vF + B / 2 + .5, b + 3.7, 3.9, .34, .08, bg); kst(U - .9, vF - B / 2 - .5, b + 3.7, 3.9, .34, .08, bg); kst(um, vF, b + 3.4, t * .8, .6, .3, stahl); tafel(U - .9, vF + B / 2 + .56, b + 4.15, 3.2, F[id + 'fenster'], 0, 1);
    for (let s = -B / 2 + .35; s <= B / 2; s += .68) festKreis(...w(ur - .5, vF + s), .46); P.fen = { u: ur, y: b + 1.45, b };
    const li = new THREE.Mesh(new THREE.PlaneGeometry(B - .3, 1.55), lampe(new THREE.MeshBasicMaterial({ color: 0xffe0a8, toneMapped: false }))); const [x, z] = w(ur - t + .13, vF); li.position.set(x, b + 2, z); li.rotation.y = Math.atan2(rx, rz); li.material.color.multiplyScalar(.8); scene.add(li); P.li = li; const st = new THREE.Mesh(new THREE.PlaneGeometry(.3, B * .8), li.material); { const q = w(U - .5, vF); st.position.set(q[0], b + 3.66, q[1]); st.rotation.order = 'YXZ'; st.rotation.set(Math.PI / 2, Math.atan2(vx, vz), 0); } scene.add(st); }
  const netz = (Q, mat) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(Q.p, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(Q.u, 2)); e.setIndex(Q.i); e.computeVertexNormals(); const q = new THREE.Mesh(e, mat); q.matrixAutoUpdate = false; q.receiveShadow = true; scene.add(q); return q; };
  netz(D, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); netz(S_, lampe(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  // Tüte, die durchs Fenster gereicht wird
  { const e = P.tuete = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(.34, .46, .24), new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: .9 })), c = new THREE.Mesh(new THREE.BoxGeometry(.35, .16, .25), new THREE.MeshStandardMaterial({ color: parseInt(m.bg.slice(1), 16), roughness: .8 })); a.castShadow = true; e.add(a, c); e.visible = false; scene.add(e); }
  P.st = 0; P.t = 0; P.scene = scene; P.S = Schlange.weg(P, welt); P.farbe = parseInt(m.bg.slice(1), 16); DriveIn.L.push(P); return true;
};

/** Quäkstimme aus der Bestellsäule: kurze Silben durch einen schmalen Lautsprecherfilter, dazu Rauschen */
export function quaek(silben, tief = 1, laut = 1) {
  const c = Sfx.ctx; if (!c || !Sfx.on || !Sfx.master) return; const t0 = c.currentTime + .05, bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.6; g.gain.value = .5 * laut; bp.connect(g); g.connect(Sfx.master);
  let t = t0; for (let i = 0; i < silben; i++) { const o = c.createOscillator(), h = c.createGain(), d = .07 + Math.random() * .1, f = (120 + Math.random() * 70) * tief; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (.8 + Math.random() * .5), t + d); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(.5, t + .02); h.gain.linearRampToValueAtTime(0, t + d); o.connect(h); h.connect(bp); o.start(t); o.stop(t + d + .02); t += d + (Math.random() < .25 ? .1 : .03); }
  if (Sfx.noise) { const r = c.createBufferSource(), h = c.createGain(); r.buffer = Sfx.noise; r.loop = true; h.gain.value = .07; r.connect(h); h.connect(bp); r.start(t0); r.stop(t + .1); }
}
const proviant = () => S.proviant || (S.proviant = []);
function essen(n, h) { const p = G.player; p.health = Math.min(100, p.health + h); Sfx.play('ok'); return `${n}: +${h} Gesundheit`; }
function bestellen(P, v) {
  const K = KARTE[P.id], pol = v.type === 'polis' || v.type === 'polis2', rab = pol ? .5 : 1; P.st = 1; quaek(9, P.id === 'schorsch' ? .8 : 1.25);
  Reiz.test.frage(K.wer + ' · Drive-in', `„${pol ? 'Oh, die Polizei! Do gebt’s alles zum halwe Preis.' : K.gruss}“`, [...K.L.map(e => `${e[0]} – ${euro(e[1] * rab)} · Gesundheit +${e[2]}`), 'Nix, ich guck nur.'], a => {
    const e = K.L[a - 1]; if (!e) { P.st = 0; P.zu = true; return; } const pr = e[4] ? 0 : Math.round(e[1] * rab * 100) / 100; if (G.money < EUR(pr)) { P.st = 0; P.zu = true; Sfx.play('fail'); quaek(5); say(`„Ohne Geld kää Esse!“ Dir fehlen ${euro(pr - G.money / 1e4)}.`, 3.5); return; }
    P.st = 2; P.best = { n: e[4] ? 'Glas Wasser' : e[0], pr, h: e[2], s: e[3] }; quaek(6, P.id === 'schorsch' ? .8 : 1.25); say(`„Eemol ${e[0]}! Fahr vor zum Fenschter.“`, 4); }, { dauer: 30 });
}
function ausgeben(P) {
  const b = P.best, p = G.player; if (G.money < EUR(b.pr)) { P.st = 0; P.best = null; Sfx.play('fail'); say('„Wo is dann dei Geld hin? Dann ess ich’s selwer.“', 3.5); return; }
  if (b.pr) addMoney(-EUR(b.pr)); let t; const L = proviant(); if (p.health >= 99 && b.h > 5) { if (L.length < PMAX) { L.push({ n: b.n, h: b.h }); t = `Du bist fit – ${b.n} liegt im Handschuhfach (${L.length} von ${PMAX}). Gegessen wird, wenn’s dir schlecht geht.`; } else t = `Handschuhfach voll – du isst ${b.n} trotzdem. Bappsatt.`; } else t = essen(b.n, b.h) + '.';
  say(`„${b.s}“ ${t}`, 5.5); P.st = 0; P.best = null; P.zu = true; FX.glint(p.x, p.z, .4, 1, .5); Sfx.play('cash'); speichern();
}
/** Tüte vom Fenster zum Wagen; gibt den Fortschritt 0..1 zurück */
function reichen(P, z, x, zz) { const t = clamp((z - .5) / 1.1, 0, 1), k = t * t * (3 - 2 * t), a = welt(P.o, P.fen.u - .3, P.vF); P.tuete.visible = z > .4 && t < 1; P.tuete.position.set(a[0] + (x - a[0]) * k, P.fen.y + Math.sin(k * 3.14) * .35 - k * .35, a[1] + (zz - a[1]) * k); P.tuete.rotation.y = z * 2; return t; }
const lok = (P, x, z) => { const dx = x - P.o.x, dz = z - P.o.z; return [dx * P.rx + dz * P.rz, dx * P.vx + dz * P.vz]; };
let huT = 0;
DriveIn.schritt = function (dt) {
  const p = G.player; if (!p || !G.started) return;
  { const L = proviant(); if (L.length && p.health < 40 && !p.dead && !Innen.b) { huT += dt; if (huT > .6) { huT = 0; const e = L.shift(); say(`Zum Glück noch was im Handschuhfach! ${essen(e.n, e.h)}.`, 3.5); speichern(); } } else huT = 0; }
  for (const P of DriveIn.L) {
    const d = Math.hypot(P.o.x - p.x, P.o.z - p.z), nah = d < 260; if (!nah) { if (P.m) { delMarker(P.m); P.m = null; } if (P.f) figurAus(P.f); if (P.st) { P.st = 0; P.best = null; } P.zu = false; P.tuete.visible = false; Schlange.leer(P); continue; }
    const [u, v] = lok(P, p.x, p.z), c = p.inVeh, spur = Math.abs(u - P.U) < 2.4, sp = Math.hypot(p.vx, p.vz), ziel = P.st >= 2 ? P.vF : P.vB; Schlange.schritt(P, dt, d, u, v);
    if (!P.m || P.mv !== ziel) { delMarker(P.m); const q = welt(P.o, P.U, ziel); P.m = addMarker(q[0], q[1], 0xffc93c, 1.5, { blip: 'B' }); P.m.g.children[2].visible = false; P.mv = ziel; }
    if (P.zu && (Math.abs(u - P.U) > 5 || v < P.vF - 6 || v > P.vB + 7)) P.zu = false;
    if (spur && Math.abs(v - P.vB) < 2.6 && P.st === 0 && !P.zu && !p.dead && !Reiz.dlg) { if (c && sp < 1.6) bestellen(P, c); else if (!c && !P.fuss) { P.fuss = 1; quaek(7); say('„Zu Fuß? Do is de Drive-in! Kumm mit em Auto widder oder geh vorne nin.“', 4); } }
    if (d > 60) P.fuss = 0;
    if (P.st === 1 && (!c || Math.abs(v - P.vB) > 5.5) && Reiz.dlg) Reiz.dlg.t = 0;      // losgefahren, ohne zu wählen
    if (P.st === 2 && (p.dead || d > 90)) { P.st = 0; P.best = null; say('Deine Bestellung ist kalt geworden.', 3); }
    if (P.st === 2 && c && spur && Math.abs(v - P.vF) < 2.8 && sp < 1.6) { P.st = 3; P.t = 0; }
    if (P.st === 3) { P.kd = null; P.t += dt; if (!c || Math.abs(v - P.vF) > 4.5) { P.st = 2; P.tuete.visible = false; } else { if (reichen(P, P.t, p.x, p.z) >= 1) { P.tuete.visible = false; ausgeben(P); } } }
    if (P.kd) reichen(P, P.kd.t, P.kd.v.x, P.kd.v.z); else if (P.st !== 3) P.tuete.visible = false;
    // Bedienung im Fenster
    if (Figur.bereit && d < 95 && !Innen.b) { if (!P.f) { P.f = figurNeu(P.scene); P.stil = { ...stilAus(P.id === 'schorsch' ? 4711 : 815, P.farbe, 0x23262b), hemd: P.farbe }; figurStil(P.f, P.stil); const q = P.f.akt.mk, alt = q.onBeforeCompile, hl = P.fl = { value: 0 }; q.onBeforeCompile = (sh, r) => { alt(sh, r); sh.uniforms.uHl = hl; sh.fragmentShader = 'uniform float uHl;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .86, .66) * uHl;'); }; q.customProgramCacheKey = () => 'myhoodfigurfenster'; q.needsUpdate = true;      // im Fenster ist Licht: Kleidung und Haut behalten nachts ihre eigene Farbe
      } else if (!P.f.akt || !P.f.akt.g.visible) { P.f.akt.g.visible = true; } P.fl.value = .9 * G.night; const q = welt(P.o, P.fig.u, P.vF), h = Math.atan2(P.rz, P.rx), an = (P.kd ? P.kd.t : P.st === 3 ? P.t : 0) > .2 ? 'nimm' : P.st >= 1 || P.rede > G.t ? 'red' : 'steh'; figurPose(P.f, q[0], P.fig.y, q[1], -h + Math.PI / 2, an, an === 'nimm' ? (P.kd ? P.kd.t : P.t) - .2 : G.t, 'steh', G.t, 0, 0, false); } else if (P.f) figurAus(P.f);
  }
};
DriveIn.licht = n => { for (const P of DriveIn.L) P.li.material.color.setRGB(1, .84, .6).multiplyScalar(.5 + .55 * n); };
