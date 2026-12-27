// TEHRAN 1405 – Start, Renderer, Tag/Nacht-Licht, Kamera, Hauptschleife
import { Reiz } from './reiz.js';
import { Leben } from './leben.js';
import { THREE, G, clamp, lerp, smooth, In, initInput, pollInput, endInput, angDiff, GFX, INNEN, KAM3 } from './core.js';
import { W, buildWorld, blockedPoint, nearestNode, neighbors } from './world.js';
import { Hoehe, hy, boden, hFlach, ladeHoehe } from './hoehe.js';
import { FX, Sfx, Radio } from './fx.js';
import { Licht, lampe } from './licht.js';
import { Dinge } from './dinge.js';
import { Fels } from './fels.js';
import { Gras } from './gras.js';
import { Kraft } from './kraft.js';
import { DriveIn } from './drivein.js';
import { Schlange } from './schlange.js';
import { Marken, umbenennen, schilderMalen } from './marken.js';
import { initActors, initPlayer, populate, stepAll, syncVisuals, spawnVehicle, clearAround, setWanted, enterVehicle, ladeAutos, ladeFiguren, trafficAI } from './actors.js';
import { Auftrag } from './auftrag.js';
import { Innen } from './innen.js';
import { uSicht } from './raum.js';
import { Navi } from './navi.js';
import { initGame, updateGame, updateHud, loadSave, resetSave, welcome, toggleMap, isMapOpen, say, S } from './game.js';

const $ = id => document.getElementById(id);
const mobile = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
G.isTouch = mobile; G.snd = { inCar: false, frac: 0, thr: 0, slide: 0, siren: 0, horn: false, pitch: 1 }; G.stats = { hits: 0, jacked: 0 }; G.viewR = 80; G.godT = 0; G.shake = 0; G.hurtFlash = 0;
const FOV = 30, FOV3 = 44; let quality = 'auto', renderer, scene, camera, sun, hemi, zoom = 1, cx = 0, cz = 0, lax = 0, laz = 0, slowT = 0, fpsAcc = 0, fpsN = 0, lightT = 0, hudT = 0, camA = -Math.PI / 2;

/* Seiten-Zoom abschalten: Zwei-Finger-Zoom, Doppeltipp-Zoom (iPhone) und Strg+Mausrad/Strg+Plus am PC */
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
{ let letzter = 0; document.addEventListener('touchend', e => { const n = Date.now(), el = e.target; if (n - letzter < 350 && el && el.closest && !el.closest('#menu, #navov, input')) e.preventDefault(); letzter = n; }, { passive: false }); }
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault(); });

function applyQuality() {
  const hi = quality === 'high' || (quality === 'auto' && !mobile), lo = quality === 'low'; Licht.ao = Licht.bloom = Licht.spiegel = Gras.an = !lo;
  G.q.dpr = lo ? Math.min(devicePixelRatio, 1) : hi ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.5); if (GFX > 0 && !lo && !mobile) G.q.dpr = Math.min(devicePixelRatio, 2);      // am Handy bleibt es bei 1,5-facher Auflösung und kleiner Schattenkarte: spart Grafikspeicher
  G.q.shadow = lo ? 0 : hi ? 2048 : 1024; if (GFX > 1 && !lo && !mobile) G.q.shadow = 2048; G.q.traffic = lo ? 12 : hi ? 24 : 16; G.q.peds = lo ? 14 : hi ? 34 : 22; G.q.park = lo ? 0.05 : hi ? 0.11 : 0.07;
  if (renderer) { renderer.setPixelRatio(G.q.dpr); renderer.shadowMap.enabled = G.q.shadow > 0; sun.castShadow = G.q.shadow > 0; if (G.q.shadow && sun.shadow.mapSize.x !== G.q.shadow) { sun.shadow.mapSize.set(G.q.shadow, G.q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
}
function schattenWeite(w) { const c = sun.shadow.camera; if (c.right === w) return; c.left = c.bottom = -w; c.right = c.top = w; c.updateProjectionMatrix(); }      // von hinten gesehen reicht ein kleinerer, dafür scharfer Schattenbereich
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); document.body.classList.toggle('portrait', h > w); }

