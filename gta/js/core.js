// TEHRAN 1405 – Kern: gemeinsamer Zustand, Hilfsfunktionen, Geometrie-Builder, Eingabe
// Three.js r170 vom CDN (mit Ausweichquelle)
let THREE;
{
  const SRC = ['https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', 'https://unpkg.com/three@0.170.0/build/three.module.min.js', '../vendor/three.module.min.js'];
  for (const u of SRC) { try { THREE = await import(u); break; } catch (e) { } }
  if (!THREE) { const l = document.getElementById('load'); if (l) l.textContent = '3D-Bibliothek konnte nicht geladen werden – bitte Internetverbindung prüfen und neu laden.'; throw new Error('three.js not loaded'); }
}
export { THREE };

/** Grafikstufe: 0 = bisher, 1 = sauber (weiche Texturen, Kantenglättung), 2 = + Licht und Schatten, 3 = + echte Dächer und Schornsteine. Standard ist 3; die alte Grafik gibt es noch mit ?g=0 */
export const GFX = (() => { try { const q = new URLSearchParams(location.search).get('g'); const l = localStorage.getItem('myhood_gfx'); return q != null ? +q | 0 : l != null ? +l | 0 : 3; } catch (e) { return 3; } })();
/** Wahrzeichen-Modelle (Felsenkirche, Burg, Schloss): 0 = aus, 1..3 = Ausbaustufe; Standard ist 3, die alte Darstellung gibt es mit ?w=0 */
export const WAHR = (() => { try { const q = new URLSearchParams(location.search).get('w'); return q != null ? +q | 0 : 3; } catch (e) { return 3; } })();
/** Innenräume schräg von vorn sehen statt senkrecht von oben: Kippwinkel in Grad, Standard 50; mit ?i=0 gibt es den alten Blick von oben */
export const INNEN = (() => { try { const q = new URLSearchParams(location.search).get('i'); return q != null ? +q || 0 : 50; } catch (e) { return 50; } })();
/** Machbarkeitstest: Kamera hinter Figur und Auto wie in einem 3D-Spiel (?k=1); nur zum Ansehen, die Steuerung bleibt wie bisher */
export const KAM3 = (() => { try { return +(new URLSearchParams(location.search).get('k')) || 0; } catch (e) { return 0; } })();
export const G = {
  t: 0, dt: 0, paused: true, started: false,
  tod: 13.6, night: 0, uNight: { value: 0 },
  vehicles: [], peds: [], player: null,
  money: 0, wanted: 0, crime: 0, wantedT: 0, wantedLock: 0,
  isTouch: false, q: { dpr: 1, shadow: 2048, traffic: 24, peds: 34 },
  scene: null, camera: null, renderer: null, camH: 100,
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function angDiff(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hash(a, b = 0, c = 0) { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const fmtT = n => Math.round(n / 1e4).toLocaleString('de-DE');      // intern wird in Zehntausendsteln gerechnet (Erbe des Motors); angezeigt werden Euro

const _cc = new Map(), _tc = new THREE.Color();
/** sRGB-Hex -> lineares [r,g,b] */
export function C(hex) { let c = _cc.get(hex); if (!c) { _tc.set(hex); c = [_tc.r, _tc.g, _tc.b]; _cc.set(hex, c); } return c; }

/** Sammelt Vierecke/Quader in eine einzige BufferGeometry (Vertexfarben + Welt-UVs). */
export class GeoB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.ix = []; this.v = 0; }
  q(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, col, us = 1) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const P = [ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz];
    for (let i = 0; i < 4; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]);
      if (Math.abs(ny) > 0.5) this.u.push(x / us, z / us); else if (Math.abs(nx) > 0.5) this.u.push(z / us, y / us); else this.u.push(x / us, y / us);
    }
    const v = this.v; this.ix.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
  }
  flat(x0, z0, x1, z1, y, col, us = 1) { this.q(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0, col, us); }
  box(x0, y0, z0, x1, y1, z1, col, us = 1, top = col) {
    this.flat(x0, z0, x1, z1, y1, top, us);
    this.q(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, col, us);
    this.q(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, col, us);
    this.q(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, col, us);
    this.q(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, col, us);
  }
  /** verjüngter Quader um (cx,cy,cz): tx/tz = Skalierung der Oberseite, shx = Verschiebung oben */
  tbox(cx, cy, cz, sx, sy, sz, col, tx = 1, tz = 1, shx = 0, top = col) {
    const hx = sx / 2, hz = sz / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, ax = hx * tx, az = hz * tz, ox = cx + shx;
    this.q(ox - ax, y1, cz - az, ox - ax, y1, cz + az, ox + ax, y1, cz + az, ox + ax, y1, cz - az, top);
    this.q(cx + hx, y0, cz + hz, cx + hx, y0, cz - hz, ox + ax, y1, cz - az, ox + ax, y1, cz + az, col);
    this.q(cx - hx, y0, cz - hz, cx - hx, y0, cz + hz, ox - ax, y1, cz + az, ox - ax, y1, cz - az, col);
    this.q(cx - hx, y0, cz + hz, cx + hx, y0, cz + hz, ox + ax, y1, cz + az, ox - ax, y1, cz + az, col);
    this.q(cx + hx, y0, cz - hz, cx - hx, y0, cz - hz, ox - ax, y1, cz - az, ox + ax, y1, cz - az, col);
  }
  /** beliebige Three-Geometrie (mit Matrix) einmischen */
  add(geo, m, col, us = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo, pa = g.attributes.position, na = g.attributes.normal;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.u.push(v.x / us, v.z / us);
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col[0], col[1], col[2]); this.ix.push(this.v++);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.ix); return g;
  }
}
export const M4 = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));

