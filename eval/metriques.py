"""Mesures du banc d'essai.

Un « signalement » = un moteur dit qu'il y a une faute à (verset, mot). Une « erreur » = ce qui est vraiment faux
(annotation humaine ou erreur fabriquée).

- Fausses alertes pour 1 000 mots : signalements qui ne correspondent à aucune erreur, rapportés au nombre de mots
  récités. C'est la mesure la plus importante : une app qui corrige à tort fait perdre confiance.
- Rappel par type : part des erreurs trouvées. Une erreur sur un mot est trouvée si un signalement tombe sur ce mot ;
  une erreur sur un verset entier (mot = None) l'est si un signalement tombe dans ce verset (ou le suivant pour
  « ordre des versets »).
- Précision : part des signalements qui correspondent à une vraie erreur.
"""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field


@dataclass
class Signalement:
    verset: int
    mot: int | None
    code: str               # code maison (taxonomie)
    detail: str = ""


@dataclass
class Bilan:
    mots: int = 0
    clips: int = 0
    signalements: int = 0
    fausses_alertes: int = 0
    erreurs: dict = field(default_factory=lambda: defaultdict(int))
    trouvees: dict = field(default_factory=lambda: defaultdict(int))
    bon_type: dict = field(default_factory=lambda: defaultdict(int))
    ignores: int = 0         # clips que le moteur n'a pas pu traiter

    def fa_pour_1000(self) -> float:
        return 1000 * self.fausses_alertes / self.mots if self.mots else 0.0

    def precision(self) -> float | None:
        return (self.signalements - self.fausses_alertes) / self.signalements if self.signalements else None

    def rappel(self, typ: str | None = None) -> float | None:
        e = sum(self.erreurs.values()) if typ is None else self.erreurs[typ]
        t = sum(self.trouvees.values()) if typ is None else self.trouvees[typ]
        return t / e if e else None

    def en_dict(self) -> dict:
        return {
            "clips": self.clips, "ignores": self.ignores, "mots": self.mots, "signalements": self.signalements,
            "fausses_alertes": self.fausses_alertes, "fa_pour_1000_mots": round(self.fa_pour_1000(), 1),
            "precision": None if self.precision() is None else round(self.precision(), 3),
            "rappel": {t: round(self.trouvees[t] / n, 3) for t, n in self.erreurs.items()},
            "bon_type": {t: round(self.bon_type[t] / n, 3) for t, n in self.erreurs.items()},
            "erreurs": dict(self.erreurs),
        }


def correspond(s: Signalement, e: dict) -> bool:
    if e.get("mot") is None:
        versets = {e["verset"], e["verset"] + 1} if e["type"] == "mem.ordre_versets" else {e["verset"]}
        return s.verset in versets
    return s.verset == e["verset"] and s.mot == e["mot"]


def ajouter(b: Bilan, n_mots: int, erreurs: list[dict], signalements: list[Signalement]):
    b.clips += 1
    b.mots += n_mots
    b.signalements += len(signalements)
    utilises = set()
    for e in erreurs:
        b.erreurs[e["type"]] += 1
        ok = [i for i, s in enumerate(signalements) if correspond(s, e)]
        if ok:
            b.trouvees[e["type"]] += 1
            utilises.update(ok)
            if any(signalements[i].code == e["type"] for i in ok):
                b.bon_type[e["type"]] += 1
    b.fausses_alertes += len(signalements) - len(utilises)