function init() {
  const canvas = $('c');
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('load').textContent = 'WebGL wird von diesem Gerät/Browser nicht unterstützt.'; return; }
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; 
  scene = G.scene = new THREE.Scene(); scene.background = new THREE.Color(0x66755a);
  camera = G.camera = new THREE.PerspectiveCamera(FOV, 1, 3, 1800); camera.up.set(0, 0, -1);
  hemi = new THREE.HemisphereLight(0xbfd6ff, 0x8a7a5c, 1); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 3); const sc = sun.shadow.camera; sc.left = -140; sc.right = 140; sc.top = 140; sc.bottom = -140; sc.near = 20; sc.far = 520; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.5; scene.add(sun, sun.target);
  applyQuality(); G.renderer = renderer; Licht.init(renderer, scene, camera);
  buildWorld(scene); Marken.bauen(scene); FX.init(scene); initActors(scene);
  const hasSave = loadSave(); initPlayer(W.poi.start.x, W.poi.start.z); cx = G.player.x; cz = G.player.z; initGame(); Dinge.init(scene); Fels.init(scene); Gras.init(scene); Kraft.init(); Navi.init(); initInput(); resize(); addEventListener('resize', resize);
  G.viewR = 95; populate(); clearAround(W.poi.startCar.x, W.poi.startCar.z, 5); spawnVehicle('paykar', W.poi.startCar.x, W.poi.startCar.z, W.poi.startCar.h, { col: 0xe9e2cf });
  // Menü
  const start = $('start'), fresh = $('fresh');
  start.textContent = hasSave && (S.mission > 0 || G.money > 0) ? 'WEITERSPIELEN' : 'SPIEL STARTEN'; fresh.classList.toggle('hide', !(hasSave && (S.mission > 0 || G.money > 0)));
  $('load').classList.add('hide'); start.disabled = false;
  const go = () => {
    Sfx.init(); if (Sfx.ctx && Sfx.ctx.state === 'suspended') Sfx.ctx.resume(); Radio.init(); Radio.melde = t => say(t, 3); Radio.entsperren();
    if (!G.started) { G.started = true; welcome(); $('hud').classList.remove('hide'); document.body.classList.toggle('touch', G.isTouch); start.textContent = 'WEITER'; fresh.classList.add('hide'); }
    G.paused = false; $('menu').classList.add('hide');
    if (G.isTouch) { const el = document.documentElement; try { (el.requestFullscreen || el.webkitRequestFullscreen || (() => { })).call(el)?.catch?.(() => { }); } catch (e) { } }
  };
  start.addEventListener('click', go);
  fresh.addEventListener('click', () => { resetSave(); location.reload(); });
  $('qual').addEventListener('click', e => { quality = { auto: 'high', high: 'low', low: 'auto' }[quality]; e.currentTarget.textContent = 'Grafik: ' + { auto: 'Auto', high: 'Hoch', low: 'Niedrig' }[quality]; applyQuality(); });
  G.strg = (() => { try { return localStorage.getItem('myhood_strg3') || 'tasten'; } catch (e) { return 'tasten'; } })(); const sb = $('strg'), NM = { tasten: 'Links/Rechts-Tasten, Karte fest', dreh: 'Links/Rechts-Tasten, Karte dreht mit', lenk: 'Lenkschieber + Pedale', einfach: 'Nur Stick' }, st = () => { sb.textContent = 'Handy-Steuerung: ' + NM[G.strg]; }; st(); sb.addEventListener('click', () => { G.strg = { tasten: 'dreh', dreh: 'lenk', lenk: 'einfach', einfach: 'tasten' }[G.strg]; try { localStorage.setItem('myhood_strg3', G.strg); } catch (e) { } st(); });
  $('snd').addEventListener('click', e => { Sfx.on = !Sfx.on; e.currentTarget.textContent = 'Ton: ' + (Sfx.on ? 'An' : 'Aus'); });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !G.isTouch) { G.isTouch = true; document.body.classList.toggle('touch', G.started); } }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.started && !G.paused) pause(); });
  last = performance.now(); requestAnimationFrame(frame);
}
function pause() { G.paused = true; toggleMap(false); $('menu').classList.remove('hide'); $('menu').classList.add('paused'); }

