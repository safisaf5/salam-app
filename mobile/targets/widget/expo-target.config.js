// Widgets iPhone de Salam et activité en direct (voir SalamWidget.swift).
// Couleurs de la 1.3 : zellige bleu et blanc le jour, indigo et or la nuit. « principal » est cobalt le jour, or la nuit.
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'SalamWidget',
  displayName: 'Salam',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  icon: '../../assets/icon.png',
  colors: {
    $accent: { light: '#1f4fa3', dark: '#e0bd6a' },
    $widgetBackground: { light: '#ffffff', dark: '#16273f' },
    fond: { light: '#ffffff', dark: '#16273f' },
    encre: { light: '#14213d', dark: '#f3ead2' },
    doux: { light: '#45506d', dark: '#c3cbdb' },
    principal: { light: '#1f4fa3', dark: '#e0bd6a' },
    or: { light: '#86661c', dark: '#e0bd6a' },       // petits titres : l'or #c9a24a ne se lirait pas sur du blanc
    etoile: { light: '#e3ebf9', dark: '#1e3454' },   // zellige : l'intérieur des étoiles
    joint: { light: '#a9c0e8', dark: '#8f7c50' },    // zellige : les traits
    faute: { light: '#a40e26', dark: '#ff9d94' },
    arret: { light: '#cf222e', dark: '#d8404a' },
  },
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
