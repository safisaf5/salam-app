// « Mon Coran enregistré » : les versets récités sans faute et gardés, pour enregistrer tout le Coran de sa voix.
// « À trier » : les prises mises de côté pendant la récitation (composants/ATrier.tsx). « Gardés » : progression totale, sourate par sourate ; on ouvre une sourate pour réécouter ou effacer chaque verset.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { ATrier } from '../composants/ATrier';
import { LecteurFlottant } from '../composants/Lecteur';
import { Choix, EnTete } from '../composants/Marge';
import { Lecture } from '../composants/icones';
import { effacer, prises, uriDe, useVersionCoranEnregistre } from '../lib/coranEnregistre';
import { useATrier } from '../lib/aTrier';
import { jouer } from '../lib/lecture';
import { choisirProposerGarder, useProposerGarder, useRiwaya, useTheme } from '../lib/preferences';
import { NB_VERSETS_WARSH } from '../donnees/warsh';
import { titreNiveau } from '../moteur/niveaux';
import type { Niveau } from '../moteur/niveaux';
import { fermerEcran } from '../lib/navigation';

const SOURATES: { n: number; nom: string; versets: number }[] = require('../donnees/sourates.json');
const VERSETS_HAFS = SOURATES.map((x) => x.versets);
const duree = (s: number) => { const m = Math.round(s / 60); return s < 60 ? `${Math.round(s)} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

export default function CoranEnregistre() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const riwaya = useRiwaya();
  useVersionCoranEnregistre();
  const proposer = useProposerGarder();
  const [ouverte, setOuverte] = useState<number | null>(null);
  const attente = useATrier().filter((x) => x.riwaya === riwaya);
  const [onglet, setOnglet] = useState<'trier' | 'gardes'>(attente.length ? 'trier' : 'gardes');
  // nombre de versets par sourate dans la lecture choisie (Warsh compte autrement que Hafs)
  // (tables fixes : pas besoin d'attendre le chargement du modèle et du texte)
  const compte = riwaya === 'warsh' ? NB_VERSETS_WARSH : VERSETS_HAFS;
  const p = prises(riwaya);
  const parSourate = useMemo(() => {
    const m = new Map<number, number[]>();
    for (const k of Object.keys(p)) { const [s, v] = k.split(':').map(Number); if (!m.has(s)) m.set(s, []); m.get(s)!.push(v); }
    for (const vs of m.values()) vs.sort((a, b) => a - b);
    return m;
  }, [p, Object.keys(p).length]);
  const total = compte.reduce((a, b) => a + b, 0);
  const faits = Object.keys(p).length;
  const secondes = Object.values(p).reduce((a, x) => a + x.duree, 0);
  const completes = SOURATES.filter((x, i) => (parSourate.get(x.n)?.length ?? 0) >= compte[i]).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'bottom', 'left', 'right']}>
      <EnTete titre="Mon Coran enregistré" onFermer={() => fermerEcran()} />
      <Choix role="tab" style={{ paddingHorizontal: 14, paddingTop: 12 }} valeur={onglet} onChoisir={setOnglet}
        choix={[{ v: 'trier', t: attente.length ? `À trier (${attente.length})` : 'À trier' }, { v: 'gardes', t: faits ? `Gardés (${faits})` : 'Gardés' }]} />
      <ScrollView key={onglet} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 110, gap: 10 }}>
        {onglet === 'trier' ? <ATrier key={riwaya} liste={attente} riwaya={riwaya} /> : (
        <>
        <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux }}>
          Chaque verset récité sans faute au niveau Tajwid ou Professeur peut être gardé. Verset après verset, tu enregistres tout le Coran de ta voix ({riwaya === 'warsh' ? 'Warsh' : 'Hafs'}).
        </Text>

        <View style={{ backgroundColor: C.panneau, borderRadius: 26, padding: 18, gap: 8 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 28, color: C.encre }}>{faits} <Text style={{ fontFamily: P.normal, fontSize: 16, color: C.doux }}>{faits > 1 ? 'versets' : 'verset'} sur {total}</Text></Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.trait, overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(100, (faits / Math.max(1, total)) * 100)}%`, height: 8, backgroundColor: C.cobalt }} />
          </View>
          <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>
            {completes} sourate{completes > 1 ? 's' : ''} complète{completes > 1 ? 's' : ''} · {duree(secondes)} de récitation
          </Text>
        </View>

        <View style={{ backgroundColor: C.panneau, borderRadius: 26, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>Mettre mes versets de côté</Text>
            <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>Un verset sans faute au niveau Tajwid ou Professeur va dans « À trier », sans rien afficher pendant que tu récites.</Text>
          </View>
          <Switch thumbColor="#ffffff" value={proposer} onValueChange={choisirProposerGarder} trackColor={{ true: C.cobalt }} accessibilityLabel="Mettre de côté les versets récités sans faute" />
        </View>

        {!faits && (
          <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux }}>
            Rien encore. Les versets réussis arrivent dans « À trier » : ceux que tu gardes viennent ici.
          </Text>
        )}

        {SOURATES.map((x, i) => {
          const vs = parSourate.get(x.n);
          if (!vs) return null;
          const n = compte[i];
          const ouvert = ouverte === x.n;
          return (
            <View key={x.n} style={{ borderRadius: 26, backgroundColor: C.panneau, overflow: 'hidden' }}>
              <Pressable onPress={() => setOuverte(ouvert ? null : x.n)} accessibilityRole="button"
                style={({ pressed }) => ({ padding: 16, gap: 8, backgroundColor: pressed ? C.cobaltClair : C.panneau })}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Text style={{ flex: 1, fontFamily: P.demi, fontSize: 16, color: C.encre }}>{x.n}. {x.nom}</Text>
                  <Text style={{ fontFamily: P.normal, fontSize: 14, color: vs.length >= n ? C.cobalt : C.doux }}>{vs.length >= n ? 'complète' : `${vs.length} / ${n}`}</Text>
                </View>
                {/* une case par verset : pleine s'il est gardé */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
                  {Array.from({ length: n }, (_, k) => (
                    <View key={k} style={{ width: n > 120 ? 4 : 7, height: 7, borderRadius: 1.5, backgroundColor: vs.includes(k + 1) ? C.cobalt : C.trait }} />
                  ))}
                </View>
              </Pressable>
              {ouvert && vs.map((v) => {
                const pr = p[`${x.n}:${v}`];
                return (
                  <View key={v} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.trait }}>
                    <Pressable onPress={() => jouer(uriDe(riwaya, x.n, v))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Écouter le verset ${v}`}
                      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center' }}>
                      <Lecture taille={13} />
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>Verset {v}</Text>
                      <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>
                        {pr.duree.toFixed(1).replace('.', ',')} s · sans faute au niveau {titreNiveau(pr.niveau as Niveau)} · {new Date(pr.quand).toLocaleDateString('fr-CH')}
                      </Text>
                    </View>
                    <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel={`Partager le verset ${x.n}:${v}`}
                      onPress={() => router.push({ pathname: '/partager', params: { s: String(x.n), v: String(v) } })}>
                      <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>Partager</Text>
                    </Pressable>
                    <Pressable hitSlop={8} accessibilityRole="button" onPress={() => Alert.alert(`Effacer le verset ${x.n}:${v} ?`, 'Son enregistrement sera supprimé du téléphone.', [
                      { text: 'Annuler', style: 'cancel' }, { text: 'Effacer', style: 'destructive', onPress: () => effacer(riwaya, x.n, v) }])}>
                      <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.fauteTexte }}>Effacer</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          );
        })}
        </>
        )}
      </ScrollView>
      <LecteurFlottant bas={34} />
    </SafeAreaView>
  );
}
