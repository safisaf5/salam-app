// Ma mémorisation : chaque sourate colorée selon ce que les révisions disent vraiment de sa solidité (à revoir,
// fragile, solide), et la régularité de la semaine. La récompense reste la maîtrise elle-même : pas de points ni de
// trophées (Deci, Koestner et Ryan 1999 : un retour sur la compétence nourrit l'envie, une récompense attendue l'use).
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { EnTete, Losange, orTexte, Partie } from '../composants/Marge';
import { choisirSourate, useTheme } from '../lib/preferences';
import { ECARTS, ouvrirRevision, useRevisions, type Carte } from '../lib/revisions';
import { OBJECTIF_SEMAINE, serie, useAssiduite } from '../lib/assiduite';
import { fermerEcran } from '../lib/navigation';

const SOURATES: { n: number; nom: string; ar: string; versets: number }[] = require('../donnees/sourates.json');
const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
type Niveau = 'revoir' | 'fragile' | 'solide';

/** fragile tant que l'écart de révision reste sous une semaine ; à revoir le jour venu, quel que soit l'écart */
const niveauDe = (c: Carte, t: number): Niveau => (c.prochaine <= t ? 'revoir' : ECARTS[c.etape] < 7 ? 'fragile' : 'solide');
const NOMS: Record<Niveau, string> = { revoir: 'À revoir aujourd’hui', fragile: 'Fragiles', solide: 'Solides' };
const quand = (c: Carte, t: number) => {
  // en jours de calendrier : à 14 h, une révision demain à minuit est « demain », pas « aujourd'hui »
  const d0 = new Date(t), d1 = new Date(c.prochaine); d0.setHours(12, 0, 0, 0); d1.setHours(12, 0, 0, 0);
  const j = Math.round((d1.getTime() - d0.getTime()) / 86400000);
  return j <= 0 ? 'aujourd’hui' : j === 1 ? 'demain' : `dans ${j} jours`;
};

