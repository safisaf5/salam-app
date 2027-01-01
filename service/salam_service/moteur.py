"""Analyse détaillée d'un segment (une ayah ou un morceau d'ayah, 30 s au plus) avec HisnLabs tajweed-v2.

Le modèle écrit ce qu'il entend en écriture phonétique coranique ; le moteur de règles `imam.py` (fourni avec le
modèle, Apache-2.0) compare ensuite mot à mot au texte attendu : madd (durées), ghunna, idgham, ikhfa, qalqala,
tafkhim/tarqiq du ر et du ل de « الله », voyelles et lettres.
"""
from __future__ import annotations

import json
import sys
import threading
from functools import lru_cache
from pathlib import Path

import numpy as np

RACINE = Path(__file__).resolve().parents[2]
import os  # noqa: E402
if str(RACINE / "core") not in sys.path:
    sys.path.insert(0, str(RACINE / "core"))
from salam.souffles import Souffles  # noqa: E402
# SALAM_MODELE=models/salam-hafs-v1 pour essayer un modèle affiné (même format que HisnLabs)
# par défaut le modèle affiné pour Hafs s'il existe (training/affiner.py), sinon HisnLabs d'origine
_PAR_DEFAUT = "models/salam-hafs-v1" if (RACINE / "models/salam-hafs-v1/onnx/model-int8.onnx").exists() \
    else "models/hisnlabs-tajweed-v2"
DOSSIER_MODELE = RACINE / os.environ.get("SALAM_MODELE", _PAR_DEFAUT)
SR = 16000
AVANT = int(SR * 0.4)          # le modèle a été entraîné sur des clips entourés de silence
MAX_S = 30.0
# Seuils de confiance : on préfère se taire plutôt que corriger un récitant qui avait juste.
# Valeurs d'origine ; remplacées par le calibrage automatique (training/calibrer_seuils.py) s'il existe.
MIN_PROB = 0.3
MIN_PROB_JALI = 0.7
MIN_PROB_FIN: float | None = None   # seuil plus strict pour le dernier mot du verset
FIN_PAR_REGLE: dict[str, float] = {}   # règles qui gardent leur propre seuil sur le dernier mot du verset
_SEUILS = RACINE / "training" / "configs" / ("seuils_hafs.json" if DOSSIER_MODELE.name == "hisnlabs-tajweed-v2"
                                             else f"seuils_hafs_{DOSSIER_MODELE.name}.json")
if _SEUILS.exists():
    _c = json.loads(_SEUILS.read_text())
    MIN_PROB, MIN_PROB_JALI, MIN_PROB_FIN = _c["min_prob"], _c["min_prob_jali"], _c.get("fin")
    FIN_PAR_REGLE = _c.get("fin_par_regle", {})


class ModeleAbsent(RuntimeError):
    pass


@lru_cache(maxsize=1)
def _moteur():
    if not (DOSSIER_MODELE / "onnx" / "model-int8.onnx").exists():
        raise ModeleAbsent(f"modèle introuvable dans {DOSSIER_MODELE} : lancer ./scripts/download_models.sh")
    import onnxruntime as ort
    from faster_whisper.feature_extractor import FeatureExtractor

    if str(DOSSIER_MODELE) not in sys.path:
        sys.path.insert(0, str(DOSSIER_MODELE))
    import imam  # noqa: E402  (moteur de règles HisnLabs)

    meta = json.loads((DOSSIER_MODELE / "config.json").read_text())
    sess = ort.InferenceSession(str(DOSSIER_MODELE / "onnx" / "model-int8.onnx"), providers=["CPUExecutionProvider"])
    return sess, FeatureExtractor(feature_size=80), meta, imam


_verrou = threading.Lock()  # une inférence à la fois (CPU)


