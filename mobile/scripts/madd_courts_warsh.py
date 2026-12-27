"""Jeu de fautes en Warsh : un madd de 6 temps (muttasil, munfasil ou lazim) ramené à un madd naturel, et le même verset intact.
Même montage que madd() dans eval/comparaison-tilawa/scripts/fabriquer.py, sur les deux récitants Warsh de test.

  SALAM_MODELE=<dossier : config.json, imam.py, warsh.py, onnx/model-int8.onnx (Warsh)> python madd_courts_warsh.py <warsh.jsonl> <dossier>
→ <dossier>/audio/madd_warsh/*.wav et <dossier>/manifestes/madd_warsh.jsonl"""
import json
import random
import statistics
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(RACINE / "service"), str(RACINE / "core"), str(RACINE / "eval/comparaison-tilawa/scripts")]
import numpy as np  # noqa: E402
from commun import SR, ecrire_wav, lire_wav, raccorder  # noqa: E402
from salam import texte_warsh  # noqa: E402
from salam_service import moteur  # noqa: E402

PAR_VOIX = 23
_, _, _, imam = moteur._moteur()
import warsh  # noqa: E402  fourni avec le modèle

dossier, clips = Path(sys.argv[2]), []
lignes = [json.loads(l) for l in Path(sys.argv[1]).read_text().splitlines()]
random.Random("madd-warsh").shuffle(lignes)
voix = {}
for c in lignes:
    r = c["recitant"]; nat, pris = voix.setdefault(r, ([], []))
    if len(pris) == PAR_VOIX: continue
    v = lire_wav(RACINE / c["wav"])
    if not 2 <= len(v) / SR <= 18: continue
    mots = texte_warsh.mots_phonetiseur(warsh, " ".join(texte_warsh.verset(c["sourate"], c["de"])))
    h, _, t = moteur.entendre(v, "warsh")
    if not h: continue
    ref = imam.recited(mots, h, riwaya="warsh")
    if len(ref.words) != len(mots): continue                     # reprise : le numéro du mot ne serait plus sûr
    b = imam._boundaries(ref.phonemes, h)

    def duree(u):
        n, i, j = imam._run(h, max(0, b[u.s] - 1), min(len(h), b[u.e] + 1), u.char)
        return n, t[i] if n else 0, t[min(j, len(t) - 1)] if n else 0
    madd = [u for u in ref.units if u.kind == "madd" and u.word < len(mots) - 1]
    nat += [f - d for u in madd if u.rule == "NormalMaddRule" for n, d, f in [duree(u)] if 1 <= n <= 3 and .1 < f - d < 1]
    us = [u for u in madd if u.rule in ("MottaselMaddRule", "MonfaselMaddRule", "LazemMaddRule")]
    if not us or len(nat) < 3: continue
    u = random.Random(c["id"]).choice(us); n, d, f = duree(u); cible = statistics.median(nat)
    if n < 4 or f - d < 2.2 * cible: continue
    # on retire le cœur de la voyelle tenue, raccord calé sur la période de la voix
    i, long, w = int((d + cible / 2) * SR), int((f - d - cible) * SR), int(.02 * SR); g = v[i:i + w]
    L = max(range(long - int(.012 * SR), long), key=lambda q: float(np.dot(g, v[i + q:i + q + w]) / (np.linalg.norm(v[i + q:i + q + w]) + 1e-6)))
    court = raccorder([v[:i + w], v[i + L:]], .02)
    for sorte, x, e in (("temoin", v, []), ("court", court, [{"a": c["de"], "m": u.word + 1, "famille": "madd", "detail": f"{u.rule} {f - d:.2f}s→{f - d - L / SR:.2f}s"}])):
        nom = f"madd_warsh/{r}_{c['sourate']}_{c['de']}_{sorte}"
        ecrire_wav(dossier / "audio" / f"{nom}.wav", x)
        clips.append({"id": nom, "wav": f"{nom}.wav", "locuteur": r, "riwaya": "warsh", "s": c["sourate"], "a1": c["de"], "a2": c["de"], "sorte": sorte,
                      "duree": round(len(x) / SR, 3), "segments": [{"a": c["de"], "m1": 1, "m2": len(mots)}], "erreurs": e, "neutres": []})
    pris.append(nom)
    if all(len(p) == PAR_VOIX for _, p in voix.values()) and len(voix) == 2: break
(dossier / "manifestes/madd_warsh.jsonl").write_text("".join(json.dumps(c, ensure_ascii=False) + "\n" for c in clips))
print({r: len(p) for r, (_, p) in voix.items()}, len(clips), "clips")
