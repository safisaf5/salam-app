"""Versets numérotés à la façon de Hafs (6 236) récités en Warsh : quels mots du mushaf Warsh ils contiennent.

Certains récitants Warsh d'everyayah (Ibrahim al-Dosari, Yassin al-Jazairi) découpent leurs fichiers selon la
numérotation de Hafs. Dans 50 sourates elle diffère de celle du mushaf Warsh (6 214 versets) : on aligne alors les mots
des deux mushafs sur leur squelette de lettres et on reporte les bornes du verset Hafs sur le texte Warsh.
"""
from __future__ import annotations

import re
import unicodedata
from difflib import SequenceMatcher
from functools import lru_cache

_PAS_LETTRE = re.compile(r"[^ء-ي]")
_UNIF = str.maketrans("أإآٱىةؤئ", "اااايهوي")


def _squelette(m: str) -> str:
    m = unicodedata.normalize("NFC", m)
    return _PAS_LETTRE.sub("", m.translate(_UNIF)).replace("ا", "")


@lru_cache(maxsize=128)
def _sourate(s: int):
    from salam import texte_warsh
    from salam_service.moteur import mots_du_verset
    h, hv, w = [], [], []
    v = 1
    while True:
        try:
            m = mots_du_verset(s, v)
        except Exception:  # noqa: BLE001
            break
        if not m:
            break
        h += m; hv += [v] * len(m); v += 1
    v = 1
    while True:
        try:
            m = texte_warsh.verset(s, v)
        except Exception:  # noqa: BLE001
            break
        if not m:
            break
        w += m; v += 1
    # le Warsh de texte_warsh est en orthographe KFGQPC : on compare après conversion en écriture standard
    from salam.texte_warsh import pour_phonetiseur
    hs = [_squelette(x) for x in h]
    ws = [_squelette(pour_phonetiseur(x)) for x in w]
    corresp: dict[int, int] = {}
    pa, pb = 0, 0
    for a, b, n in SequenceMatcher(None, hs, ws, autojunk=False).get_matching_blocks():
        if a - pa == b - pb:  # trou de même longueur des deux côtés : mots écrits autrement, un pour un
            for k in range(a - pa):
                corresp[pa + k] = pb + k
        for k in range(n):
            corresp[a + k] = b + k
        pa, pb = a + n, b + n
    return h, hv, w, corresp


def mots_warsh_pour_hafs(s: int, v: int) -> list[str] | None:
    """Mots Warsh (orthographe KFGQPC) du verset Hafs s:v ; None si les bornes ne se retrouvent pas avec certitude."""
    h, hv, w, corresp = _sourate(s)
    idx = [i for i, x in enumerate(hv) if x == v]
    if not idx or idx[0] not in corresp or idx[-1] not in corresp:
        return None
    a, b = corresp[idx[0]], corresp[idx[-1]]
    if b < a or (b - a + 1) - len(idx) not in (-1, 0, 1):
        return None
    return w[a:b + 1]
