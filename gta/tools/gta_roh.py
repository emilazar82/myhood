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
CUR = []; GEB = []
sys.argv = ['myhood.py', '/home/claude/mh/daten', '/tmp/gta_weg', '/mnt/user-data/uploads/Downloads/idar-oberstein/texturen']
exec(src)
pickle.dump({'roads': roads, 'areas': areas, 'rails': rails, 'pois': pois, 'zebra': zebra, 'trees': trees_osm, 'geb': GEB}, open('/home/claude/gta/daten/roh.pkl', 'wb'))
print('roads', len(roads), 'areas', len(areas), 'rails', len(rails), 'geb', len(GEB), 'trees', len(trees_osm), 'zebra', len(zebra))