/* ---------------- Tag & Nacht ---------------- */
const cDay = new THREE.Color(1, 0.96, 0.88), cDusk = new THREE.Color(1, 0.5, 0.22), cMoon = new THREE.Color(0.45, 0.6, 1), skyD = new THREE.Color(0.75, 0.86, 1), skyN = new THREE.Color(0.2, 0.28, 0.55), gndD = new THREE.Color(0.55, 0.48, 0.38), gndN = new THREE.Color(0.1, 0.1, 0.16), sd = new THREE.Vector3();
const skyKalt = new THREE.Color(0.80, 0.88, 1); let sonneE = 0.4, sonneX = 0.4, sonneZ = 0.42, belicht = 1.05;
function updateLight(dt) {
  const day = G.tod > 5.5 && G.tod < 19.5; G.tod += dt * (day ? 1 / 26 : 1 / 9); if (G.tod >= 24) G.tod -= 24;
  const a = (G.tod - 6) / 12 * Math.PI, el = Math.sin(a), d = smooth(-0.12, 0.22, el), n = 1 - d; G.night = n; G.uNight.value = smooth(0.35, 0.9, n);
  if (d > 0.02) { sd.set(Math.cos(a) * 0.9, Math.max(0.16, el * 1.15), 0.5).normalize(); sun.color.copy(cDusk).lerp(cDay, smooth(0.05, 0.55, el)); sun.intensity = 3.3 * d; if (GFX > 1) { sd.set(Math.cos(a) * 0.95, Math.max(0.10, el * 0.52), 0.42).normalize(); sun.color.setRGB(1, lerp(0.56, 0.90, smooth(0.04, 0.6, el)), lerp(0.24, 0.72, smooth(0.04, 0.6, el))); sun.intensity = 5.2 * d * (Leben.regen ? 0.3 : 1); } }
  else { sd.set(-0.35, 0.62, -0.45).normalize(); sun.color.copy(cMoon); sun.intensity = 0.75; }
  sonneE = el * 0.52; sonneX = Math.cos(a) * 0.95; sonneZ = 0.42;
  hemi.color.copy(skyN).lerp(skyD, d); hemi.groundColor.copy(gndN).lerp(gndD, d); hemi.intensity = lerp(1.25, 1.0, d); if (GFX > 1) { hemi.intensity = lerp(1.15, 0.85, d); hemi.color.lerp(skyKalt, d * 0.8); }
  Marken.licht(n); belicht = lerp(1.25, 1.02, d); W.glowMat.opacity = smooth(0.3, 0.85, n) * 0.36; if (W.lampMat) W.lampMat.visible = n > 0.35; if (W.signMat) W.signMat.color.setScalar(lerp(1, 0.82, d)); if (W.tafelMats) for (const m of W.tafelMats) m.color.setScalar(lerp(0.6, 1, d));
  if (Innen.b && Innen.drei) {      // Zimmerlicht: weiches Licht von schräg oben mit Schatten unter den Möbeln, abends wärmer
    const w = G.night, p = G.player, ty = boden(p.x, p.z), fx = Math.cos(G.k3yaw || 0) * 4, fz = Math.sin(G.k3yaw || 0) * 4, qx = Math.round((p.x + fx) * 2) / 2, qz = Math.round((p.z + fz) * 2) / 2; sun.color.setRGB(1, lerp(0.95, 0.80, w), lerp(0.86, 0.56, w)); sun.intensity = lerp(2.9, 2.3, w); hemi.color.setRGB(1, lerp(0.97, 0.86, w), lerp(0.92, 0.68, w)); hemi.groundColor.setRGB(0.80, 0.70, 0.58); hemi.intensity = lerp(2.2, 2.0, w); belicht = 1.08;
    sun.target.position.set(qx, ty, qz); sun.position.set(qx + 9, ty + 40, qz + 6); sun.shadow.normalBias = 0.04; return; } sun.shadow.normalBias = 0.5;
  const tx = Math.round(cx / 2) * 2, tz = Math.round(cz / 2) * 2; { const ty = boden(tx, tz); sun.target.position.set(tx, ty, tz); sun.position.set(tx + sd.x * 260, ty + sd.y * 260, tz + sd.z * 260); }
}

/* ---------------- Kamera ---------------- */
/* ---- Ansicht von hinten (wie ein 3D-Spiel): Kamera folgt Figur oder Auto, weicht Hauswänden aus; Himmel und Dunst je nach Tageszeit.
        Umschalten mit V oder über die Kamera-Taste; die Wahl bleibt gespeichert. Drinnen gilt weiter der Schrägblick. ---- */
