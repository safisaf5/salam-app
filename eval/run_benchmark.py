"""Banc d'essai : fait passer les manifestes dans les moteurs et écrit un rapport.

  .venv/bin/python -I eval/run_benchmark.py                       # tous les manifestes, les deux moteurs
  .venv/bin/python -I eval/run_benchmark.py --moteurs hisnlabs --manifestes correct_everyayah

Moteurs :
- tilawa   : suivi de mémorisation (+ prononciation), via node eval/tilawa_runner.mjs
- hisnlabs : analyse détaillée du service (un verset à la fois, 30 s au plus)

Sortie : outputs/banc/<date>/ (résultats bruts + resultats.json) et eval/resultats/dernier.md (versionné).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
import wave
from datetime import datetime
from functools import lru_cache
from pathlib import Path

import numpy as np

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE / "core"))
sys.path.insert(0, str(RACINE / "service"))
sys.path.insert(0, str(RACINE / "eval"))
from metriques import Bilan, Signalement, ajouter  # noqa: E402
from salam import taxonomie  # noqa: E402

MANIFESTES = ["correct_everyayah", "fabrique_memorisation", "fabrique_prononciation"]


@lru_cache(maxsize=4096)
def nb_mots(s: int, a: int) -> int:
    from quran_transcript import Aya
    return len(Aya(s, a).get().uthmani.split(" "))


def lire_manifeste(nom: str) -> list[dict]:
    p = RACINE / "eval" / "manifests" / f"{nom}.jsonl"
    return [json.loads(l) for l in p.read_text().splitlines() if l.strip()]


def lire_wav(p: Path) -> np.ndarray:
    with wave.open(str(p)) as f:
        return np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(np.float32) / 32768


# ---------- moteurs ----------
def tourner_tilawa(clips: list[dict], dossier: Path, nom: str) -> dict[str, list[Signalement]]:
    entree, sortie = dossier / f"entree_tilawa_{nom}.jsonl", dossier / f"brut_tilawa_{nom}.jsonl"
    entree.write_text("".join(json.dumps({k: c[k] for k in ("id", "wav", "sourate", "de", "a")}) + "\n" for c in clips))
    subprocess.run(["node", str(RACINE / "eval" / "tilawa_runner.mjs"), str(entree), str(sortie), "--prononciation"],
                   check=True, cwd=RACINE)
    out = {}
    for l in sortie.read_text().splitlines():
        r = json.loads(l)
        out[r["id"]] = [Signalement(f["verset"], f["mot"], taxonomie.TILAWA.get(f["classe"], f["classe"]), f["classe"])
                        for f in r["fautes"]]
    return out


def tourner_hisnlabs(clips: list[dict], dossier: Path, nom: str) -> dict[str, list[Signalement] | None]:
    from salam_service import moteur
    out, brut = {}, []
    for c in clips:
        if c["de"] != c["a"]:
            out[c["id"]] = None  # un verset à la fois
            continue
        try:
            r = moteur.analyser(lire_wav(RACINE / c["wav"]), c["sourate"], c["de"], mots_attendus=c.get("mots_attendus"))
        except Exception as e:  # noqa: BLE001  trop long, ou texte modifié que le phonétiseur refuse
            out[c["id"]] = None
            brut.append({"id": c["id"], "erreur": str(e)})
            continue
        sig = [Signalement(c["de"], m["index"], _code_hisn(m), " | ".join(m["remarques"]))
               for m in r["mots"] if not m["ok"]]
        out[c["id"]] = sig
        brut.append({"id": c["id"], "entendu": r["entendu"], "mots": r["mots"]})
    (dossier / f"brut_hisnlabs_{nom}.jsonl").write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in brut))
    return out


def _code_hisn(m: dict) -> str:
    """Code maison approximatif à partir des remarques HisnLabs (pour la mesure « bon type »)."""
    t = " ".join(m["remarques"]) + " " + " ".join(m.get("regles", []))
    if "chadda" in t: return "voyelle.chadda"
    if "prononcé au lieu" in t or "lettre" in t: return "lettre.substitution"
    if "fatha" in t or "kasra" in t or "damma" in t or "voyelle" in t: return "voyelle.haraka"
    if "madd" in t.lower() or "Madd" in t: return "madd.court"
    return "tajwid"


MOTEURS = {"tilawa": tourner_tilawa, "hisnlabs": tourner_hisnlabs}


# ---------- rapport ----------
def pct(x):
    return "n/a" if x is None else f"{100 * x:.0f}%"


def rapport(res: dict, debut: float) -> str:
    modele = []
    if any(mot == "hisnlabs" for _, mot in res):  # le moteur garde son nom, mais le modèle change (SALAM_MODELE)
        from salam_service import moteur
        modele = [f"Model of the hisnlabs engine: {moteur.DOSSIER_MODELE.name}", ""]
    l = [f"# Benchmark of {datetime.now():%Y-%m-%d %H:%M}", "", *modele,
         f"Duration: {time.time() - debut:.0f} s. False alarms per 1,000 words: lower is better.", "",
         "| Manifest | Engine | Clips (skipped) | Words | Flags | False alarms / 1,000 words | Precision |",
         "|---|---|---|---|---|---|---|"]
    for (man, mot), b in res.items():
        l.append(f"| {man} | {mot} | {b['clips']} ({b['ignores']}) | {b['mots']} | {b['signalements']} | "
                 f"{b['fa_pour_1000_mots']} | {pct(b['precision'])} |")
    l += ["", "## Recall by mistake type", "", "| Manifest | Engine | Type | Mistakes | Found | Right type |", "|---|---|---|---|---|---|"]
    for (man, mot), b in res.items():
        for t, n in b["erreurs"].items():
            l.append(f"| {man} | {mot} | {t} | {n} | {pct(b['rappel'][t])} | {pct(b['bon_type'][t])} |")
    return "\n".join(l) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--moteurs", nargs="+", default=list(MOTEURS))
    ap.add_argument("--manifestes", nargs="+", default=MANIFESTES)
    ap.add_argument("--limite", type=int, help="nombre max de clips par manifeste (essai rapide)")
    o = ap.parse_args()
    debut = time.time()
    dossier = RACINE / "outputs" / "banc" / datetime.now().strftime("%Y%m%d-%H%M%S")
    dossier.mkdir(parents=True, exist_ok=True)
    res = {}
    for man in o.manifestes:
        clips = lire_manifeste(man)[: o.limite]
        for mot in o.moteurs:
            if mot == "tilawa" and man == "fabrique_prononciation":
                continue  # texte attendu modifié : Tilawa garde sa propre référence, le test n'a pas de sens
            print(f"→ {man} × {mot} ({len(clips)} clips)", flush=True)
            sig = MOTEURS[mot](clips, dossier, man)
            b = Bilan()
            for c in clips:
                s = sig.get(c["id"])
                if s is None:
                    b.ignores += 1
                    continue
                n = sum(nb_mots(c["sourate"], a) for a in range(c["de"], c["a"] + 1))
                ajouter(b, n, c.get("erreurs", []), s)
            if b.clips:
                res[(man, mot)] = b.en_dict()
    (dossier / "resultats.json").write_text(json.dumps({f"{m}|{e}": v for (m, e), v in res.items()}, indent=1, ensure_ascii=False))
    texte = rapport(res, debut)
    (dossier / "rapport.md").write_text(texte)
    (RACINE / "eval" / "resultats").mkdir(exist_ok=True)
    (RACINE / "eval" / "resultats" / "dernier.md").write_text(texte)
    print(texte)
    print(f"Détails : {dossier.relative_to(RACINE)}")


if __name__ == "__main__":
    main()