export default function CarteMemorisation() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const rev = useRevisions();
  const journal = useAssiduite();
  const t = Date.now();
  const s = serie(journal, t);
  const cartes = Object.values(rev.cartes);
  const par: Record<Niveau, Carte[]> = { revoir: [], fragile: [], solide: [] };
  for (const c of cartes) par[niveauDe(c, t)].push(c);
  par.revoir.sort((a, b) => a.prochaine - b.prochaine);
  par.fragile.sort((a, b) => a.prochaine - b.prochaine);
  par.solide.sort((a, b) => a.s - b.s);
  const ouvrir = (n: number) => { ouvrirRevision(n, choisirSourate); if (router.canDismiss()) router.dismissAll(); else fermerEcran(); };

  const reste = Math.max(0, OBJECTIF_SEMAINE - s.faitsSemaine);
  const phrase = s.aRattraper ? 'Hier est passé sans récitation : deux séances aujourd’hui et ta série continue.'
    : reste === 0 ? `Objectif de la semaine atteint : ${s.faitsSemaine} jours sur 7.`
    : `${s.faitsSemaine} jour${s.faitsSemaine > 1 ? 's' : ''} cette semaine. Encore ${reste} pour l’objectif de ${OBJECTIF_SEMAINE}.`;

  const couleurDe = (n: Niveau) => (n === 'revoir' ? C.conseil : n === 'fragile' ? C.cobaltTexte : C.cobalt);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['top', 'left', 'right']}>
      <EnTete titre="Ma mémorisation" ar="الحِفْظ" onFermer={() => fermerEcran()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {/* la semaine : un losange par jour, plein quand on a récité */}
        <View style={{ gap: 12, paddingTop: 18 }}>
          <View style={{ flexDirection: 'row' }}>
            {s.semaine.map((j, i) => (
              <View key={j.cle} accessible accessibilityLabel={`${JOURS[i]} ${j.actif ? 'récité' : j.gel ? 'couvert par un gel' : j.futur ? 'à venir' : 'sans récitation'}`}
                style={{ flex: 1, alignItems: 'center', gap: 10 }}>
                <View style={{ width: 28, height: 28, transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center',
                  backgroundColor: j.actif ? C.cobalt : j.gel ? C.cobaltClair : 'transparent',
                  borderWidth: j.actif ? 0 : 1.4, borderColor: j.gel ? C.cobaltTexte : C.trait, borderStyle: j.futur ? 'dashed' : 'solid' }}>
                  <View style={{ transform: [{ rotate: '-45deg' }] }}>
                    {j.actif && <Text style={{ fontFamily: P.gras, fontSize: 13, color: C.sombre ? C.fond : '#fff' }}>✓</Text>}
                    {j.gel && <Text style={{ fontFamily: P.demi, fontSize: 12, color: C.cobalt }}>❄</Text>}
                  </View>
                </View>
                <Text style={{ fontFamily: P.demi, fontSize: 12, color: C.doux }}>{LETTRES[i]}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontFamily: P.demi, fontSize: 17, lineHeight: 24, color: C.encre, marginTop: 4 }}>{phrase}</Text>
          {(s.jours > 1 || s.gels > 0) && (
            <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux }}>
              {s.jours > 1 ? `${s.jours} jours d’affilée.` : ''}{s.gels > 0 ? ` ${s.gels} jour${s.gels > 1 ? 's' : ''} de gel en réserve : un jour manqué ne casse pas la série.` : ''}
            </Text>
          )}
          {s.gels === 0 && s.jours > 0 && (
            <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 19, color: C.doux }}>7 jours de récitation te donnent un jour de gel (2 au plus).</Text>
          )}
        </View>

        <Pressable onPress={() => router.push('/memoriser')} accessibilityRole="link"
          style={({ pressed }) => ({ marginTop: 20, paddingVertical: 11, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.trait, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>Astuces pour mémoriser</Text>
            <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux, marginTop: 1 }}>Ce qui aide pour chaque sourate, et des méthodes</Text>
          </View>
          <Text style={{ fontFamily: P.demi, fontSize: 18, color: C.cobalt }}>›</Text>
        </Pressable>

        {/* les 114 sourates d'un coup d'œil, en carreaux */}
        {cartes.length > 0 && (
          <View style={{ gap: 10, marginTop: 24 }}>
            <View accessible accessibilityLabel={`${par.solide.length} sourates solides, ${par.fragile.length} fragiles, ${par.revoir.length} à revoir, sur 114`}
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
              {SOURATES.map((so) => {
                const c = rev.cartes[so.n], n = c ? niveauDe(c, t) : null;
                return <View key={so.n} style={{ width: 16, height: 16, borderRadius: 1, backgroundColor: n ? couleurDe(n) : C.fondDoux }} />;
              })}
            </View>
            <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 19, color: C.doux }}>
              {par.solide.length} solide{par.solide.length > 1 ? 's' : ''} · {par.fragile.length} en train de se fixer · {par.revoir.length} à revoir · {114 - cartes.length} pas encore commencée{114 - cartes.length > 1 ? 's' : ''}
            </Text>
          </View>
        )}

        {/* les sourates, à plat, par solidité */}
        {cartes.length === 0 ? (
          <View style={{ gap: 6, marginTop: 28, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.trait }}>
            <Text style={{ fontFamily: P.gras, fontSize: 17, color: C.encre }}>Aucune sourate suivie pour l’instant</Text>
            <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 21, color: C.doux }}>
              Récite une sourate en mode Par cœur : elle apparaît ici, et l’app te la redonne à réviser au bon moment (le lendemain, puis 2, 4, 7, 15 jours…).
            </Text>
          </View>
        ) : (['revoir', 'fragile', 'solide'] as Niveau[]).filter((n) => par[n].length).map((n) => (
          <View key={n}>
            <Partie titre={NOMS[n]} />
            <Text style={{ fontFamily: P.demi, fontSize: 13, color: orTexte(), marginBottom: 4 }}>{par[n].length} sourate{par[n].length > 1 ? 's' : ''}</Text>
            {par[n].map((c) => {
              const so = SOURATES[c.s - 1];
              return (
                <Pressable key={c.s} onPress={() => ouvrir(c.s)} accessibilityRole="button"
                  accessibilityLabel={`${so.nom}, ${NOMS[n].toLowerCase()}, prochaine révision ${quand(c, t)}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.trait, opacity: pressed ? 0.55 : 1 })}>
                  <Losange plein taille={10} couleur={couleurDe(n)} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>{so.nom}</Text>
                    <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux, marginTop: 1 }}>
                      {n === 'revoir' ? `Révision prévue ${quand(c, t)}` : `Prochaine révision ${quand(c, t)}`}{c.note ? ` · dernière fois ${c.note >= 4 ? 'sans faute ou presque' : c.note === 3 ? 'quelques fautes' : 'beaucoup d’oublis'}` : ''}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: P.gras, fontSize: 16, color: n === 'revoir' ? C.conseilTexte : C.cobalt }}>›</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
