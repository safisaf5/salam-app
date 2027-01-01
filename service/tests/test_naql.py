"""Warsh : dans « قُلَ اَعُوذُ » la hamza ne se prononce pas (naql), sauf si le récitant reprend son souffle juste avant.

  .venv/bin/python -I service/tests/test_naql.py      (demande models/hisnlabs-tajweed-v2 : ./scripts/download_models.sh)
"""
import sys
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
MODELE = RACINE / "models" / "hisnlabs-tajweed-v2"
sys.path[:0] = [str(MODELE), str(RACINE / "core"), str(RACINE / "service")]


@unittest.skipUnless((MODELE / "imam.py").exists(), "modèle absent : ./scripts/download_models.sh")
class Naql(unittest.TestCase):
    def mots(self, sourate, verset):
        import warsh
        from salam import texte_warsh
        return texte_warsh.mots_phonetiseur(warsh, " ".join(texte_warsh.verset(sourate, verset)))

    def sons(self, mots):
        import imam
        return imam.expected(mots, riwaya="warsh").phonemes

    def test_hamza_non_attendue(self):
        self.assertTrue(self.sons(self.mots(114, 1)).startswith("قُلَعُۥۥذُ"))
        self.assertIn("كُفُءَنَحَد", self.sons(self.mots(112, 4)))   # la hamza de kufu'an reste, celle d'ahad tombe

    def test_hamza_apres_une_reprise_de_souffle(self):
        import imam
        mots = self.mots(112, 4)
        entendu = self.sons(mots[:4]) + self.sons(mots[4:])          # arrêt après « كُفُؤاً », puis « أَحَدٌ »
        ref = imam.recited(mots, entendu, riwaya="warsh")
        self.assertEqual(ref.phonemes, entendu)
        self.assertEqual(ref.stops, [3])
        self.assertTrue(self.sons(mots[4:]).startswith("ءَحَد"))

    def test_mot_qui_donne_sa_voyelle_en_debut_de_souffle(self):
        # « قُلَ » ouvre le souffle et porte la voyelle du mot suivant : elle ne s'entend qu'une fois
        mots = self.mots(114, 1)
        self.assertEqual(self.sons(mots[:]), self.sons(mots))
        self.assertTrue(self.sons(mots[1:]).startswith("ءَعُۥۥذُ"))

    def test_mot_affiche_avec_sa_hamza(self):
        self.assertEqual(self.mots(114, 1).pleins[:2], ["قُلَ", "أَعُوذُ"])

    def test_madd_badal_apres_un_naql(self):
        # « مِنَ اٰيَةٍ » (2:105), le modèle remplacé par une écoute choisie : le badal tenu 2 ou 4 temps est juste
        import numpy as np
        from salam import texte_warsh
        from salam_service import moteur
        texte = " ".join(texte_warsh.verset(2, 105))
        juste = self.sons(self.mots(2, 105))
        self.assertIn("مِنَاايَتِ", juste)
        origine = moteur.entendre
        try:
            for alifs in (2, 4):
                son = juste.replace("مِنَاايَتِ", "مِنَ" + "ا" * alifs + "يَتِ")
                moteur.entendre = lambda *_: (son, [1.0] * len(son), [i * 0.1 for i in range(len(son) + 1)])
                mot = moteur.analyser(np.zeros(16000, np.float32), 2, 105, riwaya="warsh", texte_warsh=texte)["mots"][3]
                self.assertEqual((mot["texte"], mot["remarques"]), ("ءَايَةٍ", []))
        finally:
            moteur.entendre = origine


