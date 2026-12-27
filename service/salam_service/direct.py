"""Correction en direct : la page écoute le micro, coupe à chaque respiration et envoie le souffle ici.

GET  /direct                 la page
GET  /direct/sourate?s=      les versets de la sourate (mots uthmani) pour l'affichage
POST /direct/souffle         wav 16 kHz + sourate + position (verset, mot) attendue → mots reconnus et fautes

Le souffle n'est pas forcément là où on l'attend : le récitant peut reprendre quelques mots en arrière (ibtida),
enchaîner deux versets ou sauter un mot. On cherche donc le passage de la sourate qui explique le mieux ce qui a été
entendu, autour de la position attendue, puis on l'analyse mot à mot comme /analyse.
"""
from __future__ import annotations

import time
from functools import lru_cache

import Levenshtein
import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import HTMLResponse

from . import moteur
from salam.souffles import Souffles  # core/, ajouté au chemin par moteur

routeur = APIRouter(prefix="/direct")
PAGE = moteur.RACINE / "service" / "salam_service" / "direct.html"
RECUL, AVANCE, LONGUEUR_MAX = 6, 3, 45   # mots en arrière / en avant pour le début du souffle ; mots au plus par souffle


@lru_cache(maxsize=128)
def _sourate(s: int, riwaya: str = "hafs") -> list[tuple[int, int, str]]:
    """Mots de la sourate à la suite : (verset, index du mot à partir de 1, mot). Warsh : texte et numérotation du
    mushaf Warsh du Complexe du roi Fahd (6 214 versets)."""
    out, v = [], 1
    while True:
        try:
            if riwaya == "warsh":
                from salam import texte_warsh
                mots = texte_warsh.verset(s, v)
            else:
                mots = moteur.mots_du_verset(s, v)
        except Exception:
            break
        if not mots:
            break
        out += [(v, i + 1, m) for i, m in enumerate(mots)]
        v += 1
    if not out:
        raise HTTPException(400, f"sourate {s} inconnue")
    return out


@lru_cache(maxsize=8192)
def _phonemes(mot: str, riwaya: str = "hafs") -> str:
    _, _, _, imam = moteur._moteur()
    try:
        if riwaya == "warsh":
            import warsh  # fourni avec le modèle
            from salam.texte_warsh import mots_phonetiseur
            return imam.expected(mots_phonetiseur(warsh, mot)[:], riwaya="warsh").phonemes
        return imam.expected(Souffles([mot])[:]).phonemes
    except Exception:
        return ""


def _situer(s: int, verset: int, mot: int, entendu: str, riwaya: str = "hafs") -> tuple[int, int, float, int]:
    """Passage [a, b) (indices dans la sourate) qui ressemble le plus à ce qui a été entendu."""
    tous = _sourate(s, riwaya)
    p = next((k for k, (v, i, _) in enumerate(tous) if (v, i) >= (verset, mot)), len(tous) - 1)
    ph = [_phonemes(m, riwaya) for _, _, m in tous]
    meilleur = (1e9, p, p + 1)
    for a in range(max(0, p - RECUL), min(len(tous), p + AVANCE + 1)):
        cumul = ""
        for b in range(a + 1, min(len(tous), a + LONGUEUR_MAX) + 1):
            cumul += ph[b - 1]
            if len(cumul) > 1.6 * len(entendu) + 8:
                break
            d = Levenshtein.distance(cumul, entendu) + 0.5 * abs(a - p)   # léger prix pour s'écarter de l'attendu
            if d < meilleur[0]:
                meilleur = (d, a, b)
    d, a, b = meilleur
    return a, b, d / max(len(entendu), 1), p


def _analyser(x, sourate, passage, riwaya, niveau):
    if riwaya == "warsh":
        return moteur.analyser(x, sourate, passage[-1][0], riwaya="warsh", niveau=niveau,
                               texte_warsh=" ".join(m for _, _, m in passage))
    return moteur.analyser(x, sourate, passage[-1][0], mots_attendus=[m for _, _, m in passage], niveau=niveau)


