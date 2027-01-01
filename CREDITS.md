# Salam credits

Salam corrects with an artificial intelligence model, which can be wrong. It helps you practise, nothing more: do not rely on it. It does not replace a qualified teacher, because the Quran is learnt from mouth to mouth (mushafaha).

<p dir="rtl">هذا المعلّم القرآني نموذج ذكاء اصطناعي قد يخطئ؛ فهو للإعانة فقط ولا يُعتمد عليه، وليس بديلاً عن معلّمٍ مُتقِنٍ مُجاز؛ لأنّ القرآن لا يُؤخذ إلا بالمشافهة.</p>

Salam is free, with no ads and no purchases. Several sources allow non-commercial use only: the French translation, and some of the recitations used to train the models. You may use and share the app and its texts. Selling them is not allowed.

## Quran text

| Source | What the app uses | Licence |
|---|---|---|
| [Tanzil Project](https://tanzil.net) | Uthmani text of Hafs, pause signs, division into juz and hizb. Verified text, used without change. Copyright © Tanzil Project. | Creative Commons BY 3.0, text may not be modified |
| [Quran.ws](https://github.com/quran-ws/quran-text) | Warsh text, based on the mushaf of the King Fahd Complex. The pause signs are those of the Complex’s Warsh mushaf, following al-Habti’s stops. | Creative Commons BY 4.0 |
| [King Fahd Complex for the Printing of the Quran](https://qurancomplex.gov.sa) | Pages of the Hafs and Warsh mushafs: which word is on which page and on which line. | Free use allowed in software |
| [Muhammad Hamidullah](https://tanzil.net/trans/) | French translation of the meaning of the verses, copy from Tanzil. In Warsh, the same sentences are arranged by the verse numbering of that reading. | Non-commercial use |

## Fonts

| Source | What the app uses | Licence |
|---|---|---|
| [KFGQPC Hafs and Warsh](https://qurancomplex.gov.sa) | King Fahd Complex. Downloaded at first launch, without modification. | Free use, copying and distribution; sale and modification forbidden |
| [QCF V2 and V4](https://quran.foundation) | One font per page of the mushaf, drawn by the King Fahd Complex and served by Quran Foundation. Downloaded when a page is opened. If the Complex's site does not answer, the Hafs and Warsh fonts come from Nuqayah's copy on GitHub. For coloured pages, the app changes the colours on the phone (light text at night); the drawing of the letters does not change. | Quran Foundation terms |
| [Amiri Quran](https://github.com/aliftype/amiri) | Khaled Hosny and the authors of the Amiri project. Downloaded from Google Fonts. | SIL Open Font License 1.1 |
| [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) | Alfredo Marco Pradil and the authors of the Hanken Grotesk project. Menu font, shipped with the app. | SIL Open Font License 1.1 |

## Recitations to listen to

They are not in the app: they are played from these sites when you tap « Écouter » (listen), or kept on the phone if you download them in Réglages › Hors ligne (settings, offline).

| Source | What the app uses | Licence |
|---|---|---|
| [Quran Foundation](https://quran.foundation) | Hafs voices and word timing: Al-Husary, Yasser Ad-Dosari, As-Sudais, Ash-Shuraym, Al-Afasy, Al-Minshawy, Abdul-Basit Abdus-Samad, Ash-Shatri, Hani Ar-Rifai. Data provided by Quran Foundation (quran.com); the audio of Ad-Dosari and Al-Husary comes from QuranicAudio. | Quran Foundation terms |
| [quran-align](https://github.com/cpfair/quran-align) | Collin Fair, © 2016. Word timing of the Hafs voices, with corrections from Quran Foundation. | Creative Commons BY 4.0 |
| [EveryAyah](https://everyayah.com) | Hafs voices: Al-Juhany, Al-Muaiqly, Al-Ghamdi, Al-Ajmy, Al-Hudhaify, Muhammad Ayyub, Al-Qatami, Al-Budair, Al-Qasim, Ali Jaber, Fares Abbad, At-Tablawi. Warsh voices: Abdul-Basit, Ibrahim Ad-Dosary, Yassin Al-Jazaery. | The site publishes no terms |
| [mp3quran.net](https://www.mp3quran.net) | More than 180 voices with verse timing. Hafs: Al-Luhaidan, Bandar Baleela, Badr At-Turki, Khalid Al-Jalil, Idris Abkar, Ath-Thubaity. Warsh: Al-Husary, Omar Al-Kazabri, Laayoun El Kouchi, Rachid Belalia, Ahmad Deban. And everyone in the “Autres récitateurs” list. | Any use allowed by the site |

## Recitation recognition

| Source | What the app uses | Licence |
|---|---|---|
| [Salam Hafs and Salam Warsh models](https://huggingface.co/safisaf5/salam-hafs) | Versions sg1 and v14, trained by safisaf5 from the HisnLabs model. Public training examples: Muaalem v3 and Al-Ikhlas recitations (MIT), RetaSy and GreenTech user recitations (Creative Commons BY 4.0), mp3quran.net (any use allowed by the site). The rest, a large part, comes from private datasets. The rights of some of these recordings are not stated by their source, and some are limited to personal non-commercial use. No recording is in the app. | Creative Commons BY-NC 4.0 |
| [HisnLabs tajweed-v2](https://huggingface.co/Hisnlabs/tajweed-v2) | Starting model and correction rules. Salam trained this model further and rewrote the rules in TypeScript. | Apache 2.0 |
| [quran-transcript](https://github.com/obadx/quran-transcript) | The Holy Quran Technologies. Phonetic script of the Quran, computed in advance for the app. | MIT |
| [Quran Muaalem](https://github.com/obadx/quran-muaalem) | obadx. This model was used to prepare part of the training examples. It is not in the app. | Quran Muaalem License 1.0 |
| [whisper-base-ar-quran](https://huggingface.co/tarteel-ai/whisper-base-ar-quran) | Tarteel. Listening model on which the HisnLabs model is based. | Apache 2.0 |
| [Maqam478](https://doi.org/10.6084/m9.figshare.13489359) | Sakib Shahriar and Usman Tariq, 2021. 478 recitations sorted by maqam. They were used to train maqam recognition and are not in the app. | The dataset gives no licence |
| [As-Sakhawi, Hidayat al-murtab](https://github.com/OpenITI/0650AH) | 13th-century poem on verses that resemble each other, arranged by letter. It already looks up a passage by its first letter. The similar verses in the app are searched in the text, not taken from the poem. | Public domain |
| [MaqamWorld](https://www.maqamworld.com) | Scales of the eight maqams, then adjusted to the notes sung in Maqam478. The texts and the hummed phrases are written for Salam. | Consulted, nothing is copied |
| [ONNX Runtime](https://onnxruntime.ai) | Microsoft. Runs the models on the phone. | MIT |
| [DeepFilterNet 3](https://huggingface.co/kimtos-labs/denoiser-dfn3) | Hendrik Schröter and co-authors, export by Kimtos Labs. Removes noise from a verse before sharing it. Downloaded only if you ask for it (16 MB). | MIT or Apache 2.0 |

## Salam’s texts and drawings

| Source | What the app uses | Licence |
|---|---|---|
| [Tafsir Ibn Kathir](https://quran.com/fr/1:1/tafsirs/ar-tafsir-ibn-kathir) | Tafsir al-Qur’an al-ʿAzim, by Ismaʿil ibn Kathir (died 1373), in the public domain. A new French translation, made from the Arabic and abridged, verses included. | Free to use, resale not allowed |
| [Stories and lessons](https://arabic101.org) | Written for Salam. The stories follow the Quran and the commentary of Ibn Kathir; a note marks what comes from reported opinions or accounts. The lesson topics are those of the Arabic101 posters, with other texts. | Free to use, resale not allowed |
| « À savoir » notes | 543 short notes written for Salam from ten research books and Ibn Kathir’s tafsir: context, places, words, rules, analyses, signs, related Bible passages. Each one gives its source. | Free to use, resale not allowed |
| Louis Segond Bible, 1910 | Translation of the passages quoted in the notes and in “Les Écritures”. | Public domain |
| Story drawings | Computer-generated images made for Salam: animals, objects and places, never a character. | Free to use, resale not allowed |

## Open source software

The full text of each licence can be read in the app: Réglages, À propos, Crédits et licences.

| Software | Licence | Rights |
|---|---|---|
| @bacons/apple-targets | MIT | Copyright (c) 2025 Evan Bacon |
| @expo/cli | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| @expo/metro-runtime | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| @radix-ui/react-compose-refs | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-slot | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/utils | MIT | Copyright (c) 2022 WorkOS |
| @react-native/asset-utils | MIT |  |
| @react-native/js-polyfills | MIT |  |
| @react-native/normalize-colors | MIT |  |
| @react-native/virtualized-lists | MIT |  |
| @ungap/structured-clone | ISC | Copyright (c) 2021, Andrea Giammarchi, @WebReflection |
| abort-controller | MIT | Copyright (c) 2017 Toru Nagashima |
| AndroidX, Material, Media3 | Apache-2.0 | Copyright The Android Open Source Project |
| base64-js | MIT | Copyright (c) 2014 Jameson Little |
| Boost | BSL-1.0 | Copyright the Boost authors |
| double-conversion | BSD-3-Clause | Copyright 2006-2011, the V8 project authors |
| event-target-shim | MIT | Copyright (c) 2015 Toru Nagashima |
| expo | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-application | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-asset | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-audio | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-blur | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-constants | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-file-system | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-font | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-glass-effect | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-haptics | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-keep-awake | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-linking | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-modules-core | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-notifications | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-router | MIT |  |
| expo-sharing | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| expo-status-bar | MIT | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| fbjni | Apache-2.0 | Copyright (c) Facebook, Inc. and its affiliates |
| Firebase Messaging | Apache-2.0 | Copyright Google LLC |
| flow-enums-runtime | MIT | Copyright (c) Facebook, Inc. and its affiliates. |
| fmt | MIT | Copyright (c) 2012 - present, Victor Zverovich and {fmt} contributors |
| Folly | Apache-2.0 | Copyright (c) Meta Platforms, Inc. and affiliates |
| Fresco | MIT | Copyright (c) Facebook, Inc. and its affiliates |
| glog | BSD-3-Clause | Copyright (c) 2008, Google Inc. |
| Hanken Grotesk (police) | OFL-1.1 | Copyright 2021 The Hanken Grotesk Project Authors (https://github.com/marcologous/hanken-grotesk) |
| Hermes | MIT | Copyright (c) Meta Platforms, Inc. and affiliates |
| HisnLabs tajweed-v2 (modèle, modifié) | Apache-2.0 | Copyright HisnLabs |
| invariant | MIT | Copyright (c) 2013-present, Facebook, Inc. |
| Kotlin et kotlinx.coroutines | Apache-2.0 | Copyright JetBrains s.r.o. |
| memoize-one | MIT | Copyright (c) 2019 Alexander Reardon |
| Modèles Salam Hafs et Salam Warsh | CC-BY-NC-4.0 | Copyright 2026 safisaf5 |
| nanoid | MIT | Copyright 2017 Andrey Sitnik <andrey@sitnik.ru> |
| nullthrows | MIT | Copyright (c) 2016 Andres Suarez |
| OkHttp et Okio | Apache-2.0 | Copyright Square, Inc. |
| ONNX Runtime 1.24.3 | MIT | Copyright (c) Microsoft Corporation |
| onnxruntime-common | MIT |  |
| onnxruntime-react-native | MIT |  |
| promise | MIT | Copyright (c) 2014 Forbes Lindesay |
| Quran Muaalem | Quran Muaalem License 1.0 | Copyright (c) 2025 obadx |
| quran-transcript | MIT | Copyright (c) 2024 The Holy Quran Technologies team |
| react | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| react-fast-compare | MIT | Copyright (c) 2018 Formidable Labs ; Copyright (c) 2017 Evgeny Poberezkin |
| react-freeze | MIT | Copyright (c) 2021 Software Mansion |
| react-native | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| react-native-pager-view | MIT | Copyright (c) 2021 Callstack |
| react-native-safe-area-context | MIT | Copyright (c) 2019 Th3rd Wave |
| react-native-screens | MIT | Copyright (c) 2018 Software Mansion <swmansion.com> |
| react-native-svg | MIT | Copyright (c) [2015-2016] [Horcrux] |
| react-native-tab-view | MIT | Copyright (c) 2017 React Native Community |
| regenerator-runtime | MIT | Copyright (c) 2014-present, Facebook, Inc. |
| scheduler | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| ShortcutBadger | Apache-2.0 | Copyright Leo Lin |
| SocketRocket | BSD-3-Clause | Copyright (c) 2012-present, Meta Platforms, Inc. |
| stacktrace-parser | MIT | Copyright (c) 2014-2019 Georg Tavonius |
| standard-navigation | MIT |  |
| Texte du Coran en Warsh, Quran.ws | CC-BY-4.0 | Copyright 2026 Quran.ws |
| Texte du Coran, Tanzil Project | Conditions de Tanzil | Copyright (C) 2007-2024 Tanzil Project |
| use-latest-callback | MIT | Copyright (c) 2023 Satyajit Sahoo |
| warn-once | MIT | Copyright (c) 2022 Satyajit Sahoo |
| whatwg-fetch | MIT | Copyright (c) 2014-2023 GitHub, Inc. |
| whatwg-url-minimum | MIT | Copyright (c) Phil Pluckthun, ; Copyright (c) 650 Industries, Inc. (aka Expo), |
| whisper-base-ar-quran (modèle, modifié) | Apache-2.0 | Copyright Tarteel |
| Yoga | MIT | Copyright (c) Facebook, Inc. and its affiliates |
