# Salam

Salam listens to you reciting the Quran and shows the words to fix. Hafs and Warsh, on iPhone and Android, free, no ads. The app itself is in French.

<p>
  <img src="captures/recitation.png" width="180" alt="Al-Fatiha during a recitation: correct words in blue, the current verse highlighted">
  <img src="captures/faute.png" width="180" alt="An open mistake: what was heard and what was expected">
  <img src="captures/livre.png" width="180" alt="A page of the Madinah mushaf at night, with the tajwid colours">
  <img src="captures/menu.png" width="180" alt="The Coran tab: resume, review, memorize, choose a surah">
  <img src="captures/parcours.png" width="180" alt="The Parcours tab: the week, sessions, stories">
</p>

Tap the microphone and recite. Correct words turn blue, mistakes turn red. Tap a red word to hear yourself and read what was expected. Your voice is analysed on the phone and is never sent anywhere.

Also in the app:

- memorization: hidden text, spaced reviews, exercises, and tips made for each surah;
- prayer mode, rak'a by rak'a;
- the Madinah mushaf and the Warsh mushaf, page by page, in five text sizes;
- 204 reciters to listen to, and voices and pages you can keep on the phone to use offline;
- widgets for the home screen, and the recitation in progress on the iPhone lock screen;
- French translation (Muhammad Hamidullah) and Tafsir Ibn Kathir in French (new translation, abridged);
- 201 stories and parables, with their passages;
- 543 short notes on verses, each with its source: context, places, words, rules, how a passage is built, close passages in the Bible;
- the passages of the Bible in which Muslim scholars saw the Prophet ﷺ announced, with what Jews and Christians answer;
- your own recording of the Quran, verse by verse;
- maqams, as a trial feature that is off by default.

**Salam makes mistakes.** It is a machine learning model: it misses some errors and flags some words that are correct. A madd that is too short often goes unnoticed on the last word of a verse. It does not replace a qualified teacher.

## Install

