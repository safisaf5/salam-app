"""Texte Warsh du Complexe du roi Fahd (KFGQPC, UthmanicWarsh v3.0), via https://github.com/quran-ws/quran-text
(dépôt CC BY 4.0 ; texte soumis aux conditions du KFGQPC).

Le seul signe d'arrêt de ce texte est « صه » (U+08CC, 9 946 occurrences) : c'est très probablement le système de
waqf d'al-Habti suivi au Maroc (9 945 positions selon le décompte d'al-Ajili). À valider sur un échantillon contre le
Mushaf Mohammadi imprimé avant d'en faire une référence.

Numérotation Warsh (comptage médinois dernier, 6 214 versets) : elle diffère de Hafs (6 236).
"""
from __future__ import annotations

from bisect import bisect_right
from functools import lru_cache
import json
from pathlib import Path

from . import souffles
from .waqf import Mot

FICHIER = Path(__file__).parent / "donnees" / "warsh-kfgqpc.json"


@lru_cache(maxsize=1)
def _donnees():
    d = json.loads(FICHIER.read_text(encoding="utf-8"))
    sah = {i for i, t in d["marks"] if d["mark_types"][t]["kind"] == "sah"}
    return d, sah


def _bornes(sourate: int, verset: int) -> tuple[int, int]:
    d, _ = _donnees()
    s = d["surahs"][sourate - 1]
    if not 1 <= verset <= s["ayah_count"]:
        raise KeyError(f"{sourate}:{verset} (Warsh)")
    k = s["first_ayah"] + verset - 1
    debut = d["ayah_starts"][k]
    fin = d["ayah_starts"][k + 1] if k + 1 < len(d["ayah_starts"]) else len(d["words"])
    return debut, fin


def verset(sourate: int, numero: int) -> list[str]:
    d, _ = _donnees()
    a, b = _bornes(sourate, numero)
    return d["words"][a:b]


def mots_passage(sourate: int, de: int, a: int) -> list[Mot]:
    """Mots du passage avec les arrêts d'al-Habti (signe « صه », noté 'habti')."""
    d, sah = _donnees()
    out: list[Mot] = []
    for n in range(de, a + 1):
        debut, fin = _bornes(sourate, n)
        for i in range(debut, fin):
            out.append(Mot(d["words"][i], "habti" if i in sah else None, i == fin - 1))
    return out


def nombre_versets(sourate: int) -> int:
    return _donnees()[0]["surahs"][sourate - 1]["ayah_count"]


def verset_du_mot(index_global: int) -> tuple[int, int]:
    """(sourate, verset) du mot d'index global donné."""
    d, _ = _donnees()
    k = bisect_right(d["ayah_starts"], index_global) - 1
    s = bisect_right([x["first_ayah"] for x in d["surahs"]], k)
    return s, k - d["surahs"][s - 1]["first_ayah"] + 1


# Le texte KFGQPC Warsh v3 écrit l'alif de début de mot avec des lettres propres (U+0870-0879) : suivies d'un signe
# de wasl (U+06EC, U+065C ou U+0888) c'est une hamzat wasl, sinon une hamza ordinaire (avec sa voyelle). Le
# phonétiseur Warsh (warsh.py, quran_transcript) ne connaît que l'écriture courante : on traduit avant de phonétiser.
# Vérifié le 2026-12-14 sur Kazabri et Kouchi (mp3quran) : voir pipelines/warsh_eval.py.
import re as _re  # noqa: E402

# U+0878 suivi d'une fatha est aussi une hamzat wasl, celle d'un verbe qui commence par « u » (« إِسْرَآءِيلَ ࡸَذْكُرُواْ ») ; la
# fatha rappelle la voyelle du mot d'avant. Sans fatha, une seule fois (23:44, « جَآءَ ࡸمَّةࣰ ») : c'est la hamza de أُمَّة.
_WASL = _re.compile("[\u0870-\u0879][\u065C\u06EC\u0888]+|\u0878\u064E")
_HAMZA = str.maketrans({"ࡰ": "أَ", "ࡲ": "أُ", "ࡳ": "أُ",
                        "ࡴ": "إِ", "ࡶ": "أ", "ࡸ": "أُ", "ࡹ": "إ",
                        "ࢇ": None, "࢈": None, "۬": None, "ٜ": None, "‏": None,
                        "\u08F0": "\u064B\u06ED", "\u08F1": "\u064C\u06ED", "\u08F2": "\u064D\u06ED"})


