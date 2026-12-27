// Réglages : niveau de correction, et les retours donnés sur les corrections (compte, envoi, effacement).
// Présentation « Carreaux » (piste B) : bande cobalt à losanges, mosaïque de liens, choix en carreaux.
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LivreHorsLigne, ReglageSauvegarde } from '../composants/ReglageDonnees';
import { ReglageTafsir } from '../composants/ReglageTafsir';
import { C, P, policeDe, THEMES } from '../theme';
import { activerRappels, choisirHeure, prochaines, useRevisions } from '../lib/revisions';
import { POLICE_LIVRE, versQPC } from '../composants/Livre';
import { choisirModeLivre, useModeLivre, type ModeLivre } from '../lib/livre';
import { legendeDe, TEINTES } from '../moteur/tajwid';
import { useTheme, basculer, choisirGarderFautes, choisirLectureAuto, choisirMaqams, choisirTajwid, useGarderFautes, useLectureAuto, useMaqams, useTajwid, useLignes, useRiwaya, type Ligne } from '../lib/preferences';
import { choisirAffichage, choisirNiveau, choisirRecitant, choisirTaille, TAILLES, useAffichage, useNiveau, useRecitant, useTaille, type Affichage, type Niveau } from '../lib/preferences';
import { recitantsDe } from '../donnees/recitants';
import { NIVEAUX } from '../moteur/niveaux';
import { exporterAvis, retirerAvis, useAvis } from '../lib/retours';
import { activerRappelHabitude, ANCRES, changerHabitude, useHabitude } from '../lib/habitude';
import { Bande, Carreaux, LigneB, RAYON, TitrePartie, Tuile } from '../composants/Carreaux';
import { Action } from '../composants/Marge';
import { fermerEcran } from '../lib/navigation';
import { PUBLIQUE } from '../lib/version';

const CHOIX: { v: Niveau; court: string; titre: string; texte: string }[] = [
  { v: 'auto', court: 'Auto', titre: 'Progression (conseillé)', texte: 'Chaque sourate courte, ou chaque page, commence au niveau Mots. Récitée en entier sans faute, elle passe au niveau suivant, jusqu’à Professeur.' },
  ...NIVEAUX.map((n) => ({ v: n.n as Niveau, court: String(n.n), titre: `${n.n}. ${n.titre}`, texte: `Le même niveau partout. ${n.texte}` })),
];
const interrupteur = (value: boolean, onValueChange: (v: boolean) => void, label: string) => (
  <Switch thumbColor="#ffffff" value={value} onValueChange={onValueChange} trackColor={{ true: C.cobalt, false: C.trait }} accessibilityLabel={label} />
);
const fleche = <Text style={{ fontFamily: P.gras, fontSize: 16, color: C.cobalt }}>›</Text>;