@routeur.get("", response_class=HTMLResponse)
def page():
    import threading
    from . import recherche
    # l'index de tout le Coran (quelques secondes) se prépare pendant que la page s'ouvre
    threading.Thread(target=lambda: [recherche.corpus(r) for r in ("hafs", "warsh")], daemon=True).start()
    return PAGE.read_text()


@routeur.post("/journal")
async def journal(request: Request):
    """Traces envoyées par la page (iPhone sans console) : outputs/travaux/direct_journal.log."""
    corps = (await request.body())[:2000].decode("utf-8", "replace")
    with open(moteur.RACINE / "outputs" / "travaux" / "direct_journal.log", "a") as f:
        f.write(f"{time.strftime('%H:%M:%S')} {request.client.host if request.client else '?'} {corps}\n")
    return {"ok": True}


@routeur.get("/police-warsh.ttf")
def police_warsh():
    from fastapi.responses import FileResponse
    return FileResponse(moteur.RACINE / "service" / "salam_service" / "polices" / "UthmanicWarsh-v-3.0.ttf",
                        media_type="font/ttf", headers={"Cache-Control": "max-age=604800"})


@routeur.get("/sourate")
def sourate(s: int, riwaya: str = "hafs"):
    riwaya = "warsh" if riwaya == "warsh" else "hafs"
    versets: dict[int, list[str]] = {}
    for v, _, m in _sourate(s, riwaya):
        versets.setdefault(v, []).append(m)
    return {"sourate": s, "versets": [versets[v] for v in sorted(versets)], "modele": moteur.DOSSIER_MODELE.name}


@routeur.post("/souffle")
async def souffle(audio: UploadFile = File(...), sourate: int = Form(...), verset: int = Form(1), mot: int = Form(1),
                  niveau: str = Form("apprenant"), riwaya: str = Form("hafs")):
    riwaya = "warsh" if riwaya == "warsh" else "hafs"
    from .app import lire_wav
    x = lire_wav(await audio.read())
    if len(x) / moteur.SR < 0.3:
        return {"reconnu": False, "raison": "trop court"}
    x = x[: int(moteur.SR * (moteur.MAX_S - 1))]
    t0 = time.time()
    entendu, _, _ = moteur.entendre(x, riwaya)
    if len(entendu) < 3:
        return {"reconnu": False, "raison": "rien entendu"}
    a, b, ecart, p = _situer(sourate, verset, mot, entendu, riwaya)
    # là où on l'attendait, on accepte un écart plus grand (madd très long, mot seul) ; ailleurs il faut être sûr
    if ecart > (0.75 if a == p else 0.55):
        return {"reconnu": False, "raison": "passage non reconnu", "entendu": entendu, "ecart": round(ecart, 2)}
    return {**_resultat(x, sourate, a, b, riwaya, niveau, entendu), "ecart": round(ecart, 2),
            "ms": round((time.time() - t0) * 1000)}


def _resultat(x, sourate: int, a: int, b: int, riwaya: str, niveau: str, entendu: str) -> dict:
    """Analyse mot à mot du passage [a, b) de la sourate (indices dans la sourate)."""
    tous = _sourate(sourate, riwaya)
    passage = tous[a:b]
    try:
        r = _analyser(x, sourate, passage, riwaya, niveau)
    except Exception as e:  # noqa: BLE001  phonétiseur (quelques versets Warsh)
        return {"reconnu": False, "raison": f"analyse impossible ({e})", "entendu": entendu}
    mots = []
    for w in r["mots"]:
        k = w["index"] - 1
        if 0 <= k < len(passage):
            v, i, _ = passage[k]
            mots.append({**w, "verset": v, "mot": i})
    suivant = tous[b] if b < len(tous) else None
    return {"reconnu": True, "sourate": sourate, "entendu": r["entendu"], "duree_s": r["duree_s"],
            "debut": {"verset": passage[0][0], "mot": passage[0][1]}, "mots": mots,
            "suivant": {"verset": suivant[0], "mot": suivant[1]} if suivant else None}


