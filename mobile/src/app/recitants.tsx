// Choisir le récitateur à qui se comparer. Un toucher le choisit et le fait entendre tout de suite sur Al-Fatiha : on sait que
// le changement est fait. En tête, ceux que l'on connaît ; puis toutes les voix de mp3quran.net, avec une recherche.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LecteurFlottant } from '../composants/Lecteur';
import { Loupe, Lecture } from '../composants/icones';
import { EnTete, Losange } from '../composants/Marge';
import { autresRecitants, motParMot, recitantDe, recitantsDe, versetAudio, type Recitant } from '../donnees/recitants';
import { plat } from '../lib/chercherVerset';
import { abandonner, annoncer, arreterLecture, encoreVoulue, jouer, useLecture } from '../lib/lecture';
import { fermerEcran } from '../lib/navigation';
import { choisirRecitant, useRecitant, useRiwaya, useTheme } from '../lib/preferences';
import { C, P, POLICE_CORAN } from '../theme';

type Ligne = { k: 'titre'; t: string; x: string } | { k: 'r'; r: Recitant } | { k: 'rien' };

export default function Recitants() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const riwaya = useRiwaya(), choisi = recitantDe(useRecitant(), riwaya);
  const [q, setQ] = useState(''), cherche = plat(useDeferredValue(q).trim());
  const [souci, setSouci] = useState('');
  const e = useLecture();
  const liste = useMemo((): Ligne[] => {
    const connus = recitantsDe(riwaya), autres = autresRecitants(riwaya);
    if (cherche) { const l = [...connus, ...autres].filter((r) => plat(r.nom).includes(cherche) || r.ar.includes(q.trim())); return l.length ? l.map((r) => ({ k: 'r', r })) : [{ k: 'rien' }]; }
    const mots = connus.filter(motParMot), versets = connus.filter((r) => !motParMot(r));
    const vu = [...connus, ...autres].some((r) => r.id === choisi.id) ? [] : [choisi];
    return [
      ...(mots.length ? [{ k: 'titre' as const, t: 'Mot par mot', x: 'Tu peux entendre seulement le mot à corriger.' }, ...mots.map((r) => ({ k: 'r' as const, r }))] : []),
      { k: 'titre', t: mots.length ? 'Verset entier' : 'Voix en Warsh', x: 'Tu entends le verset où se trouve le mot.' }, ...[...vu, ...versets].map((r) => ({ k: 'r' as const, r })),
      { k: 'titre', t: 'Autres récitateurs', x: `${autres.length} voix de mp3quran.net, verset entier.` }, ...autres.map((r) => ({ k: 'r' as const, r })),
    ];
  }, [riwaya, cherche, choisi.id]);
  const essayer = async (r: Recitant) => {
    choisirRecitant(r.id); setSouci('');
    const n = annoncer(r.nom);
    try {
      const v = await versetAudio(r, 1, riwaya === 'warsh' ? 1 : 2, 0);
      if (encoreVoulue(n)) await jouer(v.url, v.debut, v.fin, 1, { titre: r.nom });
    } catch { if (encoreVoulue(n)) setSouci(`${r.nom} est choisi, mais sa voix n’a pas pu être chargée. Vérifie ta connexion.`); abandonner(n); }
  };
  useEffect(() => () => arreterLecture(), []);   // fermé en glissant ou par le bouton retour : la voix s'arrête aussi
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre="Récitateur" ar="القَارِئ" onFermer={() => { arreterLecture(); fermerEcran(); }} />
      <FlatList
        data={liste}
        keyExtractor={(x) => (x.k === 'r' ? x.r.id : x.k === 'titre' ? x.t : 'rien')}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={14}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 120 }}
        ListHeaderComponent={
          <View style={{ paddingTop: 14, gap: 10 }}>
            <View style={{ minHeight: 50, borderRadius: 25, backgroundColor: C.panneau, borderWidth: 1, borderColor: C.trait, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Loupe taille={20} couleur={C.doux} />
              <TextInput value={q} onChangeText={setQ} placeholder="Chercher un récitateur" placeholderTextColor={C.doux} underlineColorAndroid="transparent" autoCorrect={false} clearButtonMode="while-editing" accessibilityLabel="Chercher un récitateur" style={{ flex: 1, paddingVertical: 12, fontFamily: P.normal, fontSize: 17, color: C.texte }} />
            </View>
            {!!souci && <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 21, color: C.fauteTexte, paddingHorizontal: 6 }}>{souci}</Text>}
          </View>
        }
        renderItem={({ item: x, index: i }) => {
          if (x.k === 'rien') return <Text style={{ fontFamily: P.normal, fontSize: 16, color: C.doux, padding: 18 }}>Aucun récitateur avec ce nom.</Text>;
          if (x.k === 'titre') return <View style={{ paddingTop: 24, paddingBottom: 10, paddingHorizontal: 6 }}><Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 19, color: C.encre }}>{x.t}</Text><Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux, marginTop: 1 }}>{x.x}</Text></View>;
          const r = x.r, actif = r.id === choisi.id, haut = liste[i - 1]?.k !== 'r', bas = liste[i + 1]?.k !== 'r', joue = actif && e.actif;
          return (
            <Pressable onPress={() => essayer(r)} accessibilityRole="radio" accessibilityState={{ checked: actif }} accessibilityLabel={`${r.nom}, choisir et écouter`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 18, backgroundColor: pressed ? C.fondDoux : C.panneau, marginTop: haut && cherche ? 12 : 0, borderTopWidth: haut ? 0 : 1, borderTopColor: C.trait,
                borderTopLeftRadius: haut ? 26 : 0, borderTopRightRadius: haut ? 26 : 0, borderBottomLeftRadius: bas ? 26 : 0, borderBottomRightRadius: bas ? 26 : 0 })}>
              <Losange plein={actif} taille={12} />
              <Text style={{ flex: 1, fontFamily: actif ? P.gras : P.demi, fontSize: 16.5, lineHeight: 21, color: actif ? C.cobalt : C.encre }}>{r.nom}</Text>
              {joue && e.charge ? <ActivityIndicator color={C.cobalt} /> : joue ? <Lecture taille={15} couleur={C.cobalt} /> : null}
              <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ maxWidth: 130, fontFamily: POLICE_CORAN, fontSize: 16, lineHeight: 40, color: C.doux }}>{r.ar}</Text>
            </Pressable>
          );
        }}
      />
      <LecteurFlottant bas={34} />
    </SafeAreaView>
  );
}
