// Fait tourner src/lib/horsligne.ts et src/donnees/recitants.ts dans node, tels quels : expo-file-system écrit dans un
// dossier temporaire, et les téléchargements passent par fetch (celui de node, ou un faux site dans les tests).
import { createRequire, registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const faux = { 'expo-file-system': 'fichiers.mjs', react: 'divers.mjs', 'react-native': 'divers.mjs', expo: 'divers.mjs' };
registerHooks({
  resolve(nom, ctx, suite) {
    if (faux[nom]) return { url: new URL(faux[nom], import.meta.url).href, shortCircuit: true };
    if (nom.startsWith('.') && ctx.parentURL?.includes('/src/')) {
      const u = new URL(nom, ctx.parentURL);
      if (!existsSync(fileURLToPath(u)) && existsSync(`${fileURLToPath(u)}.ts`)) return { url: `${u.href}.ts`, shortCircuit: true };
    }
    return suite(nom, ctx);
  },
});
// les données (.json) sont toutes demandées depuis src/donnees ou src/lib, au même niveau
const depuis = createRequire(new URL('../../src/donnees/warsh.ts', import.meta.url));
globalThis.require = (f) => depuis(f.replace(/^\.\.\/donnees\//, './'));