@routeur.post("/suivi")
async def suivi(audio: UploadFile = File(...), sourate: int = Form(...), verset: int = Form(1), mot: int = Form(1),
                riwaya: str = Form("hafs")):
    """Pendant le souffle (toutes les ~0,7 s) : jusqu'à quel mot le récitant est arrivé. Pas de correction ici,
    elle vient à la fin du souffle (/souffle)."""
    riwaya = "warsh" if riwaya == "warsh" else "hafs"
    from .app import lire_wav
    x = lire_wav(await audio.read())[: int(moteur.SR * (moteur.MAX_S - 1))]
    if len(x) / moteur.SR < 0.4:
        return {"ok": False}
    entendu, _, _ = moteur.entendre(x, riwaya)
    if len(entendu) < 6:
        return {"ok": False}
    a, b, ecart, p = _situer(sourate, verset, mot, entendu, riwaya)
    if ecart > (0.6 if a == p else 0.45):   # plus strict qu'à la fin du souffle : un faux suivi se voit tout de suite
        return {"ok": False}
    tous = _sourate(sourate, riwaya)
    return {"ok": True, "debut": {"verset": tous[a][0], "mot": tous[a][1]},
            "fin": {"verset": tous[b - 1][0], "mot": tous[b - 1][1]}}


# ---------- récitations de studio : le mot juste, pour comparer ----------
STUDIO_HAFS = {"Husary_64kbps": "Al-Husary", "Minshawy_Murattal_128kbps": "Al-Minshawi",
               "Abdul_Basit_Murattal_64kbps": "Abdul Basit", "Alafasy_64kbps": "Alafasy"}


@lru_cache(maxsize=1)
def _studio_warsh() -> dict[tuple[int, int], dict[str, str]]:
    """(sourate, verset) → {récitant: wav} pour les récitations Warsh de mp3quran déjà découpées."""
    import json
    out: dict[tuple[int, int], dict[str, str]] = {}
    m = moteur.RACINE / "eval" / "manifests" / "warsh_mp3quran.jsonl"
    if m.exists():
        for l in m.open():
            c = json.loads(l)
            if c.get("de") == c.get("a"):
                out.setdefault((c["sourate"], c["de"]), {})[c["recitant"]] = c["wav"]
    return out


def _nom_warsh(r: str) -> str:
    return " ".join(x.capitalize() for x in r.removesuffix("-warsh").split("-"))


def _wav_studio(s: int, v: int, riwaya: str, recitant: str) -> str | None:
    if riwaya == "warsh":
        return _studio_warsh().get((s, v), {}).get(recitant)
    if recitant not in STUDIO_HAFS:
        return None
    p = moteur.RACINE / "data" / "processed" / "everyayah" / recitant / f"{s:03d}{v:03d}.wav"
    return str(p) if p.exists() else None


@routeur.get("/recitants")
def recitants(s: int, v: int, riwaya: str = "hafs"):
    """Récitants de studio disponibles pour ce verset."""
    if riwaya == "warsh":
        return [{"id": r, "nom": _nom_warsh(r)} for r in sorted(_studio_warsh().get((s, v), {}))]
    return [{"id": r, "nom": n} for r, n in STUDIO_HAFS.items() if _wav_studio(s, v, "hafs", r)]


@lru_cache(maxsize=256)
def _mots_studio(chemin: str, s: int, v: int, riwaya: str):
    """Audio du verset, (début, fin) de chaque mot trouvés par le modèle (alignement sur le texte attendu), et de quoi
    situer un son précis : instant(mot, i) = instant du i-ème son attendu du mot."""
    import wave
    with wave.open(str(moteur.RACINE / chemin)) as f:
        x = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768
    _, _, _, imam = moteur._moteur()
    if len(x) / moteur.SR > moteur.MAX_S - 0.5:
        return x, [], None
    if riwaya == "warsh":
        import warsh
        from salam.texte_warsh import mots_phonetiseur
        mots = mots_phonetiseur(warsh, " ".join(m for vv, _, m in _sourate(s, "warsh") if vv == v))
    else:
        mots = Souffles(moteur.mots_du_verset(s, v))
    entendu, _, temps = moteur.entendre(x, riwaya)
    try:
        ref = imam.recited(mots, entendu, riwaya=riwaya)
        bh = imam._boundaries(ref.phonemes, entendu)

        def instant(k: int, i: int) -> float:
            p = min(ref.spans[k][0] + max(i, 0), len(ref.phonemes))
            return temps[min(bh[p], len(temps) - 1)]
        return x, moteur.temps_des_mots(imam, ref, entendu, temps), instant
    except Exception:  # noqa: BLE001
        return x, [], None


