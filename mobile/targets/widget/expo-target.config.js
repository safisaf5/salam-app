// Widget iPhone de Salam : sourate à réviser, sinon verset du jour (voir SalamWidget.swift).
// Couleurs de src/theme.ts : Zellige en clair, Nuit en sombre.
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'SalamWidget',
  displayName: 'Salam',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  icon: '../../assets/icon.png',
  colors: {
    $accent: { light: '#1f4fa3', dark: '#7ea6f2' },
    $widgetBackground: { light: '#ffffff', dark: '#0e1420' },
    fond: { light: '#ffffff', dark: '#0e1420' },
    encre: { light: '#14213d', dark: '#e9eef8' },
    doux: { light: '#4b5675', dark: '#a9b4c9' },
    cobalt: { light: '#1f4fa3', dark: '#7ea6f2' },
    revisionFond: { light: '#1f4fa3', dark: '#1c3a75' },
  },
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
