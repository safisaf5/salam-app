# Crédits de Salam

Salam corrige avec un modèle d’intelligence artificielle, qui peut se tromper. Elle t’aide à t’exercer, sans plus : ne te repose pas sur elle. Elle ne remplace pas un professeur qualifié, car le Coran s’apprend de bouche à oreille (mushafaha).

<p dir="rtl">هذا المعلّم القرآني نموذج ذكاء اصطناعي قد يخطئ؛ فهو للإعانة فقط ولا يُعتمد عليه، وليس بديلاً عن معلّمٍ مُتقِنٍ مُجاز؛ لأنّ القرآن لا يُؤخذ إلا بالمشافهة.</p>

Salam est gratuite, sans publicité et sans achat. Plusieurs sources ne permettent qu’un usage non commercial : la traduction française, et une partie des récitations qui ont servi à entraîner les modèles.

## Texte du Coran

| Source | Ce que l’app en utilise | Licence |
|---|---|---|
| [Tanzil Project](https://tanzil.net) | Texte uthmani de Hafs, signes de pause, découpage en juz et en hizb. Texte vérifié, repris sans changement. Copyright © Tanzil Project. | Creative Commons BY 3.0, texte non modifiable |
| [Quran.ws](https://github.com/quran-ws/quran-text) | Texte de Warsh, d’après le mushaf du Complexe du roi Fahd. Les signes de pause affichés sont ceux de Hafs, reportés mot à mot. | Creative Commons BY 4.0 |
| [Complexe du roi Fahd pour l’impression du Coran](https://qurancomplex.gov.sa) | Pages des mushafs de Hafs et de Warsh : quel mot se trouve sur quelle page et sur quelle ligne. | Usage gratuit autorisé dans les logiciels |
| [Muhammad Hamidullah](https://tanzil.net/trans/) | Traduction française du sens des versets, copie de Tanzil. En Warsh, les mêmes phrases sont rangées selon la numérotation de cette lecture. | Usage non commercial |

## Polices

| Source | Ce que l’app en utilise | Licence |
|---|---|---|
| [KFGQPC Hafs et Warsh](https://fonts.qurancomplex.gov.sa) | Complexe du roi Fahd. Téléchargées au premier lancement, sans modification. | Usage, copie et distribution gratuits ; vente et modification interdites |
| [QCF V2 et V4](https://quran.foundation) | Une police par page du mushaf, dessinées par le Complexe du roi Fahd et servies par Quran Foundation. Téléchargées à l’ouverture d’une page. Si le site du Complexe ne répond pas, la police Warsh vient d’une copie de Nuqayah sur GitHub. | Conditions de Quran Foundation |
| [Amiri Quran](https://github.com/aliftype/amiri) | Khaled Hosny et les auteurs du projet Amiri. Téléchargée depuis Google Fonts. | SIL Open Font License 1.1 |
| [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) | Alfredo Marco Pradil et les auteurs du projet Hanken Grotesk. Police des menus, livrée avec l’app. | SIL Open Font License 1.1 |

## Récitations à écouter

Elles ne sont pas dans l’app : elles sont lues depuis ces sites quand tu touches « Écouter ».

| Source | Ce que l’app en utilise | Licence |
|---|---|---|
| [Quran Foundation](https://quran.foundation) | Voix en Hafs et minutage des mots : Al-Husary, As-Sudais, Ash-Shuraym, Al-Afasy, Al-Minshawy, Abdul-Basit, Ash-Shatri. Données fournies par Quran Foundation (quran.com). | Conditions de Quran Foundation |
| [quran-align](https://github.com/cpfair/quran-align) | Collin Fair, © 2016. Minutage des mots des voix en Hafs, avec des corrections de Quran Foundation. | Creative Commons BY 4.0 |
| [EveryAyah](https://everyayah.com) | Voix en Warsh : Abdul-Basit, Ad-Dosary, Al-Jazaery. | Le site ne publie pas de conditions |

## Reconnaissance de la récitation

| Source | Ce que l’app en utilise | Licence |
|---|---|---|
| [Modèles Salam Hafs et Salam Warsh](https://huggingface.co/safisaf5/salam-hafs) | Versions sg1 et v14, entraînées par safisaf5 à partir du modèle de HisnLabs. Exemples d’entraînement publics : Muaalem v3 et Al-Ikhlas recitations (MIT), RetaSy et récitations d’utilisateurs de GreenTech (Creative Commons BY 4.0), mp3quran.net (tout usage permis par le site). Le reste, une grande partie, vient de jeux de données privés. Les droits de certains de ces enregistrements ne sont pas précisés par leur source, et une partie est limitée à un usage personnel non commercial. Aucun enregistrement n’est dans l’app. | Creative Commons BY-NC 4.0 |
| [HisnLabs tajweed-v2](https://huggingface.co/Hisnlabs/tajweed-v2) | Modèle de départ et règles de correction. Salam a entraîné ce modèle plus loin et réécrit les règles en TypeScript. | Apache 2.0 |
| [quran-transcript](https://github.com/obadx/quran-transcript) | The Holy Quran Technologies. Écriture phonétique du Coran, calculée d’avance pour l’app. | MIT |
| [Quran Muaalem](https://github.com/obadx/quran-muaalem) | obadx. Ce modèle a servi à préparer une partie des exemples d’entraînement. Il n’est pas dans l’app. | Quran Muaalem License 1.0 |
| [whisper-base-ar-quran](https://huggingface.co/tarteel-ai/whisper-base-ar-quran) | Tarteel. Modèle d’écoute à l’origine de celui de HisnLabs. | Apache 2.0 |
| [ONNX Runtime](https://onnxruntime.ai) | Microsoft. Fait tourner les modèles sur le téléphone. | MIT |
| [DeepFilterNet 3](https://huggingface.co/kimtos-labs/denoiser-dfn3) | Hendrik Schröter et ses coauteurs, export de Kimtos Labs. Enlève le bruit d’un verset avant de le partager. Téléchargé seulement si tu le demandes (16 Mo). | MIT ou Apache 2.0 |

## Textes et dessins de Salam

| Source | Ce que l’app en utilise | Licence |
|---|---|---|
| [Tafsir d’Ibn Kathir](https://quran.com/fr/1:1/tafsirs/ar-tafsir-ibn-kathir) | Tafsir al-Qur’an al-ʿAzim, d’Ismaʿil ibn Kathir (mort en 1373), dans le domaine public. Traduction nouvelle en français, faite depuis l’arabe et abrégée, versets compris. Elle n’a pas encore été relue par un savant. | Salam |
| [Récits et leçons](https://arabic101.org) | Écrits pour Salam. Les récits suivent le Coran et le commentaire d’Ibn Kathir ; une note signale ce qui vient d’avis ou de récits rapportés. Les sujets des leçons sont ceux des affiches d’Arabic101, avec d’autres textes. | Salam |
| Dessins des récits | Images générées par ordinateur pour Salam : des animaux, des objets et des lieux, jamais de personnage. | Salam |

## Logiciels libres

Le texte de chaque licence se lit dans l’app : Réglages, À propos, Crédits et licences.

| Logiciel | Licence | Droits |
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
| react-native-safe-area-context | MIT | Copyright (c) 2019 Th3rd Wave |
| react-native-screens | MIT | Copyright (c) 2018 Software Mansion <swmansion.com> |
| react-native-svg | MIT | Copyright (c) [2015-2016] [Horcrux] |
| regenerator-runtime | MIT | Copyright (c) 2014-present, Facebook, Inc. |
| scheduler | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| ShortcutBadger | Apache-2.0 | Copyright Leo Lin |
| SocketRocket | BSD-3-Clause | Copyright (c) 2012-present, Meta Platforms, Inc. |
| stacktrace-parser | MIT | Copyright (c) 2014-2019 Georg Tavonius |
| standard-navigation | MIT |  |
| Texte du Coran en Warsh, Quran.ws | CC-BY-4.0 | Copyright 2026 Quran.ws |
| Texte du Coran, Tanzil Project | Conditions de Tanzil | Copyright (C) 2007-2024 Tanzil Project |
| warn-once | MIT | Copyright (c) 2022 Satyajit Sahoo |
| whatwg-fetch | MIT | Copyright (c) 2014-2023 GitHub, Inc. |
| whatwg-url-minimum | MIT | Copyright (c) Phil Pluckthun, ; Copyright (c) 650 Industries, Inc. (aka Expo), |
| whisper-base-ar-quran (modèle, modifié) | Apache-2.0 | Copyright Tarteel |
| Yoga | MIT | Copyright (c) Facebook, Inc. and its affiliates |
