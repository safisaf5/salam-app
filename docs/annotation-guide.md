# Annotation guide for teachers

One line per error heard. Machine format: JSON Lines (`data/annotations/*.jsonl`, not in the repository), validated by `core/salam/taxonomie.py`.

## Fields

| Field | Example | Required |
|---|---|---|
| `clip` | `ecole-geneve/eleve-07/2027-01-14.opus` | yes |
| `riwaya` | `hafs` | yes |
| `sourate`, `verset`, `mot` | `2`, `4`, `5` (word counted from 1 within the verse, Uthmani text) | yes |
| `debut_s`, `fin_s` | `12.4`, `13.1` (start and end, in seconds) | if possible |
| `type` | a code from the list below | yes |
| `attendu` (expected) | `أُنزِلَ` or `ikhfa` | yes |
| `entendu` (heard) | what the student said, or `noun clair` (clear noun) | if possible |
| `gravite` | `jali` (changes the meaning or the letter) or `khafi` (tajwid rule) | yes |
| `annotateur` | initials | yes |
| `certitude` | `sur` (sure) or `doute` (doubt) | yes |

A clip with no error must still be declared, with one line `type: "aucune"`. This is what makes it possible to count false alarms.

## Error codes

| Code | Meaning |
|---|---|
| `mem.mot_oublie` | Word omitted |
| `mem.mot_ajoute` | Extra word |
| `mem.mot_remplace` | One word instead of another |
| `mem.passage_saute` | Verse or passage skipped |
| `mem.verset_semblable` | Drifted to a similar verse |
| `lettre.substitution` | Letter replaced (give `attendu` and `entendu`, e.g. ح / ه) |
| `voyelle.haraka` | Wrong fatha, damma or kasra |
| `voyelle.soukoun` | Sukun missing or added |
| `voyelle.tanwin` | Tanwin wrong or missing |
| `voyelle.chadda` | Shadda not pronounced or added |
| `madd.court` / `madd.long` / `madd.inegal` | Madd too short, too long, or uneven length (give the madd type in `attendu`) |
| `noun.ghunna` | Ghunna missing or too short |
| `noun.ikhfa` / `noun.idgham` / `noun.iqlab` / `noun.izhar` | Rule of noon or tanwin |
| `mim.ikhfa` / `mim.idgham` / `mim.izhar` | Rule of meem sakin |
| `qalqala` | Qalqala missing or excessive |
| `sifa.tafkhim` / `sifa.tarqiq` | Heavy letter read light, or the reverse |
| `sifa.autre` | Other attribute: hams, jahr, itbaq, safir, etc. (specify) |
| `makhraj` | Wrong point of articulation |
| `ra` | Rule of ra (give the expected tafkhim or tarqiq) |
| `lam` | Lam in the name of Allah, lam shamsiyya or qamariyya |
| `waqf.mauvais_arret` | Stop at a place that breaks the meaning |
| `waqf.forme` | Wrong pausal form |
| `ibtida.mauvaise_reprise` | Restart at a place that breaks the meaning |
| `aucune` | Clip recited without error |

## Method

1. Two teachers independently annotate 10% of the clips. Their agreement is measured. Where two teachers do not agree, the tool cannot be judged on that point.
2. Disagreements are settled together and written down.
3. Clips are given in this order: beginners, then intermediate, then advanced students.