The files are in the [latest release](https://github.com/safisaf5/salam-app/releases/latest).

### Android

You need Android 7 or later on an arm64 phone (almost all phones since 2017).

1. Download `Salam-1.3.0.apk` on the phone.
2. Open the file. Android asks for permission to install apps from your browser: accept.
3. In Brazil, Indonesia, Singapore and Thailand, Android now refuses apps whose author is not registered with Google. Use a computer instead: `adb install Salam-1.3.0.apk`.

If you had a test version (1.1.0 or earlier), make a backup in the app and uninstall it first. Otherwise Android refuses the new one.

### iPhone and iPad

You need iOS 16.4 or later, and a computer.

**The IPA is not signed.** An iPhone refuses it as it is: sign it with your own Apple ID, for example with [Sideloadly](https://sideloadly.io) or [AltStore](https://altstore.io). With a free Apple ID the signature lasts 7 days, then you sign again. The widgets may not work with a free Apple ID.

### Check the file

Compare the checksum with `SHA256SUMS.txt` in the same release:

```bash
shasum -a 256 Salam-1.3.0.apk
```

## First launch

Stay online the first time: the app downloads the Quran fonts. After that, reciting and being corrected works offline. To keep the whole mushaf (about 190 MB) or a reciter on the phone: Réglages, « Hors ligne ».

## Compared with other models

Measured on 1 January 2027 on the same recordings for every model, each with its published settings. Salam: app 1.2.9 at level 5, the strictest. Tilawa: with its pronunciation option, which is off by default. Muaalem: its version for phones, judged with the HisnLabs rules because it only writes the sounds it hears.

| Task | Measured on | **Salam 1.2.9** | [tilawa](https://github.com/yazinsai/tilawa) 3.2.0 | [HisnLabs v2](https://huggingface.co/Hisnlabs/tajweed-v2) | [Muaalem FastConformer](https://huggingface.co/obadx/muaalem-fastconformer-base-v1) |
|---|---|---|---|---|---|
| Correct words flagged by mistake, per 1,000 | 320 recordings from phones, 2,948 words | 98 | 11 | 166 | 86 |
| Correct words flagged by mistake, per 1,000 | 16 professional reciters, 556 words | 77 | 11 | 124 | 54 |
| Wrong letters found | QuranMB, 522 mistakes read on purpose | 68% | 14% | 68% | 57% |
| Wrong vowels found | QuranMB, 157 mistakes read on purpose | 59% | 31% | 66% | 70% |
| Correct words flagged by mistake, per 1,000 | QuranMB, 2,243 words | 228 | 49 | 272 | 115 |
| Missing ghunna found | qdat, 40 students' mistakes | 50% | 5% | 75% | 68% |
| Missing ikhfa found | qdat, 93 students' mistakes | 34% | 12% | 41% | 46% |
| Missing qalqalah found | qdat, 34 students' mistakes, one word | 59% | 56% | 91% | 94% |
| Long madd cut short, found | 46 edited recordings | 74% | 2% | 100% | 100% |
| Skipped ayah reported | 26 edited recordings | no | 26 of 26 | no | no |
| Warsh: correct words flagged by mistake, per 1,000 | 2 reciters, 661 words | 41 | Hafs only | 112 | Hafs only |
| Files to download, Hafs | model, and text for the first two | 38 MB | 42 MB | 23 MB | 121 MB |

These projects do not do the same job, so there is no overall score.

- **Salam gives many more false alarms than tilawa**: 7 to 9 times more on the first two lines. The app starts at level 1, which only judges words and flags 3 correct words per 1,000 on phones. Tilawa is made to follow the reciter and catch memorization mistakes, and it also reports skipped ayahs, which Salam does not.
- **Salam finds more pronunciation mistakes than tilawa**, except qalqalah, where the gap is not clear.
- **Muaalem does better than Salam on ghunna, ikhfa, qalqalah and vowels**, with no more false alarms on phones. Salam finds more wrong letters.
- **Salam gives fewer false alarms than HisnLabs, the model it comes from**, but it lost part of its ghunna and qalqalah.

Read these numbers with care:

- Nobody checked the phone recordings, and nobody listened to the audio again. Some “false alarms” are real mistakes, for every model.
- Salam's qalqalah threshold was chosen on half of the qdat voices: the line above only counts the other half. HisnLabs tuned its madd timing on qdat, and Muaalem's author also made qdat.
- The madds were shortened by editing, with the help of HisnLabs. This favours HisnLabs, and maybe Salam and Muaalem.
- The two Warsh reciters were used to choose Salam's Warsh model. Tilawa and Muaalem may have been trained on recordings close to the phone set.
- Some groups are small. A gap of a few points means nothing.
- The author of Salam also contributes to tilawa.

## Rights and privacy

Texts, fonts, voices, models and software: [CREDITS.md](CREDITS.md). What the app does with your data: [PRIVACY.md](PRIVACY.md).

**You may use Salam and share it. You may not sell it.** The terms are in [LICENSE](LICENSE). Texts, fonts, voices and models made by others keep their own terms, and several of them forbid commercial use.

## Source code

| Folder | Contents |
|---|---|
| `mobile/` | The app: Expo, React Native, ONNX Runtime |
| `core/` | Quran text for both readings and recitation rules (stops, light and heavy letters, similar verses) |
| `service/` | The same correction in Python, used to compare |
| `app/` | Small web screen to recite live against the service |
| `eval/` | Small test bench: false alarms and mistakes found |

You need Node 22, and Android Studio or Xcode.

```bash
cd mobile
npm ci
npm run setup          # downloads the two models (46 MB) and checks them
npm test
npx expo run:android   # or: npm run setup:ios && npx expo run:ios
```

The models are on Hugging Face: [salam-hafs](https://huggingface.co/safisaf5/salam-hafs) and [salam-warsh](https://huggingface.co/safisaf5/salam-warsh). The app's interface and most code comments are in French.

To test, report a mistake or send a change: [CONTRIBUTING.md](CONTRIBUTING.md).

## A problem?

[Open an issue](https://github.com/safisaf5/salam-app/issues) with your phone model, the surah, and what you expected. Do not attach a recording of your voice: issues are public.
