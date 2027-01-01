"""Précalcule la phonétique du Coran pour l'app mobile : le phonétiseur Python ne tourne pas sur le téléphone.
Demande quran-transcript < 0.7 (service/requirements.txt) : dès la 0.7, les madd ne sont plus repérés.

Pour chaque mot de chaque verset, quatre formes (sons + règles du moteur imam.py) :
  m : au milieu du verset (contexte complet), d : en début de souffle, f : en fin de souffle (pause), s : seul.
Un passage [a, b) se reconstruit par d(a) + m(a+1 … b-2) + f(b-1), ou s(a) si a = b-1.
Au bord d'un verset, « m » suppose une pause. Le récitant peut aussi enchaîner (« شَهِيدُوْ وَلَقَدْ ») : a : premier mot lié au
verset d'avant, l : dernier mot lié au verset d'après, b : verset d'un seul mot, lié des deux côtés.
En Warsh, « d » et « s » gardent la hamza que le naql fait tomber : on la prononce après une reprise de souffle.
Warsh : v14, le modèle de l'app, a appris « kana » pour « كَانَ » et l'écrit même quand on dit « kâna ». Les données de l'app gardent donc
cette attente (eval/resultats/warsh-alif-long.md). Au prochain modèle Warsh, ajouter --alifs-longs.
« allâtî » (dix mots) est attendu long ; src/moteur/analyse.ts y accepte aussi le « a » court de v14 (eval/resultats/warsh-allati.md).
--verifier N : compare la reconstruction à imam.expected sur N passages tirés au hasard.

  .venv/bin/python mobile/scripts/precalculer_coran.py                    → mobile/assets/coran/hafs.coran
  .venv/bin/python mobile/scripts/precalculer_coran.py --riwaya warsh     → mobile/assets/coran/warsh.coran
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
# imam.py et warsh.py sont les mêmes dans ces deux dossiers (sg1 : le modèle de l'app)
MODELE = next((d for d in (RACINE / "models" / n for n in ("salam-hafs-sg1", "hisnlabs-tajweed-v2")) if (d / "imam.py").exists()), None)
if MODELE is None:
    sys.exit("modèle absent : ./scripts/download_models.sh")
sys.path.insert(0, str(MODELE))
sys.path.insert(0, str(RACINE / "core"))
import imam  # noqa: E402
RIWAYA = "warsh" if "--riwaya=warsh" in sys.argv or ("--riwaya" in sys.argv and sys.argv[sys.argv.index("--riwaya") + 1] == "warsh") else "hafs"

ALIFS = "--alifs-longs" in sys.argv

GENRES = ["madd", "qalqalah", "ikhfa", "iqlab", "ghunnah", "idgham_ghunnah", "idgham", "shadda"]


def mots(s: int, v: int) -> tuple[list[str], list[str]]:
    """(mots affichés, mots lus par le phonétiseur). Warsh : texte KFGQPC, réécrit pour le phonétiseur comme dans le service ;
    une tranche [a:b] de ces mots est écrite comme un souffle qui commence et finit là (souffles.py, texte_warsh.Souffles)."""
    from quran_transcript import Aya
    if RIWAYA == "hafs":
        from salam.souffles import Souffles
        w = Aya(s, v).get().uthmani.split(" ")
        return w, Souffles(w)
    import warsh
    from salam import texte_warsh as tw
    brut = tw.verset(s, v)
    lettres = [Aya(s, 1)] if v == 1 and s in warsh.MUQATTAAT else []
    if lettres and s == 42: lettres.append(Aya(42, 2))  # « حم عسق » : deux versets en Hafs, un seul en Warsh
    ph = tw.mots_phonetiseur(warsh, " ".join(brut), ALIFS, tuple(x.get().uthmani.split(" ")[0] for x in lettres))
    assert len(ph) == len(brut), (s, v)
    return brut, ph


def attendu(w):
    """None si le phonétiseur échoue sur ce morceau (il arrive qu'un mot Warsh isolé le fasse tomber)"""
    try:
        ref = imam.expected(w, riwaya=RIWAYA)
    except Exception:
        return None
    if RIWAYA == "warsh":
        from salam.texte_warsh import marquer_badal
        marquer_badal(imam, ref)
    return ref


def piece(ref, k: int) -> list:
    """sons du mot k et ses règles, positions relatives au début du mot"""
    a, e = ref.spans[k]
    unites = []
    for u in ref.units:
        dedans = a <= u.s < e if e > a else u.word == k
        if not dedans:
            continue
        unites.append([u.s - a, u.e - a, GENRES.index(u.kind), u.word - k, u.golden, u.rule, u.char])
    return [ref.phonemes[a:e], unites]


def existe(s: int, v: int) -> bool:
    if RIWAYA == "warsh":
        from salam import texte_warsh as tw
        return 1 <= v <= tw.nombre_versets(s)
    from quran_transcript import Aya
    return 1 <= v <= Aya(s, 1).get().num_ayat_in_sura


def liaisons(s: int, v: int, n: int) -> dict[str, tuple[int, list]]:
    """{forme: (mot, sons et règles)} des mots du bord quand le verset est dit sans pause avec celui d'avant ou d'après"""
    avant = mots(s, v - 1)[0][-1:] if existe(s, v - 1) else []
    apres = mots(s, v + 1)[0][:2] if existe(s, v + 1) else []
    tout, o = avant + mots(s, v)[0] + apres, len(avant)
    if RIWAYA == "hafs":
        from salam.souffles import Souffles
        w = Souffles(tout)
    else:
        import warsh
        from salam import texte_warsh as tw
        w = tw.mots_phonetiseur(warsh, " ".join(tout), ALIFS)
        if len(w) != len(tout): return {}
    out = {}
    def poser(forme, de, a, k):       # tranche [de, a) de w, mot k du verset
        r = attendu(w[de:a])
        if r is not None: out[forme] = (k, piece(r, o + k - de))
    if avant: poser("a", 0, o + min(n, 2), 0)
    if apres: poser("l", o + max(0, n - 2), len(w), n - 1)
    if avant and apres and n == 1: poser("b", 0, len(w), 0)
    return out


def verset(sv: tuple[int, int]) -> dict:
    s, v = sv
    affiche, w = mots(s, v)
    n = len(w)
    pc = lambda r, k: piece(r, k) if r is not None else None
    # forme « milieu » : le verset entier si le phonétiseur le lit, sinon des morceaux de plus en plus petits ;
    # un mot qu'il ne lit pas du tout en Warsh est phonétisé à la manière de Hafs
    milieu, suite = {}, list(w)
    def couvrir(a, b):
        r = attendu(suite[a:b])
        if r is not None:
            for k in range(a, b): milieu[k] = piece(r, k - a)
        elif b - a == 1:
            try: milieu[a] = piece(imam.expected(suite[a:b]), 0)
            except Exception: milieu[a] = ["", []]
        else:
            c = (a + b) // 2; couvrir(a, c); couvrir(c, b)
    couvrir(0, n)
    formes = []
    for k in range(n):
        seul = pc(attendu(w[k:k + 1]), 0)
        m = milieu[k]
        d = pc(attendu(w[k:k + 2]), 0) if k < n - 1 else None
        f = pc(attendu(w[max(0, k - 1):k + 1]), min(k, 1)) if k > 0 else None
        x = {"m": m}
        if d is not None and d != m: x["d"] = d
        if f is not None and f != m: x["f"] = f
        if seul is not None and seul != m: x["s"] = seul
        formes.append(x)
    for forme, (k, x) in liaisons(s, v, n).items():
        if x != formes[k]["m"]: formes[k][forme] = x
    return {"s": s, "v": v, "t": affiche, "p": formes}


def assembler(vs: dict, a: int, b: int):
    """reconstruit (phonèmes, spans, unités absolues) du passage [a, b) comme le fera l'app"""
    p = vs["p"]
    choix = []
    for k in range(a, b):
        if b - a == 1: c = p[k].get("s", p[k]["m"])
        elif k == a: c = p[k].get("d", p[k]["m"])
        elif k == b - 1: c = p[k].get("f", p[k]["m"])
        else: c = p[k]["m"]
        choix.append(c)
    ph, spans, unites = "", [], []
    for i, (sons, us) in enumerate(choix):
        o = len(ph)
        spans.append((o, o + len(sons)))
        for s_, e_, g, dw, gold, regle, car in us:
            unites.append((s_ + o, e_ + o, GENRES[g], i + dw, gold, regle, car))
        ph += sons
    return ph, spans, sorted(unites)


def verifier(args):
    vs, a, b = args
    w = mots(vs["s"], vs["v"])[1][a:b]
    r = attendu(w)
    if r is None: return (True, True, True, None)
    ph, spans, unites = assembler(vs, a, b)
    vrai = sorted((u.s, u.e, u.kind, u.word, u.golden, u.rule, u.char) for u in r.units)
    return (ph == r.phonemes, [tuple(x) for x in r.spans] == spans, vrai == unites, (vs["s"], vs["v"], a, b) if ph != r.phonemes else None)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--verifier", type=int, default=0)
    ap.add_argument("--riwaya", default="hafs", choices=["hafs", "warsh"])
    ap.add_argument("--sortie")
    ap.add_argument("--alifs-longs", action="store_true", help="Warsh : attendre « kâna » (modèle entraîné après le 24.12.2026)")
    a = ap.parse_args()
    if RIWAYA == "warsh":
        from salam import texte_warsh as tw
        versets = [(s, v) for s in range(1, 115) for v in range(1, tw.nombre_versets(s) + 1)]
    else:
        from quran_transcript import Aya
        versets = [(x.sura_idx, x.aya_idx) for x in (a_.get() for a_ in Aya(1, 1).get_ayat_after())]
    a.sortie = a.sortie or str(Path(__file__).resolve().parents[1] / f"assets/coran/{RIWAYA}.coran")
    with Pool(8) as pool:
        tout = pool.map(verset, versets, chunksize=40)
    madd = sum(u[2] == 0 for x in tout for p in x["p"] for u in p["m"][1])
    if madd < 1000:
        sys.exit(f"{madd} madd repérés : installer quran-transcript < 0.7 (service/requirements.txt). Rien n'est écrit.")
    out = Path(a.sortie)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(tout, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(tout)} versets, {sum(len(x['t']) for x in tout)} mots, {madd} madd → {out} ({out.stat().st_size / 1e6:.1f} Mo)")
    if a.verifier:
        random.seed(1)
        tests = []
        for _ in range(a.verifier):
            vs = random.choice(tout)
            n = len(vs["t"])
            x = random.randrange(n); y = random.randrange(x + 1, n + 1)
            tests.append((vs, x, y))
        with Pool(8) as pool:
            r = pool.map(verifier, tests, chunksize=20)
        ok_ph = sum(x[0] for x in r); ok_sp = sum(x[1] for x in r); ok_u = sum(x[2] for x in r)
        print(f"vérifié {len(r)} passages : phonèmes {ok_ph}, spans {ok_sp}, règles {ok_u}")
        print("exemples faux :", [x[3] for x in r if x[3]][:10])


if __name__ == "__main__":
    main()
