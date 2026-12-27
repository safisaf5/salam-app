#!/usr/bin/env bash
# Installe tout ce qu'il faut en local : Python 3.12 (.venv) pour le service, Node pour l'app et le banc d'essai.
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PY:-python3.12}
command -v "$PY" >/dev/null || { echo "Python 3.12 requis (brew install python@3.12)"; exit 1; }
[ -d .venv ] || "$PY" -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r service/requirements.txt
# node_modules peut être un raccourci vers un dossier qu'iCloud ne synchronise pas. npm le remplacerait par un vrai
# dossier : dans ce cas on installe à part, puis on remplace la cible du raccourci.
installer() {
  if [ ! -L "$1/node_modules" ]; then (cd "$1" && npm install --no-fund --no-audit); return; fi
  local cible tmp
  cible=$(readlink "$1/node_modules")
  case "$cible" in /*) ;; *) cible="$PWD/$1/$cible" ;; esac
  tmp=$(mktemp -d)
  cp "$1/package.json" "$1/package-lock.json" "$tmp/"
  (cd "$tmp" && npm ci --no-fund --no-audit)
  mkdir -p "$(dirname "$cible")"
  rm -rf "$cible"
  mv "$tmp/node_modules" "$cible"
  rm -r "$tmp"
}
installer app
installer eval   # moteur Tilawa du banc d'essai
command -v ffmpeg >/dev/null || echo "Conseil : brew install ffmpeg yt-dlp (pipelines de données)"
echo "OK. Ensuite : ./scripts/download_models.sh"
