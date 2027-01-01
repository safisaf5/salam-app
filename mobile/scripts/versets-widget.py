"""Versets du jour des widgets iPhone (targets/widget/versets.json), choisis à la main : chacun se comprend seul, et son
texte arabe tient sur une ligne sans être réduit. Texte Hafs de l'app, traduction de src/donnees/traduction.json.
  python3 scripts/versets-widget.py AmiriQuran.ttf      (l'adresse de la police est dans src/lib/polices.ts)
À relancer si l'un des trois change. Il faut un Mac : les largeurs sont mesurées par CoreText, comme dans le widget."""
import json
import re
import sys
from pathlib import Path

from largeurs_livre import coretext

APP = Path(__file__).resolve().parent.parent
# petit format et écran verrouillé : 5,75 cadratins au plus, soit 20 points de haut sur le plus petit iPhone
PETITS = """1:3 1:4 23:1 36:2 37:109 50:1 55:2 55:3 55:4 55:26 70:5 74:3 74:4 74:7 74:54 74:55 75:19 78:8 85:14 85:15 85:16
87:8 87:10 87:14 88:25 89:2 89:3 90:10 91:1 91:2 91:3 91:4 91:5 92:1 92:2 92:4 92:12 93:2 94:6 95:1 96:3 102:1 108:2 112:2 112:3"""
# format moyen : 11 cadratins au plus, soit 26 points
MOYENS = """1:1 1:2 1:5 3:158 10:1 15:45 15:49 15:86 20:2 21:106 21:107 26:2 26:217 26:220 33:3 36:58 37:80 37:159 38:1 38:87
40:2 44:58 50:31 51:7 51:20 51:22 51:55 52:49 53:18 53:25 53:62 54:49 55:5 55:13 55:17 55:22 55:60 56:74 56:80 64:18 68:1
68:4 68:34 69:48 73:8 74:38 75:12 76:23 76:25 79:26 79:29 80:24 82:8 85:13 86:4 86:5 86:8 86:11 87:1 87:9 90:4 91:9 93:3 93:4
93:5 93:6 93:7 93:8 93:9 93:10 94:1 94:5 94:7 95:4 95:8 96:1 96:8 97:1 97:3 97:5 99:7 103:2 108:1"""
LARGEUR_PETIT, LARGEUR_MOYEN = 5.75, 11.0
LETTRES_PETIT, LETTRES_MOYEN = 60, 90      # traduction : trois lignes, puis deux


def amiri(m):
    """versAmiri de src/moteur/ecriture.ts : sans ces remplacements, Amiri dessine un petit mîm de trop sur les tanwin"""
    for a, b in (("\u064B\u06ED", "\u08F0"), ("\u064C\u06ED", "\u08F1"), ("\u064D\u06E2", "\u08F2"),
                 ("\u064B\u06E2", "\u064E\u06E2"), ("\u064C\u06E2", "\u064F\u06E2"), ("\u064D\u06ED", "\u0650\u06ED")):
        m = m.replace(a, b)
    return m


def francais(t):
    """la traduction telle quelle, avec les espaces et l'accent de la typographie française, sans virgule finale"""
    t = re.sub(r"^A (?=côté|Nous|Allah)", "À ", t.strip().rstrip(",;:"))
    t = re.sub(r"\s*([!?;])", "\u202F\\1", t)
    t = re.sub(r"\s*:", "\u00A0:", t)
    return re.sub(r"«\s*", "«\u00A0", re.sub(r"\s*»", "\u00A0»", t)).replace("'", "’")


if __name__ == "__main__":
    coran = {(x["s"], x["v"]): " ".join(x["t"]) for x in json.loads((APP / "assets/coran/hafs.coran").read_text())}
    fr = json.loads((APP / "src/donnees/traduction.json").read_text())["fr"]
    noms = [s["nom"] for s in json.loads((APP / "src/donnees/sourates.json").read_text())]
    petits, moyens = ({tuple(map(int, r.split(":"))) for r in l.split()} for l in (PETITS, MOYENS))
    assert not petits & moyens, petits & moyens
    out = []
    for s, v in sorted(petits | moyens):
        out.append({"s": s, "v": v, "a": amiri(coran[s, v]), "f": francais(fr[s - 1][v - 1]), "n": noms[s - 1], "p": (s, v) in petits})
    for x, l in zip(out, coretext(sys.argv[1], [x["a"] for x in out]), strict=True):
        x["l"] = l / 100                    # largeur en cadratins : le widget en tire la taille, sans jamais réduire le texte
        lim, lettres = (LARGEUR_PETIT, LETTRES_PETIT) if x["p"] else (LARGEUR_MOYEN, LETTRES_MOYEN)
        assert 1 < x["l"] <= lim and len(x["f"]) <= lettres, x
    (APP / "targets/widget/versets.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(len(out), "versets, dont", len(petits), "courts")
