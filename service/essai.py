"""Envoie un WAV au service local et affiche le résultat mot à mot.

  .venv/bin/python -I service/essai.py data/processed/everyayah/Husary_64kbps/001002.wav 1 2
"""
import argparse
import json
import time
import urllib.request
import uuid

ap = argparse.ArgumentParser()
ap.add_argument("wav"); ap.add_argument("sourate"); ap.add_argument("verset")
ap.add_argument("--debut", default="1"); ap.add_argument("--fin")
ap.add_argument("--url", default="http://127.0.0.1:8765/analyse")
a = ap.parse_args()

b = uuid.uuid4().hex
champs = {"sourate": a.sourate, "verset": a.verset, "mot_debut": a.debut, **({"mot_fin": a.fin} if a.fin else {})}
corps = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in champs.items())
corps += f'--{b}\r\nContent-Disposition: form-data; name="audio"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode()
corps += open(a.wav, "rb").read() + f"\r\n--{b}--\r\n".encode()
req = urllib.request.Request(a.url, corps, {"Content-Type": f"multipart/form-data; boundary={b}"})
t = time.time()
d = json.load(urllib.request.urlopen(req))
print(f"entendu : {d['entendu']}  ({d['duree_s']} s d'audio, {time.time() - t:.2f} s de calcul)")
for m in d["mots"]:
    madd = ", ".join(f"{x['nom']} : {x['entendu']}" for x in m["madd"])
    print(f"  {m['index']:>2} {m['texte']:<16} {'ok' if m['ok'] else 'X '} {madd}  {' | '.join(m['remarques'])}")