# Naql : la voyelle de la hamza passe sur la consonne d'avant et la hamza ne se prononce pas (« قُلَ اَعُوذُ » se dit
# « qula'ûdhu »). Le texte écrit alors l'alif avec ces mêmes lettres (U+0870-0874), sans signe de wasl, ou « اٰ » pour
# hamza + alif (« مِنَ اٰيَةٍ »), et le mot d'avant finit par la voyelle passée ou par un tanwin. Une hamza prononcée est
# toujours écrite أ, إ ou ءَا. En début de verset il n'y a rien avant : la hamza se prononce.
_VOYELLE = {"ࡰ": "\u064E", "ࡲ": "\u064F", "ࡳ": "\u064F", "ࡴ": "\u0650", "اٰ": "\u064E\u0627", "آ": "\u064E\u0627"}
_NAQL = _re.compile("(?:(?P<lettre>.)[\u064E\u064F\u0650](?P<muet>\u0627\u0652)?"
                    "|(?P<tanwin>[\u064B-\u064D\u08F0-\u08F2][\u0627\u0649\u064A\u06D2]?[\u06ED\u06E2]?))"
                    "(?P<blanc>\u200F? +)(?P<alif>[ࡰࡲࡳࡴ]|\u0627\u0670|\u0622)")
_NAQL_DANS_LE_MOT = _re.compile("(?<=[\u064E\u064F\u0650])[ࡰࡲࡳࡴ]")  # أَوَاَمِنَ (7:97)
# 29:1, « أَلَٓمِّٓ اَحَسِبَ » : le nom de la lettre (« mîm ») prend la voyelle de la hamza, « alif lâm mîma hasiba ». Son signe de madd
# cache ce naql à _NAQL. Aucune autre sourate : 3:1 (« أَلَٓمِّٓ اَ۬للَّهُ ») est une hamzat wasl
_NAQL_LETTRES = _re.compile("\\S+\u0645\u0651\u0650\u0653 \u0870(?!\u06EC)")
# « قُلَ اَفَاتَّخَذتُّم », « قُلَ اَبِاللَّهِ » : après la hamza de la question et son préfixe, l'alif est une hamzat wasl
_WASL_QUESTION = _re.compile("(?<= \u064E[بف][\u064E\u0650])\u0627(?=ل|.[\u064E\u064F\u0650]?\u0651)")


def _fondre_hamza(m) -> str:
    """La voyelle n'est écrite qu'une fois, au début du mot : « قُلْ َعُوذُ », « كُفُؤاً َحَدٌ ». La consonne d'avant reprend son
    soukoun, sauf ق ط ب ج د : le phonétiseur y entendrait une qalqala, qui n'existe pas quand la voyelle suit."""
    if m["tanwin"]:
        avant = m["tanwin"]
    else:
        avant = m["lettre"] + ("" if m["lettre"] in "قطبجد" else "\u0652") + (m["muet"] or "")
    return avant + m["blanc"] + _VOYELLE[m["alif"]]


# Deux hamzas qui se suivent d'un mot à l'autre, la 2e avec une fatha (« ࡰ۬لسَّمَآءِ ࡶَوِ », « نَشَآءُ ࡶَصَبْنَٰهُم ») : Warsh change la 2e
# en ya après une kasra, en waw après une damma (« as-samâ'i yawi », « nashâ'u wasabnâhum »). Le texte l'écrit avec un alif à
# part (U+0876), ou un point sur la ligne devant un « â » long (U+0887 : 21:98, 26:3). 26 fois, contrôlé le 24.12.2026 sur 67
# extraits de Talqin Warsh. Après une reprise de souffle, la hamza se prononce.
_IBDAL = _re.compile("(?<=[ءأؤئ\u0654\u0655])([\u064F\u0650])(\u200F? +)[\u0876\u0887](?=\u064E)")
_POINT = _re.compile("(?<!\\S)\u0887(?=\u064E\u0627)")

