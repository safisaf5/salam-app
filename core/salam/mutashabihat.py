"""Confusion entre versets semblables (mutashabihat).

Les groupes viennent d'une liste externe (ex. QUL de Tarteel), convertie au format :
    [{"versets": ["2:35", "7:19"]}, ...]
"""
import json
from pathlib import Path


def charger_groupes(chemin: str | Path) -> dict[str, set[str]]:
    """Index verset -> ensemble des versets semblables."""
    data = json.loads(Path(chemin).read_text(encoding="utf-8"))
    index: dict[str, set[str]] = {}
    for g in data:
        vs = set(g["versets"])
        for v in vs:
            index.setdefault(v, set()).update(vs - {v})
    return index


def verifier(attendu: str, observe: str, index: dict[str, set[str]]):
    """Remarque si le suivi est parti vers un verset semblable au lieu du verset attendu."""
    if attendu == observe:
        return None
    if observe in index.get(attendu, set()):
        return {"code": "mem.verset_semblable", "attendu": attendu, "observe": observe,
                "message": f"Parti vers {observe}, semblable à {attendu}."}
    return None
