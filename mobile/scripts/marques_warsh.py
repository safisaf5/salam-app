"""Signes en marge du mushaf Warsh du Complexe du roi Fahd : ۞ (un huitième de hizb), ۩ (prosternation), débuts de juz et de hizb.
    python3 scripts/marques_warsh.py warshData_v10.json
Sortie : src/donnees/marques_warsh.json, dans la numérotation Warsh : {rub: [[s, v, mot]], sajda: [[s, v]], juz: [[s, v]], quart: [[s, v]]}.
Le début d'un quart de hizb n'est pas marqué à part : c'est celui de Hafs, ramené au ۞ le plus proche."""
import json, sys
from pathlib import Path
APP = Path(__file__).resolve().parents[1]
D = json.loads(Path(sys.argv[1]).read_text())
coran = {(x["s"], x["v"]): x["t"] for x in json.loads((APP / "assets/coran/warsh.coran").read_text())}
vers = json.loads((APP / "src/donnees/versets_warsh_hafs.json").read_text())
quart = json.loads((APP / "src/donnees/mushaf.json").read_text())["quart"]
rub, sajda, juz = [], [], {}
for x in D:
    s, v, t = x["sura_no"], x["aya_no"], x["aya_text"]
    juz.setdefault(x["jozz"], [s, v])
    if "۞" in t:
        k = len(t[:t.index("۞")].split())
        assert k < len(coran[s, v]), (s, v)
        rub.append([s, v, k])
    if "۩" in t:
        sajda.append([s, v])
marques = {(s, v) for s, v, _ in rub}
premier = {}
for (s, v) in coran:
    for _, h in vers.get(f"{s}:{v}", [[0, v]]):
        premier.setdefault((s, h), v)
def proche(s, h, loin):
    """le ۞ le plus proche du verset Warsh où tombe ce verset Hafs (ou le début de la sourate)"""
    v = premier.get((s, h), 1)      # la basmala n'est pas un verset de la Fatiha en Warsh
    if h == 1 or (s, v) in marques:
        return [s, v]
    d, w = min((abs(w - v), w) for (q, w) in marques if q == s)
    return [s, w] if d <= loin else [s, v]


hizb = [proche(*quart[i], 4) for i in range(0, 240, 4)]
pos = sorted(marques)
quarts = []
for i, a in enumerate(hizb):
    b = hizb[i + 1] if i < 59 else [115, 1]
    m = [list(x) for x in pos if tuple(a) <= x < tuple(b)]
    # huit ۞ dans le hizb : un quart en fait deux. Sinon des débuts de sourate en tiennent lieu sans être marqués
    quarts += m[::2] if len(m) == 8 else [a] + [proche(*quart[4 * i + k], 3) for k in (1, 2, 3)]
assert len(quarts) == 240 and quarts == sorted(quarts) and len({tuple(x) for x in quarts}) == 240
# contrôle : huit ۞ par hizb, en comptant les débuts de sourate qui en tiennent lieu sans être marqués
for a, b in zip(hizb, hizb[1:]):
    n = sum(tuple(a) <= m < tuple(b) for m in pos)
    if not 8 - (b[0] - a[0]) - 1 <= n <= 8:
        print("à vérifier :", a, b, n, "۞")
juz = [juz[n] for n in range(1, 31)]
print(len(rub), "۞,", len(sajda), "۩ ; juz différents du hizb :", [n + 1 for n in range(30) if juz[n] != hizb[2 * n]])
(APP / "src/donnees/marques_warsh.json").write_text(json.dumps({"rub": rub, "sajda": sajda, "juz": juz, "quart": quarts}, separators=(",", ":")))
