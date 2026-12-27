"""Revue de tes récitations : écouter chaque verset, voir ce que les modèles signalent, confirmer ou rejeter.

GET  /revue                      la page
GET  /revue/donnees              versets découpés + fautes signalées par chaque modèle + tes verdicts
GET  /revue/audio?id=&avant=&apres=   ton verset (marges en secondes, pour rattraper un découpage trop court)
GET  /revue/references?sourate=&verset=   autres audios du même verset (récitants, Tarawih, tes autres prises)
GET  /revue/fichier?chemin=      un audio de référence (seulement sous data/processed)
POST /revue/verdict              {id, index, verdict: faute|ok|incertain|manquee|efface, note}
Les verdicts vont dans outputs/safwan/verdicts.json.
"""
from __future__ import annotations

import io
import json
import threading
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, HTMLResponse, Response
from pydantic import BaseModel

from . import moteur

RACINE = moteur.RACINE
SEGMENTS = RACINE / "data" / "processed" / "segments" / "safwan.jsonl"
RESULTATS = RACINE / "outputs" / "safwan"
VERDICTS = RESULTATS / "verdicts.json"
TRAITES = (RACINE / "data" / "processed").resolve()
RECITANTS = {"Husary_64kbps": "Husary", "Minshawy_Murattal_128kbps": "Minshawi", "Alafasy_64kbps": "Alafasy",
             "Abdul_Basit_Murattal_64kbps": "Abdul Basit"}
SR = 16000
_verrou = threading.Lock()

routeur = APIRouter(prefix="/revue")


def _segments() -> dict[str, dict]:
    return {s["id"]: s for s in map(json.loads, SEGMENTS.read_text().splitlines())} if SEGMENTS.exists() else {}


def _verdicts() -> dict:
    return json.loads(VERDICTS.read_text()) if VERDICTS.exists() else {}


@lru_cache(maxsize=8)
def _pcm(chemin: str) -> np.ndarray:
    with wave.open(str(RACINE / chemin)) as f:
        return np.frombuffer(f.readframes(f.getnframes()), "<i2")


@lru_cache(maxsize=4096)
def _mots(sourate: int, verset: int) -> list[str]:
    return list(moteur.mots_du_verset(sourate, verset))


@routeur.get("", response_class=HTMLResponse)
def page():
    return (Path(__file__).parent / "revue.html").read_text()


@routeur.get("/donnees")
def donnees():
    segs = _segments()
    modeles = sorted(p.stem for p in RESULTATS.glob("salam-hafs-v*.jsonl"))
    par_modele = {}
    for m in modeles:
        par_modele[m] = {r["id"]: r for r in map(json.loads, (RESULTATS / f"{m}.jsonl").read_text().splitlines())
                         if "erreur" not in r}
    versets = []
    for i, s in segs.items():
        signales: dict[int, dict] = {}
        for m in modeles:
            for f in par_modele[m].get(i, {}).get("strict", []):
                signales.setdefault(f["index"], {})[m] = f["remarques"]
        versets.append({"id": i, "fichier": s["id_fichier"], "sourate": s["sourate"], "verset": s["de"],
                        "debut": s["debut_s"], "fin": s["fin_s"], "mots": _mots(s["sourate"], s["de"]),
                        "signales": signales})
    return {"modeles": modeles, "versets": versets, "verdicts": _verdicts()}


@routeur.get("/audio")
def audio(id: str, avant: float = 0.0, apres: float = 0.0):
    s = _segments().get(id)
    if not s:
        raise HTTPException(404, "verset inconnu")
    x = _pcm(s["fichier"])
    a = max(0, int((s["debut_s"] - max(0.0, min(avant, 5))) * SR))
    b = min(len(x), int((s["fin_s"] + max(0.0, min(apres, 5))) * SR))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(x[a:b].tobytes())
    return Response(buf.getvalue(), media_type="audio/wav", headers={"Cache-Control": "no-store"})


@lru_cache(maxsize=1)
def _tarawih() -> dict:
    p = RACINE / "eval" / "manifests" / "tarawih_makkah.jsonl"
    idx: dict = {}
    if p.exists():
        for c in map(json.loads, p.read_text().splitlines()):
            idx.setdefault((c["sourate"], c["de"]), []).append(c["wav"])
    return idx


@routeur.get("/references")
def references(sourate: int, verset: int):
    out = []
    for dossier, nom in RECITANTS.items():
        p = RACINE / "data" / "processed" / "everyayah" / dossier / f"{sourate:03d}{verset:03d}.wav"
        if p.exists():
            out.append({"nom": nom, "url": f"/revue/fichier?chemin={p.relative_to(RACINE)}"})
    for k, w in enumerate(_tarawih().get((sourate, verset), [])[:3], 1):
        out.append({"nom": f"Tarawih La Mecque {k}", "url": f"/revue/fichier?chemin={w}"})
    for s in _segments().values():
        if s["sourate"] == sourate and s["de"] == verset:
            out.append({"nom": f"Toi · {s['id_fichier'].replace('_', ' ')}", "url": f"/revue/audio?id={s['id']}",
                        "id": s["id"]})
    return out


