# Contributing to Salam

You can help without writing code: recite, and tell us where Salam is wrong. If you write code, everything below runs from a fresh clone.

English or French, both are fine. The app's interface and most code comments are in French.

## Test the app

1. Install the [latest release](https://github.com/safisaf5/salam-app/releases/latest). Android is the easy one: open the APK. On iPhone you have to sign the file yourself, with a computer.
2. Recite something you know well, then read what Salam says.
3. When it is wrong, [open a report](https://github.com/safisaf5/salam-app/issues/new/choose). The most useful ones are:
   - a correct word marked red (a false alarm);
   - a mistake you made on purpose and that Salam did not see.

Say which surah and verse, Hafs or Warsh, the level, and the phone. **Never attach a recording of a voice**: issues are public.

Teachers of recitation are especially welcome, Warsh teachers most of all. If you see a wrong rule in the app, open a report with the reference.

### Try a pull request on an Android phone

When a pull request has the label `test-apk`, GitHub builds an app from it. Open the pull request, then Checks, then Test APK: the file is at the bottom of the page (you need to be signed in to GitHub). It installs next to Salam as "Salam PR 12" and does not touch its data. Uninstall it before trying a newer build, because each build has its own signature.

## Set up the code

You need Node 22.

```bash
git clone https://github.com/safisaf5/salam-app
cd salam-app/mobile
npm ci
npm run setup      # downloads the two models (46 MB) and checks them
npm test           # about 15 seconds
```

Run it on Android (Android Studio, JDK 17):

```bash
npx expo run:android
```

Run it on the iPhone simulator (a Mac with Xcode):

```bash
npm run setup:ios  # once: ONNX Runtime for iOS, 125 MB
npx expo run:ios
```

To put it on your own iPhone, change `ios.bundleIdentifier` and the group under `ios.entitlements` in `app.json`, and choose your team in Xcode. Do not commit that change.

The recitation rules and the analysis service are in Python 3.12:

```bash
./scripts/setup.sh
./scripts/download_models.sh service      # 24 MB
for t in core/tests/test_*.py service/tests/test_*.py; do .venv/bin/python -I $t; done
```

| Folder | Contents |
|---|---|
| `mobile/src/moteur/` | The engine: hears the phonemes, follows the reciter, decides what is a mistake. No React in it |
| `mobile/src/app/`, `mobile/src/composants/` | Screens and components |
| `mobile/tests/` | One file per subject, run with plain Node |
| `core/salam/` | Quran text for both readings, stops, light and heavy letters, similar verses |
| `service/` | The same correction in Python, used to compare |

## Send a change

1. Fork the repository and make a branch.
2. Keep one subject per pull request. For anything big, open an issue first so we agree on it before you spend a weekend.
3. Add a test that fails without your change.
4. Run `npx tsc --noEmit`, `npm run lint` and `npm test` in `mobile/`.
5. Commit with a message that says what changes for the person who recites, and open the pull request. The same tests run there by themselves.

For a change on screen, add a screenshot before and after.

## Rules

- **The text of the Quran is never edited by hand.** Hafs comes from [Tanzil](https://tanzil.net), Warsh from the King Fahd Complex. If you think a word is wrong, open an issue with the edition and the page.
- **A false alarm costs more than a missed mistake.** Telling someone they are wrong when they are right is the worst thing Salam can do. A change to the engine must say what it does to both: how many mistakes found, how many correct words flagged, on which recordings.
- **A tajwid rule needs a source**: the book and the page, or a qualified teacher.
- **No voice in the repository**, yours included. No signing key, no password.
- **Nothing leaves the phone.** No analytics, no account, no server.
- **Check the rights** of any text, font, sound or dataset before adding it, and list it in `mobile/CREDITS.md`.

## Where to start

- Read Salam's French texts as a user, and fix what is unclear.
- Try it on a phone we do not have, in large text or with TalkBack or VoiceOver.
- In Warsh, the header does not show the page, the juz and the hizb. In Hafs it does (`mobile/src/app/index.tsx`).
- Translate the interface. The texts are still written inside the screens: open an issue first.
- The issues with the label [good first issue](https://github.com/safisaf5/salam-app/labels/good%20first%20issue).

## Licence

Salam's code is under MIT with the Commons Clause: use it, change it, share it, do not sell it. By opening a pull request, you agree that your change is under the same [licence](LICENSE).