@unittest.skipUnless((MODELE / "imam.py").exists(), "modèle absent : ./scripts/download_models.sh")
class Souffle(unittest.TestCase):
    """Ce qui change quand le récitant reprend son souffle au milieu du verset. Contrôlé le 26.12.2026 avec les points du mushaf
    et avec une deuxième bibliothèque (quranic-phonemizer) sur les 77 000 mots."""
    mots, sons = Naql.mots, Naql.sons

    def fin(self, sourate, verset, n):
        return self.sons(self.mots(sourate, verset)[:n])

    def test_arret_sur_un_mot_lie_au_suivant(self):
        for sourate, verset, n, son in ((2, 12, 3, "لَهُم"), (2, 5, 5, "عَلَيهِم"), (2, 10, 6, "فِۦۦ"), (5, 3, 44, "عَلَاا"),
                                        (2, 24, 11, "تَحتِهَاا"), (2, 268, 15, "ءُلُۥۥ"), (54, 16, 4, "وَنُذُر")):
            self.assertTrue(self.fin(sourate, verset, n).endswith(son), f"{sourate}:{verset} {self.fin(sourate, verset, n)[-12:]}")

    def test_ya_qui_fait_partie_du_mot(self):
        self.assertTrue(self.fin(2, 25, 4).endswith("يَستَحيِۦۦ"))
        self.assertTrue(self.fin(12, 101, 14).endswith("وَلِييِۦۦ"))

    def test_lecture_suivie_inchangee(self):
        self.assertIn("فِلَرضِ", self.sons(self.mots(2, 10)[:]))
        self.assertIn("لَهُمُۥۥ", self.sons(self.mots(2, 12)[:]))

    def test_debut_de_souffle_sur_une_hamzat_wasl(self):
        for sourate, verset, k, son in ((2, 50, 6, "ءِتتَخَ"), (10, 79, 2, "ءِۦۦتُۥۥ"), (33, 11, 1, "ءُبڇتُلِ"), (43, 18, 7, "ءَءُشهِ"), (1, 1, 0, "ءَلحَمد")):
            debut = self.sons(self.mots(sourate, verset)[k:])
            self.assertTrue(debut.startswith(son), f"{sourate}:{verset} {debut[:10]}")


@unittest.skipUnless((MODELE / "imam.py").exists(), "modèle absent : ./scripts/download_models.sh")
class DeuxHamzas(unittest.TestCase):
    """La 2e de deux hamzas devient un ya ou un waw en Warsh. Prononciations contrôlées le 24.12.2026 sur Talqin Warsh."""
    mots, sons = Naql.mots, Naql.sons

    def test_ya_apres_une_kasra_waw_apres_une_damma(self):
        for sourate, verset, son in ((21, 98, "ءِيَاالِهَت"), (26, 3, "ءِيَاايَت"), (2, 233, "ءِيَوَك"), (12, 76, "ءِيَخِۦۦهِ"),
                                     (7, 99, "ءُوَصَب"), (12, 43, "َءُوَفتُ"), (33, 50, "ءُوَييي")):
            self.assertIn(son, self.sons(self.mots(sourate, verset)[:]), f"{sourate}:{verset}")

    def test_hamza_apres_une_reprise_de_souffle(self):
        self.assertTrue(self.sons(self.mots(21, 98)[3:]).startswith("ءَاالِهَت"))
        self.assertTrue(self.sons(self.mots(26, 3)[6:]).startswith("ءَاايَت"))
        self.assertEqual(self.mots(21, 98).pleins[3], "ءَالِهَةًۭ")

    def test_madd_badal_et_ya_tolere(self):
        # 26:3, le modèle remplacé par une écoute choisie : « â » de 2 ou 4 temps, et l'écriture sans ya que v14 a apprise
        import numpy as np
        from salam import texte_warsh
        from salam_service import moteur
        juste, texte = self.sons(self.mots(26, 3)[:]), " ".join(texte_warsh.verset(26, 3))
        origine = moteur.entendre
        try:
            for dit in ("ءِيَاايَت", "ءِيَاااايَت", "ءَِاايَت", "ءِءَاايَت"):
                son = juste.replace("ءِيَاايَت", dit)
                moteur.entendre = lambda *_: (son, [1.0] * len(son), [i * 0.1 for i in range(len(son) + 1)])
                mot = moteur.analyser(np.zeros(16000, np.float32), 26, 3, riwaya="warsh", texte_warsh=texte)["mots"][6]
                self.assertEqual((mot["texte"], mot["remarques"]), ("ءَايَةًۭ", []), dit)
        finally:
            moteur.entendre = origine

    def test_petit_ya(self):
        mots = self.mots(27, 37)                                                  # « ءَاتَىٰنِيَ ٱللَّهُ »
        self.assertIn("ءَااتَاانِيَللَااهُ", self.sons(mots[:]))
        self.assertTrue(self.sons(mots[6:8]).endswith("ءَااتَاااان"))                 # à l'arrêt, le ya tombe

    def test_jamais_deux_voyelles_de_suite(self):
        from salam import texte_warsh
        for sourate in (21, 26, 27, 112, 114):
            for verset in range(1, texte_warsh.nombre_versets(sourate) + 1):
                self.assertNotRegex(self.sons(self.mots(sourate, verset)[:]), "[\u064E-\u0650]{2}", f"{sourate}:{verset}")


