"""Mise en page « Livre » en Warsh : les 604 pages du mushaf Warsh du Complexe du roi Fahd, 15 lignes chacune.

Entrée : warshData_v10.json, données Warsh du Complexe du roi Fahd (version 10, 2021 ; copie sur GitHub :
thetruetruth/quran-data-kfgqpc, warsh/data). Pour chaque verset : page (« a-b » quand il passe d'une page à l'autre,
la coupure est alors un double espace dans aya_text), ligne de début et ligne de fin.
Les données ne disent pas où se coupent les lignes à l'intérieur d'un verset : on répartit ses mots sur ses lignes
pour que les lignes pleines aient à peu près la même longueur (programmation dynamique, longueur = lettres sans
voyelles). L'app justifie ensuite chaque ligne.

Sortie : src/donnees/livre_warsh.json, même format que livre.json :
  [a, b]  mots a … b-1 du Coran Warsh entier (ordre de assets/coran/warsh.coran)
  [-s]    cartouche du nom de la sourate s
  [0]     basmala
  python3 scripts/construire_livre_warsh.py warshData_v10.json
"""
import json
import sys
import unicodedata
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
coran = json.loads((APP / "assets/coran/warsh.coran").read_text())
data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
assert len(data) == len(coran) == 6214

debut, n = {}, 0
for x in coran:
    debut[(x["s"], x["v"])] = n
    n += len(x["t"])


def lettres(m):
    return sum(1 for c in m if not unicodedata.category(c).startswith("M"))


def mots_complexe(t):
    """mots du texte du Complexe, sans le numéro du verset ni les signes de hizb (۞) ; True avant une coupure de page"""
    t = t.replace("‏", "")
    t = t.rsplit("\xa0", 1)[0]
    out = []
    for morceau in t.replace("\xa0", " ").split(" "):
        if morceau == "":
            if out:
                out[-1] = (out[-1][0], True)
            continue
        if all(not unicodedata.category(c).startswith("L") for c in morceau):
            continue
        out.append((morceau, False))
    return out


# segments : (page, ligne de début, ligne de fin, première place, fin, sourate, verset)
segments = []
for x, v in zip(data, coran):
    assert (x["sura_no"], x["aya_no"]) == (v["s"], v["v"])
    ws = mots_complexe(x["aya_text"])
    a = debut[(v["s"], v["v"])]
    pages = [int(p) for p in str(x["page"]).split("-")]
    # 37:17 et 41:50 : un mot de l'app fait deux mots chez le Complexe, ou l'inverse ; seule compte la coupure de page
    assert len(ws) == len(v["t"]) or len(pages) == 1, (v["s"], v["v"])
    if len(pages) == 1:
        segments.append((pages[0], x["line_start"], x["line_end"], a, a + len(v["t"]), v["s"], v["v"]))
    else:
        k = next(i for i, (_, coupe) in enumerate(ws) if coupe) + 1
        segments.append((pages[0], x["line_start"], 15, a, a + k, v["s"], v["v"]))
        segments.append((pages[1], 1, x["line_end"], a + k, a + len(ws), v["s"], v["v"]))

largeur = {}
for x in coran:
    for k, m in enumerate(x["t"]):
        largeur[debut[(x["s"], x["v"])] + k] = lettres(m) + 1
DEBUTS_SOURATES = {debut[(x["s"], 1)] for x in coran if x["v"] == 1} | {n}
fin_verset = {debut[(x["s"], x["v"])] + len(x["t"]) - 1 for x in coran}

