"""Mise en page « Livre » en Hafs : les 604 pages du mushaf de Médine (édition 1421, polices QCF V2, un glyphe par mot).

Tout vient du Complexe du roi Fahd, aucune donnée de l'API quran.com (ses conditions interdisent de la livrer dans une app) :
  hafsData_v18.json   données Hafs du Complexe (copie : github.com/thetruetruth/quran-data-kfgqpc, hafs/data) :
                      texte et page de chaque verset ;
  dossier des polices QCF V2 (p1.ttf … p604.ttf) : les glyphes d'une page se suivent à partir de U+FC41, dans l'ordre
                      de lecture (mot, signe de quart de hizb, prosternation, numéro de verset), et leur largeur.
Les coupures de lignes ne sont pas prises dans les données (elles suivent une édition plus récente que les polices) : les
glyphes sont dessinés pour que chaque ligne remplisse exactement la largeur de la page. On cherche donc les coupures qui
donnent des lignes de même largeur (programmation dynamique), et on vérifie qu'elles le sont à quelques pour cent près.

Sortie : src/donnees/livre2.json, 604 pages de lignes :
  [[place, "glyphe"], …]   place = index du mot dans Mushaf.mots, -1 pour le numéro de verset
  [-s]                     cartouche du nom de la sourate s
  [0]                      basmala
  python3 scripts/construire_livre_hafs.py hafsData_v18.json DOSSIER_POLICES [sortie.json]
"""
import json
import struct
import sys
import unicodedata
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
coran = json.loads((APP / "assets/coran/hafs.coran").read_text())
data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
POLICES = Path(sys.argv[2])
SORTIE = Path(sys.argv[3]) if len(sys.argv) > 3 else APP / "src/donnees/livre2.json"
assert len(data) == len(coran) == 6236


def largeurs(n: int) -> dict[str, int]:
    """caractère → largeur, lu dans les tables cmap, hhea et hmtx de la police de la page n"""
    b = (POLICES / f"p{n}.ttf").read_bytes()
    t = {b[12 + 16 * i:16 + 16 * i]: struct.unpack(">II", b[20 + 16 * i:28 + 16 * i]) for i in range(struct.unpack(">H", b[4:6])[0])}
    nb = struct.unpack(">H", b[t[b"hhea"][0] + 34:t[b"hhea"][0] + 36])[0]
    h = t[b"hmtx"][0]
    av = lambda g: struct.unpack(">H", b[h + 4 * min(g, nb - 1):h + 4 * min(g, nb - 1) + 2])[0]
    c, out = t[b"cmap"][0], {}
    for i in range(struct.unpack(">H", b[c + 2:c + 4])[0]):
        o = c + struct.unpack(">I", b[c + 8 + 8 * i:c + 12 + 8 * i])[0]
        if struct.unpack(">H", b[o:o + 2])[0] != 4:
            continue
        k = struct.unpack(">H", b[o + 6:o + 8])[0] // 2
        u = lambda d, f="H": struct.unpack(f">{k}{f}", b[o + d:o + d + 2 * k])
        fin, deb, delta, dec = u(14), u(16 + 2 * k), u(16 + 4 * k, "h"), u(16 + 6 * k)
        for j in range(k):
            for x in range(deb[j], min(fin[j], 0xFFFE) + 1):
                g = x + delta[j] if not dec[j] else struct.unpack(">H", b[(q := o + 16 + 6 * k + 2 * j + dec[j] + 2 * (x - deb[j])):q + 2])[0] + delta[j]
                if g & 0xFFFF:
                    out[chr(x)] = av(g & 0xFFFF)
    return out


PAUSES = "\u06D6\u06D7\u06D8\u06D9\u06DA\u06DB\u06E9\u06E4"   # ۖ ۗ ۘ ۙ ۚ ۛ, ۩ et le trait au-dessus des mots de la prosternation
# là où l'édition 1421 (celle des polices) diffère du texte v18, mot par mot : signe de pause, ou mot écrit en deux
EDITION_1421 = {(3, 78): {22: "m"}, (19, 38): {4: "mp"}, (40, 77): {3: "mp", 4: "m"}, (15, 7): {0: "mm"}, (27, 20): {3: "mm"}, (36, 22): {0: "mm"}}


def signes(ref: tuple[int, int], texte: str) -> list[str]:
    """le verset découpé comme dans la police : « m » un mot, « q » ۞ (avant le mot), « p » un signe après le mot, qui a
    son propre glyphe (pause, prosternation, et le petit sîn de la sakta quand il finit le mot)"""
    out, k = [], 0
    for x in texte.replace("\u200f", "").rsplit("\xa0", 1)[0].replace("\xa0", " ").split():
        mot = any(unicodedata.category(c).startswith("L") for c in x)
        y = ("q" if "۞" in x else "") + ("m" if mot else "") + "p" * (sum(c in PAUSES for c in x) + x.rstrip(PAUSES).endswith("\u06DC"))
        out += EDITION_1421.get(ref, {}).get(k, y) if mot else y
        k += mot
    return out


