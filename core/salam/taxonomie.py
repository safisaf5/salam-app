"""Codes d'erreur communs à l'annotation, aux moteurs et au banc d'essai (voir docs/annotation-guide.md)."""

CODES = {
    "mem.mot_oublie": 1, "mem.mot_ajoute": 1, "mem.mot_remplace": 1, "mem.passage_saute": 1, "mem.verset_semblable": 1,
    "lettre.substitution": 2,
    "voyelle.haraka": 3, "voyelle.soukoun": 3, "voyelle.tanwin": 3, "voyelle.chadda": 3,
    "madd.court": 4, "madd.long": 4, "madd.inegal": 4,
    "noun.ghunna": 5, "noun.ikhfa": 5, "noun.idgham": 5, "noun.iqlab": 5, "noun.izhar": 5,
    "mim.ikhfa": 5, "mim.idgham": 5, "mim.izhar": 5,
    "qalqala": 6,
    "sifa.tafkhim": 7, "sifa.tarqiq": 7, "sifa.autre": 7, "makhraj": 7,
    "ra": 8, "lam": 8,
    "waqf.mauvais_arret": 9, "waqf.forme": 9, "ibtida.mauvaise_reprise": 9,
    "aucune": 0,
    "a_qualifier": 0,       # candidat repéré automatiquement (jury), type à préciser à l écoute
}

FAMILLES = {1: "Mémorisation", 2: "Lettres", 3: "Voyelles", 4: "Madd", 5: "Noun et mim",
            6: "Qalqala", 7: "Sifat et makharij", 8: "Ra et lam", 9: "Waqf et ibtida"}

# Classes Tilawa -> codes maison
TILAWA = {
    "wrong_word": "mem.mot_remplace", "omitted_word": "mem.mot_oublie", "added_word": "mem.mot_ajoute",
    "skipped_passage": "mem.passage_saute",
    "short_vowel": "voyelle.haraka", "missing_shadda": "voyelle.chadda", "madd_natural": "madd.court",
    "consonant_h_ha": "lettre.substitution", "consonant_ain_hamza": "lettre.substitution",
    "consonant_sad_sin": "lettre.substitution", "consonant_dad_dal": "lettre.substitution",
    "consonant_ta_ta": "lettre.substitution", "consonant_qaf_kaf": "lettre.substitution",
    "consonant_dhal_zay": "lettre.substitution", "consonant_tha_sin": "lettre.substitution",
    "tafkheem": "sifa.tafkhim", "ghunna": "noun.ghunna", "qalqalah": "qalqala",
}

CHAMPS_OBLIGATOIRES = ("clip", "riwaya", "sourate", "verset", "mot", "type", "attendu", "gravite", "annotateur", "certitude")


def famille(code: str) -> int:
    return CODES[code]


def valider_annotation(ligne: dict) -> list[str]:
    """Liste des problèmes d'une ligne d'annotation (vide si elle est valide)."""
    pb = [f"champ manquant : {c}" for c in CHAMPS_OBLIGATOIRES if c not in ligne and not (ligne.get("type") == "aucune" and c in ("mot", "attendu", "gravite"))]
    if ligne.get("type") not in CODES:
        pb.append(f"type inconnu : {ligne.get('type')}")
    if ligne.get("riwaya") not in ("hafs", "warsh", "qalun", "duri", "shuba"):
        pb.append(f"riwaya inconnue : {ligne.get('riwaya')}")
    if ligne.get("type") not in ("aucune", "a_qualifier") and ligne.get("gravite") not in ("jali", "khafi"):
        pb.append("gravite doit être jali ou khafi")
    if ligne.get("certitude") not in ("sur", "doute"):
        pb.append("certitude doit être sur ou doute")
    return pb
