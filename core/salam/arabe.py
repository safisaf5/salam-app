"""Outils de base sur le texte uthmani : lettres, voyelles, signes de waqf."""

FATHA, DAMMA, KASRA = "َ", "ُ", "ِ"
FATHATAN, DAMMATAN, KASRATAN = "ً", "ٌ", "ٍ"
FATHATAN_O, DAMMATAN_O, KASRATAN_O = "ࣰ", "ࣱ", "ࣲ"  # tanwin « ouvert » du Mushaf de Médine
SHADDA = "ّ"
SUKUN, SUKUN_UTHMANI = "ْ", "ۡ"
ALEF_WASL = "ٱ"

VOY_FATHA = {FATHA, FATHATAN, FATHATAN_O}
VOY_DAMMA = {DAMMA, DAMMATAN, DAMMATAN_O}
VOY_KASRA = {KASRA, KASRATAN, KASRATAN_O}
VOYELLES = VOY_FATHA | VOY_DAMMA | VOY_KASRA
SUKUNS = {SUKUN, SUKUN_UTHMANI}

# Signes de waqf du Mushaf de Médine
SIGNES_WAQF = {
    "ۖ": "wasl_awla",   # ۖ  continuer est préférable
    "ۗ": "waqf_awla",   # ۗ  s'arrêter est préférable
    "ۘ": "lazim",       # ۘ  arrêt obligatoire
    "ۙ": "interdit",    # ۙ  ne pas s'arrêter
    "ۚ": "jaiz",        # ۚ  arrêt permis
    "ۛ": "muanaqa",     # ۛ  s'arrêter à l'un des deux, pas aux deux
    "ۜ": "sakta",       # ۜ  courte pause sans respirer
}

ISTILA = set("خصضغطقظ")


def est_lettre(c: str) -> bool:
    """Vrai pour une lettre arabe de base (pas un signe diacritique)."""
    return "ء" <= c <= "ي" or c in (ALEF_WASL, "ی", "ہ")


def lettres(mot: str):
    """Découpe un mot en (lettre, ensemble de signes qui la suivent)."""
    out = []
    for c in mot:
        if est_lettre(c):
            out.append([c, set()])
        elif out:
            out[-1][1].add(c)
    return [(l, frozenset(s)) for l, s in out]


def voyelle(signes) -> str | None:
    """'a', 'u', 'i', 'sukun' ou None pour les signes d'une lettre."""
    if signes & VOY_FATHA:
        return "a"
    if signes & VOY_DAMMA:
        return "u"
    if signes & VOY_KASRA:
        return "i"
    if signes & SUKUNS:
        return "sukun"
    return None


def sans_signes(texte: str) -> str:
    """Garde seulement les lettres (alef wasl ramené à alef)."""
    return "".join("ا" if c == ALEF_WASL else c for c in texte if est_lettre(c) or c == " ")
