# Versets du jour du widget iPhone (targets/widget/versets.json) : phrases complètes et courtes,
# texte Hafs de l'app, traduction de src/donnees/traduction.json. Relancer si l'une des deux change.
import json, pathlib
racine = pathlib.Path(__file__).resolve().parent.parent
co = json.loads((racine / 'assets/coran/hafs.coran').read_text())
fr = json.loads((racine / 'src/donnees/traduction.json').read_text())['fr']
so = json.loads((racine / 'src/donnees/sourates.json').read_text())
DEBUTS = ('Et ', 'Puis', 'Ou ', 'Mais', 'Ce ', 'Ceux', 'Quand', 'Lorsque', 'Alors', 'Ils ', 'Il dit', 'Ils dirent', 'Ensuite', 'Voilà', 'Cela')
out = []
for x in co:
    s, v = x['s'], x['v']
    if v == 0: continue
    ar = ' '.join(x['t']); f = fr[s - 1][v - 1].strip()
    if (35 <= len(f) <= 115 and len(ar) <= 95 and len(x['t']) >= 3 and f[0].isupper() and f[-1] in '.!'
            and not f.startswith(DEBUTS) and '«' not in f and '»' not in f):
        out.append({'s': s, 'v': v, 'a': ar, 'f': f, 'n': so[s - 1]['nom']})
(racine / 'targets/widget/versets.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(out), 'versets')
