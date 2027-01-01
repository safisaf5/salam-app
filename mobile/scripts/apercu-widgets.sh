#!/bin/bash
# Images des widgets iPhone et de l'activité en direct, dessinées sur le Mac par les mêmes vues que l'app (sans simulateur).
#   scripts/apercu-widgets.sh AmiriQuran.ttf DOSSIER      (l'adresse de la police est dans src/lib/polices.ts)
set -euo pipefail
ici="$(cd "$(dirname "$0")/.." && pwd)"; w="$ici/targets/widget"; police="$1"; sortie="$2"
app="$(mktemp -d)/Apercu.app"; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$sortie"
cp "$w"/*.ttf "$w/versets.json" "$police" "$app/Contents/Resources/"
printf '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>ch.safwan.salam.apercu</string><key>CFBundleExecutable</key><string>Apercu</string></dict></plist>' > "$app/Contents/Info.plist"
xcrun actool "$w/Assets.xcassets" --compile "$app/Contents/Resources" --platform macosx --minimum-deployment-target 14.0 --output-format human-readable-text > /dev/null
xcrun swiftc -O -swift-version 5 -target "$(uname -m)-apple-macos15.0" -o "$app/Contents/MacOS/Apercu" \
  "$w/Donnees.swift" "$w/Style.swift" "$w/Vues.swift" "$w/VuesActivite.swift" "$ici/scripts/apercu-widgets.swift"
"$app/Contents/MacOS/Apercu" "$app/Contents/Resources/$(basename "$police")" "$sortie"
rm -rf "$(dirname "$app")"