@unittest.skipUnless((MODELE / "imam.py").exists(), "modèle absent : ./scripts/download_models.sh")
class AlifLong(unittest.TestCase):
    """warsh.py (HisnLabs) prenait l'alif de « كَانَ » pour une hamzat wasl : « kana » était attendu au lieu de « kâna »."""
    mots, sons = Naql.mots, Naql.sons

    def attendus(self, *cas):
        for sourate, verset, son in cas:
            self.assertIn(son, self.sons(self.mots(sourate, verset)[:]), f"{sourate}:{verset}")

    def test_alif_long_apres_un_prefixe(self):
        self.attendus((110, 3, "كَاانَتَووَاابَاا"), (2, 9, "كَاانُۥۥيُكَذذِبُۥۥۥۥن"), (2, 22, "فَااتُۥۥبِسُۥۥرَت"), (6, 166, "وَاازِرَتُ"),
                      (90, 3, "وَوَاالِدِ"), (83, 3, "كَاالُۥۥهُم"), (17, 23, "كِلَااهُمَاا"), (12, 8, "ءَبَاانَاا"), (7, 25, "لِبَااسَ"),
                      (92, 13, "لَلَااخِرَتَ"), (15, 61, "جَااااااءَاالَلُۥۥط"), (65, 4, "وَللَااااااءِيَءِسنَ"))

    def test_vraie_hamzat_wasl(self):
        # la lettre d'après n'a pas de voyelle à elle, ou l'article a pris celle d'une hamza
        self.attendus((1, 4, "وَءِييَااكَ"), (2, 188, "وَلحَجج"), (7, 160, "فَ۾۾۾بَجَسَت"), (8, 59, "فَ۾۾۾بِذ"), (2, 186, "فَلَاانَ"),
                      (55, 8, "وَلَرضَوَضَعَهَاالِلَنَاااام"), (3, 167, "للَتتَبَعنَااكُم"), (64, 6, "وَستَغنَ"), (16, 128, "وَللَذِۦۦنَ"))

    def test_alif_muet(self):
        self.attendus((5, 30, "ءَنَبِبَااسِطِ"), (12, 73, "تَللَااهِ"), (18, 37, "لَااكِننننَهُو"), (18, 31, "عَلَلَرَااااااءِك"),
                      (12, 6, "لَحَاادِۦۦثِ"), (63, 8, "لَعَززُ"), (17, 12, "وَجَعَلنَللَيلَ"))
        self.assertTrue(self.sons(["أَنَا۠"]).endswith("نَاا"))                        # à l'arrêt, « anâ » garde son alif

    def test_mot_affiche_comme_dans_le_texte(self):
        self.assertEqual([self.mots(110, 3).pleins[-2], self.mots(90, 3).pleins[0][:-1]], ["كَانَ", "وَوَالِدٍ"])

    def test_modele_qui_a_appris_les_anciennes_cibles(self):
        # v14 écrit « kana » même quand le récitant dit « kâna » : on le juge avec ce qu'il a appris
        import json
        import tempfile
        import warsh
        from salam import texte_warsh
        appris = lambda s, v: self.sons(texte_warsh.mots_phonetiseur(warsh, " ".join(texte_warsh.verset(s, v)), alifs_longs=False)[:])
        self.assertIn("كَنَتَووَاابَاا", appris(110, 3))
        self.assertIn("ءَنَبِبَسِطِ", appris(5, 30))                                    # « anâ » en trop : corrigé pour tous les modèles
        self.assertIn("وَلَرضَوَضَعَهَاالِلَنَاااام", appris(55, 8))
        self.assertTrue(texte_warsh.alifs_longs_appris(MODELE))                          # HisnLabs n'a jamais vu ces cibles
        with tempfile.TemporaryDirectory() as d:
            for infos, attendu in (({"riwaya": "warsh", "date": "2026-12-18"}, False), ({"riwaya": "warsh", "date": "2026-12-25"}, True),
                                   ({"riwaya": "hafs", "date": "2026-12-17"}, True)):
                (Path(d) / "entrainement.json").write_text(json.dumps(infos))
                self.assertEqual(texte_warsh.alifs_longs_appris(Path(d)), attendu, infos)

    def test_celles_qui(self):
        # « allâtî », écrit dans le Complexe comme « allatî » (« celle qui ») : seul le mot suivant les distingue
        self.attendus((4, 15, "وَللَااتِۦۦيَااتِۦۦنَ"), (4, 23, "للَااتِۦۦۦۦۦءَرضَعنَكُم"), (4, 23, "للَااتِۦۦفِۦۦحُجُۥۥرِكُم"), (4, 23, "للَااتِۦۦدَخَلتُ"),
                      (4, 34, "وَللَااتِۦۦتَخَاافُۥۥنَ"), (4, 126, "للَااتِۦۦلَااتُۥۥتُۥۥنَهُن"), (12, 50, "للَااتِۦۦقَططَعنَ"), (24, 58, "للَااتِۦۦلَاايَرجُۥۥنَ"),
                      (33, 50, "للَااتِۦۦۦۦۦءَااتَيتَ"), (33, 50, "للَااتِۦۦهَااجَرنَ"))
        from salam import texte_warsh as tw
        trouves = [(s, v, m) for s in range(1, 115) for v in range(1, tw.nombre_versets(s) + 1)
                   for t in [" ".join(tw.verset(s, v))] for m in tw._ALLATI.finditer(t)]
        self.assertEqual(len(trouves), 10)                                               # les 68 autres sont au singulier
        self.assertIn("للَتِۦۦوَقُۥۥدُهَ", self.sons(self.mots(2, 23)[:]))

    def test_celles_qui_deux_longueurs_pour_un_modele_d_avant(self):
        import numpy as np
        from salam import texte_warsh
        from salam_service import moteur
        juste = self.sons(self.mots(4, 15)[:])
        court = juste.replace("للَااتِ", "للَتِ")
        origine, appris = moteur.entendre, texte_warsh.alifs_longs_appris
        try:
            for longs, son, attendu in ((True, juste, True), (True, court, False), (False, juste, True), (False, court, True)):
                texte_warsh.alifs_longs_appris = lambda _: longs
                moteur.entendre = lambda *_: (son, [1.0] * len(son), [i * 0.1 for i in range(len(son) + 1)])
                mot = moteur.analyser(np.zeros(16000, np.float32), 4, 15, riwaya="warsh", texte_warsh=" ".join(texte_warsh.verset(4, 15)))["mots"][0]
                self.assertEqual(mot["ok"], attendu, (longs, son[:12], mot))
        finally:
            moteur.entendre, texte_warsh.alifs_longs_appris = origine, appris

    def test_u_long_sans_signe(self):
        self.attendus((17, 7, "لِيَسُۥۥۥۥۥۥءُۥۥوُجُۥۥهَكُم"))                                        # « li-yasû'û »

    def test_naql_apres_les_lettres_isolees(self):
        # 29:1, « alif lâm mîma hasiba » ; après une reprise de souffle, la hamza se dit
        import warsh
        from salam import texte_warsh as tw
        mots = tw.mots_phonetiseur(warsh, " ".join(tw.verset(29, 1)), lettres=("الٓمٓ",))
        self.assertTrue(self.sons(mots[:]).startswith("ءَلِفلَااااااممممِۦۦۦۦۦۦمَحَسِبَ"))
        self.assertTrue(self.sons(mots[1:]).startswith("ءَحَسِبَ"))
        versets = [(s, v) for s in range(1, 115) for v in range(1, tw.nombre_versets(s) + 1)]
        self.assertEqual([x for x in versets if tw._NAQL_LETTRES.search(" ".join(tw.verset(*x)))], [(29, 1)])

    def test_kasra_ecrite_par_un_point(self):
        # « sî'a », « sî'at » ; v14 les a appris sans voyelle
        import warsh
        from salam import texte_warsh as tw
        for sourate, verset, juste, appris in ((11, 76, "سِۦۦۦۦۦۦءَبِهِم", "سيءَبِهِم"), (29, 33, "سِۦۦۦۦۦۦءَبِهِم", "سيءَبِهِم"), (67, 28, "سِۦۦۦۦۦۦءَتوُج", "سيءَتوُج")):
            for longs, son in ((True, juste), (False, appris)):
                mots = tw.mots_phonetiseur(warsh, " ".join(tw.verset(sourate, verset)), alifs_longs=longs)
                self.assertIn(son, self.sons(mots[:]), (sourate, verset, longs))

    def test_cibles_d_entrainement(self):
        # training/affiner.py et pipelines/warsh_eval.py passent par pour_phonetiseur
        import imam
        import warsh
        from salam import texte_warsh
        for sourate, verset in ((110, 3), (5, 30), (18, 31), (92, 13)):
            texte = " ".join(texte_warsh.verset(sourate, verset))
            lus = warsh.phrase([w for w, _ in warsh.words(texte_warsh.pour_phonetiseur(texte))])
            self.assertEqual(imam.expected(lus, riwaya="warsh").phonemes, self.sons(self.mots(sourate, verset)))


