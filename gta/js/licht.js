// myhood – Licht und Oberflächen: Himmel, Nebel nach Entfernung und Höhe, PBR-Oberflächen aus mehrlagigem Rauschen (fbm),
// Umgebungsverdeckung, Bloom nur auf Lampen, ACES mit warmen Lichtern und kühlen Schatten.
// Das vermessene Gelände bleibt unangetastet: das Rauschen formt nur die Oberfläche (Farbe, Rauheit, Normalen), nie die Höhe.
import { THREE, G, clamp, lerp } from './core.js';

const mobil = matchMedia('(pointer:coarse)').matches;
/* ---------- fbm-Textur: Normale (xy), Höhe (b), Rauheit (a), nahtlos kachelbar ---------- */
const PZ = new Uint8Array(512); { let s = 1337; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) PZ[i] = a[i & 255]; }
const kn = (x, y, p, s) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => PZ[(PZ[((a % p + p) % p + s) & 255] + ((b % p + p) % p)) & 511] / 255, a = h(X, Y), b = h(X + 1, Y), c = h(X, Y + 1), d = h(X + 1, Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const fbm = (u, v, p, o, s) => { let a = 0.5, r = 0; for (let i = 0; i < o; i++) { r += a * kn(u * p, v * p, p, s + i * 17); p *= 2; a *= 0.5; } return r; };
function rauschTex(N) {
  const H = new Float32Array(N * N), D = new Uint8Array(N * N * 4); let mn = 9, mx = -9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, a = fbm(u, v, 5, 6, 3), b = 1 - Math.abs(fbm(u, v, 4, 5, 91) * 2 - 1), h = a * 0.7 + b * b * 0.35; H[y * N + x] = h; if (h < mn) mn = h; if (h > mx) mx = h; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * N / 72, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * N / 72, l = 1 / Math.hypot(dx, dy, 1); D[i * 4] = (-dx * l * 0.5 + 0.5) * 255; D[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; D[i * 4 + 2] = (H[i] - mn) / (mx - mn) * 255; D[i * 4 + 3] = fbm(x / N, y / N, 8, 4, 140) * 255; }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const U = { tR: { value: null }, uT: { value: 0 }, uNass: { value: 0 } };

/* ---------- Himmel: dieselbe Funktion färbt Himmel und Nebel. Die Werte stecken im Nebel der Szene: color = (Sonnenhöhe, Sonne x, Sonne z), near = Regen, far = Talhöhe ---------- */
const HIMMEL = `
vec3 himmel(vec3 d, vec3 so, float regen) {
  float E = so.x, h = max(d.y, 0.), s = dot(d, normalize(vec3(so.y, max(E, .02), so.z)));
  float tg = smoothstep(.06, .34, E), na = smoothstep(.03, -.07, E), go = 1. - tg - na;
  vec3 h0 = vec3(.40,.60,.88) * tg + vec3(.44,.46,.78) * max(go, 0.) + vec3(.030,.046,.105) * na;
  vec3 h1 = vec3(.92,.86,.74) * tg + vec3(1.95,.80,.26) * max(go, 0.) + vec3(.050,.055,.110) * na;
  vec3 ze = vec3(.075,.235,.62) * tg + vec3(.12,.19,.46) * max(go, 0.) + vec3(.006,.010,.034) * na;
  vec3 c = mix(mix(h0, h1, pow(s * .5 + .5, 2.4)), ze, 1. - exp(-h * 3.1));
  c += mix(vec3(1.,.62,.30), vec3(1.,.85,.62), tg) * (1. - na) * (.34 * pow(max(s, 0.), 9.) + .5 * pow(max(s, 0.), 80.));
  return mix(c, vec3(dot(c, vec3(.3,.55,.15))) * vec3(.80,.86,.94), regen * .82);
}`;
{ const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\nvFogV = mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vFogV; uniform vec3 fogColor; uniform float fogNear, fogFar;' + HIMMEL + '\n#endif';
  C.fog_fragment = `#ifdef USE_FOG
{ vec3 fw = vFogV * mat3(viewMatrix); float fd = length(fw); vec3 fr = fw / max(fd, 1e-3);
  float od = pow(fd * ${(0.00058).toFixed(6)} * (1. + fogNear * 1.3), 1.45), k = clamp(.022 * fw.y, -6., 30.);
  od += (.00027 + .0005 * smoothstep(.22, .02, fogColor.r) + .0009 * fogNear) * exp(-.022 * max(cameraPosition.y - fogFar, 0.)) * fd * (abs(k) > 1e-3 ? (1. - exp(-k)) / k : 1.);
  float f = 1. - exp(-od);
#ifdef LAMPE
  f *= .5;
#else
#ifndef HELL
  gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(2.1));
#endif
#endif
#ifdef ADDF
  gl_FragColor.rgb *= 1. - f;
#else
  gl_FragColor.rgb = mix(gl_FragColor.rgb, himmel(normalize(vec3(fr.x, max(fr.y, .015), fr.z)), fogColor, fogNear), f);
#endif
}
#endif`;
}

/* ---------- PBR-Oberflächen: Farbe, Rauheit, Metall und Normalen aus Weltkoordinaten, je nach Material ---------- */
const HILF = `
uniform sampler2D tR; uniform float uT, uNass; varying highp vec3 vWp; float spS = 0.;
vec4 pr(vec3 p, vec3 a, float k) { return texture2D(tR, a.y > .55 ? p.xz * k : a.x > a.z ? p.zy * k : p.xy * k); }
vec3 pn(vec4 t, vec3 a) { vec2 q = t.xy * 2. - 1.; return a.y > .55 ? vec3(q.x, 0., q.y) : a.x > a.z ? vec3(0., q.y, q.x) : vec3(q.x, q.y, 0.); }`;
const ART = {
  // Wiese, Wald, Acker: drei Lagen Rauschen; steile Hänge werden zu Fels
  gras: `vec4 a = texture2D(tR, vWp.xz * .0071), b = texture2D(tR, vWp.xz * .052 + .3), c = pr(vWp, wa, .43); float gr = a.b * .45 + b.b * .35 + c.b * .2;
    vec3 al = diffuseColor.rgb * mix(vec3(.80,.78,.60), vec3(2.0,1.55,1.22), smoothstep(.25,.75,gr)); al = mix(al, al * vec3(1.22,1.02,.62), smoothstep(.55,.8,b.b) * .55);
    float wa_ = smoothstep(.90,.76,wn.y + (b.b - .5) * .16) * 1.; al = mix(al, vec3(.055,.085,.030) * mix(.45, 1.75, smoothstep(.3,.7,b.b * .5 + c.b * .5)) + vec3(.03,.018,.004) * a.b, wa_ * .8);      // Hangwald: dunkler, laubiger Boden
    float fe = smoothstep(.64,.52,wn.y + (c.b - .5) * .16 + (b.b - .5) * .10); vec3 fl = mix(vec3(.10,.085,.075), vec3(.34,.29,.24), c.b * .6 + b.b * .4); diffuseColor.rgb = mix(al, fl, fe);
    dN = pn(c, wa) * (.75 + fe * .8) * nah + pn(b, wa) * .55 * mit; if (vd < 45.) { vec4 e = pr(vWp, wa, 2.3); dN += pn(e, wa) * .8 * (1. - vd / 45.); diffuseColor.rgb *= mix(1., .62 + .76 * e.b, 1. - vd / 45.); }
    roughnessFactor = mix(.96, .84, fe) - uNass * .22;`,
  asphalt: `vec4 a = texture2D(tR, vWp.xz * .021), b = texture2D(tR, vWp.xz * .17 + .4), c = texture2D(tR, vWp.xz * 1.7); diffuseColor.rgb *= vec3(1.10,1.02,.90) * mix(.84, 1.42, a.b * .55 + b.b * .45) * mix(1., .72 + .56 * c.b, nah);
    float ri = smoothstep(.016,.004,abs(b.b - .47)) * smoothstep(.5,.62,a.a) * nah; diffuseColor.rgb *= 1. - ri * .28; dN = pn(c, wa) * .42 * nah + pn(b, wa) * .10 * mit;
    roughnessFactor = .80 + .16 * a.a; float pf = uNass * smoothstep(.40,.62, a.b * .6 + b.b * .4); diffuseColor.rgb *= 1. - .42 * uNass; roughnessFactor = mix(roughnessFactor - uNass * .34, .06, pf); dN *= 1. - pf * .94; spS = uNass * (.13 + .87 * pf);`,
  platte: `vec4 b = texture2D(tR, vWp.xz * .11), c = texture2D(tR, vWp.xz * 1.3); diffuseColor.rgb *= mix(.76, 1.18, b.b) * mix(1., .78 + .42 * c.b, nah); dN = pn(c, wa) * .5 * nah; roughnessFactor = .84 + .12 * b.a - uNass * .45; diffuseColor.rgb *= 1. - .3 * uNass; spS = uNass * (.10 + .75 * smoothstep(.55,.68,b.b));`,
  farbe: `vec4 b = pr(vWp, wa, .31), c = pr(vWp, wa, 1.9); diffuseColor.rgb *= mix(1., .55 + .7 * b.b, .45) * mix(1., .8 + .36 * c.b, nah); dN = pn(c, wa) * .3 * nah; roughnessFactor = .62 + .2 * b.a - uNass * .3;`,
  wand: `if (bGlass < .5) { vec4 b = pr(vWp, wa, .06), c = pr(vWp, wa, .85); diffuseColor.rgb *= mix(.80, 1.12, b.b) * mix(1., .88 + .22 * c.b, nah); dN = pn(c, wa) * .42 * nah + pn(b, wa) * .08; roughnessFactor = .84 + .13 * c.a; }
    else { vec4 b = pr(vWp, wa, .09); dN = pn(b, wa) * .035; metalnessFactor = 0.; }`,
  putz: `vec4 b = pr(vWp, wa, .06), c = pr(vWp, wa, .85); diffuseColor.rgb *= mix(.80, 1.12, b.b) * mix(1., .86 + .26 * c.b, nah); dN = pn(c, wa) * .4 * nah; roughnessFactor = .82 + .15 * c.a;`,
  // Ziegel: Reihen quer zur Dachneigung mit eigener Normale, dazu Flechten und Ausbleichung
  dach: `vec4 a = pr(vWp, wa, .05), c = pr(vWp, wa, .8); vec2 ho = normalize(wn.xz + 1e-4); float ne = sqrt(max(0., 1. - wn.y * wn.y)), la = dot(vWp.xz, vec2(-ho.y, ho.x)), lb = ne > .12 ? vWp.y / ne : dot(vWp.xz, ho);
    float re = lb * 2.7, sp = la * 3.6 + mod(floor(re), 2.) * .5; vec2 fz = fract(vec2(sp, re)); float zf = fract(sin(dot(floor(vec2(sp, re)), vec2(12.98,78.23))) * 43758.5); float zi = nah * step(.12, ne);
    diffuseColor.rgb *= mix(.72, 1.20, a.b) * mix(1., (.80 + .36 * zf) * (1. - .45 * smoothstep(.80,1.,fz.y)) * (1. - .30 * smoothstep(.86,1.,abs(fz.x * 2. - 1.))), zi); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20,.22,.12), smoothstep(.62,.85,a.b) * .35);
    dN = (vec3(-ho.y, 0., ho.x) * (fz.x - .5) * .9 + vec3(ho.x, 0., ho.y) * (fz.y - .5) * .5) * zi + pn(c, wa) * .3 * nah; roughnessFactor = .74 + .18 * c.a - uNass * .3;`,
  laub: `vec4 a = pr(vWp, wa, .16), b = pr(vWp, wa, .62); diffuseColor.rgb *= mix(vec3(.42,.50,.46), vec3(1.50,1.36,1.05), smoothstep(.22,.78, a.b * .5 + b.b * .5)); dN = pn(b, wa) * 1.5 * mit + pn(a, wa) * .9; roughnessFactor = .86;`,
  fels: `vec4 a = pr(vWp, wa, .035), b = pr(vWp, wa, .22), c = pr(vWp, wa, 1.1); diffuseColor.rgb *= mix(vec3(.62,.60,.60), vec3(1.55,1.44,1.30), a.b * .4 + b.b * .4 + c.b * .2); dN = pn(b, wa) * 1.0 * mit + pn(c, wa) * .7 * nah; float mo = smoothstep(.55,.85,wn.y) * smoothstep(.4,.6,a.b) * smoothstep(.05,.15,diffuseColor.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.16,.05), mo * .7); roughnessFactor = .90;`,
  rau: `vec4 b = pr(vWp, wa, .24), c = pr(vWp, wa, 1.4); diffuseColor.rgb *= mix(.80, 1.15, b.b) * mix(1., .85 + .28 * c.b, nah); dN = pn(c, wa) * .35 * nah; roughnessFactor = clamp(roughnessFactor + (b.a - .5) * .3 - uNass * .2, .1, 1.);`,
  wasser: `vec2 w1 = texture2D(tR, vWp.xz * .043 + vec2(.011,.017) * uT).xy + texture2D(tR, vWp.xz * .13 + vec2(-.023,.031) * uT).xy - 1.; dN = vec3(w1.x, 0., w1.y) * .55 * (1. - smoothstep(60.,500.,vd) * .7); diffuseColor.rgb = vec3(.016,.055,.060); roughnessFactor = .07; metalnessFactor = 0.; spS = 1.;`,
};
const SPIEGELT = new Set(['asphalt', 'platte', 'wasser']);      // diese Flächen legen im Alphakanal ab, wie stark sie spiegeln
export function pbr(m, art, o = {}) {
  if (!ART[art] || m.userData.pbr) return m; m.userData.pbr = art; const alt = m.onBeforeCompile, key = 'pbr_' + art + (alt ? alt.toString().length + alt.toString().slice(0, 80) : '');
  m.onBeforeCompile = function (sh, r) { if (alt) alt.call(m, sh, r); for (const k in U) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWp = (modelMatrix * wq).xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HILF).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 wn = inverseTransformDirection(normal, viewMatrix), wa = abs(wn), dN = vec3(0.); float vd = length(vViewPosition), nah = 1. - smoothstep(18., 90., vd), mit = 1. - smoothstep(90., 420., vd);
${ART[art]}
normal = normalize((viewMatrix * vec4(normalize(wn + dN), 0.)).xyz); roughnessFactor = clamp(roughnessFactor, .04, 1.); }`); if (SPIEGELT.has(art)) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.a = 1. - spS;'); };
  m.customProgramCacheKey = () => key; if (o.def) m.defines = { ...(m.defines || {}), ...o.def }; if (o.env !== undefined) m.envMapIntensity = o.env; m.needsUpdate = true; return m;
}
/** kennzeichnet Leuchtendes: nur solche Flächen dürfen überstrahlen (Bloom) */
export function lampe(m, k = 1) { m.defines = { ...(m.defines || {}), LAMPE: '' }; if (m.blending === THREE.AdditiveBlending) m.defines.ADDF = ''; if (k !== 1 && m.color) m.color.multiplyScalar(k); m.needsUpdate = true; return m; }

/** Lichtflecken am Boden: ein Stück zum Auge gezogen, damit Hang und Bordstein sie nicht anschneiden */
export function fleck(m, d = 0.9, mal = 0) { if (mal) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.OneFactor; }      // mal > 0: das Licht vervielfacht die Fläche darunter, so bleiben Teer, Gras und Pflaster erkennbar
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nmvPosition.xyz *= 1. - min(${d.toFixed(2)} / max(length(mvPosition.xyz), .1), .5); gl_Position = projectionMatrix * mvPosition;`); if (mal) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `gl_FragColor.rgb *= gl_FragColor.a * ${mal.toFixed(1)};`); }; m.customProgramCacheKey = () => 'fleck' + d + '_' + mal; return m; }

