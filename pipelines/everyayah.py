"""Télécharge des versets récités correctement (everyayah.com, un MP3 par verset) et les convertit en WAV 16 kHz mono.

Sert au banc d'essai (fausses alertes : un récitant reconnu ne fait pas de faute) et aux erreurs fabriquées.

  .venv/bin/python -I pipelines/everyayah.py --recitants Husary_64kbps Alafasy_64kbps --sourates 1 93-114

Sortie : data/raw/everyayah/<recitant>/SSSAAA.mp3, data/processed/everyayah/<recitant>/SSSAAA.wav
et le manifeste eval/manifests/correct_everyayah.jsonl (une ligne par verset).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE / "core"))
from salam import texte  # noqa: E402

URL = "https://everyayah.com/data/{r}/{s:03d}{a:03d}.mp3"
# Récitations Hafs murattal, voix différentes (âge, timbre, débit)
PAR_DEFAUT = ["Husary_64kbps", "Alafasy_64kbps", "Minshawy_Murattal_128kbps", "Abdul_Basit_Murattal_64kbps"]


def plages(specs: list[str]) -> list[int]:
    out = []
    for x in specs:
        a, _, b = x.partition("-")
        out += list(range(int(a), int(b or a) + 1))
    return out


def un_verset(r: str, s: int, a: int) -> dict | None:
    mp3 = RACINE / "data" / "raw" / "everyayah" / r / f"{s:03d}{a:03d}.mp3"
    wav = RACINE / "data" / "processed" / "everyayah" / r / f"{s:03d}{a:03d}.wav"
    try:
        if not mp3.exists() and not wav.exists():  # le MP3 n'est gardé que le temps de la conversion
            mp3.parent.mkdir(parents=True, exist_ok=True)
            req = urllib.request.Request(URL.format(r=r, s=s, a=a), headers={"User-Agent": "salam-banc/0.1"})
            mp3.write_bytes(urllib.request.urlopen(req, timeout=60).read())
        if not wav.exists():
            wav.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mp3), "-ar", "16000", "-ac", "1", str(wav)], check=True)
    except Exception as e:  # noqa: BLE001
        print(f"  échec {r} {s}:{a} : {e}", file=sys.stderr)
        return None
    return {"id": f"{r}/{s:03d}{a:03d}", "wav": str(wav.relative_to(RACINE)), "sourate": s, "de": a, "a": a,
            "riwaya": "hafs", "recitant": r, "source": "everyayah", "licence": "test-seulement", "erreurs": []}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--recitants", nargs="+", default=PAR_DEFAUT)
    ap.add_argument("--sourates", nargs="+", default=["1", "93-114"])
    ap.add_argument("--sortie", default="eval/manifests/correct_everyayah.jsonl")
    o = ap.parse_args()
    taches = [(r, s, a) for r in o.recitants for s in plages(o.sourates) for a in range(1, texte.nombre_versets(s) + 1)]
    print(f"{len(taches)} versets à préparer")
    lignes = []
    with ThreadPoolExecutor(16) as ex:
        for k, x in enumerate(ex.map(lambda t: un_verset(*t), taches), 1):
            if x:
                lignes.append(x)
            if k % 100 == 0 or k == len(taches):
                print(f"{k}/{len(taches)} versets ({100 * k // len(taches)} %)", flush=True)
    sortie = RACINE / o.sortie
    sortie.parent.mkdir(parents=True, exist_ok=True)
    sortie.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in lignes))
    print(f"{len(lignes)} versets prêts → {sortie.relative_to(RACINE)}")


if __name__ == "__main__":
    main()