# Taqlil : un petit signe sous la lettre (U+065C) y remplace la fatha (« مُوسٜىٰ », « ࡲ۬لنّٜارِ »). Le phonétiseur n'a pas de
# signe pour cette voyelle penchée : on lui rend la fatha, sinon la lettre reste sans voyelle et il s'arrête (IndexError).
# Sous l'alif de début de mot (U+0870-0879), le même signe marque une hamzat wasl : voir _WASL.
_TAQLIL = _re.compile("(?<![\u0870-\u0879\u064E])(\u0670?)\u065C")
# Écritures rares que le phonétiseur ne lit pas, ou lit mal : (dans le texte, à lire). Prononciations contrôlées le
# 23.12.2026 en écoutant 11 récitants Warsh, sauf 9:12.
_RARES = (
    # 9:12 : le signe sous le ya allège ici une hamza en « i » ; écrit أَئِمَّة ailleurs
    ("\u0623\u064E\u064A\u065C", "\u0623\u064E\u0626\u0650"),
    # ءَاٰمَنتُم (7:122, 20:70, 26:48), ءَاٰلِهَتُنَا (43:58) : la 2e hamza est si légère qu'on n'entend qu'un « â »
    ("\u0621\u064E\u0876\u0670", "\u0621\u064E\u0627"),
    # 19:18, لِاَهَبَ : Warsh dit un ya, « li-yahaba »
    ("\u0644\u0650\u0627\u064E\u0647\u064E\u0628", "\u0644\u0650\u064A\u064E\u0647\u064E\u0628"),
    # 53:49, عَاداً اَ۬لُّاولٜىٰ : le tanwin se fond dans le lam, « ʿâdal-lûlâ »
    ("\u0870\u06EC\u0644\u0651\u064F\u0627", "\u0644\u0651\u064F"),
    # 43:58, جَدَلاَ بَلْ : le petit mim du tanwin manque dans le texte
    ("\u062C\u064E\u062F\u064E\u0644\u0627\u064E \u0628", "\u062C\u064E\u062F\u064E\u0644\u0627\u064E\u06E2 \u0628"),
    # 17:7, لِيَسُـُٔواْ : Nafi' lit « li-yasû'û » ; le « û » d'avant la hamza n'a pas de signe dans le texte (madd muttasil)
    ("\u0644\u0650\u064A\u064E\u0633\u064F\u0640\u0654", "\u0644\u0650\u064A\u064E\u0633\u064F\u06E5\u0653\u0640\u0654"),
    # 43:18, « إِنَٰثاً ࡸَشْهِدُواْ » : Nafi' lit deux hamzas, أَأُشْهِدُواْ, et non un verbe en hamzat wasl
    ("\u0878\u064E\u0634\u0652\u0647", "\u0870\u0623\u064F\u0634\u0652\u0647"),
)


# « allâtî » (« celles qui ») : le Complexe l'écrit comme « allatî » (« celle qui »), sans signe pour son « â » long. Seul le mot
# suivant les distingue. Dix fois (4:15, 4:23 trois fois, 4:34, 4:126, 12:50, 24:58, 33:50 deux fois) ; les 68 autres sont au singulier.
_ALLATI = _re.compile("(?<=ل)(?=تِ\u06D2\u0653? (?:يَاتِينَ|أَرْضَعْنَكُمْ|فِ\u06D2 حُجُورِكُم|دَخَلْتُم|تَخَافُونَ|لَا تُوتُونَ|قَط|لَا يَرْجُونَ"
                      "|ءَاتَيْتَ|هَاجَرْنَ))")


_IQLAB = {"\u064E": "\u064B", "\u064F": "\u064C", "\u0650": "\u064D"}  # voyelle + petit mim = tanwin d'iqlab

# Alif long ou alif muet. warsh.py (HisnLabs) prend pour une hamzat wasl tout alif placé après و ف ب ك ل : « كَانَ » devenait « كَٱنَ »,
# donc « kana ». Or la lettre qui suit une hamzat wasl n'a pas de voyelle à elle (« وَاسْتَغْفِرْ », « وَاتَّقُواْ ») : si elle en a une,
# l'alif est long (« كَانَ », « وَازِرَةٌ »). Seule exception, l'article qui a pris la voyelle d'une hamza (« وَالَارْضِ », « فَالَٰنَ »).
# Contrôlé le 24.12.2026 avec HisnLabs, qui n'a jamais vu nos cibles : eval/resultats/warsh-alif-long.md
_PREFIXE = "(?<!\\S)(?:أ?\u064E)?(?:[وفبكل][\u064E-\u0651]*){1,2}"
_VOYELLEE = "[\u0621-\u064A](?:[\u064E-\u0650](?!\u0651)|\u0627?[\u064B-\u064D])"
_ALIF_LONG = _re.compile(f"({_PREFIXE}(?<=[\u064E\u0651])\u0627)(?<!ل[\u064E\u0650]ل\u064E\u0627)"
                         f"(?!ل[\u064E-\u0650][\u0627\u0670])(?={_VOYELLEE})")
