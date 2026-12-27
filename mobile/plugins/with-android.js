// Réglages Android (le dossier android/ est généré : npx expo prebuild --platform android).
const { withGradleProperties, withDangerousMod, withAppBuildGradle, withMainApplication, withAndroidStyles } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');
/** onnxruntime-react-native 1.24.3 vise Gradle 7 : on retire ce que Gradle 9 et AGP 9 ne connaissent plus, et on fixe la
 *  version d'onnxruntime (« latest.integration » changerait d'une compilation à l'autre) */
function adapterOrt(racine) {
  const f = path.join(racine, 'node_modules/onnxruntime-react-native/android/build.gradle');
  let s = fs.readFileSync(f, 'utf8');
  s = s.replace(/buildscript \{[\s\S]*?\n\}\n/, '')
    .replace(/\n  if \(VersionNumber\.parse[\s\S]*?\n  \}\n/, '\n')
    .replace(/latest\.integration/g, '1.24.3')
    .replace('lintOptions {', 'lint {');
  fs.writeFileSync(f, s);
  // l'app tourne sans l'ancien « pont » de React Native : l'appel passe par le contexte
  const j = path.join(racine, 'node_modules/onnxruntime-react-native/android/src/main/java/ai/onnxruntime/reactnative/OnnxruntimeModule.java');
  fs.writeFileSync(j, fs.readFileSync(j, 'utf8').replace('getReactApplicationContext().getCatalystInstance().getJSCallInvokerHolder()', 'getReactApplicationContext().getJSCallInvokerHolder()'));
}
module.exports = function withSalamAndroid(config) {
  config = withGradleProperties(config, (cfg) => {
    const mettre = (key, value) => {
      cfg.modResults = cfg.modResults.filter((x) => !(x.type === 'property' && x.key === key));
      cfg.modResults.push({ type: 'property', key, value });
    };
    // arm64 seulement : tous les téléphones depuis 2017 ; chaque architecture en plus ajoute une trentaine de Mo
    mettre('reactNativeArchitectures', 'arm64-v8a');
    mettre('org.gradle.jvmargs', '-Xmx3072m -XX:MaxMetaspaceSize=768m');
    mettre('org.gradle.workers.max', '4');
    return cfg;
  });
  // pas de trait noir sous les champs de texte : ils ont leur propre cadre (underlineColorAndroid ne suffit pas)
  config = withAndroidStyles(config, (cfg) => {
    const theme = cfg.modResults.resources.style.find((x) => x.$.name === 'AppTheme');
    theme.item = (theme.item ?? []).filter((x) => x.$.name !== 'android:editTextBackground');
    theme.item.push({ $: { name: 'android:editTextBackground' }, _: '@android:color/transparent' });
    return cfg;
  });
  // les modèles et le Coran sont déjà compacts : lus tels quels, sans décompression
  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes("noCompress 'onnx'")) {
      cfg.modResults.contents = cfg.modResults.contents.replace(/androidResources \{/, "androidResources {\n        noCompress 'onnx'");
    }
    // les bibliothèques C++ écrivent le chemin de leurs sources, donc le nom de la personne qui compile : on le retire
    if (!cfg.modResults.contents.includes('file-prefix-map')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(/defaultConfig \{/, 'defaultConfig {\n        externalNativeBuild { cmake { cppFlags "-ffile-prefix-map=${System.getProperty("user.home")}=." } }');
    }
    return cfg;
  });
  // onnxruntime-react-native porte un unimodule.json : l'autolinking le prend pour un module Expo et ne l'inscrit pas
  config = withMainApplication(config, (cfg) => {
    if (!cfg.modResults.contents.includes('OnnxruntimePackage')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(/PackageList\(this\)\.packages\.apply \{/, 'PackageList(this).packages.apply {\n          add(ai.onnxruntime.reactnative.OnnxruntimePackage())');
    }
    return cfg;
  });
  return withDangerousMod(config, ['android', (cfg) => {
    adapterOrt(cfg.modRequest.projectRoot);
    const f = path.join(cfg.modRequest.platformProjectRoot, 'app/proguard-rules.pro');
    let s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    if (!s.includes('ai.onnxruntime')) fs.writeFileSync(f, `${s}\n# onnxruntime appelle ces classes depuis le C++\n-keep class ai.onnxruntime.** { *; }\n`);
    return cfg;
  }]);
};
