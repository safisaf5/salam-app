"""Largeur de chaque mot des deux mushafs, pour composer les pages du Livre sans les mesurer à l'écran (src/moteur/composition.ts).
  Hafs  : avance de chaque glyphe dans les polices de page QCF V2 (noir) et V4 (tajwid) ; l'espace entre les mots y est compris.
  Warsh : avance de chaque mot dans la police UthmanicWarsh 3.0, mesurée par CoreText (la V21 de secours donne la même à 0,05 cadratin près).
  python3 scripts/largeurs_livre.py DOSSIER_V2 DOSSIER_V4 warsh.ttf
Sortie : src/donnees/largeurs_hafs.json {v2, v4} et largeurs_warsh.json {mots, numeros} : deux signes en base 36 par mot, en centièmes de cadratin."""
import json, struct, subprocess, sys, tempfile
from multiprocessing import Pool
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
LIVRE = json.loads((APP / "src/donnees/livre2.json").read_text())
B36 = "0123456789abcdefghijklmnopqrstuvwxyz"
code = lambda n: B36[n // 36] + B36[n % 36]


def avances(f):
    """{caractère: avance en cadratins} d'une police TrueType (tables cmap, hmtx)"""
    d = Path(f).read_bytes()
    u = lambda fmt, o: struct.unpack(">" + fmt, d[o:o + struct.calcsize(">" + fmt)])
    T = {d[12 + 16 * i:16 + 16 * i].decode(): u("I", 20 + 16 * i)[0] for i in range(u("H", 4)[0])}
    upem, nh, h, o = u("H", T["head"] + 18)[0], u("H", T["hhea"] + 34)[0], T["hmtx"], T["cmap"]
    glyphe = {}
    for i in range(u("H", o + 2)[0]):
        s = o + u("I", o + 8 + 8 * i)[0]
        fmt = u("H", s)[0]
        if fmt == 4:
            c = u("H", s + 6)[0] // 2
            fin, deb, dl, ro = (u(f"{c}H", s + 14 + k) for k in (0, 2 * c + 2, 4 * c + 2, 6 * c + 2))
            for k in range(c):
                for x in range(deb[k], min(fin[k], 0xFFFE) + 1):
                    g = x if not ro[k] else u("H", s + 16 + 6 * c + 2 * k + ro[k] + 2 * (x - deb[k]))[0]
                    if g:
                        glyphe.setdefault(x, (g + dl[k]) & 0xFFFF)
        elif fmt == 12:
            for k in range(u("I", s + 12)[0]):
                a, b, g = u("III", s + 16 + 12 * k)
                for x in range(a, b + 1):
                    glyphe.setdefault(x, g + x - a)
    return {chr(x): u("H", h + 4 * min(g, nh - 1))[0] / upem for x, g in glyphe.items()}


def page(a):
    dossier, p = a
    av = avances(Path(dossier) / f"p{p}.ttf")
    r = ""
    for ligne in LIVRE[p - 1]:
        if isinstance(ligne[0], list):
            for _, c in ligne:
                w = sum(av[x] for x in c if x != " ")
                assert 0 <= w < 12.9, (p, c, w)   # 0 : un seul mot, 40:77 en V4, dessiné avec le mot d'avant
                r += code(round(w * 100))
    return r


SWIFT = r'''import CoreText; import Foundation
let a = CommandLine.arguments, d = CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: a[1]) as CFURL) as! [CTFontDescriptor]
let f = CTFontCreateWithFontDescriptor(d[0], 1000, nil); var memo = [String: Double]()
for l in try! String(contentsOfFile: a[2], encoding: .utf8).components(separatedBy: "\n") {
  let w = memo[l] ?? CTLineGetTypographicBounds(CTLineCreateWithAttributedString(NSAttributedString(string: l, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): f])), nil, nil, nil)
  memo[l] = w; print(Int((w / 10).rounded()))
}'''


def coretext(police, textes):
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        (t / "m.swift").write_text(SWIFT)
        (t / "mots.txt").write_text("\n".join(textes))
        subprocess.run(["swiftc", "-O", t / "m.swift", "-o", t / "m"], check=True, stderr=subprocess.DEVNULL)
        return [int(x) for x in subprocess.run([t / "m", police, t / "mots.txt"], check=True, capture_output=True, text=True).stdout.split()]


if __name__ == "__main__":
    v2, v4, warsh = sys.argv[1:4]
    with Pool(6) as P:
        h = {"v2": P.map(page, [(v2, p) for p in range(1, 605)]), "v4": P.map(page, [(v4, p) for p in range(1, 605)])}
    (APP / "src/donnees/largeurs_hafs.json").write_text(json.dumps(h, separators=(",", ":")))
    coran, waqf = json.loads((APP / "assets/coran/warsh.coran").read_text()), json.loads((APP / "src/donnees/waqf_warsh.json").read_text())
    # les signes ۙ ۚ ۛ sont écrits à part dans la police Hafs (src/composants/ecriture.tsx), sans largeur
    mots = [(t + waqf.get(f"{x['s']}:{x['v']}", {}).get(str(k), "")).rstrip("\u06D9\u06DA\u06DB") for x in coran for k, t in enumerate(x["t"])]
    numeros = ["\u06DD" + str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")) for n in range(1, 287)]
    w = coretext(warsh, mots + numeros)
    assert len(w) == len(mots) + 286 and max(w) < 1296
    (APP / "src/donnees/largeurs_warsh.json").write_text(json.dumps({"mots": "".join(map(code, w[:len(mots)])), "numeros": "".join(map(code, w[len(mots):]))}))
    print(len(mots), "mots Warsh,", sum(map(len, h["v2"])) // 2, "glyphes Hafs")
