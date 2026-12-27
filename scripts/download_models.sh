#!/usr/bin/env bash
# Télécharge les modèles libres dans models/ (rien n'est versionné dans git).
#  - HisnLabs tajweed-v2 (Apache-2.0) : analyse détaillée du tajwid, ~190 Mo
#  - Tilawa : téléchargé par l'app elle-même au premier lancement (mis en cache par le navigateur)
# ./scripts/download_models.sh service : seulement ce que lisent le service et ses essais (24 Mo)
set -euo pipefail
cd "$(dirname "$0")/.."
"${PY:-.venv/bin/python}" -I - "${1:-tout}" <<'PY'
import sys
from huggingface_hub import snapshot_download
choix = {"allow_patterns": ["*.py", "config.json", "onnx/model-int8.onnx"]} if sys.argv[1] == "service" else {"ignore_patterns": ["assets/*"]}
p = snapshot_download("Hisnlabs/tajweed-v2", local_dir="models/hisnlabs-tajweed-v2", **choix)
print("HisnLabs :", p)
PY
