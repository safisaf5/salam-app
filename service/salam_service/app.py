"""Service d'analyse local de Salam : tourne sur la machine, aucune donnée n'est envoyée ailleurs.

  .venv/bin/uvicorn salam_service.app:app --app-dir service --port 8765

GET  /sante    état du service et du modèle
POST /analyse  wav 16 kHz mono + sourate, verset, mot_debut, mot_fin → remarques de tajwid mot à mot
POST /waqf     temps des mots récités (fournis par l'app) → remarques d'arrêt et de reprise
GET  /revue    page de revue de tes récitations (voir revue.py)
GET  /direct   correction en direct au micro (voir direct.py)
"""
from __future__ import annotations

import io
import sys
import wave
from pathlib import Path

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from . import moteur
from .direct import routeur as routeur_direct
from .revue import routeur as routeur_revue

sys.path.insert(0, str(moteur.RACINE / "core"))
from salam import texte as texte_mushaf  # noqa: E402
from salam import texte_warsh  # noqa: E402
from salam import waqf as regles_waqf  # noqa: E402

app = FastAPI(title="Salam, service d'analyse", version="0.1")
app.include_router(routeur_revue)
app.include_router(routeur_direct)

# Accès depuis un autre appareil (iPhone sur le Wi-Fi) : seulement avec la clé secrète, donnée une fois dans le lien
# (?cle=…) puis gardée en cookie. Depuis la machine elle-même (127.0.0.1), pas de clé.
import os as _os, secrets as _secrets  # noqa: E401
from fastapi import Request
from fastapi.responses import PlainTextResponse, RedirectResponse

_FICHIER_CLE = moteur.RACINE / "outputs" / "cle_acces.txt"
if not _FICHIER_CLE.exists():
    _FICHIER_CLE.parent.mkdir(parents=True, exist_ok=True)
    _FICHIER_CLE.write_text(_secrets.token_urlsafe(18))
    _os.chmod(_FICHIER_CLE, 0o600)
CLE = _FICHIER_CLE.read_text().strip()


@app.middleware("http")
async def cle_acces(request: Request, suite):
    hote = request.client.host if request.client else ""
    if hote in ("127.0.0.1", "::1"):
        return await suite(request)
    donnee = request.query_params.get("cle")
    if donnee is not None and _secrets.compare_digest(donnee, CLE):
        # Page servie directement (pas de redirection) et cookie « lax » : ouverte depuis l'appareil photo de
        # l'iPhone, la navigation compte comme venant d'un autre site et Safari n'enverrait pas un cookie « strict ».
        reponse = await suite(request)
        reponse.set_cookie("salam_cle", CLE, max_age=30 * 24 * 3600, httponly=True, samesite="lax")
        return reponse
    if _secrets.compare_digest(request.cookies.get("salam_cle", ""), CLE):
        return await suite(request)
    return PlainTextResponse("accès refusé", status_code=403)


def lire_wav(donnees: bytes) -> np.ndarray:
    try:
        with wave.open(io.BytesIO(donnees)) as f:
            sr, larg, canaux, n = f.getframerate(), f.getsampwidth(), f.getnchannels(), f.getnframes()
            brut = f.readframes(n)
    except wave.Error as e:
        raise HTTPException(400, f"WAV illisible : {e}")
    if larg != 2:
        raise HTTPException(400, "WAV 16 bits attendu")
    x = np.frombuffer(brut, "<i2").astype(np.float32).reshape(-1, canaux).mean(1) / 32768
    if sr != moteur.SR:  # rééchantillonnage linéaire, suffisant pour un micro
        t = np.arange(0, len(x) / sr, 1 / moteur.SR)
        x = np.interp(t, np.arange(len(x)) / sr, x).astype(np.float32)
    return x


@app.get("/sante")
def sante():
    try:
        moteur._moteur()
        return {"ok": True, "modele": f"{moteur.DOSSIER_MODELE.name} (int8)", "seuils": [moteur.MIN_PROB, moteur.MIN_PROB_JALI, moteur.MIN_PROB_FIN]}
    except moteur.ModeleAbsent as e:
        raise HTTPException(503, str(e))


@app.post("/analyse")
async def analyse(
    audio: UploadFile = File(...),
    sourate: int = Form(...),
    verset: int = Form(...),
    mot_debut: int = Form(1),
    mot_fin: int | None = Form(None),
    riwaya: str = Form("hafs"),
    langue: str = Form("fr"),
    texte_warsh: str | None = Form(None),
    niveau: str = Form("strict"),
):
    if riwaya not in ("hafs", "warsh") or langue not in ("fr", "en", "ar"):
        raise HTTPException(400, "riwaya : hafs|warsh ; langue : fr|en|ar")
    x = lire_wav(await audio.read())
    try:
        return moteur.analyser(x, sourate, verset, mot_debut, mot_fin, riwaya, langue, texte_warsh, niveau=niveau)
    except moteur.ModeleAbsent as e:
        raise HTTPException(503, str(e))
    except (ValueError, KeyError, IndexError) as e:
        raise HTTPException(400, str(e))


class DemandeWaqf(BaseModel):
    sourate: int
    de: int
    a: int
    recite: list[tuple[int, float]]   # (index du mot dans le passage à partir de 0, instant en secondes)
    systeme: str = "medine"           # medine : signes du Mushaf de Médine (Hafs) ; habti : waqf marocain (Warsh)


@app.post("/waqf")
def waqf(d: DemandeWaqf):
    try:
        if d.systeme == "habti":   # numérotation Warsh
            mots = texte_warsh.mots_passage(d.sourate, d.de, d.a)
        else:
            mots = regles_waqf.decouper_passage(texte_mushaf.passage(d.sourate, d.de, d.a))
    except KeyError:
        raise HTTPException(400, "passage inconnu")
    pauses = regles_waqf.detecter_pauses(sorted(d.recite, key=lambda r: r[1]))
    rem = regles_waqf.evaluer(mots, pauses, {i for i, _ in d.recite})
    return {"pauses": pauses, "remarques": [
        {"code": r.code, "mot": r.mot, "message": r.message, "certitude": r.certitude} for r in rem]}
