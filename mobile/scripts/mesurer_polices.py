"""De combien l'encre d'un mot du Coran dépasse sa largeur, dans chaque police de l'app (constantes de src/composants/bords.ts).
  pip install uharfbuzz fonttools
  python scripts/mesurer_polices.py KFGQPCHafs.woff UthmanicWarsh.woff DOSSIER_QCF_V2 (p1.ttf … p604.ttf)"""
import json
import re
import sys
import tempfile
from pathlib import Path

import uharfbuzz as hb
from fontTools.ttLib import TTFont

APP = Path(__file__).resolve().parents[1]


def police(f):
    t = TTFont(f)
    t.flavor = None
    p = Path(tempfile.mkdtemp()) / "p.ttf"
    t.save(p)
    face = hb.Face(hb.Blob.from_file_path(str(p)))
    return hb.Font(face), face.upem


def depasse(ft, upem, texte):
    """ce que l'encre dépasse à gauche du mot, en cadratins"""
    b = hb.Buffer()
    b.add_str(texte)
    b.direction, b.script = "rtl", "Arab"
    hb.shape(ft, b)
    x, gauche = 0, 0
    for i, p in zip(b.glyph_infos, b.glyph_positions):
        e = ft.get_glyph_extents(i.codepoint)
        if e and e.width:
            gauche = min(gauche, x + p.x_offset + e.x_bearing)
        x += p.x_advance
    return -gauche / upem


def vers_qpc(m):      # versQPC de src/composants/Livre.tsx
    m = m.replace("\u0652", "\u06E1").replace("\u06DF", "\u0652")
    m = re.sub("\u0640(?=[\u064B-\u0652\u06E1]*\u0670)", "", m)
    m = re.sub("\u0640(?:\u064E\u0654|\u0654\u064E)\u0627", "\u0623\u0653", m)
    return m.replace("\u064B\u06ED", "\u08F0").replace("\u064C\u06ED", "\u08F1").replace("\u064D\u06ED", "\u08F2")


def bilan(nom, xs):
    xs = sorted(xs, reverse=True)
    print(f"{nom} : {len(xs)} mots, {sum(x > 0.03 for x, _ in xs)} dépassent, au plus {xs[0][0]:.2f} ({xs[0][1]})")


lire = lambda f: json.loads((APP / f).read_text())
for nom, f, coran, pauses, ecrire in (("Hafs", sys.argv[1], "hafs", "waqf", vers_qpc), ("Warsh", sys.argv[2], "warsh", "waqf_warsh", str)):
    ft, upem = police(f)
    W = lire(f"src/donnees/{pauses}.json")
    mots = {ecrire(t) + W.get(f"{x['s']}:{x['v']}", {}).get(str(k), "") for x in lire(f"assets/coran/{coran}.coran") for k, t in enumerate(x["t"])}
    bilan(nom, [(depasse(ft, upem, m), m) for m in mots])
xs = []
for p, page in enumerate(lire("src/donnees/livre2.json"), 1):
    ft, upem = police(Path(sys.argv[3]) / f"p{p}.ttf")
    xs += [(depasse(ft, upem, c.replace(" ", "")), f"page {p}") for l in page if isinstance(l[0], list) for _, c in l]
bilan("Mushaf (QCF V2)", xs)
