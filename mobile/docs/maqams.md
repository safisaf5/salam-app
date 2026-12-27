# Maqams in Salam (trial of 26 December 2026)

Off by default (Réglages, « Maqams (essai) »). Three tabs: learn the eight maqams (« Apprendre »), recognize them by ear (« À l'oreille »), see which one your own recitation follows (« Ma voix »).

## Recognition

Only the melody is read (`src/moteur/melodie.ts`, YIN, 50 measures a second, 1.4 cent error on a synthetic voice). Two opinions are combined: note portraits (`training/maqam_modele.py`, computed in JavaScript) and a small network (`training/maqam_reseau.py`, 445 KB, ONNX). The `training` folder is at the repository root. Neither one knows the pitch of the voice.

Training audio: Maqam478 (doi 10.6084/m9.figshare.13489359), 478 excerpts of 30 to 60 s, not in the repository. Excerpts from one original recording follow each other: they are spotted by the colour of the sound and all stay on the same side of the split. A random split would give figures that look too good.

| Length | Portraits | Network | Both | Right in the top two | Answers (confidence 0.5) | Correct when it answers |
|---|---|---|---|---|---|---|
| Whole excerpt | 86.0 % | 88.7 % | 91.2 % | 97.9 % | 94 % | 93 % |
| 30 s | 80.8 % | 85.2 % | 86.9 % | 96.7 % | 89 % | 90 % |
| 15 s | 62.6 % | 73.1 % | 71.5 % | 88.4 % | 75 % | 80 % |
| 8 s | 46.2 % | 56.9 % | 53.9 % | 75.2 % | 63 % | 64 % |

Chance: 12.5 %. The remaining confusions are mostly between kurd and nahawand. One label was corrected (Hijaz_10 is rast, according to a second expert).

## Not verified

- An amateur voice: no labelled recording. The dataset only has experienced reciters.
- The imam examples (two per maqam): chosen by both models with a confidence of at least 0.96, on audio from quran.com.
- The Maqam478 dataset gives no licence. The audio is not in the app, but the models come from it.

## Use

Scholars differ: Ibn Baz does not allow it (islamqa.info, 169799 and 9330), others accept it if tajwid is respected (SeekersGuidance). The screen says so, the option is off by default, melody is never counted as a mistake, and the examples are hummed without instruments and without the words of the Quran.
