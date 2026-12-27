"""Erreurs fabriquées à partir de récitations correctes, en attendant les erreurs réelles annotées (concours).

Deux familles, chacune avec une position exacte de l'erreur :

1. Mémorisation (audio monté, pour Tilawa) : on recolle 3 versets consécutifs d'un même récitant
   - « saut »      : le verset du milieu est retiré          → mem.passage_saute sur ce verset
   - « ordre »     : les versets 2 et 3 sont inversés        → mem.ordre_versets
   - « intrus »    : le verset du milieu est remplacé par un verset d'une autre sourate → mem.mot_remplace
   - « propre »    : les 3 versets dans l'ordre (témoin : aucune faute attendue)
2. Prononciation (texte attendu modifié, pour HisnLabs) : l'audio est juste, mais on change un mot du texte attendu.
   Pour le moteur, l'écart entre l'audio et le texte est le même que si le récitant s'était trompé dans l'autre sens.
   - voyelle : fatha ↔ kasra ↔ damma sur une lettre       → voyelle.haraka
   - lettre  : ح→ه, ع→ء, ص→س, ض→د, ط→ت, ق→ك, ذ→ز, ث→س (et inverses) → lettre.substitution
   - chadda  : chadda retirée                              → voyelle.chadda
   Limite : ce sont des erreurs « propres » ; une vraie faute d'élève est plus floue. Les chiffres serviront surtout
   à comparer les versions entre elles.

  .venv/bin/python -I eval/fabriquer.py   (après pipelines/everyayah.py)
"""
from __future__ import annotations

import json
import random
import sys
import wave
from pathlib import Path

import numpy as np

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE / "core"))
from salam.arabe import DAMMA, FATHA, KASRA, SHADDA  # noqa: E402

SR = 16000
SILENCE = np.zeros(int(0.5 * SR), np.float32)
PAIRES = {"ح": "ه", "ه": "ح", "ع": "ء", "ص": "س", "س": "ص", "ض": "د", "د": "ض", "ط": "ت", "ت": "ط",
          "ق": "ك", "ك": "ق", "ذ": "ز", "ز": "ذ", "ث": "س"}
VOYELLES = {FATHA: KASRA, KASRA: DAMMA, DAMMA: FATHA}


def lire(p: Path) -> np.ndarray:
    with wave.open(str(p)) as f:
        return np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(np.float32) / 32768


def ecrire(p: Path, x: np.ndarray):
    p.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(p), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


def mots_du_verset(s: int, a: int) -> list[str]:
    from quran_transcript import Aya
    return Aya(s, a).get().uthmani.split(" ")


def memorisation(clips: list[dict], rng: random.Random, n_par_type: int) -> list[dict]:
    par = {(c["recitant"], c["sourate"], c["de"]): c for c in clips}
    groupes = [(r, s, a) for (r, s, a) in par if (r, s, a + 1) in par and (r, s, a + 2) in par]
    rng.shuffle(groupes)
    sortie, dossier = [], RACINE / "data" / "processed" / "fabrique"
    for typ in ("propre", "saut", "ordre", "intrus"):
        for r, s, a in groupes[:n_par_type]:
            v = [par[(r, s, a + i)] for i in range(3)]
            erreurs = []
            if typ == "propre":
                morceaux, de, fin = v, a, a + 2
            elif typ == "saut":
                morceaux, de, fin = [v[0], v[2]], a, a + 2
                erreurs = [{"verset": a + 1, "mot": None, "type": "mem.passage_saute"}]
            elif typ == "ordre":
                morceaux, de, fin = [v[0], v[2], v[1]], a, a + 2
                erreurs = [{"verset": a + 1, "mot": None, "type": "mem.ordre_versets"}]
            else:
                autres = [c for c in clips if c["recitant"] == r and c["sourate"] != s]
                intrus = rng.choice(autres)
                morceaux, de, fin = [v[0], intrus, v[2]], a, a + 2
                erreurs = [{"verset": a + 1, "mot": None, "type": "mem.mot_remplace",
                            "detail": f"remplacé par {intrus['sourate']}:{intrus['de']}"}]
            audio = np.concatenate([np.concatenate([lire(RACINE / c["wav"]), SILENCE]) for c in morceaux])
            ident = f"{typ}/{r}/{s:03d}{a:03d}"
            ecrire(dossier / f"{ident}.wav", audio)
            sortie.append({"id": ident, "wav": f"data/processed/fabrique/{ident}.wav", "sourate": s, "de": de, "a": fin,
                           "riwaya": "hafs", "recitant": r, "source": "fabrique", "famille": "memorisation",
                           "licence": "test-seulement", "erreurs": erreurs})
        groupes = groupes[n_par_type:] + groupes[:n_par_type]  # autres versets pour le type suivant
    return sortie


def modifier_mot(mot: str, typ: str, rng: random.Random) -> str | None:
    lettres = list(mot)
    if typ == "voyelle":
        pos = [i for i, c in enumerate(lettres) if c in VOYELLES]
        if not pos: return None
        i = rng.choice(pos); lettres[i] = VOYELLES[lettres[i]]
    elif typ == "lettre":
        pos = [i for i, c in enumerate(lettres) if c in PAIRES]
        if not pos: return None
        i = rng.choice(pos); lettres[i] = PAIRES[lettres[i]]
    elif typ == "chadda":
        pos = [i for i, c in enumerate(lettres) if c == SHADDA]
        if not pos: return None
        del lettres[rng.choice(pos)]
    return "".join(lettres)


def prononciation(clips: list[dict], rng: random.Random, n_par_type: int) -> list[dict]:
    codes = {"voyelle": "voyelle.haraka", "lettre": "lettre.substitution", "chadda": "voyelle.chadda"}
    sortie = []
    for typ, code in codes.items():
        melange = clips[:]
        rng.shuffle(melange)
        n = 0
        for c in melange:
            if n >= n_par_type: break
            mots = mots_du_verset(c["sourate"], c["de"])
            # éviter le premier et le dernier mot (début de souffle, forme de pause) : erreur au milieu du verset
            candidats = list(range(1, len(mots) - 1))
            rng.shuffle(candidats)
            for k in candidats:
                nouveau = modifier_mot(mots[k], typ, rng)
                if nouveau and nouveau != mots[k]:
                    m2 = mots[:]; m2[k] = nouveau
                    sortie.append({**c, "id": f"{typ}/{c['id']}", "source": "fabrique", "famille": "prononciation",
                                   "mots_attendus": m2,
                                   "erreurs": [{"verset": c["de"], "mot": k + 1, "type": code,
                                                "attendu": nouveau, "entendu": mots[k]}]})
                    n += 1
                    break
    return sortie


def main():
    rng = random.Random(7)
    clips = [json.loads(l) for l in (RACINE / "eval/manifests/correct_everyayah.jsonl").read_text().splitlines()]
    mem = memorisation(clips, rng, n_par_type=30)
    pro = prononciation(clips, rng, n_par_type=60)
    for nom, lignes in (("fabrique_memorisation", mem), ("fabrique_prononciation", pro)):
        p = RACINE / "eval/manifests" / f"{nom}.jsonl"
        p.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in lignes))
        print(f"{len(lignes)} clips → {p.relative_to(RACINE)}")


if __name__ == "__main__":
    main()
