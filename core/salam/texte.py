"""Texte uthmani du Mushaf avec les signes de waqf (Tanzil, https://tanzil.net, copie non modifiée).

Le découpage en mots correspond à celui de Tilawa (même source Tanzil) une fois les signes retirés.
"""
from functools import lru_cache
from pathlib import Path

from .arabe import sans_signes

FICHIER = Path(__file__).parent / "donnees" / "quran-uthmani.txt"
BASMALA = 4  # mots


@lru_cache(maxsize=1)
def _versets() -> dict[tuple[int, int], str]:
    out = {}
    for ligne in FICHIER.read_text(encoding="utf-8").splitlines():
        p = ligne.split("|")
        if len(p) != 3 or not p[0].isdigit():
            continue
        s, a, t = int(p[0]), int(p[1]), p[2]
        mots = t.split()
        if a == 1 and s not in (1, 9) and len(mots) > BASMALA and sans_signes(mots[0]) == "بسم" and sans_signes(mots[1]) == "الله":
            t = " ".join(t.split()[BASMALA:])  # la basmala précède la sourate, elle ne fait pas partie du verset 1
        out[(s, a)] = t
    return out


def verset(sourate: int, numero: int) -> str:
    return _versets()[(sourate, numero)]


def passage(sourate: int, de: int, a: int) -> list[str]:
    return [verset(sourate, n) for n in range(de, a + 1)]


def nombre_versets(sourate: int) -> int:
    return max(a for s, a in _versets() if s == sourate)