# « لَّاتَّبَعْنَٰكُمْ », « وَّاسْتَغْنَى » : hamzat wasl après un préfixe doublé, que warsh.py ne reconnaît pas ; « تَاللَّهِ »
_WASL_APRES_CHADDA = _re.compile("(?<!\\S)([وفبكل](?:\u0651\u064E|\u064E\u0651)|ت\u064E(?=\u0627لل))\u0627"
                                 f"(?=[\u0621-\u064A])(?!{_VOYELLEE}|لذ)")
# L'article devant une hamza tombée s'écrit toujours avec un alif. Il est long si la hamza portait un « â » (« ࡰ۬لَاخِرَةِ »),
# muet sinon (« ࡴ۬لَاحَادِيثِ »). Voici les débuts de tous les mots longs du Coran, comptés aussi dans le texte de Hafs.
_LONG = "|".join(("خ[\u064E\u0650]ر", "ي\u064E(?:\u0670ت|ة)", "ث\u0650م", "م\u0650[رن]", "ف\u0650ل", "ف\u064Eاق", "ص\u064Eال", "ك\u0650ل",
                  "ل\u0650ه", "ز\u0650ف", "ن\u064E(?!\\S)"))
_ARTICLE = _re.compile(f"((?:ٱ|{_PREFIXE}\u0627|(?<!\\S)(?:[وف]\u064E)?ل[\u064E\u0650\u0651]+)ل\u064E)\u0627(?=[\u0621-\u064A])(?=({_LONG})?)")
_LAYL = _re.compile("(?<=[ٱ\u0627])ل(?=ي\u0652ل)")  # « ࡰ۬ليْلَ » : un seul lam écrit, deux prononcés
# « ana » et « lâkinna » (18:37) gardent leur alif à l'arrêt seulement. Devant une hamza qui l'allonge, le texte écrit « أَنَآ »
_ANA = _re.compile("(?<!\\S)((?:(?:[وف]\u064E)?أ?\u064Eن\u064E|ل(?:\u0651\u064E|\u064E\u0651)\u0670ك\u0650ن(?:\u0651\u064E|\u064E\u0651))\u0627)(?!\\S)")
_RARES_ALIF = (
    # 11:76, 29:33 (س۬ےٓءَ), 67:28 (س۬يٓـَٔتْ) : le point au-dessus du sîn est une kasra, dite avec les lèvres arrondies (ichmam) :
    # « sî'a », « sî'at »
    ("\u0633\u06EC\u06D2", "\u0633\u0650\u064A"), ("\u0633\u06EC\u064A", "\u0633\u0650\u064A"),
    # 15:61 et 54:41, جَآءَ ءَالَ : la 2e hamza ne s'entend pas, « jâ'a-âla »
    ("\u0887\u0627", "\u0627\u0670"),
    # 33:4, 58:2, 65:4 : ٱلَّٰٓـِٔي, « allâ'i »
    ("ل\u065C\u06D2\u0652", "ل\u0651\u064E\u0670\u0653\u0626\u0650"),
    # 16:128, وَّالذِينَ : hamzat wasl après une chadda ; v14 n'y a appris qu'un lam
    ("و\u0651\u064E\u0627لذ", "و\u0651\u064Eٱلذ"),
)
# Les mêmes trois mots comme v14 les a appris, sans voyelle (« sy'a ») : il les écrit ainsi 32 fois sur 43 sur des lectures justes
_RARES_APPRIS = (("\u0633\u06EC\u06D2\u0653", "\u0633\u064A"), ("\u0633\u06EC\u064A\u0653", "\u0633\u064A"))
_GARDE = "\uE000"  # posé après un alif long le temps de passer dans warsh.py, qui alors n'y touche plus


def _alifs(t: str, longs: bool) -> str:
    """Alifs muets toujours corrigés ; alifs longs et double lam de « al-layl » si longs (voir alifs_longs_appris)."""
    if longs:
        t = _LAYL.sub("ل\u0651\u064E", _ALIF_LONG.sub("\\1" + _GARDE, t))
    t = _ARTICLE.sub(lambda m: m[1] if not m[2] else m[0] + _GARDE if longs else m[0], t)
    return _ANA.sub("\\1\u06E0", _WASL_APRES_CHADDA.sub("\\1ٱ", t))