export default function Reglages() {
  const theme = useTheme();   // redessiné avec les couleurs d'un nouveau thème
  const insets = useSafeAreaInsets();
  const niveau = useNiveau();
  const avis = useAvis();
  const recitant = useRecitant();
  const garderFautes = useGarderFautes();
  const lectureAuto = useLectureAuto();
  const rev = useRevisions();
  const hab = useHabitude();
  const taille = useTaille();
  const affichage = useAffichage();
  const modeLivre = useModeLivre();
  const tajwid = useTajwid();
  const maqams = useMaqams();
  const lignes = useLignes();
  const riwaya = useRiwaya();
  const it = Math.max(0, TAILLES.indexOf(taille));
  const [envoi, setEnvoi] = useState(false);
  const justes = avis.filter((a) => a.verdict === 'pas_faute').length;
  const confirmees = avis.length - justes;
  const choixNiveau = CHOIX.find((n) => n.v === niveau) ?? CHOIX[0];
  const nomTheme = THEMES.find((t) => t.id === String(theme).split('|')[0])?.nom ?? 'Zellige';
  const mise = affichage === 'continu' || affichage === 'versets' ? 'texte' : affichage;
  const SOUS_MISE: Record<string, string> = {
    livre: riwaya === 'warsh' ? 'Mushaf Warsh du Complexe du roi Fahd, 15 lignes par page' : 'Mushaf de Médine (1421), 15 lignes par page',
    texte: 'Taille réglable, continu ou verset par verset',
    traduction: 'Phonétique selon ta lecture ; traduction de Muhammad Hamidullah (Tanzil.net)',
  };

  const envoyer = async () => {
    if (!avis.length) return;
    setEnvoi(true);
    try {
      const uri = exporterAvis();
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: 'Retours Salam' });
    } catch (e: any) { Alert.alert('Envoi impossible', String(e?.message ?? e)); }
    setEnvoi(false);
  };
  const effacer = () => Alert.alert('Effacer les retours ?', `${avis.length} réponse${avis.length > 1 ? 's' : ''} et leurs sons seront supprimés de ce téléphone.`, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Effacer', style: 'destructive', onPress: () => avis.forEach((a) => retirerAvis(a.id)) },
  ]);

  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <Bande sur="Salam" titre="Réglages" ar="الإعدادات" onFermer={fermerEcran} haut={false} />

        <View style={{ paddingLeft: 16 + insets.left, paddingRight: 16 + insets.right }}>
          {/* mosaïque : l'historique en grand, le reste autour */}
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 16 }}>
            <Tuile sombre titre="Historique des séances" texte="Réécoute tes récitations et tes prières, avec les fautes et les conseils." onPress={() => router.push('/historique')} style={{ flex: 1.25 }} />
            <View style={{ flex: 1, gap: 4 }}>
              <Tuile titre="Mon Coran enregistré" texte="Ta voix, verset par verset." onPress={() => router.push('/enregistre')} style={{ flex: 1 }} />
              <Tuile titre="Apprendre les règles" texte="Pauses, madd, hamza…" onPress={() => router.push('/lecons')} style={{ flex: 1 }} />
            </View>
          </View>
          <Pressable onPress={() => router.push('/personnalisation')} accessibilityRole="link"
            style={({ pressed }) => ({ marginTop: 4, borderRadius: RAYON, padding: 12, backgroundColor: C.fondDoux, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ flexDirection: 'row' }}>
              {[C.cobalt, C.encre, C.faute, C.conseil].map((c, i) => <View key={i} style={{ width: 13, height: 13, backgroundColor: c, transform: [{ rotate: '45deg' }], marginLeft: i ? 5 : 3 }} />)}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: P.gras, fontSize: 15, color: C.encre }}>Personnalisation</Text>
              <Text style={{ fontFamily: P.normal, fontSize: 12.5, color: C.doux }}>Thème {nomTheme}, couleur principale, couleur des fautes</Text>
            </View>
            {fleche}
          </Pressable>

          <TitrePartie>Niveau de correction</TitrePartie>
          <Carreaux valeur={niveau} onChoisir={choisirNiveau} choix={CHOIX.map((n) => ({ v: n.v, t: n.court, label: n.titre }))} />
          <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, marginTop: 10 }}>
            <Text style={{ fontFamily: P.gras, color: C.encre }}>{choixNiveau.titre}. </Text>{choixNiveau.texte}
          </Text>

          <TitrePartie>Taille du texte</TitrePartie>
          <View style={{ backgroundColor: C.fondDoux, borderRadius: RAYON, paddingVertical: 10, paddingHorizontal: 12 }}>
            <Text style={{ fontFamily: riwaya === 'hafs' ? POLICE_LIVRE : policeDe(riwaya), fontSize: taille, lineHeight: Math.round(taille * 2), color: C.encre, textAlign: 'center' }}>{riwaya === 'hafs' ? versQPC('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ') : 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ'}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
            {[{ t: 'A−', d: -1 }, { t: 'A+', d: 1 }].map(({ t, d }) => {
              const k = it + d, ok = k >= 0 && k < TAILLES.length;
              return (
                <Pressable key={t} disabled={!ok} onPress={() => choisirTaille(TAILLES[k])} accessibilityRole="button" accessibilityLabel={d < 0 ? 'Texte plus petit' : 'Texte plus grand'}
                  style={({ pressed }) => ({ width: 56, height: 44, borderRadius: RAYON, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.cobaltClair : C.fondDoux, opacity: ok ? 1 : 0.35 })}>
                  <Text style={{ fontFamily: P.gras, fontSize: d < 0 ? 14 : 19, color: C.encre }}>{t}</Text>
                </Pressable>
              );
            })}
            <View style={{ flex: 1, flexDirection: 'row', gap: 6, justifyContent: 'center' }} accessible accessibilityLabel={`Taille ${it + 1} sur ${TAILLES.length}`}>
              {TAILLES.map((t, k) => <View key={t} style={{ width: 9, height: 9, transform: [{ rotate: '45deg' }], backgroundColor: k <= it ? C.cobalt : C.trait }} />)}
            </View>
          </View>

          <TitrePartie>Mise en page</TitrePartie>
          <Carreaux valeur={mise} onChoisir={(v) => choisirAffichage(v === 'texte' ? (mise === 'texte' ? affichage : 'continu') : (v as Affichage))}
            choix={[{ v: 'livre', t: 'Livre' }, { v: 'texte', t: 'Texte' }, { v: 'traduction', t: 'Traduction' }]} />
          <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 18, color: C.doux, marginTop: 8 }}>{SOUS_MISE[mise]}</Text>
          {affichage === 'livre' && (
            <View style={{ marginTop: 10 }}>
              <Carreaux petit valeur={modeLivre} onChoisir={(v: ModeLivre) => choisirModeLivre(v)} choix={[{ v: 'pages', t: 'Tourner les pages' }, { v: 'defiler', t: 'Défiler' }]} />
              {riwaya === 'hafs' && <LivreHorsLigne tajwid={tajwid} />}
            </View>
          )}
          {mise === 'texte' && (
            <View style={{ marginTop: 10 }}>
              <Carreaux petit valeur={affichage} onChoisir={(v: Affichage) => choisirAffichage(v)} choix={[{ v: 'continu', t: 'Continu' }, { v: 'versets', t: 'Verset par verset' }]} />
            </View>
          )}
          {affichage === 'traduction' && (
            <View style={{ marginTop: 6 }}>
              {([['arabe', 'Verset en arabe'], ['phonetique', `Phonétique ${riwaya === 'warsh' ? 'Warsh' : 'Hafs'} (toucher un mot pour ses sons)`], ['traduction', 'Traduction française']] as [Ligne, string][]).map(([l, t], k) => (
                <LigneB key={l} titre={t} derniere={k === 2} droite={interrupteur(lignes[l], () => basculer(l), t)} />
              ))}
            </View>
          )}
          <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: C.trait }}>
            <LigneB titre="Couleurs du tajwid" texte="Touche un mot coloré pour savoir quoi faire." derniere={!tajwid}
              droite={interrupteur(tajwid, choisirTajwid, 'Couleurs du tajwid')} />
            {tajwid && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 8, paddingVertical: 12 }}>
                {legendeDe(riwaya).map(([c, t]) => (
                  <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <View style={{ width: 10, height: 10, transform: [{ rotate: '45deg' }], backgroundColor: TEINTES[c] }} />
                    <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.encre }}>{t}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <TitrePartie>Pendant la récitation</TitrePartie>
          <View style={{ borderTopWidth: 1, borderTopColor: C.trait }}>
            <LigneB titre="Reconnaître Hafs ou Warsh" texte={lectureAuto
              ? 'Les premiers versets récités suffisent : l’app passe toute seule sur la bonne lecture.'
              : 'La lecture reste celle choisie en haut de l’écran.'} droite={interrupteur(lectureAuto, choisirLectureAuto, 'Reconnaître Hafs ou Warsh')} />
            <LigneB titre="Garder les fautes en rouge" derniere texte={garderFautes
              ? 'Un mot faux reste rouge, même redit juste, jusqu’à ce que tu le marques « Corrigé ».'
              : 'Un mot faux redevient bleu dès que tu le redis juste.'} droite={interrupteur(garderFautes, choisirGarderFautes, 'Garder les fautes en rouge')} />
          </View>

          <TitrePartie>Mélodie</TitrePartie>
          <View style={{ borderTopWidth: 1, borderTopColor: C.trait }}>
            <LigneB titre="Maqams (essai)" derniere={!maqams} texte="Bayati, Rast, Hijaz… : les entendre, les chanter, reconnaître celui de ta récitation. Les savants ne sont pas tous d’accord sur leur usage."
              droite={interrupteur(maqams, choisirMaqams, 'Maqams')} />
            {maqams && <LigneB titre="Ouvrir les maqams" derniere onPress={() => router.push('/maqams')} droite={fleche} />}
          </View>

          <TitrePartie>Imam de référence pour comparer</TitrePartie>
          <Carreaux petit colonnes={2} valeur={recitant} onChoisir={choisirRecitant} choix={recitantsDe(riwaya).map((r) => ({ v: r.id, t: r.nom }))} />

          <ReglageTafsir />

          <TitrePartie>Mon moment de Coran</TitrePartie>
          <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 18, color: C.doux, marginBottom: 10 }}>
            Un moment fixe, accroché à une prière, devient une habitude plus vite qu’une bonne résolution.
          </Text>
          <Carreaux petit colonnes={3} valeur={hab.ancre} onChoisir={(v) => { const a = ANCRES.find((x) => x.v === v)!; changerHabitude({ ancre: a.v, heure: a.heure }); }}
            choix={ANCRES.map((a) => ({ v: a.v, t: a.nom }))} />
          <View style={{ marginTop: 4 }}>
            <Carreaux petit valeur={hab.minutes ?? 5} onChoisir={(m) => changerHabitude({ minutes: m })} choix={[5, 10, 15, 20].map((m) => ({ v: m, t: `${m} min` }))} />
          </View>
          <View style={{ marginTop: 6 }}>
            <LigneB titre="Me le rappeler chaque jour" texte={hab.heure != null ? `Vers ${hab.heure} h` : undefined}
              droite={interrupteur(!!hab.rappel, async (v) => {
                if (v && !hab.ancre) changerHabitude({ ancre: 'fajr', heure: 7 });
                if (!(await activerRappelHabitude(v))) Alert.alert('Notifications refusées', 'Autorise-les dans Réglages › Salam › Notifications.');
              }, 'Me le rappeler chaque jour')} />
            <LigneB titre="Ma mémorisation" onPress={() => router.push('/carte')} droite={fleche} />
            <LigneB titre="Revoir l’accueil" derniere onPress={() => router.push('/accueil')} droite={fleche} />
          </View>

          <TitrePartie>Révisions du par cœur</TitrePartie>
          <View style={{ borderTopWidth: 1, borderTopColor: C.trait }}>
            <LigneB titre="Me rappeler de réviser" derniere={!rev.rappels}
              texte="Après chaque récitation en mode Par cœur, la sourate revient dans 1, 2, 4, 7, 15, 30, 60 puis 120 jours, juste avant qu’elle ne s’oublie. Avec des fautes, elle revient plus tôt."
              droite={interrupteur(rev.rappels, async (v) => { if (!(await activerRappels(v))) Alert.alert('Notifications refusées', 'Autorise-les dans Réglages › Salam › Notifications.'); }, 'Me rappeler de réviser')} />
          </View>
          {rev.rappels && (
            <View style={{ marginTop: 10 }}>
              <Carreaux petit valeur={rev.heure} onChoisir={choisirHeure} choix={[7, 9, 13, 18, 21].map((h) => ({ v: h, t: `${h} h` }))} />
            </View>
          )}
          {prochaines().slice(0, 6).map((c, i) => (
            <View key={c.s} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.trait, marginTop: i ? 0 : 8 }}>
              <Text style={{ flex: 1, fontFamily: P.demi, fontSize: 15, color: C.encre }}>{NOMS[c.s - 1].nom}</Text>
              <Text style={{ fontFamily: P.normal, fontSize: 13, color: c.prochaine <= Date.now() ? C.fauteTexte : C.doux }}>{quand(c.prochaine)}</Text>
            </View>
          ))}

          <ReglageSauvegarde />

          {!PUBLIQUE && <><TitrePartie>Aider Salam</TitrePartie>
          <View style={{ borderTopWidth: 1, borderTopColor: C.trait }}>
            <LigneB titre="Prêter ta voix" derniere onPress={() => router.push('/aider')} droite={fleche}
              texte="Lis quelques passages à voix haute pour que l’app corrige mieux. Une vingtaine de minutes, en plusieurs fois si tu veux." />
          </View></>}

          <TitrePartie>Tes retours sur les corrections</TitrePartie>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <Compte n={confirmees} label="fautes confirmées" couleur={C.faute} />
            <Compte n={justes} label="signalées justes" couleur={C.cobalt} />
          </View>
          <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, marginVertical: 12 }}>
            Chaque réponse est gardée ici avec le son du passage. Rien ne quitte le téléphone tant que tu ne l’envoies pas.
          </Text>
          <Action titre={envoi ? 'Préparation…' : 'Envoyer mes retours'} onPress={envoyer} disabled={!avis.length || envoi} />
          {avis.length > 0 && (
            <Pressable onPress={effacer} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 14 }}>
              <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.faute }}>Effacer les retours</Text>
            </Pressable>
          )}

          <TitrePartie>À propos</TitrePartie>
          <View style={{ borderTopWidth: 1, borderTopColor: C.trait }}>
            <LigneB titre="Tes données" texte="Ce qui reste sur le téléphone, et ce que l’app va chercher sur Internet." onPress={() => router.push('/credits?partie=donnees')} droite={fleche} />
            <LigneB titre="Crédits et licences" texte={`Textes, polices, voix, modèles et logiciels. Version ${VERSION}.`} derniere onPress={() => router.push('/credits')} droite={fleche} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const VERSION = Constants.expoConfig?.version ?? '';

function Compte({ n, label, couleur }: { n: number; label: string; couleur: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.fondDoux, borderRadius: RAYON, padding: 12 }}>
      <Text style={{ fontFamily: P.gras, fontSize: 30, color: couleur }}>{n}</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux }}>{label}</Text>
    </View>
  );
}

const NOMS: { nom: string }[] = require('../donnees/sourates.json');
function quand(t: number) {
  const j = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  return j <= 0 ? 'à réviser aujourd’hui' : j === 1 ? 'demain' : `dans ${j} jours`;
}
