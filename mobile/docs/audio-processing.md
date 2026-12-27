# Audio processing for sharing a verse

Written on 18 December 2026. Covers sharing from "Mon Coran enregistré" (my recorded Quran) and the question of Adobe Podcast.

## Conclusion

Adobe Podcast (Enhance Speech) cannot be used in Salam: there is no public API or SDK, processing happens on Adobe's servers, and Adobe's terms forbid the use we would need. Salam processes the sound itself, on the phone, with Apple's Audio Units, its own code and DeepFilterNet 3. No sound leaves the phone until the user picks a destination in the share sheet.

## Adobe Podcast (Enhance Speech)

| Question | Answer |
|---|---|
| Official API or SDK? | No. On 25 February 2025, Adobe's community manager wrote that there is no public API for Enhance Speech [1]. Adobe's developer services (Firefly Services, Audio/Video API) offer dubbing, transcription and speech synthesis, nothing to clean an existing voice [2][3]. |
| Price | Free plan: audio only, files up to 30 min and 500 MB, 1 h of processing a day. Premium: 1 GB, 2 h per file, 4 h a day, video and batch processing [4]. New subscriptions now go through Firefly Pro, priced by region [5]. G2 listed $9.99 a month for Premium, an old figure to check [6]. |
| Does the sound leave the phone? | Yes. Adobe Podcast is a web service, used "all in your browser" [5]: the file is sent to Adobe. |
| Offline processing? | Not in Adobe Podcast. Premiere Pro has an "Enhance Speech" feature, but it is a desktop app with no licence to embed it in another app. Adobe's page saying where this processing happens could not be read (blocked to automated reading). |
| Terms of use | Adobe's general terms forbid using the services in a hosted service or on behalf of a third party, accessing them other than through Adobe's interface, and automated extraction [7]. Calling podcast.adobe.com from an app for each user would break these clauses and would need one Adobe account per user. |

Verdict: not free at Salam's scale, not allowed, not possible on the device.

## What Salam uses instead

Native module `modules/salam-studio` (Swift and Objective-C on iOS). Processing chain for a saved verse in WAV (16 kHz mono):

1. **Noise reduction**: DeepFilterNet 3 if the user has downloaded it (see below). Otherwise spectral subtraction (512-point FFT, 75 % overlap): noise is measured on the quietest 15 % of frames (pauses, room hiss), and the gain is smoothed over frequency and time to avoid "musical noise". Written in Swift with Accelerate (vDSP).
2. **De-esser**: when the band above 4.5 kHz dominates the signal, part of it is removed.
3. **AVAudioEngine offline rendering** (`enableManualRenderingMode(.offline)`): conversion to 48 kHz stereo, 5-band `AVAudioUnitEQ` (high-pass, low shelf at 160 Hz, cut at 350 Hz, presence at 3 kHz, high shelf at 6 kHz), Apple's `DynamicsProcessor` compressor, `AVAudioUnitReverb`.
4. **Loudness at −16 LUFS**: ITU-R BS.1770 measurement (K weighting, 400 ms blocks, absolute gate at −70 LUFS and relative gate at −10 LU), then a limiter with 5 ms look-ahead at −1.5 dBFS.
5. **Fades**: 50 ms in; 0.25 to 1.4 s out, depending on the reverb tail.
6. **Export**: AAC 192 kbit/s, 48 kHz stereo, `.m4a`. Optional video: H.264 1080×1920 at 12 frames a second, verse text in the KFGQPC Hafs font (or Warsh, or Amiri), progress bar, combined with the sound by `AVAssetExportSession`.

### Presets

| Preset | Noise reduction (DeepFilterNet / spectral) | Equalizer | Compression | Reverb |
|---|---|---|---|---|
| Naturel | 12 dB at most / light | slight presence | gentle | medium room, 8 % |
| Mosquée | 18 dB / medium | +1.5 dB presence and highs | medium | large hall (Large Hall 2), 30 %, 3.2 s tail |
| Studio | 22 dB / medium | +2.5 dB lows, −3 dB at 350 Hz, +3 dB presence | strong (threshold −28 dB) | small room, 5 % |
| Clair | 30 dB / strong | high-pass at 110 Hz, presence | medium | none |

### Measurements (8.7 s excerpt of a recited Fatiha)

Checked with ffmpeg (ebur128 and astats), independently of the module code:

