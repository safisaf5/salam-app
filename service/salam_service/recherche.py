"""Trouver tout seul où l'on récite, dans tout le Coran.

Chaque mot du Coran est écrit une fois pour toutes dans l'écriture phonétique du modèle (cache sur le disque). Pour un
souffle entendu, on vote avec des tranches de 4 sons pour trouver les débuts de passage plausibles, puis on mesure
chacun de près (distance d'édition, comme direct._situer).

Beaucoup de passages se ressemblent (débuts de versets communs, versets répétés comme dans ar-Rahman) : on garde
donc plusieurs hypothèses d'un souffle à l'autre. Une hypothèse qui se poursuit là où elle s'était arrêtée gagne ;
on ne tranche que quand l'une d'elles est nettement devant, ou que les autres disent exactement le même texte.
"""
from __future__ import annotations

import bisect
import json
import re
from collections import Counter
from functools import lru_cache

import Levenshtein

from . import moteur

GRAMME, TROP_FREQUENT, CANDIDATS = 4, 4000, 40
SUR_MAX, MARGE, SAUT = 0.38, 0.08, 0.06   # écart moyen accepté, avance nette sur la 2e, prix d'un saut ailleurs
_REPETE = re.compile(r"(.)\1+")


def _resserrer(ph: str) -> str:
    """Sons répétés ramenés à un seul : la longueur des madd et des ghunna ne doit pas peser sur la recherche."""
    return _REPETE.sub(r"\1", ph)


@lru_cache(maxsize=2)
def corpus(riwaya: str):
    """[(sourate, verset, mot, phonèmes resserrés)], texte concaténé, début de chaque mot dans le texte, index."""
    from . import direct
    fichier = moteur.RACINE / "outputs" / "cache" / f"corpus_{riwaya}.json"
    if fichier.exists():
        mots = [tuple(x) for x in json.loads(fichier.read_text())]
    else:
        mots = []
        for s in range(1, 115):
            for v, i, m in direct._sourate(s, riwaya):
                mots.append((s, v, i, _resserrer(direct._phonemes(m, riwaya))))
        fichier.parent.mkdir(parents=True, exist_ok=True)
        fichier.write_text(json.dumps(mots, ensure_ascii=False))
    debuts, texte = [], []
    n = 0
    for _, _, _, ph in mots:
        debuts.append(n)
        texte.append(ph)
        n += len(ph)
    texte = "".join(texte)
    index: dict[str, list[int]] = {}
    for p in range(len(texte) - GRAMME + 1):
        index.setdefault(texte[p:p + GRAMME], []).append(p)
    return mots, texte, debuts, index


def _mesurer(riwaya: str, a: int, q: str) -> tuple[float, int]:
    """Meilleure fin b (exclue) d'un passage qui commence au mot a, et son écart moyen avec q (même sourate)."""
    mots, _, _, _ = corpus(riwaya)
    meilleur, cumul, s = (9.0, a + 1), "", mots[a][0]
    for b in range(a + 1, min(len(mots), a + 60) + 1):
        if mots[b - 1][0] != s:
            break
        cumul += mots[b - 1][3]
        if len(cumul) > 1.5 * len(q) + 6:
            break
        d = Levenshtein.distance(cumul, q) / max(len(q), 1)
        if d < meilleur[0]:
            meilleur = (d, b)
    return meilleur


