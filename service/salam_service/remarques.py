"""Remarques lisibles : les fautes de lettre, de son omis ou ajouté arrivent du modèle en écriture phonétique
(quran_transcript : ڇ = qalqala, ں = noun caché, ۥ = allongement en ou…). « ڇ prononcé au lieu de ُ » ne dit rien
à un récitant ; on le réécrit ici en phrase, en français et en anglais (l'arabe garde le texte d'origine).
"""
from __future__ import annotations

from itertools import groupby

VOYELLE = {"َ": ("a (fatha)", "a (fatha)"), "ُ": ("ou (damma)", "u (damma)"), "ِ": ("i (kasra)", "i (kasra)"),
           "۪": ("é penché (imala)", "leaning e (imala)"), "ؙ": ("ou furtif (ikhtilas)", "brief u (ikhtilas)")}
MADD = {"ا": ("a", "a"), "ۦ": ("i", "i"), "ۥ": ("ou", "u"), "ـ": ("é (imala)", "e (imala)")}
SPECIAL = {"ڇ": ("le rebond de la qalqala", "the qalqalah bounce"),
           "ں": ("le noun caché (ikhfaʾ)", "the hidden nun (ikhfaʾ)"),
           "۾": ("le mim caché (ikhfaʾ)", "the hidden mim (ikhfaʾ)"),
           "ۜ": ("la petite pause sans souffle (sakt)", "the short breathless pause (sakt)"),
           "ٲ": ("la hamza adoucie (tas-hil)", "the softened hamza (tas-hil)"),
           "ء": ("la hamza (coup de glotte)", "the hamza (glottal stop)")}
L = {"fr": 0, "en": 1}


def _morceaux(s: str, langue: str) -> list[str]:
    k = L[langue]
    out = []
    for c, g in groupby(s):
        n = len(list(g))
        if c in VOYELLE:
            out.append(("la voyelle " if k == 0 else "the vowel ") + VOYELLE[c][k])
        elif c in MADD:
            out.append(f"un allongement en {MADD[c][0]}" if k == 0 else f"a lengthened {MADD[c][1]}")
        elif c in SPECIAL:
            out.append(SPECIAL[c][k])
        else:
            if n >= 2:
                out.append(f"« {c} » doublé (chadda)" if k == 0 else f"“{c}” doubled (shadda)")
            else:
                out.append(f"la lettre « {c} »" if k == 0 else f"the letter “{c}”")
    return out


def _liste(m: list[str], langue: str) -> str:
    if len(m) <= 1:
        return "".join(m)
    return ", ".join(m[:-1]) + (" et " if langue == "fr" else " and ") + m[-1]


def phrase(regle: str, attendu: str, entendu: str, langue: str) -> str | None:
    """Phrase lisible pour une note du modèle, ou None pour garder le message d'origine."""
    if langue not in L or regle not in ("letter", "dropped", "added") \
            or not isinstance(attendu, str) or not isinstance(entendu, str):
        return None
    if regle == "letter":  # « سَ » / « صَ » : seule la lettre diffère, la voyelle commune n'a rien à faire là
        while len(attendu) > 1 and len(entendu) > 1 and attendu[0] == entendu[0]:
            attendu, entendu = attendu[1:], entendu[1:]
        while len(attendu) > 1 and len(entendu) > 1 and attendu[-1] == entendu[-1]:
            attendu, entendu = attendu[:-1], entendu[:-1]
    a, e = _liste(_morceaux(attendu, langue), langue), _liste(_morceaux(entendu, langue), langue)
    fr = langue == "fr"
    simple = lambda x: len(x) == 1 and x not in VOYELLE and x not in MADD and x not in SPECIAL  # noqa: E731
    if regle == "letter" and simple(attendu) and simple(entendu):
        return (f"« {entendu} » prononcé à la place de « {attendu} »" if fr
                else f"“{entendu}” pronounced instead of “{attendu}”")
    if regle == "letter" and a and e:
        if "ڇ" in attendu and "ڇ" not in entendu:
            return (f"qalqala manquée : on attendait {a}, j'ai entendu {e}" if fr
                    else f"qalqalah missed: expected {a}, heard {e}")
        if "ڇ" in entendu and "ڇ" not in attendu:
            return (f"rebond (qalqala) là où il n'y en a pas : on attendait {a}" if fr
                    else f"a qalqalah bounce where there is none: expected {a}")
        return f"on attendait {a}, j'ai entendu {e}" if fr else f"expected {a}, heard {e}"
    if regle == "dropped" and a:
        return f"il manque {a}" if fr else f"missing: {a}"
    if regle == "added" and e:
        return f"en trop : {e}" if fr else f"extra: {e}"
    return None