/* ---------------- Eingabe ---------------- */
export const In = { kx: 0, ky: 0, jx: 0, jy: 0, jOn: false, hb: false, act: false, horn: false, press: {}, held: {} };
const keys = {};
const KEYMAP = { KeyF: 'enter', Enter: 'enter', KeyE: 'enter', KeyT: 'taxi', KeyR: 'radio', KeyM: 'map', KeyP: 'pause', Escape: 'pause', KeyC: 'cam', KeyH: 'hornP', KeyV: 'sicht', KeyK: 'tel' };
export function initInput() {
  addEventListener('keydown', e => {
    if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
    keys[e.code] = true; if (KEYMAP[e.code]) In.press[KEYMAP[e.code]] = true;
    if (e.code === 'Space' || e.code === 'ControlLeft') In.press.act = true; if (e.code === 'KeyQ') In.press.waffe = true; if (e.code === 'KeyN') In.press.navi = true; if (e.code === 'KeyX') In.press.tempo = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // Touch: linker Stick + Tasten
  const stick = document.getElementById('stick'), knob = document.getElementById('knob'), zone = document.getElementById('touchzone');
  let sid = null, sx = 0, sy = 0;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px,${dy}px)`; };
  zone.addEventListener('pointerdown', e => {
    if (sid !== null) return; sid = e.pointerId; sx = Math.max(70, e.clientX); sy = Math.min(innerHeight - 70, Math.max(innerHeight * 0.5, e.clientY)); try { zone.setPointerCapture(sid); } catch (err) { }
    stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); setKnob(0, 0); In.jOn = true; In.jx = In.jy = 0; e.preventDefault();
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== sid) return; let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy), m = document.body.classList.contains('lenk') ? 53 : 56;
    if (document.body.classList.contains('lenk')) { dy = 0; dx = Math.max(-m, Math.min(m, dx)); } else if (l > m) { dx *= m / l; dy *= m / l; } setKnob(dx, dy); In.jx = dx / m; In.jy = -dy / m;
  });
  const heim = () => { sid = null; In.jOn = false; In.jx = In.jy = 0; stick.classList.remove('on'); stick.style.left = ''; stick.style.top = ''; setKnob(0, 0); };
  const end = e => { if (e.pointerId !== sid) return; heim(); };
  // iPhone: Systemgesten (Bildschirm herunterziehen, App-Wechsel) melden das Loslassen nicht immer – dann alles loslassen
  const allesLos = () => { heim(); for (const k in In.held) In.held[k] = false; In.act = In.hb = In.horn = false; document.querySelectorAll('[data-btn].down').forEach(b => b.classList.remove('down')); };
  addEventListener('blur', allesLos); addEventListener('pagehide', allesLos); document.addEventListener('visibilitychange', allesLos);
  const keinFinger = e => { if (!e.touches || e.touches.length === 0) allesLos(); }; addEventListener('touchend', keinFinger, { passive: true }); addEventListener('touchcancel', keinFinger, { passive: true });
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  document.querySelectorAll('[data-btn]').forEach(b => {
    const n = b.dataset.btn;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); In.held[n] = true; if (n === 'act') { In.act = true; In.hb = true; } if (n === 'horn') In.horn = true; In.press[n === 'horn' ? 'hornP' : n] = true; });
    const up = e => { b.classList.remove('down'); In.held[n] = false; if (n === 'act') { In.act = false; In.hb = false; } if (n === 'horn') In.horn = false; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  });
  addEventListener('contextmenu', e => e.preventDefault());
}
export function pollInput() {
  In.kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  In.ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
  In.kHb = !!keys.Space; In.kHorn = !!keys.KeyH; In.kAct = !!(keys.Space || keys.ControlLeft);
}
export function endInput() { In.press = {}; }
