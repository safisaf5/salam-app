// Un enregistrement simple, 16 kHz mono, par le même chemin que l'écoute de la récitation : le modèle s'entraîne ainsi
// sur le son qu'il entendra vraiment.
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import { Reechantillonneur } from '../moteur/direct';
import { ESSAI, lireClip } from './essai';
import { libererMicro } from './lecture';

const SR = 16000;
export type EtatPrise = 'repos' | 'attente' | 'ecoute';
/** onFin reçoit le son ; coupe : arrêté par le téléphone ou la durée maximale, pas par la personne. onSon : chaque morceau, en direct */
export function useEnregistreur(onFin: (x: Float32Array, coupe: boolean) => void, maxS = 180, onSon?: (x: Float32Array) => void) {
  const [etat, setEtat] = useState<EtatPrise>('repos');
  const [niveau, setNiveau] = useState(0);
  const [duree, setDuree] = useState(0);
  const blocs = useRef<Float32Array[]>([]), n = useRef(0), reech = useRef<Reechantillonneur | null>(null);
  const enCours = useRef(false), occupe = useRef(false), dernier = useRef(0), affiche = useRef(0);
  const fin = useRef(onFin); fin.current = onFin;
  const son = useRef(onSon); son.current = onSon;

  const { stream } = useAudioStream({
    sampleRate: SR, channels: 1, encoding: 'float32',
    onBuffer: (b) => {
      if (!enCours.current) return;
      dernier.current = Date.now();
      if (reech.current?.source !== b.sampleRate) reech.current = new Reechantillonneur(b.sampleRate);   // micro changé en cours
      const x = reech.current.convertir(new Float32Array(b.data)).slice();
      blocs.current.push(x); n.current += x.length;
      son.current?.(x);
      if (Date.now() - affiche.current > 90) {
        affiche.current = Date.now();
        let e = 0; for (let i = 0; i < x.length; i++) e += x[i] * x[i];
        setNiveau(Math.min(1, Math.sqrt(Math.sqrt(e / Math.max(1, x.length))) * 2)); setDuree(n.current / SR);
      }
    },
  });

  const clore = useCallback((coupe: boolean) => {
    if (!enCours.current) return;
    enCours.current = false;
    try { stream.stop(); } catch { /* déjà coupé */ }
    const x = new Float32Array(n.current);
    let o = 0; for (const b of blocs.current) { x.set(b, o); o += b.length; }
    blocs.current = []; n.current = 0;
    setEtat('repos'); setNiveau(0);
    fin.current(x, coupe);
  }, [stream]);

  const demarrer = useCallback(async () => {
    if (occupe.current || enCours.current) return;
    occupe.current = true; setEtat('attente');
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setEtat('repos');
        Alert.alert('Salam n’a pas accès au micro', 'Sans le micro, l’app ne peut pas t’enregistrer.', [
          { text: 'Annuler', style: 'cancel' }, { text: 'Ouvrir les réglages', onPress: () => { Linking.openSettings().catch(() => {}); } }]);
        return;
      }
      libererMicro();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      blocs.current = []; n.current = 0; reech.current = null; dernier.current = Date.now(); setDuree(0);
      enCours.current = true;
      await stream.start();
      if (enCours.current) setEtat('ecoute'); else { try { stream.stop(); } catch { /* écran quitté pendant le démarrage */ } }
    } catch {
      enCours.current = false; setEtat('repos');
      Alert.alert('Le micro n’a pas démarré', 'Une autre app l’utilise peut-être. Réessaie.');
    } finally { occupe.current = false; }
  }, [stream]);

  /** un quart de seconde de plus : le doigt part souvent avant la fin du dernier mot */
  const arreter = useCallback(() => { if (enCours.current) setTimeout(() => clore(false), 250); }, [clore]);

  // le micro peut se taire sans prévenir (appel, Siri, app mise de côté) : on garde ce qui est déjà enregistré
  useEffect(() => {
    if (etat !== 'ecoute') return;
    const t = setInterval(() => { if (Date.now() - dernier.current > 4000 || n.current > maxS * SR) clore(true); }, 500);
    const a = AppState.addEventListener('change', (x) => { if (x === 'background') clore(true); });
    return () => { clearInterval(t); a.remove(); };
  }, [etat, clore, maxS]);
  // écran quitté : le micro se ferme, la prise en cours est perdue
  useEffect(() => () => { if (enCours.current) { enCours.current = false; try { stream.stop(); } catch { /* déjà coupé */ } } }, [stream]);

  /** essais sur simulateur : un WAV 16 kHz mono à la place du micro (src/lib/essai.ts) */
  const simuler = ESSAI ? async (url: string) => {
    const b = await lireClip(url), v = new DataView(b, 44), x = new Float32Array(v.byteLength >> 1);
    for (let i = 0; i < x.length; i++) x[i] = v.getInt16(i * 2, true) / 32768;
    if (son.current) for (let i = 0; i < x.length; i += 3200) { son.current(x.subarray(i, i + 3200)); await new Promise((ok) => setTimeout(ok, 0)); }
    fin.current(x, false);
  } : undefined;

  return { etat, niveau, duree, demarrer, arreter, simuler };
}