let k3x = 0, k3y = 4, k3z = 0, k3h = 0, k3an = false; const himmelT = new THREE.Color(0x9fc4e8), himmelN = new THREE.Color(0x0b1226), dunstT = new THREE.Color(0xb9d2e8), k3far = new THREE.Color();
G.k3 = KAM3 > 0 || (() => { try { const s = localStorage.getItem('myhood_k3'); return s !== '0'; } catch (e) { return true; } })();      // die Ansicht von hinten ist der Standard; wer mit V oder der Kamera-Taste auf oben umstellt, behält das G.k3yaw = -Math.PI / 2;
function k3Schalten(an) { G.k3 = an; try { localStorage.setItem('myhood_k3', an ? '1' : '0'); } catch (e) {} const p = G.player; G.k3yaw = p.inVeh ? p.inVeh.h : p.h; k3h = G.k3yaw; k3x = p.x - Math.cos(k3h) * 8; k3z = p.z - Math.sin(k3h) * 8; }
let k3g = 0;
/** Kamera im Haus: gleiche Bedienung wie draußen, nur näher dran. Was im Weg steht, wird um die Figur herum durchsichtig (raum.js) */
let raumAb = 4, raumY = 3, raumS = 0; function raumKamera(dt, p) {
  if (!(dt > 0) || !isFinite(dt)) dt = 0.016; if (G.k3neu) { G.k3neu = false; k3h = G.k3yaw; raumAb = 2.4; raumY = 3.1; } if (camera.fov !== 66 || camera.near > 0.2) { camera.fov = 66; camera.near = 0.15; camera.updateProjectionMatrix(); }
  k3h += angDiff(k3h, G.k3yaw) * Math.min(1, dt * 9); const fx = Math.cos(k3h), fz = Math.sin(k3h), ab = Math.max(0.9, Innen.platz(p, fx, fz, 4.6)), gy = boden(p.x, p.z) + 0.1, hoch = Math.min(2.95 + (4.6 - ab) * 0.26, 3.85); raumAb += (ab - raumAb) * Math.min(1, dt * 7); raumY += (hoch - raumY) * Math.min(1, dt * 6);
  const sei = raumS += (Innen.seite(p, -fz, fx, 0.55, fx, fz, raumAb) - raumS) * Math.min(1, dt * 7); k3x = p.x - fx * raumAb - fz * sei; k3z = p.z - fz * raumAb + fx * sei; camera.up.set(0, 1, 0); camera.position.set(k3x, gy + raumY, k3z); /* mit dem Rücken zur Wand schaut die Kamera von oben auf die Figur */ { const n = clamp((raumAb - 0.9) / 2.4, 0, 1), w = 0.75 + 2.85 * n; camera.lookAt(p.x + fx * w - fz * 0.35 * n, gy + 0.9 + 0.6 * n, p.z + fz * w + fx * 0.35 * n); } uSicht.p.value.set(p.x, gy + 1.4, p.z); G.viewR = 105;
}
function kam3(dt, p) {
  const drin = !!Innen.b; const aktiv = G.k3 && G.started && (!drin || Innen.drei); uSicht.an.value = aktiv && drin ? 1 : 0;
  if (aktiv !== k3an) { k3an = aktiv; if (aktiv) { camera.near = 0.5; camera.far = 2600; scene.background = null; scene.fog = new THREE.Fog(0xb9d2e8, 0, 0); schattenWeite(85); if (!isFinite(G.k3yaw)) G.k3yaw = p.h || 0; if (!p.inVeh) { const frei = h => { for (let s = 1.5; s <= 6.5; s += 1.2) if (blockedPoint(p.x - Math.cos(h) * s, p.z - Math.sin(h) * s)) return false; return true; }; for (let i = 0; i < 8 && !frei(G.k3yaw); i++) G.k3yaw += Math.PI / 4; }      // nicht mit dem Rücken zur Wand anfangen
    k3h = p.inVeh ? p.inVeh.h : G.k3yaw; k3x = p.x - Math.cos(k3h) * 8; k3z = p.z - Math.sin(k3h) * 8; } else { camera.near = 3; camera.far = 1800; scene.fog = null; scene.background = new THREE.Color(0x3a4a2e); schattenWeite(140); } camera.updateProjectionMatrix(); }
  if (!aktiv) return; schattenWeite(drin ? 15 : 85); if (drin) { raumKamera(dt, p); return; }
  if (G.k3neu) { G.k3neu = false; if (!p.inVeh) { const fr = h => { for (let s = 1.5; s <= 5; s += 0.7) if (blockedPoint(p.x - Math.cos(h) * s, p.z - Math.sin(h) * s)) return false; return true; }, y0 = G.k3yaw; for (const d of [0, 1.2, -1.2, 1.57, -1.57, 2.1, -2.1]) if (fr(y0 + d) && d) { G.k3yaw = p.h = y0 + d; break; } } k3h = G.k3yaw; k3x = p.x - Math.cos(k3h) * 6; k3z = p.z - Math.sin(k3h) * 6; k3g = boden(p.x, p.z) + 3.1; k3y = 3.1; camera.near = 0.5; camera.updateProjectionMatrix(); }
  if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); }
  if (!(dt > 0) || !isFinite(dt)) dt = 0.016; if (!isFinite(k3h) || !isFinite(k3x) || !isFinite(k3z) || !isFinite(k3y)) { k3h = isFinite(G.k3yaw) ? G.k3yaw : 0; k3x = p.x; k3z = p.z; k3y = 4; }
  const v = p.inVeh, rueck = v && (v.vf || 0) < -1.5, soll = v ? v.h : G.k3yaw; k3h += angDiff(k3h, soll) * Math.min(1, dt * (v ? 4.5 : 9));
  const fx = Math.cos(k3h), fz = Math.sin(k3h), tempo = v ? Math.min(Math.hypot(v.vx, v.vz), 60) : 0, ab = v ? 10.5 + tempo * 0.07 + v.spec.L * 0.7 : 6.2, hoch = v ? 3.6 + v.spec.L * 0.22 : 3.1;
  // nicht durch Hauswände: von der Figur aus nach hinten tasten und vor dem ersten Hindernis stehen bleiben
  let frei = ab; for (let s = 1.5; s <= ab; s += 1.2) if (blockedPoint(p.x - fx * s, p.z - fz * s) && !(v && s < v.spec.L)) { frei = Math.max(1.6, s - 1.2); break; }
  const zx = p.x - fx * frei, zz = p.z - fz * frei, zy = hoch + (ab - frei) * 0.35, k = Math.min(1, dt * 9); k3x += (zx - k3x) * k; k3z += (zz - k3z) * k; k3y += (zy - k3y) * Math.min(1, dt * 6);
    const gy = boden(p.x, p.z), lx_ = p.x + fx * (v ? 9 : 6), lz_ = p.z + fz * (v ? 9 : 6), zielY = Hoehe.an ? Math.max(gy + k3y, boden(k3x, k3z) + 1.3) : k3y; k3g += (zielY - k3g) * (Math.abs(zielY - k3g) > 30 ? 1 : Math.min(1, dt * 10));
  camera.up.set(0, 1, 0); camera.position.set(k3x, Hoehe.an ? Math.max(k3g, boden(k3x, k3z) + 0.9) : k3y, k3z); camera.lookAt(lx_, 1.7 + (Hoehe.an ? gy * 0.55 + boden(lx_, lz_) * 0.45 : 0), lz_); G.viewR = 105;      // Umkreis, außerhalb dessen Verkehr und Passanten entstehen: nah genug, dass die Stadt belebt bleibt
}
function updateCamera(dt) {
  const p = G.player, sp = Math.hypot(p.vx, p.vz), asp = camera.aspect; let H;
  if (!G.started) { const t = performance.now() / 1000; cx = p.x + Math.sin(t * 0.11) * 46 + 30; cz = p.z + Math.cos(t * 0.09) * 34 + 30; H = 150; G.camH = H; }
  else {
    H = (Innen.b ? Innen.camH : p.onFoot ? 92 : (G.isTouch ? 88 : 104) + Math.min(sp, 46) * (G.isTouch ? 0.7 : 1.3) + (p.schnell ? 26 : 0)) * zoom; if (asp < 1) H *= 1 + (1 / asp - 1) * (G.isTouch && !p.onFoot && !Innen.b ? 0.25 : 0.5);
    G.camH += (H - G.camH) * Math.min(1, dt * (H > G.camH ? 2.4 : 1.4)); H = G.camH;
    const dreh = G.isTouch && G.strg === 'dreh' && !!p.inVeh && !Innen.b, k = p.onFoot ? 0.25 : dreh ? 0.2 : G.isTouch ? 0.5 : 0.55; camA += angDiff(camA, dreh ? p.inVeh.h : -Math.PI / 2) * Math.min(1, dt * (dreh ? 3.4 : 5)); G.camA = camA;
    const fest = G.isTouch && !!p.inVeh && !dreh && !Innen.b, vor = dreh ? H * 0.115 : fest ? H * 0.07 * Math.min(1, sp / 6) : 0, va = dreh ? camA : p.inVeh ? p.inVeh.h : 0, tr = dreh ? 2.6 : 1.4; let zx = p.vx * k + Math.cos(va) * vor, zz = p.vz * k + Math.sin(va) * vor; if (fest) { const gr = H * 0.268 * 0.3 * Math.min(1, sp / 8); zx = clamp(Math.cos(va) * H, -gr * asp, gr * asp); zz = clamp(Math.sin(va) * H, -gr, gr); } { const vh_ = H * 0.268, gx = vh_ * asp * 0.42, gz = vh_ * 0.42; zx = clamp(zx, -gx, gx); zz = clamp(zz, -gz, gz); }      // Vorausblick nie weiter als knapp die halbe Bildhälfte – sonst fährt das Auto bei hohem Tempo aus dem Bild
    lax += (zx - lax) * Math.min(1, dt * tr); laz += (zz - laz) * Math.min(1, dt * tr);
    cx += (p.x + lax - cx) * Math.min(1, dt * 9); cz += (p.z + laz - cz) * Math.min(1, dt * 9);
  }
  let sx = 0, sz = 0; if (G.shake > 0.01) { sx = (Math.random() - 0.5) * G.shake * 2.2; sz = (Math.random() - 0.5) * G.shake * 2.2; G.shake *= Math.exp(-5 * dt); }
  camera.up.set(Math.cos(camA), 0, Math.sin(camA)); { const fov = Innen.b ? FOV : FOV3; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }      // draußen weiter Blickwinkel aus geringerer Höhe: Häuser kippen zum Bildrand wie im alten GTA
  const yK = Innen.b ? H : Math.max(H * Math.tan(FOV / 2 * Math.PI / 180) / Math.tan(FOV3 / 2 * Math.PI / 180), 70); { const gy = boden(cx, cz); camera.position.set(cx + sx - Math.cos(camA) * 0.01, yK + gy, cz + sz - Math.sin(camA) * 0.01); camera.lookAt(cx + sx, gy, cz + sz); }
  if (Innen.b && INNEN > 0 && G.started) { const w = INNEN * Math.PI / 180, ux = Math.cos(camA), uz = Math.sin(camA); camera.up.set(0, 1, 0); const v = H * 0.13, mx = cx + sx + ux * v, mz = cz + sz + uz * v; { const gy = boden(mx, mz); camera.position.set(mx - ux * H * Math.sin(w), gy + H * Math.cos(w), mz - uz * H * Math.sin(w)); camera.lookAt(mx, gy + 1.2, mz); } }      // Puppenhaus-Blick: Kamera kippt nach hinten weg, die Steuerung bleibt gleich
  const vh = H * Math.tan(FOV / 2 * Math.PI / 180); G.viewR = vh * Math.hypot(1, asp) * 1.03;
  kam3(dt, p);
}