place, pages, suivant = 0, {p: [] for p in range(1, 605)}, {p: 0xFC41 for p in range(1, 605)}
for d, x in zip(data, coran):
    s, p, nb, g, avant, k = d["sora"], int(d["page"]), len(x["t"]), [], "", 0
    assert (s, d["aya_no"]) == (x["s"], x["v"])

    def glyphe():
        c = suivant[p]
        suivant[p] += 1
        return chr(c)

    for signe in signes((s, x["v"]), d["aya_text"]):
        c = glyphe()
        if signe == "q":
            avant = c + " "
        elif signe == "p":
            g[-1][1] += c
        else:
            g.append([place + min(k, nb - 1), avant + c])
            avant, k = "", k + 1
    pages[p].append({"s": s, "v": x["v"], "g": g + [[-1, glyphe()]], "ecart": k - nb})
    place += nb


PLEINE = 39000   # largeur d'une ligne pleine, la même sur les 602 pages ordinaires (unités de la police)
# pages 1 et 2 : lignes centrées, plus courtes en haut et en bas (glyphes par ligne)
DEBUT = {1: [5, 5, 7, 6, 6, 4, 3], 2: [8, 7, 8, 9, 6, 3]}


def couper(larg: list[int], nb: int, courte: bool) -> tuple[float, list[int]]:
    """coupe les glyphes en nb lignes pleines ; courte : la dernière finit une sourate et peut être plus courte.
    Renvoie le coût et le nombre de glyphes de chaque ligne"""
    n, S, INF = len(larg), [0], float("inf")
    for w in larg:
        S.append(S[-1] + w)
    cout, pred = [[INF] * (n + 1) for _ in range(nb + 1)], [[0] * (n + 1) for _ in range(nb + 1)]
    cout[0][0] = 0
    for l in range(1, nb + 1):
        for j in range(l, n + 1):
            for i in range(j - 1, l - 2, -1):
                x = (S[j] - S[i] - PLEINE) / PLEINE
                if x > 0.3:
                    break
                c = cout[l - 1][i] + (max(0, x) if courte and l == nb else x) ** 2
                if c < cout[l][j]:
                    cout[l][j], pred[l][j] = c, i
    out, j = [], n
    for l in range(nb, 0, -1):
        out.append(j - pred[l][j])
        j = pred[l][j]
    return cout[nb][n], out[::-1]


entete = lambda s: [[-s]] if s in (1, 9) else [[-s], [0]]   # At-Tawba n'a pas de basmala, celle d'Al-Fatiha est un verset
sortie, pire, reste = [], (0.0, 0), []                      # reste : ce que la page d'avant a déjà montré de l'en-tête
for p in range(1, 605):
    W, page = largeurs(p), []
    blocs: list[list[dict]] = []                            # versets sans titre de sourate entre eux
    for v in pages[p]:
        if v["v"] == 1 or not blocs:
            blocs.append([])
        blocs[-1].append(v)
    for i, bl in enumerate(blocs):
        if bl[0]["v"] == 1:
            page += entete(bl[0]["s"])[len(reste) if i == 0 else 0:]
        gl = [g for v in bl for g in v["g"]]
        larg = [sum(W[x] for x in c if x != " ") for _, c in gl]
        if p in DEBUT:
            nombres = DEBUT[p]
        elif p == 604 and i == len(blocs) - 1:              # fin du Coran : le dernier verset est seul sur la dernière ligne
            m = len(bl[-1]["g"])
            nombres = couper(larg[:-m], round(sum(larg[:-m]) / PLEINE), True)[1] + [m]
        else:
            fin = i + 1 < len(blocs) or p == 604 or pages[p + 1][0]["v"] == 1
            t = sum(larg) / PLEINE
            _, nombres = min((couper(larg, nb, fin) for nb in {max(1, round(t)), max(1, int(t) + 1)}), key=lambda x: x[0])
            k = 0
            for q, m in enumerate(nombres):
                if not (fin and q == len(nombres) - 1):
                    pire = max(pire, (abs(sum(larg[k:k + m]) / PLEINE - 1), p))
                k += m
        k = 0
        for m in nombres:
            page.append(gl[k:k + m])
            k += m
        assert k == len(gl), (p, k, len(gl))
    # lignes vides en bas : elles annoncent la sourate de la page suivante
    reste = entete(pages[p + 1][0]["s"])[:15 - len(page)] if 2 < p < 604 and len(page) < 15 else []
    page += reste
    assert len(page) == (8 if p <= 2 else 15), (p, len(page))
    sortie.append(page)

SORTIE.write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")))
print(f"{len(sortie)} pages, {place} mots, versets au nombre de mots différent : {sum(1 for p in pages.values() for v in p if v['ecart'])}")
print(f"ligne pleine la plus éloignée de la largeur de la page : {100 * pire[0]:.1f} % (page {pire[1]})")