nb_pages = max(s[0] for s in segments)
assert nb_pages == 604
sortie = []
for p in range(1, 605):
    segs = [s for s in segments if s[0] == p]
    lignes = {}
    # cartouches et basmalas : les lignes juste avant le verset 1 (sur la page, ou en bas de la précédente)
    for s in segs:
        if s[6] == 1 and s[3] == debut[(s[5], 1)]:
            avant = [-s[5]] if s[5] == 9 else [-s[5], 0]
            for i, x in enumerate(reversed(avant)):
                ligne = s[1] - 1 - i
                if ligne >= 1:
                    lignes[ligne] = [x]
                else:
                    sortie[p - 2][15 + ligne - 1] = [x]
    # mots : chaque mot va sur une ligne entre la ligne de début et la ligne de fin de son verset
    mots = []  # (place, ligne min, ligne max, premier du segment, dernier du segment)
    for s in segs:
        for g in range(s[3], s[4]):
            mots.append((g, s[1], s[2], g == s[3], g == s[4] - 1))
    lignes_mots = sorted({l for _, a, b, _, _ in mots for l in range(a, b + 1)})
    # lignes courtes : la dernière ligne d'une sourate (avant une cartouche) et la fin du Coran
    courtes = {s[2] for s in segs if s[4] in DEBUTS_SOURATES}
    total = sum(largeur[g] + (2 if g in fin_verset else 0) for g, *_ in mots)
    W = total / max(1, len(lignes_mots))
    # programmation dynamique : best[i][l] = coût minimal quand le mot i est le premier de la ligne l
    INF = float("inf")
    N = len(mots)
    w = [largeur[g] + (2 if g in fin_verset else 0) for g, *_ in mots]
    pref = [0]
    for x in w:
        pref.append(pref[-1] + x)

    def cout(l, i, j):  # mots i..j-1 sur la ligne l
        L = pref[j] - pref[i]
        return max(0, L - W) ** 2 if l in courtes else (L - W) ** 2

    # une ligne ne peut finir qu'entre deux mots, et les mots i..j-1 doivent pouvoir aller sur la ligne l
    def possible(l, i, j):
        return all(mots[k][1] <= l <= mots[k][2] for k in (i, j - 1))

    # les lignes de mots se suivent dans l'ordre ; chaque ligne prend au moins un mot
    best = {(0, 0): (0, None)}
    for li, l in enumerate(lignes_mots):
        nouveau = {}
        for (i, lj), (c, _) in list(best.items()):
            if lj != li:
                continue
            for j in range(i + 1, N + 1):
                if not possible(l, i, j):
                    if mots[j - 1][1] > l:
                        break
                    continue
                cc = c + cout(l, i, j)
                cle = (j, li + 1)
                if cc < nouveau.get(cle, (INF,))[0]:
                    nouveau[cle] = (cc, (i, li))
        best.update(nouveau)
    fin = best.get((N, len(lignes_mots)))
    assert fin, f"page {p} sans découpage"
    # remonter le chemin
    coupes = []
    cle = (N, len(lignes_mots))
    while cle != (0, 0):
        prec = best[cle][1]
        coupes.append((prec[0], cle[0], lignes_mots[prec[1]]))
        cle = prec
    for i, j, l in coupes:
        lignes[l] = [mots[i][0], mots[j - 1][0] + 1]
    page = [lignes[l] for l in sorted(lignes)]
    sortie.append(page)

# contrôle : tous les mots, dans l'ordre, une seule fois
suite = [g for pg in sortie for l in pg if len(l) == 2 for g in range(l[0], l[1])]
assert suite == list(range(n)), "mots manquants ou en double"
print(sum(len(pg) for pg in sortie), "lignes ;", sum(1 for pg in sortie if len(pg) != 15), "pages de moins de 15 lignes")
(APP / "src/donnees/livre_warsh.json").write_text(json.dumps(sortie, separators=(",", ":")))

# découpage pour Mushaf (src/moteur/mushaf.ts) : verset où commence chaque page, début de chaque juz. Pas de quarts :
# les données du Complexe ne marquent que les huitièmes (۞) ; les repères de hizb restent ceux de Hafs.
place_verset = sorted((debut[(x["s"], x["v"])], x["s"], x["v"]) for x in coran)
import bisect
def verset_de(g):
    i = bisect.bisect_right([p for p, _, _ in place_verset], g) - 1
    return [place_verset[i][1], place_verset[i][2]]
pages = [verset_de(next(l[0] for l in pg if len(l) == 2)) for pg in sortie]
juz = [[x["sura_no"], x["aya_no"]] for i, x in enumerate(data) if i == 0 or data[i - 1]["jozz"] != x["jozz"]]
(APP / "src/donnees/mushaf_warsh.json").write_text(json.dumps({"page": pages + [[115, 1]], "juz": juz, "quart": []}, separators=(",", ":")))
