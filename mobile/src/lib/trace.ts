// Développement seulement : recopie les console.log « [salam] » dans Documents/trace.log, lisible depuis le Mac
// (xcrun simctl get_app_container … data) quand Metro ne relaie plus la console.
import { File, Paths } from 'expo-file-system';

if (__DEV__) {
  const log = console.log.bind(console);
  let tampon: string[] = [];
  console.log = (...a: unknown[]) => {
    log(...a);
    if (typeof a[0] === 'string' && a[0].startsWith('[salam]')) tampon.push(`${new Date().toISOString().slice(11, 23)} ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}`);
  };
  setInterval(() => {
    if (!tampon.length) return;
    try { const f = new File(Paths.document, 'trace.log'); if (!f.exists) f.create(); f.writeSync((f.textSync() + tampon.join('\n') + '\n').slice(-60000)); } catch { /* rien */ }
    tampon = [];
  }, 1000);
}
