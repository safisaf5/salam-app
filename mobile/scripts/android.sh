#!/bin/bash
# Compile l'APK : scripts/android.sh (version perso, avec le tafsir s'il est là) ou SALAM_PUBLIC=1 scripts/android.sh
cd "$(dirname "$0")/.." || exit 1
export JAVA_HOME=${JAVA_HOME_ANDROID:-$(/usr/libexec/java_home -v 17)} ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
CI=1 npx expo prebuild --platform android --no-install > /dev/null || exit 1
# --rerun : sans lui, Gradle reprend le JavaScript et les fichiers de la compilation d'avant (le tafsir ne doit pas traîner d'une version à l'autre)
cd android && nice -n 10 ./gradlew :app:createBundleReleaseJsAndAssets --rerun :app:assembleRelease --console=plain "$@"
