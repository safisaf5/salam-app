// Réglages : la sauvegarde des données de l'app.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';
import { C } from '../theme';
import { choisirSauvegarde, restaurer, sauvegarder, sauvegarderVoix, tailleVoix } from '../lib/sauvegarde';
import { Groupe, LigneB } from './Carreaux';
import { Vers } from './icones';

const fleche = () => <Vers />;

export function ReglageSauvegarde() {
  const [occupe, setOccupe] = useState('');
  const poids = useMemo(tailleVoix, []);
  const mo = poids >= 1e9 ? `${(poids / 1e9).toFixed(1).replace('.', ',')} Go` : `${Math.max(1, Math.round(poids / 1e6))} Mo`;
  const faire = async (quoi: string, f: () => Promise<void>) => {
    if (occupe) return;
    setOccupe(quoi);
    try { await f(); } catch (e) { Alert.alert('Sauvegarde', String((e as Error)?.message ?? e)); }
    setOccupe('');
  };
  const pct = (nom: string) => (x: number) => setOccupe(`${nom} ${Math.round(100 * x)} %`);
  const reprendre = () => faire('Lecture…', async () => {
    const s = await choisirSauvegarde();
    if (!s) return;
    const jour = new Date(s.donnees.date).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' });
    const oui = await new Promise<boolean>((ok) => Alert.alert('Remplacer tes données ?',
      `La mémorisation, les niveaux, les fautes, les notes et les réglages de ce téléphone seront remplacés par ceux du ${jour}.${s.sons.length ? ' Les enregistrements de l’archive s’ajoutent à ceux du téléphone ; un même verset est remplacé.' : ''}`, [
        { text: 'Annuler', style: 'cancel', onPress: () => ok(false) },
        { text: 'Remplacer', style: 'destructive', onPress: () => ok(true) },
      ], { onDismiss: () => ok(false) }));
    if (!oui) return;
    await restaurer(s, pct('Reprise'));
    router.dismissAll();
  });
  return (
    <Groupe titre="Sauvegarde" serre>
        <LigneB titre="Sauvegarder mes données" texte="Mémorisation, niveaux, fautes, notes, assiduité et réglages. Un petit fichier à ranger où tu veux."
          onPress={() => faire('Préparation…', sauvegarder)} droite={fleche()} />
        <LigneB titre="Sauvegarder aussi ma voix" texte={poids ? `La même chose avec « Mon Coran enregistré » et l’historique des séances. Environ ${mo}.` : 'Rien d’enregistré pour l’instant.'}
          onPress={poids ? () => faire('Préparation…', () => sauvegarderVoix(pct('Préparation'))) : undefined} droite={poids ? fleche() : undefined} />
        <LigneB derniere titre="Reprendre une sauvegarde" texte={occupe || undefined} onPress={reprendre} droite={occupe ? <ActivityIndicator color={C.cobalt} /> : fleche()} />
    </Groupe>
  );
}
