# Benchmark

Measures each engine version on the same clips, to see whether a change helps or hurts.

## Run

```bash
.venv/bin/python -I pipelines/everyayah.py      # 656 correct verses: 4 reciters, Al-Fatiha and surahs 93 to 114 (about 180 MB)
.venv/bin/python -I eval/fabriquer.py           # synthetic errors made from these verses
.venv/bin/python -I eval/run_benchmark.py       # about 5 min on an M3 Mac; --limite 8 for a quick try
```

Report: `eval/resultats/dernier.md` (versioned). Per-clip details go to `outputs/banc/<date>/`.

## Manifests (`eval/manifests/*.jsonl`)

One line per clip: `id, wav, sourate, de, a, riwaya, recitant, source, licence, erreurs[]`. Each error is `{verset, mot (or null for the whole verse), type (code from core/salam/taxonomie.py), attendu, entendu}`. Annotated real errors (see `docs/annotation-guide.md`) will use the same format.

| Manifest | Content | Engines |
|---|---|---|
| `correct_everyayah` | Recognised reciters, no mistake: measures false alarms | Tilawa, HisnLabs |
| `fabrique_memorisation` | 3 verses joined: control, skipped verse, swapped verses, intruding verse | Tilawa |
| `fabrique_prononciation` | Correct audio, one word of the expected text changed (vowel, paired letter, shadda) | HisnLabs |

## Measures (`eval/metriques.py`)

- **False alarms per 1,000 words**: flags that match no error. The most important one.
- **Recall by type**: share of errors found in the right place. **Right type**: found with the right category.
- **Precision**: share of flags that are correct.

## Baseline of 10 December 2026 (before any training)

| | False alarms / 1,000 words | Recall |
|---|---|---|
| Tilawa, correct reciters | 0.4 | |
| Tilawa, skipped / swapped / intruding verse | | 97% / 40% / 57% |
| HisnLabs, correct reciters | 20.8 | |
| HisnLabs, vowel / letter / shadda | | 96% / 93% / 75% |

- Tilawa almost never errs on a correct reciter, but often misses verse order and intruding verses: it follows the reciter elsewhere in the Quran instead of flagging. A rule of our own on the order of recited verses (`ayahsRecited`) can fill this gap.
- HisnLabs finds vowel and letter errors well, but wrongly flags about 2 words in 100 from perfect reciters. 60% of these false alarms are on the last word of the verse (a final consonant that is weak at the stop or cut by the everyayah splitting). Adding silence changes nothing. Stricter thresholds (0.5 / 0.85) give 16.2 false alarms but lose 4 to 8 points of recall. This is to be handled in training (threshold calibration, verse ends). Meanwhile, the app shows only Tilawa mistakes live and keeps HisnLabs for the detailed analysis.
- Limits: the synthetic errors are "clean", there are only 4 expert adult voices, and the surahs are short. Real student errors (competitions) are the next step.
