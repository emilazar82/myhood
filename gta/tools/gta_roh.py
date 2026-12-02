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
CUR = []; GEB = []
sys.argv = ['myhood.py', '/home/claude/mh/daten', '/tmp/gta_weg', '/mnt/user-data/uploads/Downloads/idar-oberstein/texturen']
exec(src)
pickle.dump({'roads': roads, 'areas': areas, 'rails': rails, 'pois': pois, 'zebra': zebra, 'trees': trees_osm, 'geb': GEB}, open('/home/claude/gta/daten/roh.pkl', 'wb'))
print('roads', len(roads), 'areas', len(areas), 'rails', len(rails), 'geb', len(GEB), 'trees', len(trees_osm), 'zebra', len(zebra))