@unittest.skipUnless((MODELE / "imam.py").exists(), "modèle absent : ./scripts/download_models.sh")
class Taqlil(unittest.TestCase):
    """Ces versets faisaient tomber le phonétiseur : une lettre en taqlil y restait sans voyelle."""

    def test_versets_lus(self):
        import imam
        import warsh
        from salam import texte_warsh
        for sourate, verset, son in ((79, 23, "نَاادَاا"), (93, 4, "لُۥۥلَاا"), (2, 38, "نَاار"), (9, 12, "ءَءِممممَ")):
            mots = texte_warsh.mots_phonetiseur(warsh, " ".join(texte_warsh.verset(sourate, verset)))
            self.assertIn(son, imam.expected(mots[:], riwaya="warsh").phonemes, f"{sourate}:{verset}")

    def test_ecritures_rares(self):
        """Prononciations contrôlées le 23.12.2026 sur 11 récitants Warsh (mp3quran), avec deux modèles."""
        import imam
        import warsh
        from salam import texte_warsh
        for sourate, verset, son in ((7, 122, "ءَاامَ"), (20, 70, "ءَاامَ"), (26, 48, "ءَاامَ"), (43, 58, "ءَاالِهَتُنَاا"),
                                     (43, 58, "جَدَلَ۾۾۾بَل"), (19, 18, "لِيَهَبَلَك"), (53, 49, "عَاادَللُۥۥلَاا")):
            mots = texte_warsh.mots_phonetiseur(warsh, " ".join(texte_warsh.verset(sourate, verset)))
            self.assertIn(son, imam.expected(mots[:], riwaya="warsh").phonemes, f"{sourate}:{verset}")

    def test_hamzat_wasl_en_damma(self):
        import imam
        import warsh
        from salam import texte_warsh
        for sourate, verset, son in ((2, 39, "ءِۦۦلَذكُرُۥۥ"), (2, 57, "قُلنَدڇخُلُۥۥ"), (7, 54, "ءُدڇعُۥۥ"),
                                     (23, 44, "ءَءُممممَ"), (43, 18, "ثَنَءُشهِدُۥۥ")):
            mots = texte_warsh.mots_phonetiseur(warsh, " ".join(texte_warsh.verset(sourate, verset)))
            self.assertIn(son, imam.expected(mots[:], riwaya="warsh").phonemes, f"{sourate}:{verset}")

    def test_tous_les_versets_sont_lus(self):
        from multiprocessing import Pool
        from salam import texte_warsh
        versets = [(s, v) for s in range(1, 115) for v in range(1, texte_warsh.nombre_versets(s) + 1)]
        self.assertEqual(len(versets), 6214)
        with Pool(6) as p:
            refus = [sv for sv, lu in zip(versets, p.map(_lu, versets, chunksize=100)) if not lu]
        self.assertEqual(refus, [])


def _lu(sv) -> bool:
    import imam
    import warsh
    from salam import texte_warsh
    try:
        return bool(imam.expected(texte_warsh.mots_phonetiseur(warsh, " ".join(texte_warsh.verset(*sv)))[:], riwaya="warsh").phonemes)
    except Exception:  # noqa: BLE001  phonétiseur
        return False


if __name__ == "__main__":
    unittest.main()