@routeur.get("/fichier")
def fichier(chemin: str):
    p = (RACINE / chemin).resolve()
    if not p.is_relative_to(TRAITES) or p.suffix != ".wav" or not p.exists():
        raise HTTPException(404, "fichier non autorisé")
    return FileResponse(p, media_type="audio/wav")


class Verdict(BaseModel):
    id: str
    index: int
    verdict: str
    note: str = ""


@routeur.post("/verdict")
def verdict(v: Verdict):
    if v.verdict not in ("faute", "ok", "incertain", "manquee", "efface"):
        raise HTTPException(400, "verdict : faute|ok|incertain|manquee|efface")
    s = _segments().get(v.id)
    if not s:
        raise HTTPException(404, "verset inconnu")
    with _verrou:
        d = _verdicts()
        cle = f"{v.id}#{v.index}"
        if v.verdict == "efface":
            d.pop(cle, None)
        else:
            mots = _mots(s["sourate"], s["de"])
            d[cle] = {"verdict": v.verdict, "note": v.note, "sourate": s["sourate"], "verset": s["de"],
                      "mot": mots[v.index - 1] if 0 < v.index <= len(mots) else ""}
        RESULTATS.mkdir(parents=True, exist_ok=True)
        tmp = VERDICTS.with_suffix(".tmp")
        tmp.write_text(json.dumps(d, ensure_ascii=False, indent=1))
        tmp.replace(VERDICTS)
    return {"ok": True, "total": len(d)}


# ---- mode « swipe » : un mot à la fois, avec l'extrait du mot (toi) et le même mot chez un récitant ----
REF_MOTS = {"minshawi": "Minshawy_Murattal_128kbps", "abdulbasit": "Abdul_Basit_Murattal_64kbps"}


@lru_cache(maxsize=64)
def _suivi(id_fichier: str) -> list:
    p = RACINE / "data" / "processed" / "suivi" / f"safwan__{id_fichier}.jsonl"
    return [json.loads(l) for l in p.read_text().splitlines()] if p.exists() else []


@lru_cache(maxsize=2)
def _temps_mots(recitant: str) -> dict:
    import gzip
    return json.load(gzip.open(RACINE / "data" / "raw" / "hf_lettres_enver" / "raw_json" / f"word_timing_{recitant}.json.gz"))


def _wav(x: np.ndarray) -> Response:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(x.tobytes())
    return Response(buf.getvalue(), media_type="audio/wav", headers={"Cache-Control": "no-store"})


def bornes_mot(s: dict, index: int) -> tuple[float, float] | None:
    """Début et fin approximatifs du mot dans ton enregistrement, d'après le suivi Tilawa (l'événement arrive
    ~0,6 s après le début réel du mot)."""
    ev = [e for e in _suivi(s["id_fichier"]) if s["debut_s"] - 1 <= e["t"] <= s["fin_s"] + 1
          and e["s"] == s["sourate"] and e["a"] == s["de"]]
    ici = [e for e in ev if e["w"] == index]
    if not ici:
        return None
    t0 = ici[0]["t"]
    apres = [e["t"] for e in ev if e["w"] > index and e["t"] > t0]
    debut = max(s["debut_s"], t0 - 0.9)
    fin = min(s["fin_s"], (apres[0] - 0.25) if apres else t0 + 1.2)
    return debut, max(fin, debut + 0.6)


@routeur.get("/extrait")
def extrait(id: str, index: int, contexte: float = 0.4):
    s = _segments().get(id)
    if not s:
        raise HTTPException(404, "verset inconnu")
    b = bornes_mot(s, index) or (s["debut_s"], s["fin_s"])
    x = _pcm(s["fichier"])
    c = max(0.0, min(contexte, 3))
    return _wav(x[max(0, int((b[0] - c) * SR)):min(len(x), int((b[1] + c) * SR))])


@routeur.get("/extrait_ref")
def extrait_ref(recitant: str, sourate: int, verset: int, index: int, contexte: float = 0.3):
    if recitant not in REF_MOTS:
        raise HTTPException(400, "récitant : minshawi|abdulbasit")
    mots = _temps_mots(recitant).get(f"{sourate}:{verset}") or []
    m = next((m for m in mots if m[0] == index), None)
    p = RACINE / "data" / "processed" / "everyayah" / REF_MOTS[recitant] / f"{sourate:03d}{verset:03d}.wav"
    if not p.exists():
        raise HTTPException(404, "pas d'audio")
    x = _pcm(str(p.relative_to(RACINE)))
    if not m:
        return _wav(x)
    c = max(0.0, min(contexte, 3))
    return _wav(x[max(0, int((m[1] / 1000 - c) * SR)):min(len(x), int((m[2] / 1000 + c) * SR))])


@routeur.get("/swipe", response_class=HTMLResponse)
def page_swipe():
    return (Path(__file__).parent / "revue_swipe.html").read_text()
