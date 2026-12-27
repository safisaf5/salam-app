import json
import sys
import tempfile
import unicodedata
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from salam import mutashabihat, ra_lam, taxonomie, texte, texte_warsh, waqf  # noqa: E402


class TestRa(unittest.TestCase):
    def attendu(self, mot, **kw):
        return [r["attendu"] for r in ra_lam.regle_ra(mot, **kw)]

    def test_voyelles(self):
        self.assertEqual(self.attendu("رَبِّ"), ["tafkhim"])
        self.assertEqual(self.attendu("رِجَالٌ"), ["tarqiq"])
        self.assertEqual(self.attendu("رُسُلُ"), ["tafkhim"])

    def test_sakin(self):
        self.assertEqual(self.attendu("مَرْيَمَ"), ["tafkhim"])
        self.assertEqual(self.attendu("فِرْعَوْنَ"), ["tarqiq"])
        self.assertEqual(self.attendu("مِرْصَادًا"), ["tafkhim"])   # isti'la après
        self.assertEqual(self.attendu("قِرْطَاسٍ"), ["tafkhim"])
        self.assertEqual(self.attendu("فِرْقٍ"), ["les_deux"])

    def test_wasl(self):
        self.assertEqual(self.attendu("ٱرْجِعُوٓا"), ["tafkhim"])    # kasra de liaison

    def test_waqf(self):
        self.assertEqual(self.attendu("ٱلْقَدْرِ", en_waqf=False), ["tarqiq"])
        self.assertEqual(self.attendu("خَيْرٌ", en_waqf=True), ["tarqiq"])   # ya sakina avant
        self.assertEqual(self.attendu("ٱلنَّهَارُ", en_waqf=True), ["tafkhim"])


class TestLam(unittest.TestCase):
    def test_allah(self):
        self.assertIsNone(ra_lam.regle_lam_allah("بِسْمِ"))
        self.assertEqual(ra_lam.regle_lam_allah("ٱللَّهِ", "بِسْمِ")["attendu"], "tarqiq")
        self.assertEqual(ra_lam.regle_lam_allah("وَٱللَّهُ")["attendu"], "tafkhim")
        self.assertEqual(ra_lam.regle_lam_allah("لِلَّهِ")["attendu"], "tarqiq")
        self.assertEqual(ra_lam.regle_lam_allah("بِٱللَّهِ")["attendu"], "tarqiq")
        self.assertEqual(ra_lam.regle_lam_allah("ٱللَّهُ", None)["attendu"], "tafkhim")
        self.assertEqual(ra_lam.regle_lam_allah("ٱللَّهُ", "قَالَ")["attendu"], "tafkhim")
        self.assertIsNone(ra_lam.regle_lam_allah("ٱللَّهْوِ"))


class TestWaqf(unittest.TestCase):
    def setUp(self):
        # Al-Baqara 2 : « ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ »
        self.mots = waqf.decouper_passage(["ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ"])

    def test_decoupage(self):
        self.assertEqual(len(self.mots), 7)
        self.assertEqual(self.mots[3].signe, "muanaqa")
        self.assertEqual(self.mots[4].signe, "muanaqa")
        self.assertTrue(self.mots[-1].fin_verset)

    def test_muanaqa(self):
        r = waqf.evaluer(self.mots, [(3, 4), (4, 5)])
        self.assertEqual([x.code for x in r], ["waqf.mauvais_arret"])

    def test_reprise_hors_signe(self):
        r = waqf.evaluer(self.mots, [(1, 2)])
        self.assertEqual([x.code for x in r], ["ibtida.mauvaise_reprise"])
        self.assertEqual(waqf.evaluer(self.mots, [(1, 0)]), [])   # reprise en arrière : correct

    def test_pauses(self):
        recite = [(0, 0.0), (1, 0.6), (2, 1.2), (3, 1.8), (4, 4.5), (5, 5.1), (4, 5.7)]
        self.assertEqual(waqf.detecter_pauses(recite), [(3, 4), (5, 4)])


