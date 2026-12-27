// Le modèle (.onnx) et le Coran précalculé (.coran, du JSON) sont des fichiers livrés avec l'app, pas du code.
const { existsSync } = require('fs');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('onnx', 'coran', 'tafsir');
config.resolver.blockList = [/mobile\/tests\/.*/];
// D'autres versions du tafsir peuvent être ajoutées en local dans assets/prive ; SALAM_PUBLIC=1 les ignore.
const prive = path.join(__dirname, 'assets/prive/index.js');
const avecTafsir = existsSync(prive) && !process.env.SALAM_PUBLIC;
if (process.env.SALAM_PUBLIC) config.cacheVersion = `publique${process.env.EXPO_PUBLIC_SALAM_ESSAI ?? ''}`;
const normal = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, nom, plateforme) => {
  if (avecTafsir && nom.endsWith('donnees/tafsirLocal')) return { type: 'sourceFile', filePath: prive };
  return (normal ?? ctx.resolveRequest)(ctx, nom, plateforme);
};
module.exports = config;