/* ---------------- Schleife ---------------- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); if (G.film) return;      // beim Filmen bestimmt das Aufnahmewerkzeug jeden Schritt selbst
  let dt = Math.min(0.05, (now - last) / 1000); last = now; if (dt <= 0) return;
  schritt(dt, null);
}
function schritt(dt, kam) {
  pollInput();
  if (G.started) {
    if (In.press.pause) { if (isMapOpen()) toggleMap(false); else if (G.paused) { G.paused = false; $('menu').classList.add('hide'); } else pause(); }
    if (In.press.map && !G.paused) toggleMap();
    if (In.press.navi && G.started && !G.paused && !Navi.offen) { toggleMap(false); Navi.auf(); }
    if (In.press.radio) { const n = Radio.weiter(); say(n ? 'Radio: ' + n : 'Radio: aus', 2); }
    if (In.press.cam) { if (G.k3) { k3Schalten(false); zoom = 1; say('Kamera: von oben, nah', 1.3); } else if (zoom > 1.8) { k3Schalten(true); say('Kamera: von hinten', 1.3); } else { zoom = zoom < 1.2 ? 1.5 : 2.1; say(zoom < 1.8 ? 'Kamera: weiter weg' : 'Kamera: ganz weit weg', 1.3); } }
    if (In.press.sicht) { k3Schalten(!G.k3); say(G.k3 ? 'Kamera: von hinten' : 'Kamera: von oben', 1.3); }
  }
  const run = !G.started || (!G.paused && !isMapOpen() && !Navi.offen);
  if (run) {
    G.dt = dt; G.t += dt; if (G.godT > 0) G.godT -= dt;
    const steps = dt > 0.022 ? 2 : 1; for (let i = 0; i < steps; i++) stepAll(dt / steps);
    if (G.started) updateGame(dt);
    Fels.schritt(dt); Kraft.schritt(dt); DriveIn.schritt(dt); FX.update(dt); updateLight(G.started ? dt : dt * 0.4); lightT -= dt; if (lightT <= 0) { lightT = 0.25; W.updateLights(); }
  }
  updateCamera(dt); if (kam) { camera.up.set(0, 1, 0); if (kam.fov && camera.fov !== kam.fov) { camera.fov = kam.fov; camera.updateProjectionMatrix(); } camera.position.set(kam.x, kam.y, kam.z); camera.lookAt(kam.tx, kam.ty, kam.tz); }
  syncVisuals(); Dinge.zeichnen(); Gras.schritt(k3an);
  if (G.started && run) { hudT -= dt; updateHud(dt); }
  Sfx.frame(dt, G.started ? G.snd : { inCar: false, frac: 0, thr: 0, slide: 0, siren: 0, horn: false, pitch: 1 });
  Licht.stand(run ? dt : 0, sonneE, sonneX, sonneZ, !!scene.fog, Leben.regen, boden(G.player.x, G.player.z), belicht, !!Innen.b, !!Innen.drei); Licht.bild(); endInput();
  // adaptive Auflösung
  if (run && quality === 'auto' && !G.film) { fpsAcc += dt; fpsN++; if (fpsAcc > 3) { const avg = fpsAcc / fpsN; fpsAcc = 0; fpsN = 0; if (avg > 0.03) { slowT++; if (slowT >= 2) { slowT = 0; if (G.q.dpr <= 1.1 && Licht.sparen()) { } else if (G.q.dpr > 0.8) { G.q.dpr = Math.max(0.75, G.q.dpr - 0.25); renderer.setPixelRatio(G.q.dpr); resize(); } else if (G.q.shadow) { G.q.shadow = 0; renderer.shadowMap.enabled = false; sun.castShadow = false; G.q.traffic = 12; G.q.peds = 14; } } } else slowT = 0; } }
}
window.__G = G; window.__T = { bild(dt, kam) { G.film = true; schritt(dt, kam || null); }, boden, trafficAI, hurtPlayer: null, enterVehicle, spawnVehicle, setWanted, W, In, Innen, Auftrag, Leben, Reiz, nearestNode, neighbors, Dinge, Fels, Gras, Kraft, Marken, DriveIn, Schlange, Licht, FX, sim(sec, ky = 0, kx = 0) { const dt = 1 / 60; for (let i = 0; i < sec * 60; i++) { In.ky = ky; In.kx = kx; G.t += dt; stepAll(dt); updateGame(dt); In.press = {}; } }, tp(x, z) { const p = G.player; if (p.inVeh) { p.inVeh.x = x; p.inVeh.z = z; p.inVeh.vx = p.inVeh.vz = 0; } p.x = x; p.z = z; cx = x; cz = z; } };
const boot = async () => { await Promise.all([ladeAutos(), ladeFiguren(), ladeHoehe()]); try { W.data = await (await fetch('stadt.json')).json(); umbenennen(W.data); } catch (e) { const l = document.getElementById('load'); if (l) l.textContent = 'Stadtdaten konnten nicht geladen werden – bitte neu laden.'; return; } try { await schilderMalen(); } catch (e) { console.warn('Schilder nicht gemalt', e); } requestAnimationFrame(() => setTimeout(init, 30)); };
if (document.fonts && document.fonts.load) Promise.race([Promise.all([document.fonts.load('700 30px Rubik'), document.fonts.load('30px Bungee')]), new Promise(r => setTimeout(r, 1800))]).then(boot, boot); else boot();
