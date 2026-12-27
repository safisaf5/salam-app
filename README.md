# Salam

Salam listens to you reciting the Quran and shows the words to fix. Hafs and Warsh, on iPhone and Android, free, no ads. The app itself is in French.

<p>
  <img src="captures/recitation.png" width="180" alt="Al-Fatiha after a recitation: correct words in blue">
  <img src="captures/faute.png" width="180" alt="An open mistake: what was expected and what was heard">
  <img src="captures/memoriser.png" width="180" alt="Memorization tips for Al-Kahf">
  <img src="captures/histoires.png" width="180" alt="The stories space">
  <img src="captures/livre.png" width="180" alt="A page of the Madinah mushaf">
</p>

Tap the microphone and recite. Correct words turn blue, mistakes turn red. Tap a red word to hear yourself and read what was expected. Your voice is analysed on the phone and is never sent anywhere.

Also in the app:

- memorization: hidden text, spaced reviews, exercises, and tips made for each surah;
- prayer mode, rak'a by rak'a;
- the Madinah mushaf and the Warsh mushaf, page by page;
- French translation (Muhammad Hamidullah) and Tafsir Ibn Kathir in French (new translation, abridged);
- 201 stories and parables, with their passages;
- 404 short notes on verses, each with its source: context, places, words, rules, verses that answer each other;
- your own recording of the Quran, verse by verse;
- maqams, as a trial feature that is off by default.

**Salam makes mistakes.** It is a machine learning model: it misses some errors and flags some words that are correct. A madd that is too short often goes unnoticed on the last word of a verse. It does not replace a qualified teacher.

## Install

The files are in the [latest release](https://github.com/safisaf5/salam-app/releases/latest).

### Android

You need Android 7 or later on an arm64 phone (almost all phones since 2017).

1. Download `Salam-1.2.9.apk` on the phone.
2. Open the file. Android asks for permission to install apps from your browser: accept.
3. In Brazil, Indonesia, Singapore and Thailand, Android now refuses apps whose author is not registered with Google. Use a computer instead: `adb install Salam-1.2.9.apk`.

If you had a test version (1.1.0 or earlier), make a backup in the app and uninstall it first. Otherwise Android refuses the new one.

### iPhone and iPad

You need iOS 16.4 or later, and a computer.

**The IPA is not signed.** An iPhone refuses it as it is: sign it with your own Apple ID, for example with [Sideloadly](https://sideloadly.io) or [AltStore](https://altstore.io). With a free Apple ID the signature lasts 7 days, then you sign again. The widget may not work with a free Apple ID.

### Check the file

Compare the checksum with `SHA256SUMS.txt` in the same release:

```bash
shasum -a 256 Salam-1.2.9.apk
```

## First launch

Stay online the first time: the app downloads the Quran fonts. After that, reciting and being corrected works offline. To read the whole mushaf offline: Réglages, Mise en page, Livre, « Télécharger tout le mushaf » (about 190 MB).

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