class TestMutashabihat(unittest.TestCase):
    def test_verifier(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump([{"versets": ["2:35", "7:19"]}], f)
        idx = mutashabihat.charger_groupes(f.name)
        self.assertEqual(mutashabihat.verifier("2:35", "7:19", idx)["code"], "mem.verset_semblable")
        self.assertIsNone(mutashabihat.verifier("2:35", "2:36", idx))


class TestTaxonomie(unittest.TestCase):
    def test_validation(self):
        ok = {"clip": "a.opus", "riwaya": "hafs", "sourate": 1, "verset": 1, "mot": 1, "type": "noun.ikhfa",
              "attendu": "ikhfa", "gravite": "khafi", "annotateur": "SA", "certitude": "sur"}
        self.assertEqual(taxonomie.valider_annotation(ok), [])
        self.assertTrue(taxonomie.valider_annotation({**ok, "type": "inconnu"}))
        self.assertEqual(taxonomie.famille("ra"), 8)


class TestTextes(unittest.TestCase):
    def test_tanzil_signes(self):
        mots = waqf.decouper_passage([texte.verset(2, 2)])
        self.assertEqual([m.signe for m in mots].count("muanaqa"), 2)
        self.assertEqual(len(mots), 7)

    def test_basmala_retiree(self):
        self.assertFalse(texte.verset(2, 1).startswith("بِسْمِ"))


class TestHabti(unittest.TestCase):
    # 83:35 (Warsh) : arrêt d'al-Habti après « الأرائك », pas en fin du verset 34
    mots = texte_warsh.mots_passage(83, 34, 36)

    def test_arret_sur_sah(self):
        self.assertEqual(self.mots[7].signe, "habti")
        self.assertEqual(waqf.evaluer(self.mots, [(7, 8)]), [])

    def test_fin_de_verset_sans_sah(self):
        rem = waqf.evaluer(self.mots, [(5, 6)])
        self.assertEqual([r.code for r in rem], ["waqf.hors_habti"])


class TestNaql(unittest.TestCase):
    """Warsh : la voyelle de la hamza passe sur la consonne d'avant, et la hamza ne se prononce pas (« قُلَ اَعُوذُ » se dit
    « qula'ûdhu »). Le mot traduit commence alors par sa voyelle, sans lettre de hamza."""

    def mots(self, sourate, verset):
        return self.nfc(texte_warsh.pour_phonetiseur(" ".join(texte_warsh.verset(sourate, verset)))).split(" ")

    def nfc(self, texte):  # l'ordre chadda / voyelle ne compte pas
        return unicodedata.normalize("NFC", texte)

    def test_apres_une_voyelle_passee(self):
        self.assertEqual(self.mots(114, 1)[:2], ["قُلْ", "َعُوذُ"])
        self.assertEqual(self.mots(113, 1)[:2], ["قُلْ", "َعُوذُ"])
        self.assertEqual(self.mots(2, 268)[7:9], ["فَقَد", "ُوتِيَ"])
        self.assertEqual(self.mots(2, 119)[9:11], ["قُلْ", self.nfc("ِنَّ")])

        self.assertEqual(self.mots(27, 38)[:2], ["ٱرْجِعْ", "ِلَيْهِمْ"])

    def test_apres_un_tanwin(self):
        # le tanwin reste : son noun porte la voyelle de la hamza (kufu'ane-ahad)
        self.assertEqual(self.mots(112, 4)[-2:], ["كُفُؤاً", "َحَدٌۭ"])

    def test_hamza_suivie_d_un_alif(self):
        self.assertEqual(self.mots(2, 105)[2:4], ["مِنْ", "َايَةٍ"])

    def test_deux_naql_de_suite(self):
        self.assertEqual(self.mots(2, 105)[4], "َوْ")                # « اٰيَةٍ اَوْ » : après le tanwin du mot déjà fondu

    def test_naql_dans_le_mot(self):
        self.assertEqual(self.mots(7, 97)[0], "أَوَمِنَ")

    def test_vraie_hamza_gardee(self):
        self.assertEqual(self.mots(1, 6)[2], "أَنْعَمْتَ")           # même voyelle avant (ٱلذِينَ), mais pas de naql
        self.assertEqual(self.mots(2, 3)[3:5], ["أُنزِلَ", "إِلَيْكَ"])
        self.assertEqual(self.mots(2, 8)[3], "ءَامَنُواْ")
        self.assertEqual(self.mots(2, 13)[8:12], ["ِلَىٰ", "شَيَٰطِينِهِمْ", "قَالُوٓاْ", self.nfc("إِنَّا")])   # les deux dans le même verset

    def test_hamza_en_debut_de_souffle(self):
        # rien ne précède le mot : la hamza se prononce, même si le mushaf l'écrit en naql avec la fin du verset d'avant
        self.assertEqual(self.mots(2, 106)[0], "أَلَمْ")
        self.assertEqual(texte_warsh.pour_phonetiseur(texte_warsh.verset(114, 1)[1]), "أَعُوذُ")

    def test_hamza_gardee_sur_demande(self):
        texte = " ".join(texte_warsh.verset(114, 1))
        self.assertEqual(texte_warsh.pour_phonetiseur(texte, naql=False).split(" ")[:2], ["قُلَ", "أَعُوذُ"])

    def test_versets_touches(self):
        versets = [" ".join(texte_warsh.verset(s, v)) for s in range(1, 115)
                   for v in range(1, texte_warsh.nombre_versets(s) + 1)]
        self.assertEqual(sum(texte_warsh.pour_phonetiseur(t) != texte_warsh.pour_phonetiseur(t, naql=False)
                             for t in versets), 1456)   # dont 15:61 et 54:41, « جَآءَ ءَالَ »


class Taqlil(unittest.TestCase):
    """Le signe U+065C sous une lettre remplace sa fatha ; sous l'alif de début de mot, il marque une hamzat wasl."""

    def test_la_lettre_garde_sa_voyelle(self):
        lu = lambda s, v: texte_warsh.pour_phonetiseur(" ".join(texte_warsh.verset(s, v))).split(" ")
        self.assertIn("فَنَادَىٰ", lu(79, 23))
        self.assertEqual(lu(93, 4)[-1][-4:], "لَىٰ")   # ٱلُولَىٰ
        self.assertTrue(any(m.startswith("أَئِم") for m in lu(9, 12)))   # et non « أَيَمَّةَ »

    def test_plus_aucun_signe_ni_lettre_sans_voyelle(self):
        for s in range(1, 115):
            for v in range(1, texte_warsh.nombre_versets(s) + 1):
                lu = texte_warsh.pour_phonetiseur(" ".join(texte_warsh.verset(s, v)))
                self.assertNotIn("\u065C", lu)
                self.assertNotRegex(lu, "[ب-غف-ي]ىٰ", f"{s}:{v}")   # « نَادىٰ » faisait tomber le phonétiseur


class WaslEnDamma(unittest.TestCase):
    """U+0878 : hamzat wasl d'un verbe qui commence par « u » (« يَٰبَنِےٓ إِسْرَآءِيلَ ࡸَذْكُرُواْ »), muette quand un mot précède."""

    def mots(self, sourate, verset):
        return texte_warsh.pour_phonetiseur(" ".join(texte_warsh.verset(sourate, verset))).split(" ")

    def test_hamzat_wasl(self):
        self.assertIn("ٱذْكُرُواْ", self.mots(2, 39))
        self.assertIn("ٱدْخُلُواْ", self.mots(2, 57))
        self.assertEqual(self.mots(7, 54)[0], "ٱدْعُواْ")          # début de verset

    def test_vraies_hamzas(self):
        self.assertTrue(any(m.startswith("أُم") for m in self.mots(23, 44)))   # « جَآءَ اُمَّةً » : hamza d'un nom, pas de wasl
        self.assertEqual(sum(m.startswith("َأُشْهِد") for m in self.mots(43, 18)), 1)   # « أَأُشْهِدُواْ », deux hamzas, naql après le tanwin


if __name__ == "__main__":
    unittest.main()