/* ---------- Bildkette ---------- */
const V2 = (x = 1, y = 1) => new THREE.Vector2(x, y), u_ = v => ({ value: v });
let R, S, K, kuppel, umg = null, B = null, tri, triS, triC, W_ = 0, H_ = 0; export const Licht = { spiegel: true, ao: true, bloom: true, an: true, staerke: 1 };
const pass = (f, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + f });
Licht.init = function (renderer, scene, camera) {
  R = renderer; S = scene; K = camera; R.toneMapping = THREE.NoToneMapping; U.tR.value = rauschTex(mobil ? 256 : 512);
  /* Himmelskuppel mit Wolken, Sonne, Mond und Sternen */
  const hm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { tR: U.tR, uT: U.uT, so: u_(new THREE.Vector3(0.4, 0.8, 0.5)), re: u_(0), bo: u_(0) }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 d; uniform sampler2D tR; uniform float uT, re, bo; uniform vec3 so;' + HIMMEL + `
void main(){ vec3 v = normalize(d), c = himmel(v, so, re), sd = normalize(vec3(so.y, max(so.x, .02), so.z)); float na = smoothstep(.03, -.07, so.x), go = (1. - na) * (1. - smoothstep(.06, .34, so.x));
 if (v.y > .005) { vec2 p = v.xz / (v.y + .13); float a = texture2D(tR, p * .035 + uT * .0006).b * .55 + texture2D(tR, p * vec2(.11, .15) + uT * .0011).b * .3 + texture2D(tR, p * .37).b * .15;
  float w = smoothstep(mix(.50, .28, re), mix(.74, .55, re), a) * smoothstep(.005, .16, v.y), li = smoothstep(.45, .85, a); vec3 hell = mix(vec3(1.02,1.0,.98), vec3(1.65,.80,.42), go) * (1. - na) + vec3(.045,.055,.09) * na, dkl = mix(vec3(.52,.58,.70), vec3(.42,.36,.50), go) * (1. - na) + vec3(.018,.022,.045) * na;
  c = mix(c, mix(hell, dkl, li * .8 + re * .3) * (1. - re * .35), w * .85);
  if (na > .05) { vec3 q = floor(v * 190.); float r = fract(sin(dot(q, vec3(12.9, 78.2, 37.7))) * 43758.5); vec3 e = fract(v * 190.) - .5; c += vec3(1.,.95,.88) * step(.988, r) * smoothstep(.28, .04, length(e)) * na * (1. - w) * 1.1; } }
 c += mix(vec3(3.2,1.9,.9), vec3(3.4,3.0,2.4), smoothstep(.06,.34,so.x)) * (1. - na) * (1. - re) * smoothstep(.99965, .99985, dot(v, sd));
 c += vec3(1.7,1.75,1.8) * na * (1. - re) * smoothstep(.99955, .9997, dot(v, normalize(vec3(-.35,.42,-.62))));
 if (v.y < 0.) c = mix(c, vec3(.11,.13,.09) * (1. - na * .93), smoothstep(0., -.2, v.y) * bo);
 gl_FragColor = vec4(min(c, vec3(4.)), 1.); }` });
  kuppel = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), hm); kuppel.renderOrder = -10; kuppel.frustumCulled = false; kuppel.matrixAutoUpdate = true;
  /* Spiegelumgebung für einige Sonnenstände vorab berechnen: kein Ruckeln während der Fahrt */
  const pm = new THREE.PMREMGenerator(R), es = new THREE.Scene(); es.add(kuppel); hm.uniforms.bo.value = 1; umg = [[0.42, 0.45, 0.6], [0.14, -0.7, 0.5], [-0.2, -0.8, 0.4]].map(([e, x, z]) => { hm.uniforms.so.value.set(e, x, z); return { e, t: pm.fromScene(es, 0.02, 1, 2000).texture }; }); pm.dispose(); hm.uniforms.bo.value = 0.7; scene.add(kuppel);
  /* Zielbilder */
  const hf = { type: THREE.HalfFloatType, depthBuffer: false }, ld = { depthBuffer: false }, rt = o => new THREE.WebGLRenderTarget(4, 4, o);
  B = { s: rt({ type: THREE.HalfFloatType }), a: rt(ld), b: rt(ld), f: rt(ld), r: rt(hf), bl: Array.from({ length: 5 }, () => rt(hf)), bu: Array.from({ length: 4 }, () => rt(hf)) }; B.s.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri = new THREE.Mesh(g); tri.frustumCulled = false; triS = new THREE.Scene(); triS.add(tri); triC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  B.pA = pass(`uniform highp sampler2D tD; uniform vec2 px; uniform vec4 pr;
float lz(vec2 u){ float d = texture2D(tD, u).x * 2. - 1.; return pr.w / (d + pr.z); }
vec3 vp(vec2 u){ u = (floor(u / px + .001) + .5) * px; float z = lz(u); return vec3((u * 2. - 1.) * pr.xy * z, -z); }
void main(){ vec3 p = vp(v); float z = -p.z; if (z > 320.) { gl_FragColor = vec4(1.); return; }
 vec3 a = vp(v + vec2(px.x, 0.)) - p, b = p - vp(v - vec2(px.x, 0.)), c = vp(v + vec2(0., px.y)) - p, d = p - vp(v - vec2(0., px.y)), n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
 float Ra = mix(.55, 5., smoothstep(3., 90., z)), r = min(Ra / (z * pr.y * 2.), .12), ph = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283, o = 0.;
 for (int i = 0; i < ${mobil ? 8 : 12}; i++) { float f = (float(i) + .6) / ${mobil ? '8.' : '12.'}, g = ph + float(i) * 2.39996; vec2 q = v + vec2(cos(g) * pr.y / pr.x, sin(g)) * r * f; vec3 s = vp(q) - p; float l = length(s); o += max(dot(s, n) / (l + 1e-3) - .13, 0.) * smoothstep(Ra * 1.6, Ra * .4, l); }
 float ao = clamp(1. - o / ${mobil ? '8.' : '12.'} * 2.5, 0., 1.); gl_FragColor = vec4(vec3(mix(ao, 1., smoothstep(160., 320., z))), 1.); }`, { tD: u_(B.s.depthTexture), px: u_(V2()), pr: u_(new THREE.Vector4()) });
  /* Spiegelungen im Bildraum: von nassen Straßen und Wasser aus wird der gespiegelte Strahl durch das Tiefenbild verfolgt */
  B.pR = pass(`uniform sampler2D t, tR; uniform highp sampler2D tD; uniform vec2 px; uniform vec4 pr; uniform mat4 iv; uniform float uT;
float lz(vec2 u){ float d = texture2D(tD, u).x * 2. - 1.; return pr.w / (d + pr.z); }
vec3 vp(vec2 u){ float z = lz(u); return vec3((u * 2. - 1.) * pr.xy * z, -z); }
void main(){ float sp = clamp(1. - texture2D(t, v).a, 0., 1.); if (sp < .03) { gl_FragColor = vec4(0.); return; }
 vec2 q = (floor(v / px) + .5) * px; vec3 p = vp(q); float z = -p.z; if (z > 420.) { gl_FragColor = vec4(0.); return; }
 vec3 w = (iv * vec4(p, 1.)).xyz, a = vp(q + vec2(px.x * 2., 0.)) - p, b = p - vp(q - vec2(px.x * 2., 0.)), c = vp(q + vec2(0., px.y * 2.)) - p, d = p - vp(q - vec2(0., px.y * 2.));
 vec3 g = normalize(mat3(iv) * cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); if (g.y < .8) g = vec3(0.,1.,0.);
 vec2 we = (texture2D(tR, w.xz * .11 + vec2(.02,.031) * uT).xy + texture2D(tR, w.xz * .37 - vec2(.03,.02) * uT).xy - 1.) * mix(.035, .05, sp);
 vec3 n = normalize(transpose(mat3(iv)) * normalize(vec3(g.x + we.x, g.y, g.z + we.y))), e = normalize(p), r = reflect(e, n); float fr = .06 + .94 * pow(1. - max(dot(-e, n), 0.), 4.);
 float s = .25 + z * .012, l = 0., ph = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), hit = 0.; vec2 u = vec2(0.); l = s * ph; vec3 x = p + n * (.03 + z * .0015);
 for (int i = 0; i < SCHR; i++) { l += s; s *= WACHS; vec3 y = x + r * l; if (y.z > -.3) break; u = vec2(y.x / pr.x, y.y / pr.y) / -y.z * .5 + .5; if (u.x < 0. || u.x > 1. || u.y > 1. || u.y < 0.) break; float dz = -y.z - lz(u); if (dz > 0. && dz < s * 1.6 + .25) { float l0 = l - s / WACHS, l1 = l; for (int k = 0; k < 4; k++) { float m = (l0 + l1) * .5; y = x + r * m; u = vec2(y.x / pr.x, y.y / pr.y) / -y.z * .5 + .5; if (-y.z > lz(u)) l1 = m; else l0 = m; } hit = 1.; break; } }
 vec2 ra = smoothstep(vec2(0.), vec2(.10), u) * smoothstep(vec2(0.), vec2(.08), 1. - u); float k = hit * ra.x * ra.y * sp * clamp(fr * 1.35, 0., .92) * smoothstep(420., 240., z);
 gl_FragColor = vec4(min(texture2D(t, u).rgb, vec3(9.)), k); }`.replaceAll('SCHR', mobil ? '18' : '30').replaceAll('WACHS', mobil ? '1.22' : '1.13'), { t: u_(null), tD: u_(B.s.depthTexture), tR: U.tR, uT: U.uT, px: u_(V2()), pr: B.pA.uniforms.pr, iv: u_(new THREE.Matrix4()) });
  B.pB = pass('uniform sampler2D t; uniform vec2 px; void main(){ float s = 0.; for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) s += texture2D(t, v + (vec2(x, y) - 1.5) * px).r; gl_FragColor = vec4(vec3(s / 16.), 1.); }', { t: u_(null), px: u_(V2()) });
  B.pH = pass('uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c = min(texture2D(t, v + o * px).rgb, vec3(24.)); float m = max(c.r, max(c.g, c.b)); return c * smoothstep(2.3, 4., m); } void main(){ gl_FragColor = vec4((g(vec2(-1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1.))) * .25, 1.); }', { t: u_(null), px: u_(V2()) });
  B.pD = pass('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, v).rgb * 4.; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }', { t: u_(null), px: u_(V2()) });
  B.pU = pass('uniform sampler2D t, t2; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, v + vec2(x, y) * px).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16. + texture2D(t2, v).rgb, 1.); }', { t: u_(null), t2: u_(null), px: u_(V2()) });
  B.pC = pass(`uniform sampler2D tS, tA, tB, tRe; uniform vec2 px; uniform float spi, ex, st, asp, ao, blo, ze;