def alifs_longs_appris(modele: Path) -> bool:
    """Faux pour un modèle Warsh entraîné avant le 24.12.2026, comme v14 : ses cibles perdaient ces alifs, et il écrit « kana »
    même quand le récitant dit « kâna ». On le juge avec ce qu'il a appris (mots_phonetiseur, alifs_longs=False)."""
    f = modele / "entrainement.json"
    e = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    return e.get("riwaya") != "warsh" or e.get("date", "") >= "2026-12-24"


def pour_phonetiseur(texte: str, naql: bool = True) -> str:
    """Texte Warsh KFGQPC → écriture courante lue par le phonétiseur (hamzat wasl, hamza, tanwin ouvert, alif long).

    Le texte est lu d'un seul souffle : son premier mot garde sa hamza, les mots en naql la perdent et commencent par
    leur voyelle. naql=False : chaque mot tel qu'on le dit en reprenant son souffle, donc avec sa hamza.
    Un alif long que warsh.py couperait est écrit en petit (« كَٰنَ ») : même son, et warsh.py le laisse."""
    return _ecrire(texte, naql).replace("\u0627" + _GARDE, "\u0670")


def _ecrire(texte: str, naql: bool, alifs_longs: bool = True) -> str:
    for ecrit, lu in _RARES + (_RARES_ALIF if alifs_longs else _RARES_APPRIS):
        texte = texte.replace(ecrit, lu)
    texte = _ALLATI.sub("\u0651\u064E\u0670", texte)
    t = _WASL.sub("ٱ", _TAQLIL.sub("\u064E\\1", texte))
    if naql:
        t = _IBDAL.sub(lambda m: m[1] + m[2] + ("ي" if m[1] == "\u0650" else "و"), t)
        t = _NAQL_DANS_LE_MOT.sub("", _NAQL.sub(_fondre_hamza, t))
        t = _WASL_QUESTION.sub("ٱ", t)
    t = _POINT.sub("ء", t)
    # ya « barrée » (ے) : ya final sans points (ى), ou porteuse de hamza (ئ) ; hamza souscrite → hamza sur tatwil
    # comme en Hafs ; ya à trois points (ۑ, النبيئين) → ي ; alif madda → hamza + alif ; petit ya avec sa fatha (27:37,
    # « ءَاتَىٰنِيَ ٱللَّهُ ») : écrit comme en Hafs, il se dit si l'on enchaîne ; pour l'arrêt, voir Souffles
    t = _re.sub("\u06D2([\u064B-\u0652\u08F0-\u08F2]*)[\u0654\u0655]", "\u0626\\1", t)
    t = _re.sub("\u06D3", "\u0626", t).replace("\u06D2", "\u0649").replace("\u0655", "\u0654")
    t = t.replace("\u06D1", "\u064A").replace("\u0622", "\u0621\u064E\u0627").replace("\u08C9", "\u06E6")
    t = t.translate(_HAMZA)
    t = _re.sub("([\u064E\u064F\u0650])\u06E2", lambda m: _IQLAB[m.group(1)] + "\u06E2", t)
    return _alifs(_re.sub("([أإ])([َُِ])\\2", r"\1\2", t), alifs_longs)  # voyelle doublée par la traduction


_HARAKAT = "\u064E\u064F\u0650"


class Adouci(str):
    """Mot dont la hamza est changée en ya ou en waw par le mot d'avant (« ٱلسَّمَآءِ يَايَةً »)."""


# Point d'une hamzat wasl : sous l'alif, i ; au milieu, ou. Au-dessus (l'article), le phonétiseur dit déjà « a ». Pas 43:18, « أَ۟شْهِدُواْ ».
_DEBUT = _re.compile("[\u0870-\u0879](?:(\u065C)|\u0888)|\u0878\u064E(?!\u0634\u0652\u0647)")
_LONGUES = (("\u064E", _re.compile("\u064E[\u0627\u0649\u064A\u06D2]\u0670?$|[\u0670\u0649]\u0670?$"), "\u0627"),
            ("\u064F", _re.compile("\u064F\u0648(?:\u0652)?(?:\u0627\u0652?)?$"), "\u0648"),
            ("\u0650", _re.compile("\u0650[\u0649\u064A\u06D2]\u0652?$"), "\u0649"))


