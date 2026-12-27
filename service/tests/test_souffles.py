"""Un souffle est jugé comme on le dit : s'arrêter sur « مِنۢ » fait entendre « min », pas « mim ».

  .venv/bin/python -I service/tests/test_souffles.py      (demande models/hisnlabs-tajweed-v2 : ./scripts/download_models.sh)
"""
import sys
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
MODELE = RACINE / "models" / "hisnlabs-tajweed-v2"
sys.path[:0] = [str(MODELE), str(RACINE / "core"), str(RACINE / "service")]


@unittest.skipUnless((MODELE / "imam.py").exists(), "modèle absent : ./scripts/download_models.sh")
class FinDeSouffle(unittest.TestCase):
    def analyser(self, entendu, **k):
        """le modèle remplacé par une écoute choisie, sûre d'elle"""
        import numpy as np
        from salam_service import moteur
        origine = moteur.entendre
        moteur.entendre = lambda *_: (entendu, [1.0] * len(entendu), [i * 0.1 for i in range(len(entendu) + 1)])
        try:
            return moteur.analyser(np.zeros(16000, np.float32), 2, 27, **k)["mots"]
        finally:
            moteur.entendre = origine

    def sons(self, *tranches):
        import imam
        from salam.souffles import Souffles
        from salam_service import moteur
        mots = Souffles(moteur.mots_du_verset(2, 27))
        return "".join(imam.expected(mots[a:b]).phonemes for a, b in tranches)

    def test_arret_sur_min(self):
        self.assertTrue(self.sons((0, 5)).endswith("هِمِن"))
        for entendu, k in ((self.sons((0, 5)), {"mot_fin": 5}),                      # arrêt au 5e mot, « مِنۢ »
                           (self.sons((0, 5), (4, 8)), {"mot_fin": 8})):              # arrêt, puis reprise sur le même mot
            mots = self.analyser(entendu, **k)
            self.assertEqual([m["regles"] for m in mots if not m["ok"]], [])
            self.assertIn("مِنۢ", [m["texte"] for m in mots])                       # le texte affiché reste celui du mushaf

    def test_mim_si_l_on_enchaine(self):
        self.assertIn("هِمِ۾۾۾بَع", self.sons((0, 8)))
        self.assertEqual([m["regles"] for m in self.analyser(self.sons((0, 8)), mot_fin=8) if not m["ok"]], [])

    def test_le_direct_situe_min(self):
        from salam_service import direct
        self.assertEqual(direct._phonemes("مِنۢ"), "مِن")
        self.assertEqual(direct._phonemes("مِنۢ", "warsh"), "مِن")

    def test_qalqala_oubliee_au_dernier_mot(self):
        """« ٱلْفَلَقِ » (113:1) : le dernier mot demande 0,95 de certitude, sauf pour la qalqala"""
        import numpy as np
        import imam
        from salam_service import moteur
        entier = imam.expected(list(moteur.mots_du_verset(113, 1))).phonemes
        self.assertTrue(entier.endswith("فَلَقڇ"))
        garde = {n: getattr(moteur, n) for n in ("entendre", "MIN_PROB", "MIN_PROB_JALI", "MIN_PROB_FIN", "FIN_PAR_REGLE")}
        moteur.MIN_PROB, moteur.MIN_PROB_JALI, moteur.MIN_PROB_FIN = 0.2, 0.5, 0.95
        try:
            for entendu, p, par_regle, attendu in ((entier[:-1], 0.5, {"qalqalah": 0.2}, [["qalqalah"]]), (entier[:-1], 0.5, {}, []),
                                                   (entier[:-1], 0.1, {"qalqalah": 0.2}, []), (entier, 0.5, {"qalqalah": 0.2}, []),
                                                   (entier.replace("فَلَقڇ", "فَنَقڇ"), 0.6, {"qalqalah": 0.2}, [])):
                moteur.FIN_PAR_REGLE = par_regle
                moteur.entendre = lambda *_: (entendu, [p] * len(entendu), [i * 0.1 for i in range(len(entendu) + 1)])
                mots = moteur.analyser(np.zeros(16000, np.float32), 113, 1)["mots"]
                self.assertEqual([m["regles"] for m in mots if not m["ok"]], attendu, (entendu, p, par_regle))
        finally:
            for n, x in garde.items():
                setattr(moteur, n, x)

    def test_souffle_coupe_dans_une_lettre_doublee(self):
        """« حَتَّىٰ » (97:5) tenu longtemps : la découpe tombe dans le t doublé, le souffle suivant commence par « tâ »"""
        import numpy as np
        import imam
        from salam_service import moteur
        origine, entier = moteur.entendre, imam.expected(list(moteur.mots_du_verset(97, 5))[2:]).phonemes
        self.assertTrue(entier.startswith("حَتتَاا"))
        try:
            for entendu, attendu in ((entier[3:], []), (entier.replace("حَتت", "حَت"), [["shadda"]])):
                moteur.entendre = lambda *_: (entendu, [1.0] * len(entendu), [i * 0.1 for i in range(len(entendu) + 1)])
                mots = moteur.analyser(np.zeros(16000, np.float32), 97, 5, mot_debut=3)["mots"]
                self.assertEqual([m["regles"] for m in mots if not m["ok"]], attendu, entendu)
        finally:
            moteur.entendre = origine


if __name__ == "__main__":
    unittest.main()