vec3 aces(vec3 c){ c = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777) * c; vec3 a = c * (c + .0245786) - .000090537, b = c * (.983729 * c + .4329510) + .238081; c = a / b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * c, 0., 1.); }
void main(){ vec2 q = v - .5; vec3 c = texture2D(tS, v).rgb; float o = mix(1., texture2D(tA, v).r, ao), l = dot(c, vec3(.2126,.7152,.0722));
 c *= mix(vec3(o * .92, o * .96, o), vec3(1.), smoothstep(.9, 2.6, l)); if (spi > 0.) { vec4 r = texture2D(tRe, v) * 2. + texture2D(tRe, v + px * vec2(1.6,2.4)) + texture2D(tRe, v + px * vec2(-1.6,-2.4)) + texture2D(tRe, v + px * vec2(-.8,2.8)) + texture2D(tRe, v + px * vec2(.8,-2.8)); vec4 r_ = vec4(0.); r /= 6.; c = mix(c, r.rgb, r.a); } if (blo > 0.) c += texture2D(tB, v).rgb * blo; l = dot(c, vec3(.2126,.7152,.0722));
 c *= mix(vec3(1.), mix(vec3(.92,.98,1.11), vec3(1.07,1.,.90), smoothstep(.02, .6, l)), st);            // kühle Schatten, warme Lichter
 c = aces(c * ex / .6); c = mix(c, c * c * (3. - 2. * c), .16 * st); c = mix(vec3(dot(c, vec3(.299,.587,.114))), c, 1. + .14 * st);
 q.x *= mix(1., asp, .4); c *= 1. - .22 * st * smoothstep(.24, .88, length(q));                            // leichte Vignette
 c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (fract(sin(dot(gl_FragCoord.xy + ze, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .010; gl_FragColor = vec4(c, 1.); }`, { tS: u_(null), tA: u_(null), tB: u_(null), tRe: u_(null), px: u_(V2()), spi: u_(0), ex: u_(1.05), st: u_(1), asp: u_(1), ao: u_(1), blo: u_(0.08), ze: u_(0) });
  B.pF = pass(`uniform sampler2D t; uniform vec2 px; float L(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
void main(){ vec3 m = texture2D(t, v).rgb; float a = L(texture2D(t, v - px).rgb), b = L(texture2D(t, v + vec2(1.,-1.) * px).rgb), c = L(texture2D(t, v + vec2(-1.,1.) * px).rgb), d = L(texture2D(t, v + px).rgb), e = L(m), lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d))); if (hi - lo < .045) { gl_FragColor = vec4(m, 1.); return; }
 vec2 r = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = max((a + b + c + d) * .03125, .0078); r = clamp(r / (min(abs(r.x), abs(r.y)) + k), -8., 8.) * px; vec3 A = .5 * (texture2D(t, v + r * (1. / 3. - .5)).rgb + texture2D(t, v + r * (2. / 3. - .5)).rgb), C = A * .5 + .25 * (texture2D(t, v - r * .5).rgb + texture2D(t, v + r * .5).rgb); float q = L(C); gl_FragColor = vec4(q < lo || q > hi ? A : C, 1.); }`, { t: u_(null), px: u_(V2()) });
};
function groesse(w, h) { if (w === W_ && h === H_) return; W_ = w; H_ = h; B.s.setSize(w, h); B.f.setSize(w, h); B.a.setSize(w >> 1, h >> 1); B.b.setSize(w >> 1, h >> 1); B.r.setSize(w >> 1, h >> 1); B.bl.forEach((r, i) => r.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); B.bu.forEach((r, i) => r.setSize(B.bl[i].width, B.bl[i].height)); }
const blit = (m, ziel, von) => { if (von) { if (m.uniforms.t) m.uniforms.t.value = von.texture; m.uniforms.px.value.set(1 / von.width, 1 / von.height); } tri.material = m; R.setRenderTarget(ziel); R.render(triS, triC); };
/** Sonnenstand (E = Sinus der Höhe), Himmel, Nebel und Spiegelung; hinten = Ansicht von hinten (mit Himmel) */
Licht.stand = function (dt, E, sx, sz, hinten, regen, talhoehe, belichtung, drin, zimmer) {
  U.uT.value = (U.uT.value + dt) % 3000; U.uNass.value += ((regen ? 1 : 0) - U.uNass.value) * Math.min(1, dt * (regen ? 0.25 : 0.035)); Licht.re = (Licht.re || 0) + ((regen ? 1 : 0) - (Licht.re || 0)) * Math.min(1, dt * 0.25); const re = Licht.re; Licht.drin = drin;      // nach dem Regen klart es schnell auf, die Straßen bleiben aber noch eine Weile nass
 
  const so = kuppel.material.uniforms; so.so.value.set(E, sx, sz); so.re.value = re; kuppel.visible = hinten; if (hinten) kuppel.position.copy(K.position);
  if (S.fog) { S.fog.color.setRGB(E, sx, sz, THREE.LinearSRGBColorSpace); S.fog.near = re; S.fog.far = talhoehe; }
  let best = umg[0]; for (const u of umg) if (Math.abs(u.e - E) < Math.abs(best.e - E)) best = u; if (S.environment !== best.t) S.environment = best.t; S.environmentIntensity = drin ? (zimmer ? 0.42 : 0.25) : lerp(0.35, 0.62, clamp(E * 5 + 0.4, 0, 1)) * (1 - re * 0.3);
  B.pC.uniforms.ex.value = belichtung; B.pC.uniforms.st.value = drin ? (zimmer ? 0.8 : 0.25) : 1;
};
/** dämpft Kosten, wenn das Gerät nicht mitkommt: erst Bloom-Rest, dann Umgebungsverdeckung */
Licht.sparen = function () { if (Licht.spiegel) { Licht.spiegel = false; return true; } if (Licht.ao) { Licht.ao = false; return true; } if (Licht.bloom) { Licht.bloom = false; return true; } return false; };
Licht.bild = function () {
  const s = R.getDrawingBufferSize(V2()); groesse(Math.max(8, s.x), Math.max(8, s.y));
  R.setRenderTarget(B.s); R.render(S, K);
  const u = B.pC.uniforms; u.tS.value = B.s.texture; u.asp.value = W_ / H_; u.ze.value = U.uT.value % 7; u.ao.value = Licht.ao ? 1 : 0; u.blo.value = Licht.bloom ? 0.085 : 0;
  if (Licht.ao) { const e = K.projectionMatrix.elements; B.pA.uniforms.pr.value.set(1 / e[0], 1 / e[5], e[10], e[14]); blit(B.pA, B.a, null, B.pA.uniforms.px.value.set(1 / W_, 1 / H_)); blit(B.pB, B.b, B.a); u.tA.value = B.b.texture; }
  const spi = Licht.spiegel && S.fog && !Licht.drin; u.spi.value = spi ? 1 : 0; if (spi) { const e = K.projectionMatrix.elements; B.pR.uniforms.pr.value.set(1 / e[0], 1 / e[5], e[10], e[14]); B.pR.uniforms.iv.value.copy(K.matrixWorld); blit(B.pR, B.r, B.s); u.tRe.value = B.r.texture; }
  if (Licht.bloom) { blit(B.pH, B.bl[0], B.s); for (let i = 1; i < 5; i++) blit(B.pD, B.bl[i], B.bl[i - 1]); let l = B.bl[4]; for (let i = 3; i >= 0; i--) { B.pU.uniforms.t2.value = B.bl[i].texture; blit(B.pU, B.bu[i], l); l = B.bu[i]; } u.tB.value = l.texture; }
  blit(B.pC, B.f, null, u.px.value.set(1 / W_, 1 / H_)); blit(B.pF, null, B.f);
};