def _arret(mot: str, brut: str) -> str:
    """Le mot tel qu'on le dit quand on s'arrête dessus. Lié au suivant, il a pu perdre ou gagner une voyelle longue."""
    # « لَهُمُۥٓ » → « lahoum » ; « وَعِيدِۦ » → « waʿîd » ; 27:37 « âtân ». Le ya de « يُحْيِۦ » et de « وَلِيِّۦ » fait partie du mot.
    for liee in ("م\u064F\u06E5\u0653?$", "(?<!ه)(?<!ي)(?<!ي\u0651)\u0650\u06E6[\u0653\u064E]?$"):
        if m := _re.search(liee, mot):
            return type(mot)(mot[: m.start()] + ("م" if m[0][0] == "م" else "") + "\u0652")
    # « فِے اِ۬لَارْضِ » se dit « fi larḍ » : la voyelle longue revient à l'arrêt
    for courte, ecrit, longue in _LONGUES:
        if mot.endswith(courte) and ecrit.search(brut):
            return type(mot)(mot + longue)
    return mot


class Souffles(souffles.Souffles):
    """Le premier mot de chaque tranche [a:b] est dit après une reprise de souffle, donc avec sa hamza ; le dernier, avec un arrêt."""

    def __init__(self, fondus: list[str], pleins: list[str], bruts: list[str]):
        super().__init__(Adouci(f) if f[0] in "يو" and p[0] in "ءأ" else f for f, p in zip(fondus, pleins))
        self.pleins = pleins
        self.bruts = bruts  # mots du Complexe, pour ce que l'écriture fondue a perdu

    def __getitem__(self, i):
        x = super().__getitem__(i)
        if isinstance(i, slice) and x:
            # seule la hamza revient, tombée (naql) ou changée en ya ou en waw. La fin du mot reste fondue : « قُلَ » entier, suivi
            # de « َعُوذُ », ferait entendre deux « a »
            hamza = self.pleins[i][0][0]
            if hamza in "ءأإ" and x[0][0] != hamza:
                x[0] = hamza + (x[0] if x[0][0] in _HARAKAT else x[0][1:])
            elif x[0][0] == "ٱ" and (d := _DEBUT.match(self.bruts[i][0])):
                # Le phonétiseur devine la voyelle d'une hamzat wasl et se trompe sur 55 mots (« ٱتَّخَذتُّمُ », « ٱيتُونِے ») : on prend
                # celle que montre le point du mushaf, dessous pour i, au milieu pour ou
                x[0] = ("إِ" if d[1] else "أُ") + x[0][1:]
            x[-1] = _arret(x[-1], self.bruts[i][-1])
        return x


def mots_phonetiseur(warsh, texte: str, alifs_longs: bool = True, lettres: tuple[str, ...] = ()) -> Souffles:
    """Mots lus par le phonétiseur (warsh : module fourni avec le modèle). warsh.words règle ce qui passe d'un mot à
    l'autre (tanwin fondu dans le mot suivant…). alifs_longs=False : pour un modèle qui a appris « kana » (alifs_longs_appris).
    lettres : les mots en lettres isolées du début, dans l'écriture de Hafs (« الٓمٓ »), la seule que le phonétiseur lit lettre par
    lettre."""
    fondus, pleins = ([m.replace(_GARDE, "") for m in warsh.phrase([w for w, _ in warsh.words(_ecrire(texte, naql, alifs_longs))])]
                      for naql in (True, False))
    s = Souffles(fondus, pleins, texte.split())
    for i, x in enumerate(lettres):
        s[i] = s.pleins[i] = x
    if lettres and _NAQL_LETTRES.match(texte):
        s[1] = s[1][1:]                                             # la hamza tombe, sa voyelle reste
    return s


def marquer_badal(imam, ref) -> None:
    """Un « â » long qui suivait une hamza reste un madd badal, que Warsh tient 2, 4 ou 6 temps, même si la hamza est tombée
    (naql, « مِنَ اٰيَةٍ ») ou changée en ya (« هَٰٓؤُلَآءِ يَالِهَةً »). ref : sortie de imam.expected ou imam.recited."""
    for u in ref.units:
        mot = ref.words[u.word]
        debut = 1 if mot[0] in _HARAKAT else 2 if isinstance(mot, Adouci) else None
        if u.rule == "NormalMaddRule" and debut and u.s == ref.spans[u.word][0] + debut:
            u.rule, u.allowed = "BadalMadd", imam.WARSH_ALLOWED["BadalMadd"]
