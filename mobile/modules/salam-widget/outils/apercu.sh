#!/bin/sh
# Compile Calculs.kt seul (compilateur Kotlin déjà dans le cache de Gradle) puis lance Images.java : voir la liste des commandes
# en haut de ce fichier. Exemple : ./apercu.sh planche /tmp/widgets.png AmiriQuran.ttf
set -e
ici=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cache="${GRADLE_USER_HOME:-$HOME/.gradle}/caches/modules-2/files-2.1"
jar() { find "$cache/$1/$2" -name "$2-$3.jar" | head -1; }
kt=2.2.0
std=$(jar org.jetbrains.kotlin kotlin-stdlib $kt)
cp="$(jar org.jetbrains.kotlin kotlin-compiler-embeddable $kt):$std:$(jar org.jetbrains.kotlin kotlin-script-runtime $kt):$(jar org.jetbrains.kotlin kotlin-reflect 2.2.0):$(jar org.jetbrains.kotlin kotlin-daemon-embeddable $kt):$(jar org.jetbrains.intellij.deps trove4j '*'):$(jar org.jetbrains.kotlinx kotlinx-coroutines-core-jvm 1.8.0):$(jar org.jetbrains annotations 13.0)"
java --enable-native-access=ALL-UNNAMED --sun-misc-unsafe-memory-access=allow -Xmx512m -cp "$cp" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -nowarn -cp "$std" -d "$tmp" "$ici/../android/src/main/java/ch/safwan/salamwidget/Calculs.kt"
commande=$1; shift
java -Xmx512m -Djava.awt.headless=true -cp "$tmp:$std" "$ici/Images.java" "$commande" "$ici/../../../targets/widget" "$@"
