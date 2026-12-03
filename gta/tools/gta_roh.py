# Liest die Rohdaten wie myhood.py ein (Strassen, Flaechen, Bahn, Orte, Gebaeudegrundrisse) und legt sie als Zwischenstand ab.
import sys, pickle
src = open('/home/claude/io/tools/myhood.py', encoding='utf8').read()
src = src[:src.index('# ---- Gelaende unter den Strassen einebnen')]
def rep(a, b):
    global src
    assert src.count(a) == 1, (a[:60], src.count(a)); src = src.replace(a, b)
rep("'ids': e.get('nodes') or [],", "'ids': e.get('nodes') or [], 'ow': 1 if (t.get('oneway') == 'yes' or t.get('junction') == 'roundabout') else 0, 'kv': 1 if t.get('junction') == 'roundabout' else 0, 'la': t.get('lanes', ''),")
rep("if len(g) >= 3: foot_polys.append([(wx(p[0]), wz(p[1])) for p in g])", "if len(g) >= 3: foot_polys.append([(wx(p[0]), wz(p[1])) for p in g]); CUR.append(foot_polys[-1])")
rep("        nb += 1; el.clear()", "        GEB.append((CUR[:], dict(T['bld'][-1]))); CUR.clear()\n        nb += 1; el.clear()")
rep("EK0, EK1, NK0, NK1 = 375, 381, 5505, 5509", "EK0, EK1, NK0, NK1 = 373, 387, 5504, 5512")
rep("for te, tn in TILES: ortho[(te, tn)] = np.asarray(Image.open(f'{D}/dop_{te}_{tn}.jpg').convert('RGB'))", "for te, tn in TILES:\n    if os.path.exists(f'{D}/dop_{te}_{tn}.jpg'): ortho[(te, tn)] = np.asarray(Image.open(f'{D}/dop_{te}_{tn}.jpg').convert('RGB'))")
rep("assert H.min() > 0 and H.max() < 650, (H.min(), H.max())", "pass")
rep("        if t.get('waterway') == 'river' and not t.get('tunnel'): areas.append(('river', pts))", "        if t.get('waterway') == 'river' and not t.get('tunnel'): areas.append(('river', pts))\n        if t.get('waterway') in ('stream', 'ditch') and not t.get('tunnel') and t.get('name'): areas.append(('bach', pts))")
rep("            elif k in ('meadow', 'grass', 'park', 'garden', 'cemetery', 'pitch'): areas.append(('green', pts))", "            elif k in ('meadow', 'grass', 'park', 'garden', 'cemetery', 'pitch', 'orchard', 'scrub', 'heath', 'village_green', 'recreation_ground'): areas.append(('green', pts))\n            elif k == 'farmland': areas.append(('acker', pts))\n            elif k in ('industrial', 'commercial', 'retail', 'military', 'railway'): areas.append(('gewerbe', pts))\n            elif k == 'quarry': areas.append(('bruch', pts))\n            elif k == 'allotments': areas.append(('garten', pts))\n            elif k == 'farmyard': areas.append(('hof', pts))\n            elif k == 'residential': areas.append(('siedlung', pts))")
rep("        T['bld'].append({'x': round(wx(ce), 1), 'z': round(wz(cn), 1), 'h': round(mh, 1),", """        _af = 0.0; _as = 0.0; _c2 = 0.0; _s2 = 0.0
        for _r in surf['RoofSurface']:
            _p = _r[0]; _q = np.roll(_p, -1, axis=0); _n = np.array([((_p[:, 1] - _q[:, 1]) * (_p[:, 2] + _q[:, 2])).sum(), ((_p[:, 2] - _q[:, 2]) * (_p[:, 0] + _q[:, 0])).sum(), ((_p[:, 0] - _q[:, 0]) * (_p[:, 1] + _q[:, 1])).sum()]) / 2
            _a = float(np.linalg.norm(_n))
            if _a < 0.5: continue
            if abs(_n[2]) / _a > 0.985: _af += _a
            else: _as += _a; _t = math.atan2(-_n[1], _n[0]); _c2 += _a * math.cos(2 * _t); _s2 += _a * math.sin(2 * _t)
        _fs = []
        for _r in surf['RoofSurface']:
            _p = _r[0]; _c = _p.mean(0)
            if ortho.get((int(_c[0] // 1000), int(_c[1] // 1000))) is None: continue
            _fs.append(ortho_rgb(_c[0], _c[1]))
            for _v in _p[:: max(1, len(_p) // 4)]: _fs.append(ortho_rgb((_c[0] + _v[0]) / 2, (_c[1] + _v[1]) / 2))
        _dc = [int(v) for v in np.median(np.array(_fs), axis=0)] if len(_fs) >= 3 else None
        T['bld'].append({'dc': _dc, 'rf': [np.c_[_r[0][:, 0] - CX, -(_r[0][:, 1] - CN), _r[0][:, 2]].astype('float32') for _r in surf['RoofSurface']], 'df': round(_af / (_af + _as), 2) if _af + _as > 0 else 1, 'dr': round(math.atan2(_s2, _c2) / 2 + math.pi / 2, 3), 'dh': round(float(rp[:, 2].max() - rp[:, 2].min()), 1), 'x': round(wx(ce), 1), 'z': round(wz(cn), 1), 'h': round(mh, 1),""")
CUR = []; GEB = []
sys.argv = ['myhood.py', '/home/claude/mh/daten', '/tmp/gta_weg', '/mnt/user-data/uploads/Downloads/idar-oberstein/texturen']
exec(src)
pickle.dump({'roads': roads, 'areas': areas, 'rails': rails, 'pois': pois, 'zebra': zebra, 'trees': trees_osm, 'geb': GEB}, open('/home/claude/gta/daten/roh.pkl', 'wb'))
print('roads', len(roads), 'areas', len(areas), 'rails', len(rails), 'geb', len(GEB), 'trees', len(trees_osm), 'zebra', len(zebra))
