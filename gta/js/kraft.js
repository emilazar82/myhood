// myhood – Fundstücke: Schutzschilde in jedem Stadtteil, Dynamit am Steinkaulenberg
import { G } from './core.js';
import { W, curbNear } from './world.js';
import { boden } from './hoehe.js';
import { FX, Sfx } from './fx.js';
import { addMarker, delMarker, say, speichern, S } from './game.js';
import { waffeGeben } from './actors.js';
import { Fels } from './fels.js';
import { Innen } from './innen.js';

export const Kraft = { L: [] };
Kraft.init = function () {
  G.schild = 0; const p = G.player, orte = (W.data.viertel || []).map(v => ({ x: v[1], z: v[2] })); orte.unshift({ x: p.x + 14, z: p.z + 6 });
  for (const o of orte) { const c = curbNear(o.x, o.z, 2.2); if (c) Kraft.L.push({ art: 'schild', x: c.x, z: c.z, t: 0, m: null }); }
  if (Fels.an) { const e = Fels.ein; for (const w of [-3.2, 3.2]) Kraft.L.push({ art: 'dynamit', x: e.x + e.tx * 4 - e.tz * w, z: e.z + e.tz * 4 + e.tx * w, t: 0, m: null }); Fels.ruf = () => { S.steine.roh++; Sfx.play('coin'); speichern(); say(`Rohstein aus dem Fels! Du hast jetzt ${S.steine.roh}. Schleifen und verkaufen kannst du sie in Idar.`, 3); }; }
};
let hin = 0;
Kraft.schritt = function (dt) {
  const p = G.player; if (!G.started || !p) return;
  for (const k of Kraft.L) { const d = Math.hypot(k.x - p.x, k.z - p.z); if (k.t > 0) { k.t -= dt; continue; }
    if (d < 260 && !k.m) k.m = addMarker(k.x, k.z, k.art === 'schild' ? 0x3fb4ff : 0xff4a20, 1.1, { blip: k.art === 'schild' ? 'S' : 'D' }); else if (d > 300 && k.m) { delMarker(k.m); k.m = null; }
    if (d < (p.inVeh ? 3 : 1.7) && !p.dead && !Innen.b) { if (k.art === 'dynamit' && !p.onFoot) continue; delMarker(k.m); k.m = null; if (k.art === 'schild') { k.t = 90; G.schild = 25; Sfx.play('schild'); say('Schutzschild! 25 Sekunden lang prallt alles ab.', 3); } else { k.t = 12; waffeGeben('dynamit', 6); Sfx.play('cash'); say(G.isTouch ? '6 Stangen Dynamit! Mit der Schlag-Taste werfen – am besten gegen den Fels.' : '6 Stangen Dynamit! Mit der Leertaste werfen – am besten gegen den Fels.', 4); } } }
  if (Fels.an && !hin && p.onFoot && Math.hypot(p.x - Fels.x, p.z - Fels.z) < 60) { hin = 1; say('Sprengfels am Steinkaulenberg: Hol dir Dynamit und spreng dir einen Stollen. Drinnen stecken Edelsteine.', 6); }
  const v = p.inVeh; if (G.schild > 0) { G.schild -= dt; if (G.schild <= 0) Sfx.play('fail'); } FX.schild(G.schild > 0 && !Innen.b, p.x, boden(p.x, p.z) + (v ? .8 : 1.1), p.z, v ? v.spec.L * .62 : 1.75, G.schild);
};