def entendre(audio: np.ndarray, riwaya: str = "hafs"):
    """Décodage CTC glouton : (écriture phonétique entendue, confiance par symbole, instant par symbole + fin)."""
    sess, fe, meta, _ = _moteur()
    x = np.concatenate([np.zeros(AVANT, np.float32), audio.astype(np.float32), np.zeros(AVANT, np.float32)])
    mel = fe(x, padding=0)
    mel = mel[:, : min(3000, mel.shape[1] // 2 * 2)]
    with _verrou:
        lp = sess.run(None, {"mel": mel[None].astype(np.float32),
                             "riwaya": np.array([meta["riwayat"].index(riwaya)], np.int64)})[0][0]
    ids, pas = lp.argmax(-1), len(x) / SR / lp.shape[0]
    out, probs, temps, prec = [], [], [], 0
    for t, i in enumerate(ids):
        if i != prec and i != 0:
            out.append(meta["phonemes"][i - 1])
            probs.append(float(np.exp(lp[t, i])))
            temps.append((t + 0.5) * pas - AVANT / SR)
        prec = i
    actifs = [t for t, i in enumerate(ids) if i != 0]
    temps.append(((actifs[-1] + 1) * pas - AVANT / SR) if actifs else 0.0)
    return "".join(out), probs, temps


_VOYELLES = "\u064E\u064F\u0650"
_LONGUES = "اۥۦ"


def voyelles_ajoutees(imam, ref, entendu: str, probs: list[float], seuil: float) -> dict[int, str]:
    """Voyelle longue ajoutée après la consonne finale d'un mot (عَلَيْهِمْ → عَلَيْهِمُو, فَٱرْغَبْ → فَٱرْغَبَا).

    Le modèle l'écrit souvent, mais le moteur de règles HisnLabs ne la signale pas : elle tombe entre deux mots.
    Renvoie {index du mot dans ref (0…): ce qui a été entendu en trop}."""
    ph = ref.phonemes
    b = imam._boundaries(ph, entendu)
    out = {}
    for i, (a, e) in enumerate(ref.spans):
        if e <= a or ph[e - 1] in _VOYELLES + _LONGUES or e < len(ph) and ph[e] in _VOYELLES + _LONGUES:
            continue  # le mot finit déjà par une voyelle (ou la suivante commence par une voyelle : liaison)
        for j in range(max(b[e - 1] - 1, 0), min(b[e - 1] + 2, len(entendu) - 2)):  # la consonne finale entendue
            if entendu[j] == ph[e - 1] and j + 2 < len(entendu) + 1 and entendu[j + 1:j + 2] in tuple(_VOYELLES) \
                    and entendu[j + 2:j + 3] in tuple(_LONGUES):
                if min(probs[j + 1:j + 3]) >= seuil:
                    out[i] = entendu[j + 1:j + 3]
                break
    return out


@lru_cache(maxsize=512)
def mots_du_verset(sourate: int, verset: int) -> tuple[str, ...]:
    from quran_transcript import Aya
    return tuple(Aya(sourate, verset).get().uthmani.split(" "))


# niveau « apprenant » : ce qui change le mot reste une faute, le reste devient un conseil
FAUTES_APPRENANT = {"letter", "vowel", "dropped", "added", "word", "voyelle_ajoutee"}
_HARAKAT = set("\u064E\u064F\u0650\u0652")


def chadda_ajoutee(phonemes: str, note: dict) -> str | None:
    """Consonne si la note « son en trop » ne fait que répéter la consonne attendue juste avant ou juste après."""
    if note.get("rule") != "added" or note.get("pos") is None:
        return None
    sons = {c for c in str(note.get("heard", "")) if c not in _HARAKAT}
    if len(sons) != 1:
        return None
    c = sons.pop()
    i = note["pos"]
    avant = next((x for x in reversed(phonemes[:i]) if x not in _HARAKAT), None)
    apres = next((x for x in phonemes[i:] if x not in _HARAKAT), None)
    return c if c in (avant, apres) else None


ECART_DUREE = 1.5


def mot_inegal(imam, ref, entendu: str, temps: list[float], bh: list[int], regle: str, ecoute: list[dict]) -> int | None:
    """« garde la même longueur à chaque fois » : rang du mot à reprendre, ou None si le reproche ne tient pas.

    Le modèle écrit parfois 2 temps pour un madd aussi long que les autres : la durée doit confirmer l'écart. Un madd déjà
    signalé trop court suffit, l'autre est juste. Même règle que motInegal (mobile/src/moteur/analyse.ts)."""
    vus = []
    for u in ref.units:
        if u.kind == "madd" and u.rule == regle:
            n, s, e = imam._run(entendu, max(0, bh[u.s] - 1), min(len(entendu), bh[u.e] + 1), u.char)
            if n:
                vus.append((u.word, n, imam._dur(entendu, temps, s, e) if len(temps) > e else 0.0))
    if len(vus) < 2 or any(y["rule"] == regle for m, _, _ in vus if m < len(ecoute) for y in ecoute[m]["notes"]):
        return None
    if temps and max(vus, key=lambda x: x[1])[2] < ECART_DUREE * min(vus, key=lambda x: x[1])[2]:
        return None
    moy = sum(x[1] for x in vus) / len(vus)
    return max(vus, key=lambda x: (round(abs(x[1] - moy), 9), -x[1]))[0]   # à égalité, le plus court


from .remarques import phrase  # noqa: E402  remarques lisibles (écriture phonétique → phrase)


def temps_des_mots(imam, ref, entendu: str, temps: list[float]) -> list[tuple[float, float]]:
    """(début, fin) en secondes de chaque mot attendu dans l'audio, d'après l'instant de chaque son entendu.

    temps[j] : milieu du son j ; temps[-1] : fin du dernier son. Un mot commence un peu avant son premier son
    et finit au premier son du mot suivant."""
    if not entendu or not temps:
        return [(0.0, 0.0)] * len(getattr(ref, "spans", []))
    b = imam._boundaries(ref.phonemes, entendu)
    out = []
    for a, e in ref.spans:
        ha, he = b[a], b[e]
        d = temps[min(ha, len(temps) - 1)] - 0.08
        f = temps[min(he, len(temps) - 1)] + (0.15 if he >= len(entendu) else -0.02)
        out.append((round(max(0.0, d), 3), round(max(d + 0.05, f), 3)))
    return out


def analyser(audio: np.ndarray, sourate: int, verset: int, mot_debut: int = 1, mot_fin: int | None = None,
             riwaya: str = "hafs", langue: str = "fr", texte_warsh: str | None = None,
             mots_attendus: list[str] | None = None, niveau: str = "strict") -> dict:
    """Renvoie {'entendu', 'duree_s', 'mots': [{index, texte, ok, madd, remarques, conseils}]} ; index à partir de 1.

    niveau « strict » : toute faute de tajwid compte (professeur). Niveau « apprenant » : seules les fautes qui
    changent le mot (lettre, voyelle, son omis ou ajouté, mot sauté) rendent le mot faux ; le reste (chadda, ghunna,
    madd, qalqala, tafkhim…) passe en conseil, sans marquer le mot."""
    if len(audio) / SR > MAX_S:
        raise ValueError(f"segment de {len(audio) / SR:.1f} s : {MAX_S:.0f} s au plus, découper par mots")
    _, _, _, imam = _moteur()
    if riwaya == "warsh":
        if not texte_warsh:
            raise ValueError("Warsh : donner le texte du verset dans l'orthographe du mushaf Warsh (texte_warsh)")
        import warsh  # fourni avec le modèle
        from salam.texte_warsh import Adouci, alifs_longs_appris, marquer_badal, mots_phonetiseur
        # warsh.words règle ce qui passe d'un mot à l'autre (tanwin fondu dans le mot suivant…), comme pour les cibles
        # d'entraînement (training/affiner.py) ; sans lui, un tanwin correct était signalé (14.12, 161 alertes /1000)
        alifs_longs = alifs_longs_appris(DOSSIER_MODELE)
        mots = mots_phonetiseur(warsh, texte_warsh, alifs_longs)
        mot_debut = 1
    elif mots_attendus is not None:  # banc d'essai : texte attendu modifié exprès
        mots = list(mots_attendus)
    else:
        tous = mots_du_verset(sourate, verset)
        mot_fin = mot_fin or len(tous)
        mots = list(tous[mot_debut - 1:mot_fin])
    if riwaya != "warsh":
        mots = Souffles(mots)
    entendu, probs, temps = entendre(audio, riwaya)
    if not entendu:
        return {"entendu": "", "duree_s": len(audio) / SR, "mots": []}
    ref = imam.recited(mots, entendu, riwaya=riwaya)
    if riwaya == "warsh":
        marquer_badal(imam, ref)
    # SALAM_ASSOUPLIR=debut,fin (apprenant seulement) : juger aussi les premiers sons du souffle, et le dernier mot
    # sans certitude en plus. Essayé le 2026-12-10 : plus de fautes trouvées (sobolev 28 → 42 %) mais plus de fausses
    # alertes encore (RetaSy, versets corrects signalés 60 → 78 %), l'écart entre corrects et fautifs se resserre
    # (21 → 15 points). Désactivé par défaut.
    apprenant = niveau == "apprenant"
    assouplir = set(os.environ.get("SALAM_ASSOUPLIR", "").split(",")) if apprenant else set()
    ecoute = imam.listen(ref, entendu, heard_probs=probs, min_prob=MIN_PROB, min_prob_jali=MIN_PROB_JALI,
                         langs=(langue,), heard_times=temps, **({"onset": 0} if "debut" in assouplir else {}))
    fin_verset = riwaya == "hafs" and (mots_attendus is not None or mot_fin == len(mots_du_verset(sourate, verset)))
    if MIN_PROB_FIN and ecoute and fin_verset and not ecoute[-1]["ok"] and "fin" not in assouplir:
        # le dernier mot (forme de pause) attire la moitié des fausses alertes : il faut plus d'assurance
        strict = imam.listen(ref, entendu, heard_probs=probs, min_prob=max(MIN_PROB, MIN_PROB_FIN),
                             min_prob_jali=max(MIN_PROB_JALI, MIN_PROB_FIN), langs=(langue,), heard_times=temps)
        for regle, seuil in FIN_PAR_REGLE.items():
            if any(n["rule"] in (regle, "word") for n in strict[-1]["notes"]):
                continue
            x = imam.listen(ref, entendu, heard_probs=probs, min_prob=seuil, min_prob_jali=MIN_PROB_JALI, langs=(langue,), heard_times=temps)
            strict[-1]["notes"] += [n for n in x[-1]["notes"] if n["rule"] == regle]
            strict[-1]["ok"] = not strict[-1]["notes"]
        ecoute[-1] = strict[-1]
    ajoutees = voyelles_ajoutees(imam, ref, entendu, probs, MIN_PROB_JALI)
    for i, son in ajoutees.items():
        if i < len(ecoute):
            ecoute[i]["ok"] = False
            ecoute[i]["notes"].append({"rule": "voyelle_ajoutee", "severity": "jali",
                                       "msg": {langue: {"fr": f"Voyelle ajoutée en fin de mot (« {son} ») : le mot se termine par une consonne.",
                                                        "en": f"Vowel added at the end of the word ({son}): it ends on a consonant.",
                                                        "ar": f"زيادة حرف مد في آخر الكلمة ({son})"}.get(langue, son)}})
    for w in ecoute:  # un son en trop qui double la consonne voisine = une chadda prononcée là où il n'y en a pas
        for n in w["notes"]:
            c = chadda_ajoutee(ref.phonemes, n)
            if c:
                n["rule"] = "chadda_ajoutee"
                n["msg"] = {langue: {"fr": f"chadda en trop sur {c} : la lettre est doublée alors qu'elle est simple ici.",
                                     "en": f"extra shadda on {c}: the letter is doubled but should be single here.",
                                     "ar": f"تشديد زائد على {c}"}.get(langue, c)}
    # mots du début jamais entendus : l'enregistrement a commencé après (micro ouvert en retard, découpage) ;
    # un passage sauté relève du suivi de mémorisation (Tilawa), pas de la prononciation
    for w in ecoute:
        if not w["notes"] or any(n["rule"] != "word" for n in w["notes"]):
            break
        w["notes"], w["ok"] = [], True
    # mêmes mots jamais entendus en fin de souffle : l'enregistrement s'est arrêté avant (découpage, micro coupé)
    for w in reversed(ecoute):
        if not w["notes"] or any(n["rule"] != "word" for n in w["notes"]):
            break
        w["notes"], w["ok"] = [], True
    if not os.environ.get("SALAM_SANS_FILTRES"):
        bh = imam._boundaries(ref.phonemes, entendu)
        for w in list(ecoute):
            for n in [y for y in w["notes"] if y["rule"].endswith(":uneven")]:
                k = mot_inegal(imam, ref, entendu, temps, bh, n["rule"].removesuffix(":uneven"), ecoute)
                if k is not None and k < len(ecoute) and ecoute[k] is w:
                    continue
                w["notes"] = [y for y in w["notes"] if y is not n]
                w["ok"] = not w["notes"]
                if k is not None and k < len(ecoute):
                    ecoute[k]["notes"].append(n)
                    ecoute[k]["ok"] = False
        # Fausses alertes mesurées le 2026-12-14 sur les Tarawih (v10) : un quart vient du dernier mot, où la consonne
        # finale, dite doucement à la pause et parfois rognée par la découpe, est « omise » ; et des « sons en trop »
        # de 5 sons et plus sont des mots du passage voisin entendus dans le souffle, pas une faute de prononciation.
        spans = getattr(ref, "spans", None)
        for k, w in enumerate(ecoute):
            garde = []
            for n in w["notes"]:
                h = n.get("heard") if isinstance(n.get("heard"), str) else ""
                e = n.get("expected") if isinstance(n.get("expected"), str) else ""
                if n["rule"] == "added" and len(h) >= 5:
                    continue
                # lettre doublée au tout début ou à la toute fin du souffle : la découpe est tombée dedans (Al-Husary la tient
                # une demi-seconde, bouche fermée), l'autre moitié est dans le souffle voisin
                if n["rule"] == "shadda" and isinstance(p := n.get("pos"), int) and (
                        bh[p] == 0 or p + 2 < len(ref.phonemes) and bh[p + 2] >= len(entendu)):
                    continue
                if (n["rule"] == "dropped" and k == len(ecoute) - 1 and spans is not None and k < len(spans)
                        and isinstance(n.get("pos"), int) and n["pos"] + len(e) >= spans[k][1] and len(e) <= 3):
                    continue
                # Warsh, « ٱلسَّمَآءِ يَايَةً » : v14 a appris ces mots sans leur ya et ne l'écrit pas, même quand il est dit
                if (riwaya == "warsh" and n["rule"] == "dropped" and e in ("ي", "يَ", "و", "وَ") and isinstance(ref.words[k], Adouci)
                        and n.get("pos") == spans[k][0]):
                    continue
                # Warsh, « allâtî » (« celles qui ») : v14 l'a appris avec un « a » court. Pour lui, les deux longueurs passent
                if (riwaya == "warsh" and not alifs_longs and n["rule"] == "NormalMaddRule" and n.get("heard") == 0
                        and isinstance(p := n.get("pos"), int) and ref.phonemes[p - 3:p + 4] == "للَااتِ"):
                    continue
                garde.append(n)
            if len(garde) != len(w["notes"]):
                w["notes"] = garde
                w["ok"] = w["ok"] or not garde
    bornes = temps_des_mots(imam, ref, entendu, temps)
    bh = imam._boundaries(ref.phonemes, entendu)
    spans = getattr(ref, "spans", [])

    def zone(n: dict, k: int) -> dict | None:
        """Où est la faute : instants dans l'audio et sons concernés, comptés depuis le début du mot."""
        p = n.get("pos")
        if not isinstance(p, int) or k >= len(spans):
            return None
        e = n.get("expected")
        le = max(len(e), 1) if isinstance(e, str) else 1
        q = min(p + le, len(ref.phonemes))
        t0 = temps[min(bh[p], len(temps) - 1)]
        t1 = temps[min(bh[q], len(temps) - 1)]
        d, f = t0 - 0.15, t1 + 0.15
        if f - d < 0.6:   # assez long pour entendre le son dans son contexte
            m = (d + f) / 2
            d, f = m - 0.3, m + 0.3
        return {"debut": round(max(0.0, d), 3), "fin": round(f, 3),
                "ph": [p - spans[k][0], q - spans[k][0]]}
    sortie = []
    for w in ecoute:
        k = int(w["index"])
        debut, fin = bornes[k] if 0 <= k < len(bornes) else (None, None)
        if niveau == "apprenant":
            dures = [n for n in w["notes"] if n["rule"] in FAUTES_APPRENANT]
            conseils = [n for n in w["notes"] if n["rule"] not in FAUTES_APPRENANT]
            w = {**w, "ok": not dures, "notes": dures}
        else:
            conseils = []
        sortie.append({
            "conseils": [n["msg"][langue] for n in conseils],
            "index": mot_debut + int(w["index"]),
            "texte": (mots.pleins if riwaya == "warsh" else mots)[int(w["index"])],
            "ok": bool(w["ok"]),
            "madd": [{"nom": m["name"][langue], "entendu": m["heard"]} for m in w["madd"]],
            "remarques": [phrase(n["rule"], n.get("expected", ""), n.get("heard", ""), langue) or n["msg"][langue]
                          for n in w["notes"]],
            "regles": [n["rule"] for n in w["notes"]],
            "debut": debut, "fin": fin,
            "zones": [zone(n, k) for n in w["notes"]],
        })
    return {"entendu": entendu, "duree_s": round(len(audio) / SR, 2), "mots": sortie}
