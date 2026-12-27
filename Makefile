# Commandes courantes. Lancer d'abord ./scripts/setup.sh puis ./scripts/download_models.sh
PY := .venv/bin/python

.PHONY: service app test essai corpus banc banc-rapide

service:            ## service d'analyse sur http://127.0.0.1:8765
	.venv/bin/uvicorn salam_service.app:app --app-dir service --port 8765 --reload

app:                ## app en direct sur http://localhost:5173
	cd app && npm run dev

test:               ## règles (ra, lam, waqf...), madd, naql et fins de souffle du service, types de l'app
	$(PY) -I core/tests/test_regles.py
	$(PY) -I service/tests/test_madd.py
	$(PY) -I service/tests/test_naql.py
	$(PY) -I service/tests/test_souffles.py
	cd app && npx tsc --noEmit

essai:              ## un verset d'Al-Husary au service (« make corpus » une fois, puis « make service » avant)
	$(PY) -I service/essai.py data/processed/everyayah/Husary_64kbps/001002.wav 1 2

corpus:             ## versets corrects (everyayah) + erreurs fabriquées
	$(PY) -I pipelines/everyayah.py
	$(PY) -I eval/fabriquer.py

banc:               ## banc d'essai complet (~5 min) → eval/resultats/dernier.md
	$(PY) -I eval/run_benchmark.py

banc-rapide:        ## 8 clips par manifeste
	$(PY) -I eval/run_benchmark.py --limite 8

