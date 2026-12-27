"""Waqf (arrêt) et ibtida (reprise) : ce que le reciteur a fait, comparé aux signes du Mushaf.

Entrées :
- le passage en texte uthmani (les signes ۖ ۗ ۘ ۙ ۚ ۛ ۜ sont lus, collés au mot ou isolés) ;
- l'ordre et l'instant de début de chaque mot récité (fourni par le suivi de Tilawa).
"""
from dataclasses import dataclass, field

from .arabe import SIGNES_WAQF


@dataclass
class Mot:
    texte: str
    signe: str | None = None      # code de SIGNES_WAQF après ce mot
    fin_verset: bool = False


@dataclass
class Remarque:
    code: str
    mot: int                      # index global du mot dans le passage
    message: str
    certitude: str = "doute"      # "sur" ou "doute"
    details: dict = field(default_factory=dict)


def decouper_passage(versets: list[str]) -> list[Mot]:
    """Un verset par chaîne. Les signes de waqf deviennent des attributs du mot qui les précède."""
    mots: list[Mot] = []
    for v in versets:
        debut = len(mots)
        for tok in v.split():
            signes = [SIGNES_WAQF[c] for c in tok if c in SIGNES_WAQF]
            reste = "".join(c for c in tok if c not in SIGNES_WAQF and c not in "۞۩")  # ۞ hizb, ۩ sajda
            if reste:
                mots.append(Mot(reste, signes[0] if signes else None))
            elif signes and mots:
                mots[-1].signe = signes[0]
        if len(mots) > debut:
            mots[-1].fin_verset = True
    return mots


def detecter_pauses(recite: list[tuple[int, float]], seuil_min_s: float = 1.2, facteur: float = 3.0):
    """`recite` : [(index du mot, début en secondes)] dans l'ordre où les mots ont été dits.

    Une pause = un écart anormalement long entre deux mots, ou un retour en arrière.
    Retour : [(index du dernier mot avant la pause, index du mot de reprise)]
    """
    if len(recite) < 2:
        return []
    ecarts = sorted(b[1] - a[1] for a, b in zip(recite, recite[1:]) if b[0] == a[0] + 1)
    mediane = ecarts[len(ecarts) // 2] if ecarts else 0.6
    seuil = max(seuil_min_s, facteur * mediane)
    pauses = []
    for (i, t), (j, u) in zip(recite, recite[1:]):
        if u - t >= seuil or j <= i:
            pauses.append((i, j))
    return pauses


def evaluer(mots: list[Mot], pauses: list[tuple[int, int]], recite_indices: set[int] | None = None) -> list[Remarque]:
    """Remarques de waqf et d'ibtida. `recite_indices` : mots effectivement récités (pour le waqf lazim)."""
    rem: list[Remarque] = []
    arrets = {p[0] for p in pauses}
    for stop, reprise in pauses:
        if stop < 0 or stop >= len(mots):
            continue
        m = mots[stop]
        if m.signe == "habti":
            continue  # arrêt d'al-Habti : correct
        if any(x.signe == "habti" for x in mots):
            # Système d'al-Habti (Maroc) : on s'arrête seulement sur « صه », même en fin de verset.
            if m.fin_verset:
                rem.append(Remarque("waqf.hors_habti", stop,
                                    "Fin de verset sans « صه » : dans le waqf d'al-Habti, on enchaîne avec le verset suivant.", "doute"))
            elif reprise == stop + 1:
                rem.append(Remarque("ibtida.mauvaise_reprise", reprise,
                                    "Arrêt hors « صه » puis reprise au mot suivant : il faut reprendre un peu avant.", "doute"))
            continue
        if m.fin_verset:
            continue
        if m.signe == "interdit":
            rem.append(Remarque("waqf.mauvais_arret", stop, "Arrêt sur un signe ۙ (ne pas s'arrêter ici).", "sur"))
        elif m.signe is None:
            if reprise == stop + 1:
                rem.append(Remarque("ibtida.mauvaise_reprise", reprise,
                                    "Arrêt hors signe puis reprise au mot suivant : il faut reprendre un peu avant.", "doute"))
        if m.signe in ("jaiz", "waqf_awla", "wasl_awla", "lazim", "muanaqa", None) and reprise > stop + 1:
            pass  # mots sautés : signalé par le suivi de mémorisation
    # muanaqa : s'arrêter aux deux signes d'une même paire
    paires = [i for i, m in enumerate(mots) if m.signe == "muanaqa"]
    for a, b in zip(paires[::2], paires[1::2]):
        if a in arrets and b in arrets:
            rem.append(Remarque("waqf.mauvais_arret", b, "Arrêt aux deux signes ۛ : un seul des deux.", "sur"))
    # waqf lazim non respecté
    if recite_indices is not None:
        for i, m in enumerate(mots):
            if m.signe == "lazim" and not m.fin_verset and i in recite_indices and (i + 1) in recite_indices and i not in arrets:
                rem.append(Remarque("waqf.mauvais_arret", i, "Signe ۘ (arrêt obligatoire) enchaîné sans s'arrêter.", "doute"))
    return sorted(rem, key=lambda r: r.mot)