| | Loudness | Speech to pause gap (spectral → DeepFilterNet) | Crest factor | Length |
|---|---|---|---|---|
| Original | −30.7 LUFS | ~16 dB | | 8.7 s |
| Naturel | −16.0 LUFS | ~20 → ~22 dB | 6.6 | 9.5 s |
| Mosquée | −16.0 LUFS | tail dies out in ~2.4 s (LRA 9.8 LU) | 7.0 | 11.9 s |
| Studio | −16.0 LUFS | ~21 → ~32 dB; +2.5 dB above 2.5 kHz | 3.8 | 9.2 s |
| Clair | −16.0 LUFS | 30 to 40 → ~50 dB | | 8.9 s |

Computing time on a Mac: about 0.15 s per verse with spectral subtraction, 1.5 to 2.5 s with DeepFilterNet (single thread). On the simulator, video takes a few seconds more.

## Noise reduction options studied

| Option | Licence | Size | On device | Note |
|---|---|---|---|---|
| Apple Voice Isolation | system | none | yes, but only while recording | The user picks it in Control Center. The app can read the mode and open the system panel (`AVCaptureDevice.showSystemUserInterface(.microphoneModes)`), but can neither turn it on nor apply it to an existing file [8][9]. Voice processing does not work in offline rendering [10]. Possible later: suggest it when recording. |
| RNNoise (Xiph) | BSD-3 | small, weights compiled into C | yes | Works at 48 kHz, so 16 kHz recordings must be upsampled [11]. |
| DeepFilterNet 3 (chosen) | MIT or Apache-2.0 | 16 MB (torchDF ONNX export) | yes, through ONNX Runtime, already in the app | Best speech quality of the three; works at 48 kHz [12][13][14]. |
| Spectral subtraction (fallback) | our code | 0 | yes | Used until DeepFilterNet is downloaded. |

### DeepFilterNet 3 in the app

- File: `denoiser_model.onnx`, "torchDF" export of DeepFilterNet 3, 16,104,687 bytes, sha256 `fe5eb64fa2e4154c83f8e4935e82871c850c154387ee892e0ab65fe179e7d8c9`, on Hugging Face (`kimtos-labs/denoiser-dfn3`) [14].
- It is not shipped in the app: the sharing screen offers to download it once, then it is kept in `Documents/modeles/`. Only the model is downloaded, the sound does not leave the phone. Without it (offline, declined), the app keeps spectral subtraction.
- Runtime: ONNX Runtime C API (the `onnxruntime-c` pod, already there for the recitation model), from `SalamDFN.m`. The sound is converted to 48 kHz, denoised in frames of 480 samples carrying the model state, then realigned (1,440 samples of delay).
- Maximum noise attenuation per preset: 12 to 30 dB (table above). Without a limit, the model lowers pauses by 55 dB and the sound seems choppy.

## Privacy

Everything happens on the phone. The processed file stays in the app cache (`Caches/studio/`) and only leaves it through the iOS share sheet, to the destination chosen by the user.

## Sources

1. Adobe Community, "Podcast API to clean audio using AI", Adobe's answer of 25 February 2025: https://community.adobe.com/t5/adobe-podcast-discussions/podcast-api-to-clean-audio-using-ai/m-p/15176775
2. Adobe Firefly Services, documentation: https://developer.adobe.com/firefly-services/docs/
3. Adobe Audio/Video API: https://developer.adobe.com/audio-video-firefly-services/
4. Adobe Podcast, plans: https://podcast.adobe.com/en/plans
5. Adobe, FAQ on the Premium plan change: https://helpx.adobe.com/il_en/podcast/adobe-podcast-premium-plan-change-faq.html, and Adobe Podcast FAQ: https://helpx.adobe.com/il_en/podcast/adobe-podcast-faq.html
6. G2, Adobe Podcast pricing: https://g2.com/products/adobe-podcast/pricing
7. Adobe General Terms of Use (version of 3 October 2025), sections 6 and 17: https://www.adobe.com/legal/terms.html
8. Apple, `AVCaptureDevice.preferredMicrophoneMode` and `showSystemUserInterface(_:)`: https://developer.apple.com/documentation/avfoundation/avcapturedevice/showsystemuserinterface(_:)
9. Apple Developer Forums, "Can an iOS app programmatically enable Voice Isolation microphone mode?": https://developer.apple.com/forums/thread/844448
10. WWDC 2019, "What's New in AVAudioEngine" (voice processing unavailable in manual rendering): https://developer.apple.com/videos/play/wwdc2019/510/
11. RNNoise, Xiph: https://github.com/xiph/rnnoise
12. DeepFilterNet (paper): https://arxiv.org/pdf/2305.08227.pdf
13. DeepFilterNet3 in ONNX: https://huggingface.co/aufklarer/DeepFilterNet3-ONNX
14. torchDF export used: https://huggingface.co/kimtos-labs/denoiser-dfn3 (origin: https://github.com/Rikorose/DeepFilterNet and https://github.com/grazder/DeepFilterNet)
