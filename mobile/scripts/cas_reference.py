"""Cas de référence pour vérifier le moteur TypeScript : vrais enregistrements (RetaSy, fautes audio, Tarawih),
ce que le modèle v14 a entendu, et l'analyse complète du service Python aux deux niveaux.
  SALAM_MODELE=models/salam-hafs-v14 .venv/bin/python mobile/scripts/cas_reference.py
  … cas_reference.py --garder-ecoutes : mêmes écoutes, seule l'analyse du service est refaite (le texte attendu ou les règles
  ont changé, pas le modèle). Demande quran-transcript < 0.7, sinon les madd ne sont pas jugés."""
import json, random, sys, wave
from pathlib import Path
import numpy as np
RACINE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RACINE / "service")); sys.path.insert(0, str(RACINE / "core"))
from salam_service import moteur

def lire(p):
    with wave.open(str(RACINE / p)) as f:
        x = np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(np.float32) / 32768
        return x.reshape(-1, f.getnchannels()).mean(1)

SORTIE = RACINE / "mobile/tests/donnees/analyses.json"
if "--garder-ecoutes" in sys.argv:
    cas = json.loads(SORTIE.read_text())
    for c in cas:
        moteur.entendre = lambda *_a, c=c, **_k: (c["entendu"], c["probs"], c["temps"])
        c["attendu"] = moteur.analyser(np.zeros(round(c["duree"] * moteur.SR), np.float32), c["s"], c["v"], mot_debut=c["debut"],
                                       mot_fin=c["fin"], niveau=c["niveau"])
    SORTIE.write_text(json.dumps(cas, ensure_ascii=False))
    print(len(cas), "cas réanalysés →", SORTIE)
    sys.exit()

random.seed(7)
lignes = []
for m, n in [("retasy_test.jsonl", 60), ("fautes_audio_test.jsonl", 60), ("tarawih_makkah_1446.jsonl", 60)]:
    L = [json.loads(l) for l in open(RACINE / "eval/manifests" / m)]
    L = [l for l in L if l.get("riwaya", "hafs") == "hafs" and l.get("de") == l.get("a") and (RACINE / l["wav"]).exists()]
    lignes += random.sample(L, min(n, len(L)))
cas = []
vrai_entendre = moteur.entendre
for l in lignes:
    x = lire(l["wav"])
    if len(x) / 16000 > 30: continue
    e = vrai_entendre(x)
    moteur.entendre = lambda *_a, **_k: e
    s, v = l["sourate"], l["de"]
    n = len(moteur.mots_du_verset(s, v))
    for (d, f) in [(1, n), (1 + random.randrange(n), None)]:
        f = f or random.randint(d, n)
        for niveau in ("strict", "apprenant"):
            r = moteur.analyser(x, s, v, mot_debut=d, mot_fin=f, niveau=niveau)
            cas.append({"id": l["id"], "s": s, "v": v, "debut": d, "fin": f, "niveau": niveau, "duree": len(x) / 16000,
                        "entendu": e[0], "probs": e[1], "temps": e[2], "attendu": r})
    moteur.entendre = vrai_entendre
SORTIE.write_text(json.dumps(cas, ensure_ascii=False))
print(len(cas), "cas →", SORTIE, "| modèle", moteur.DOSSIER_MODELE.name)
