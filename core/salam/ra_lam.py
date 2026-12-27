"""Ce que le texte impose pour le ra et pour le lam du nom d'Allah (lecture Hafs).

Le texte suffit à dire si la lettre doit être épaisse (tafkhim) ou fine (tarqiq).
Ce qui a été entendu vient d'un modèle acoustique (tête tafkhim/tarqiq) ; la comparaison
des deux se fait dans le service d'analyse.
"""
import re

from .arabe import ALEF_WASL, ISTILA, SHADDA, lettres, sans_signes, voyelle

RA, LAM = "ر", "ل"


def _voyelle_avant(lts, i):
    """Voyelle de la lettre précédente ; si elle est sakina, on remonte d'une lettre (cas « ya sakina »)."""
    j = i - 1
    while j >= 0:
        l, s = lts[j]
        v = voyelle(s)
        if l == ALEF_WASL:
            return "wasl"  # kasra de liaison : ne compte pas
        if v in ("a", "u", "i"):
            return v
        if l == "ي" and (v == "sukun" or v is None):  # ya sakina
            return "i"
        j -= 1
    return None


def regle_ra(mot: str, en_waqf: bool = False):
    """Liste des ra du mot avec la qualité attendue.

    Retour : [{"index": n, "attendu": "tafkhim" | "tarqiq" | "les_deux", "raison": str}]
    `en_waqf` : le mot est le dernier avant un arrêt (sa voyelle finale tombe).
    """
    lts = lettres(mot)
    res = []
    for i, (l, s) in enumerate(lts):
        if l != RA:
            continue
        dernier = i == len(lts) - 1
        v = voyelle(s)
        if en_waqf and dernier:
            v = "sukun"  # à l'arrêt, la voyelle finale tombe
        if v == "a" or v == "u":
            res.append({"index": i, "attendu": "tafkhim", "raison": "ra avec fatha ou damma"})
            continue
        if v == "i":
            res.append({"index": i, "attendu": "tarqiq", "raison": "ra avec kasra"})
            continue
        # ra sakin (ou sans voyelle) : on regarde avant
        avant = _voyelle_avant(lts, i)
        if avant == "i":
            suiv = lts[i + 1][0] if i + 1 < len(lts) else None
            if suiv in ISTILA and not dernier:
                if suiv == "ق" and sans_signes(mot).startswith("فرق"):
                    res.append({"index": i, "attendu": "les_deux", "raison": "فِرْقٍ : les deux sont admis"})
                else:
                    res.append({"index": i, "attendu": "tafkhim", "raison": "ra sakin après kasra mais suivi d'une lettre d'isti'la"})
            else:
                res.append({"index": i, "attendu": "tarqiq", "raison": "ra sakin après kasra ou ya sakina"})
        elif avant == "wasl":
            res.append({"index": i, "attendu": "tafkhim", "raison": "kasra de liaison (hamzat wasl) : ne rend pas le ra fin"})
        else:
            res.append({"index": i, "attendu": "tafkhim", "raison": "ra sakin après fatha ou damma"})
    return res


_JALALA = re.compile(r"^(?:[وفبتل]|ا)?(?:ا)?لله(?:م)?$")


def est_nom_allah(mot: str) -> bool:
    return bool(_JALALA.match(sans_signes(mot)))


def _derniere_voyelle(mot: str):
    for l, s in reversed(lettres(mot)):
        v = voyelle(s)
        if v in ("a", "u", "i"):
            return v
        if v == "sukun":
            return "sukun"
    return None


def regle_lam_allah(mot: str, mot_precedent: str | None = None):
    """Lam du nom d'Allah : fin après kasra, épais sinon. None si le mot n'est pas le nom d'Allah."""
    if not est_nom_allah(mot):
        return None
    lts = lettres(mot)
    # le lam du nom d'Allah est le lam avec shadda suivi du ha
    idx = next((i for i in range(len(lts) - 1) if lts[i][0] == LAM and SHADDA in lts[i][1] and lts[i + 1][0] == "ه"), None)
    if idx is None:
        return None
    v = None
    for j in range(idx - 1, -1, -1):
        l, s = lts[j]
        v = voyelle(s)
        if v in ("a", "u", "i"):
            break
        v = None  # lam de l'article sans voyelle, alef de liaison : on remonte
    if v is None:
        v = _derniere_voyelle(mot_precedent) if mot_precedent else "a"  # début de lecture : ٱللَّه se lit avec fatha
    attendu = "tarqiq" if v == "i" else "tafkhim"
    return {"index": idx, "attendu": attendu, "raison": f"voyelle précédente : {v}"}
