const expo = require('eslint-config-expo/flat');
// les règles du compilateur React (refs lues au rendu, setState dans un effet…) visent un code écrit pour lui : l'app
// ne l'utilise pas. On garde les règles classiques, dont l'ordre des hooks.
const off = ['refs', 'set-state-in-effect', 'purity', 'immutability', 'preserve-manual-memoization', 'use-memo', 'exhaustive-deps', 'globals', 'set-state-in-render', 'static-components'];
module.exports = [...expo,
  { rules: Object.fromEntries(off.map((r) => [`react-hooks/${r}`, 'off'])) },
  { ignores: ['ios/*', 'tests/*', 'targets/*', 'plugins/*'] }];