def chercher(entendu: str, riwaya: str, n: int = 8) -> list[tuple[float, int, int]]:
    """Passages de tout le Coran les plus proches de ce qui a été entendu : [(écart, a, b)]."""
    mots, texte, debuts, index = corpus(riwaya)
    q = _resserrer(entendu)
    if len(q) < GRAMME + 2:
        return []
    votes: Counter = Counter()
    for j in range(len(q) - GRAMME + 1):
        pos = index.get(q[j:j + GRAMME])
        if not pos or len(pos) > TROP_FREQUENT:
            continue
        vus = set()
        for p in pos:
            k = bisect.bisect_right(debuts, max(0, p - j)) - 1   # mot où commencerait le passage
            if k not in vus:
                vus.add(k)
                votes[k] += 1
    essais = set()
    for k, _ in votes.most_common(CANDIDATS):
        essais.update((k - 1, k, k + 1))
    res = []
    for a in essais:
        if 0 <= a < len(mots):
            d, b = _mesurer(riwaya, a, q)
            res.append((d, a, b))
    res.sort()
    out: list[tuple[float, int, int]] = []
    for r in res:  # un seul candidat par endroit
        if all(abs(r[1] - o[1]) > 2 for o in out):
            out.append(r)
        if len(out) >= n:
            break
    return out


def poursuivre(entendu: str, riwaya: str, hypotheses: list[dict]) -> list[dict]:
    """Met à jour les hypothèses {a, b, cout, n, debut} avec un nouveau souffle ; renvoie les meilleures d'abord.

    a, b : passage de ce souffle (mots, b exclu) ; debut : premier mot de toute l'hypothèse ; cout/n : somme des
    distances et des longueurs, pour un écart moyen sur tous les souffles."""
    mots, _, _, _ = corpus(riwaya)
    q = _resserrer(entendu)
    lq = max(len(q), 1)
    nouvelles = []
    for h in hypotheses:  # la suite là où l'on s'était arrêté (avec reprise de quelques mots ou petit saut)
        meilleur = None
        for a in range(max(0, h["b"] - 6), min(len(mots), h["b"] + 4)):
            d, b = _mesurer(riwaya, a, q)
            d += 0.02 * abs(a - h["b"])
            if meilleur is None or d < meilleur[0]:
                meilleur = (d, a, b)
        if meilleur:
            d, a, b = meilleur
            nouvelles.append({"a": a, "b": b, "cout": h["cout"] + d * lq, "n": h["n"] + lq, "debut": h["debut"],
                              "souffles": h.get("souffles", 1) + 1})
    prix = SAUT if hypotheses else 0.0
    for d, a, b in chercher(entendu, riwaya):  # ou bien ailleurs
        nouvelles.append({"a": a, "b": b, "cout": (d + prix) * lq, "n": lq, "debut": a, "souffles": 1})
    for h in nouvelles:
        h["ecart"] = h["cout"] / max(h["n"], 1)
    nouvelles.sort(key=lambda h: h["ecart"])
    out = []
    for h in nouvelles:
        if all(abs(h["a"] - o["a"]) > 2 for o in out):
            out.append(h)
        if len(out) >= 6:
            break
    return out


def tranche(riwaya: str, hypotheses: list[dict]) -> bool:
    """Assez sûr pour suivre la meilleure hypothèse ?"""
    if not hypotheses or hypotheses[0]["ecart"] > SUR_MAX:
        return False
    mots, _, _, _ = corpus(riwaya)
    h0 = hypotheses[0]
    for h in hypotheses[1:]:
        if h["ecart"] - h0["ecart"] >= MARGE or h["cout"] - h0["cout"] >= 5:   # nettement derrière (5 sons d'écart)
            break
        if mots[h["a"]][0] == mots[h0["a"]][0] and abs(h["a"] - h0["a"]) <= 10:
            continue        # même endroit, à quelques mots près : pas une autre lecture possible
        if h0.get("souffles", 1) >= 2 and h.get("souffles", 1) == 1 and h["ecart"] - h0["ecart"] >= 0.02:
            continue        # on récite d'habitude à la suite : un saut ailleurs doit être nettement meilleur
        return False        # une autre, presque aussi bonne (texte identique ou presque) : on attend la suite
    return True


def lieu(riwaya: str, k: int) -> dict:
    s, v, i, _ = corpus(riwaya)[0][k]
    return {"sourate": s, "verset": v, "mot": i}