@routeur.get("/reference")
def reference(s: int, v: int, mot: int = 0, riwaya: str = "hafs", recitant: str = "Husary_64kbps",
              ph0: int | None = None, ph1: int | None = None):
    """WAV du mot (mot ≥ 1) ou du verset entier (mot = 0) dit par un récitant de studio ; avec ph0/ph1, seulement
    les sons ph0…ph1 du mot (là où l'élève a fait la faute), avec un peu d'avant et d'après pour l'entendre."""
    import io
    import wave
    from fastapi.responses import Response
    riwaya = "warsh" if riwaya == "warsh" else "hafs"
    chemin = _wav_studio(s, v, riwaya, recitant)
    if not chemin:
        raise HTTPException(404, "pas d'enregistrement de studio pour ce verset")
    x, bornes, instant = _mots_studio(chemin, s, v, riwaya)
    entier = True
    if mot >= 1 and mot <= len(bornes) and ph0 is not None and ph1 is not None and instant:
        d, f = instant(mot - 1, ph0) - 0.15, instant(mot - 1, ph1) + 0.15
        if f - d < 0.6:
            m = (d + f) / 2
            d, f = m - 0.3, m + 0.3
        x = x[int(max(0, d) * moteur.SR): int(f * moteur.SR)]
        entier = False
    elif mot >= 1 and mot <= len(bornes):
        d, f = bornes[mot - 1]
        x = x[int(max(0, d - 0.05) * moteur.SR): int((f + 0.1) * moteur.SR)]
        entier = False
    b = io.BytesIO()
    with wave.open(b, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(moteur.SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    return Response(b.getvalue(), media_type="audio/wav", headers={"X-Entier": "1" if entier else "0",
                                                                   "Cache-Control": "max-age=86400"})


@routeur.post("/chercher")
async def chercher(audio: UploadFile = File(...), hypotheses: str = Form("[]"), niveau: str = Form("apprenant"),
                   riwaya: str = Form("hafs")):
    """Mode « trouver tout seul » : où est ce souffle dans tout le Coran, en tenant compte des souffles d'avant
    (hypothèses renvoyées par la page à chaque fois). Analyse le souffle sur la meilleure hypothèse."""
    import json
    from . import recherche
    riwaya = "warsh" if riwaya == "warsh" else "hafs"
    from .app import lire_wav
    x = lire_wav(await audio.read())[: int(moteur.SR * (moteur.MAX_S - 1))]
    t0 = time.time()
    entendu, _, _ = moteur.entendre(x, riwaya)
    try:
        avant = [h for h in json.loads(hypotheses) if isinstance(h, dict) and {"a", "b", "cout", "n", "debut"} <= h.keys()]
    except ValueError:
        avant = []
    if len(entendu) < 6:
        return {"reconnu": False, "raison": "rien entendu", "hypotheses": avant}
    hyps = recherche.poursuivre(entendu, riwaya, avant[:6])
    if not hyps or hyps[0]["ecart"] > 0.6:
        return {"reconnu": False, "raison": "passage non trouvé", "hypotheses": avant, "entendu": entendu}
    sur = recherche.tranche(riwaya, hyps)
    h = hyps[0]
    debut, fin = recherche.lieu(riwaya, h["a"]), recherche.lieu(riwaya, h["b"] - 1)
    s = debut["sourate"]
    tous = _sourate(s, riwaya)
    a = next(k for k, (v, i, _) in enumerate(tous) if (v, i) == (debut["verset"], debut["mot"]))
    b = next(k for k, (v, i, _) in enumerate(tous) if (v, i) == (fin["verset"], fin["mot"])) + 1
    candidats = []
    for c in hyps[:4]:
        d = recherche.lieu(riwaya, c["a"])
        candidats.append({**d, "ecart": round(c["ecart"], 2)})
    return {**_resultat(x, s, a, b, riwaya, niveau, entendu), "sur": sur, "hypotheses": hyps, "candidats": candidats,
            "ms": round((time.time() - t0) * 1000)}
