"""Le moteur de règles doit attendre des madd : dès quran-transcript 0.7, il n'en voit plus aucun, sans erreur.

  .venv/bin/python -I service/tests/test_madd.py      (demande models/hisnlabs-tajweed-v2 : ./scripts/download_models.sh)
"""
import sys
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
MODELE = RACINE / "models" / "hisnlabs-tajweed-v2"
sys.path[:0] = [str(MODELE), str(RACINE / "core"), str(RACINE / "service")]


@unittest.skipUnless((MODELE / "imam.py").exists(), "modèle absent : ./scripts/download_models.sh")
class Madd(unittest.TestCase):
    def genres(self, sourate, verset):
        import imam
        from quran_transcript import Aya
        return [u.kind for u in imam.expected(Aya(sourate, verset).get().uthmani.split(" ")).units]

    def test_madd_attendus(self):
        for sourate, verset in ((1, 2), (1, 7), (2, 1)):
            self.assertIn("madd", self.genres(sourate, verset), f"aucun madd attendu en {sourate}:{verset}")

    def test_qalqala_attendue(self):
        self.assertIn("qalqalah", self.genres(112, 1))

    def test_regularite_confirmee_par_la_duree(self):
        """2:4, deux munfasil : 2 temps puis 4. Aussi longs l'un que l'autre, c'est un mauvais comptage du modèle, pas une faute"""
        import imam
        import numpy as np
        from salam_service import moteur
        origine, entier = moteur.entendre, imam.expected(list(moteur.mots_du_verset(2, 4))).phonemes
        inegal = entier.replace("مَااااءُ", "مَااءُ", 1)
        self.assertNotEqual(inegal, entier)

        def temps(entendu, durees):
            t, out, k, i = 0.0, [], 0, 0
            while i < len(entendu):
                j = i
                while j < len(entendu) and entendu[j] == "ا":
                    j += 1
                n = j - i if entendu[j:j + 1] == "ء" else 0
                for _ in range(max(n, 1)):
                    out.append(t)
                    t += durees[k] / n if n else 0.1
                k, i = k + bool(n), i + max(n, 1)
            return [*out, t]

        try:
            for entendu, durees, attendu in ((entier, (0.8, 0.8), []), (inegal, (0.72, 0.78), []),
                                             (inegal, (0.3, 0.9), [(3, ["MonfaselMaddRule:uneven"])])):
                moteur.entendre = lambda *_: (entendu, [1.0] * len(entendu), temps(entendu, durees))
                mots = moteur.analyser(np.zeros(16000, np.float32), 2, 4)["mots"]
                self.assertEqual([(m["index"], m["regles"]) for m in mots if not m["ok"]], attendu, durees)
        finally:
            moteur.entendre = origine


if __name__ == "__main__":
    unittest.main()
