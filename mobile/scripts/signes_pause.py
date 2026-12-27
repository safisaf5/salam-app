"""Signes de pause du mushaf (ۖ ۗ ۘ ۙ ۚ ۛ) et petit sîn de la sakta (ۜ), mot par mot, tirés du texte uthmani de Tanzil :
ils ne sont pas dans le Coran phonétique de l'app (assets/coran/hafs.coran), qui n'a que les mots.
Tanzil écrit la basmala au début du verset 1 de chaque sourate (sauf 1 et 9) ; l'app l'affiche à part : ses quatre mots
ne comptent pas dans la place des signes.
Sortie : src/donnees/waqf.json, « s:v » → { place du mot : signe(s) }. Relancer ensuite scripts/traduction_warsh.mjs.
  python3 scripts/signes_pause.py ../core/salam/donnees/quran-uthmani.txt"""
import json
import re
import sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
SIGNES = "\u06D6\u06D7\u06D8\u06D9\u06DA\u06DB\u06DC"
coran = json.loads((APP / "assets/coran/hafs.coran").read_text())
tanzil = {(int(m[1]), int(m[2])): m[3] for l in open(sys.argv[1], encoding="utf-8") if (m := re.match(r"(\d+)\|(\d+)\|(.*)", l.strip()))}
sortie = {}
for x in coran:
    mots, signes = [], {}
    for t in tanzil[(x["s"], x["v"])].split():
        fin = re.search(f"[{SIGNES}۞۩]+$", t)
        if not fin or fin[0] != t:
            mots.append(t)
        place = len(mots) - 1
        z = "".join(c for c in (fin[0] if fin else "") if c in SIGNES)
        if z and place >= 0:
            signes[place] = signes.get(place, "") + z
    if x["v"] == 1 and x["s"] not in (1, 9):
        mots, signes = mots[4:], {k - 4: v for k, v in signes.items()}
    assert len(mots) == len(x["t"]), (x["s"], x["v"], len(mots), len(x["t"]))
    signes = {str(k): v for k, v in sorted(signes.items()) if not x["t"][k].endswith(v)}
    if signes:
        sortie[f"{x['s']}:{x['v']}"] = signes
(APP / "src/donnees/waqf.json").write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")))
print(len(sortie), "versets,", sum(map(len, sortie.values())), "signes")
