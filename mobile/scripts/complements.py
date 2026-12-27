"""Réunit les notes courtes par verset, tirées de dix livres, en un fichier pour l'app : src/donnees/complements.json.

    python3 -I scripts/complements.py <dossier des notes>

Chaque note des fichiers livre-NN.json a été contrôlée : elle cite mot pour mot le passage du livre qui la prouve. Une ligne du
résultat : [sourate, premier verset, dernier verset, genre, titre, texte, source], numérotation Hafs, dans l'ordre du Coran.
"""
import json
import re
import sys
from pathlib import Path

NOTES = Path(sys.argv[1])
# relecture du 27.12.2026 : doublons d'un livre à l'autre (on garde la note la plus claire), et notes trop fragiles ou hors sujet
RETIREES = {(2, 275, 2), (2, 280, 2), (3, 49, 7), (4, 24, 8), (5, 32, 2), (7, 20, 5), (10, 92, 3), (17, 15, 10), (18, 25, 4), (18, 86, 1), (18, 86, 3),
            (19, 7, 1), (19, 25, 7), (19, 28, 3), (19, 28, 6), (30, 21, 10), (36, 20, 4), (38, 24, 9), (48, 18, 8), (57, 27, 7), (58, 1, 10),
            (59, 7, 2), (89, 6, 3), (97, 5, 4), (112, 1, 2, 'contexte'), (2, 282, 9, 'regle'), (29, 46, 7), (65, 1, 5)}


def propre(t):
    t = t.replace("'", "’")
    t = re.sub(r"\b(le|Le|du|au|Du|Au) Prophète(?! ﷺ)", r"\1 Prophète ﷺ", t)
    t = re.sub(r"« ?", "«\u00a0", t)
    t = re.sub(r" ?»", "\u00a0»", t)
    return re.sub(r" ([:;?])", "\u00a0\\1", t).strip()


out, vues = [], set()
for f in sorted(NOTES.glob("livre-*.json")):
    n = int(f.stem[-2:])
    for x in json.loads(f.read_text(encoding="utf-8")):
        cle = [c for c in ((x["s"], x["v"], n), (x["s"], x["v"], n, x["genre"])) if c in RETIREES]
        if cle:
            vues.update(cle)
            continue
        out.append([x["s"], x["v"], x["a"], x["genre"], propre(x["titre"]), propre(x["texte"]), propre(x["source"])])
if RETIREES - vues:
    raise SystemExit(f"à retirer mais introuvables : {sorted(RETIREES - vues, key=str)}")
out.sort(key=lambda x: (x[0], x[1], x[2]))
sortie = Path(__file__).resolve().parent.parent / "src/donnees/complements.json"
sortie.write_text("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in out) + "\n]\n", encoding="utf-8")
print(f"{len(out)} notes, {len({(s, v) for s, a, z, *_ in out for v in range(a, z + 1)})} versets, {len({x[0] for x in out})} sourates, {sortie.stat().st_size / 1000:.0f} Ko")
