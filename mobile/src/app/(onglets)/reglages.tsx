// Réglages : niveau de correction, et les retours donnés sur les corrections (compte, envoi, effacement).
// Présentation « Carreaux » (piste B) : bande cobalt à losanges, mosaïque de liens, choix en carreaux.
import { Vers } from '../../composants/icones';
import { ecrireWarsh } from '../../lib/polices';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReglageSauvegarde } from '../../composants/ReglageDonnees';
import { ReglageTafsir } from '../../composants/ReglageTafsir';
import { BARRE_ONGLETS, C, P, policeDe, THEMES } from '../../theme';
import { activerRappels, choisirHeure, useRevisions } from '../../lib/revisions';
import { POLICE_LIVRE, versQPC } from '../../composants/Livre';
import { choisirZoomLivre, useZoomLivre, ZOOMS, choisirModeLivre, useModeLivre, type ModeLivre } from '../../lib/livre';
import { legendeDe, MADD_DEUX, TEINTES } from '../../moteur/tajwid';
import { choisirHistoires, choisirVerrouille, useHistoires, useVerrouille, useTheme, basculer, choisirGarderFautes, choisirLectureAuto, choisirMaqams, choisirTajwid, useGarderFautes, useLectureAuto, useMaqams, useTajwid, useLignes, useRiwaya, type Ligne } from '../../lib/preferences';
import { choisirAffichage, choisirNiveau, choisirTaille, TAILLES, useAffichage, useNiveau, useRecitant, useTaille, type Affichage, type Niveau } from '../../lib/preferences';
import { motParMot, recitantDe } from '../../donnees/recitants';
import { NIVEAUX } from '../../moteur/niveaux';
import { exporterAvis, retirerAvis, useAvis } from '../../lib/retours';
import { activerRappelHabitude, ANCRES, changerHabitude, useHabitude } from '../../lib/habitude';
import { Bande, Carreaux, Groupe, LigneB, RAYON } from '../../composants/Carreaux';
import { Action } from '../../composants/Marge';
import { fermerEcran } from '../../lib/navigation';
import { PUBLIQUE } from '../../lib/version';

const CHOIX: { v: Niveau; court: string; titre: string; texte: string }[] = [
  { v: 'auto', court: 'Auto', titre: 'Progression (conseillé)', texte: 'Chaque sourate courte, ou chaque page, commence au niveau Mots. Récitée en entier sans faute, elle passe au niveau suivant, jusqu’à Professeur.' },
  ...NIVEAUX.map((n) => ({ v: n.n as Niveau, court: String(n.n), titre: `${n.n}. ${n.titre}`, texte: `Le même niveau partout. ${n.texte}` })),
];
const interrupteur = (value: boolean, onValueChange: (v: boolean) => void, label: string) => (
  <Switch thumbColor="#ffffff" value={value} onValueChange={onValueChange} trackColor={{ true: C.cobalt, false: C.trait }} accessibilityLabel={label} />
);
const fleche = <Vers />;

/** Al-Fatiha 1 dans l'écriture du Coran Warsh de l'app */
const EXEMPLE_WARSH = '\u0874\u06EC\u0644\u0652\u062D\u064E\u0645\u0652\u062F\u064F \u0644\u0650\u0644\u0647\u0650 \u0631\u064E\u0628\u0651\u0650 \u0874\u06EC\u0644\u0652\u0639\u064E\u0670\u0644\u064E\u0645\u0650\u064A\u0646\u064E';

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
  const histoires = useHistoires();
  const verrouille = useVerrouille();
  const lignes = useLignes();
  const riwaya = useRiwaya();
  const it = Math.max(0, TAILLES.indexOf(taille));
  const [envoi, setEnvoi] = useState(false);
  const justes = avis.filter((a) => a.verdict === 'pas_faute').length;
  const confirmees = avis.length - justes;
  const choixNiveau = CHOIX.find((n) => n.v === niveau) ?? CHOIX[0];
  const nomTheme = THEMES.find((t) => t.id === String(theme).split('|')[0])?.nom ?? 'Zellige le jour, Coran bleu la nuit';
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

  const imam = recitantDe(recitant, riwaya);
  const t13 = { fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux } as const;
  return (
    <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
      <ScrollView contentContainerStyle={{ paddingBottom: BARRE_ONGLETS + 36 }}>
        <Bande haut={false} titre="Réglages" ar="الإعدادات" onFermer={fermerEcran} />
        <View style={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right }}>
          <Groupe titre="Lecture">
            <Carreaux valeur={mise} onChoisir={(v) => choisirAffichage(v === 'texte' ? (mise === 'texte' ? affichage : 'continu') : (v as Affichage))}
              choix={[{ v: 'livre', t: 'Livre' }, { v: 'texte', t: 'Texte' }, { v: 'traduction', t: 'Traduction' }]} />
            <Text style={{ ...t13, marginTop: 8 }}>{SOUS_MISE[mise]}</Text>
            {affichage === 'livre' && <View style={{ marginTop: 12 }}><Carreaux petit valeur={modeLivre} onChoisir={(v: ModeLivre) => choisirModeLivre(v)} choix={[{ v: 'pages', t: 'Tourner les pages' }, { v: 'defiler', t: 'Défiler' }]} /></View>}
            {mise === 'texte' && <View style={{ marginTop: 12 }}><Carreaux petit valeur={affichage} onChoisir={(v: Affichage) => choisirAffichage(v)} choix={[{ v: 'continu', t: 'Continu' }, { v: 'versets', t: 'Verset par verset' }]} /></View>}
            {affichage === 'traduction' && (
              <View style={{ marginTop: 6 }}>
                {([['arabe', 'Verset en arabe'], ['phonetique', `Phonétique ${riwaya === 'warsh' ? 'Warsh' : 'Hafs'} (toucher un mot pour ses sons)`], ['traduction', 'Traduction française']] as [Ligne, string][]).map(([l, t], k) => (
                  <LigneB key={l} titre={t} derniere={k === 2} droite={interrupteur(lignes[l], () => basculer(l), t)} />
                ))}
              </View>
            )}
            <View style={{ marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.trait }}>
              <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre, marginBottom: 10 }}>Taille du texte</Text>
              {affichage === 'livre' ? <TailleLivre /> : (
                <>
                  <View style={{ backgroundColor: C.fondDoux, borderRadius: RAYON, paddingVertical: 10, paddingHorizontal: 12 }}>
                    <Text allowFontScaling={false} style={{ fontFamily: riwaya === 'hafs' ? POLICE_LIVRE : policeDe(riwaya), fontSize: taille, lineHeight: Math.round(taille * 2), color: C.encre, textAlign: 'center' }}>{riwaya === 'hafs' ? versQPC('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ') : ecrireWarsh(EXEMPLE_WARSH)}</Text>
                  </View>
                  <Pas k={it} n={TAILLES.length} onChoisir={(k) => choisirTaille(TAILLES[k])} />
                </>
              )}
            </View>
          </Groupe>

          <Groupe serre style={{ marginTop: 12 }}>
            <LigneB titre="Couleurs du tajwid" texte="Touche un mot coloré pour savoir quoi faire." droite={interrupteur(tajwid, choisirTajwid, 'Couleurs du tajwid')} />
            {tajwid && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 9, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.trait }}>
                {[...legendeDe(riwaya).map(([c, t]) => [TEINTES[c], t]), ...(affichage === 'livre' && riwaya === 'hafs' ? [[MADD_DEUX.c, MADD_DEUX.nom]] : [])].map(([c, t]) => (
                  <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 10, height: 10, transform: [{ rotate: '45deg' }], backgroundColor: c }} />
                    <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.encre }}>{t}</Text>
                  </View>
                ))}
              </View>
            )}
            <LigneB titre="Petites histoires" texte={histoires
              ? 'Un dessin au début des passages qui racontent une histoire. Touche-le pour la lire. Il n’apparaît pas en mode Livre.'
              : 'Aucun dessin dans le texte. Les histoires restent dans l’onglet Parcours.'} droite={interrupteur(histoires, choisirHistoires, 'Petites histoires dans le texte')} />
            <LigneB titre="Hors ligne" texte="Garder sur le téléphone les pages du mushaf et la voix des récitateurs, pour s’en servir sans Internet." onPress={() => router.push('/telechargements')} droite={fleche} />
            <LigneB titre="Apparence" texte={`${nomTheme}, couleur principale, couleur des fautes`} onPress={() => router.push('/personnalisation')} derniere
              droite={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{[C.cobalt, C.encre, C.faute].map((c, i) => <View key={i} style={{ width: 13, height: 13, borderRadius: 2, backgroundColor: c, transform: [{ rotate: '45deg' }] }} />)}<View style={{ width: 4 }} /><Vers /></View>} />
          </Groupe>

          <Groupe titre="Correction">
            <Carreaux valeur={niveau} onChoisir={choisirNiveau} choix={CHOIX.map((n) => ({ v: n.v, t: n.court, label: n.titre }))} />
            <Text style={{ ...t13, marginTop: 10, marginBottom: 6 }}><Text style={{ fontFamily: P.gras, color: C.encre }}>{choixNiveau.titre}. </Text>{choixNiveau.texte}</Text>
            <View style={{ borderTopWidth: 1, borderTopColor: C.trait, marginBottom: -12 }}>
              <LigneB titre="Reconnaître Hafs ou Warsh" texte={lectureAuto
                ? 'Les premiers versets récités suffisent : l’app passe toute seule sur la bonne lecture.'
                : 'La lecture reste celle choisie en haut de l’écran.'} droite={interrupteur(lectureAuto, choisirLectureAuto, 'Reconnaître Hafs ou Warsh')} />
              <LigneB titre="Garder les fautes en rouge" derniere texte={garderFautes
                ? 'Un mot faux reste rouge, même redit juste, jusqu’à ce que tu le marques « Corrigé ».'
                : 'Un mot faux n’est plus rouge dès que tu le redis juste.'} droite={interrupteur(garderFautes, choisirGarderFautes, 'Garder les fautes en rouge')} />
            </View>
          </Groupe>

          <Groupe titre="Écouter et comprendre" serre>
            <LigneB titre="Récitateur" texte={`${imam.nom}. ${motParMot(imam) ? 'On peut entendre un mot seul.' : 'On entend le verset entier.'}`} onPress={() => router.push('/recitants')} droite={fleche} />
            <ReglageTafsir />
            {Platform.OS === 'ios' && <LigneB titre="Continuer écran verrouillé" texte={verrouille
              ? 'L’app t’écoute encore quand tu verrouilles le téléphone ou changes d’app. Arrête-la depuis l’écran verrouillé. Sans voix, elle s’arrête seule.'
              : 'Le micro se ferme dès que tu verrouilles le téléphone ou changes d’app.'} droite={interrupteur(verrouille, choisirVerrouille, 'Continuer écran verrouillé')} />}
            <LigneB titre="Maqams (essai)" derniere texte="Les entendre, les chanter, reconnaître celui de ta récitation. Les savants ne sont pas tous d’accord sur leur usage."
              droite={interrupteur(maqams, choisirMaqams, 'Maqams')} />
          </Groupe>


          <Groupe titre="Mon moment de Coran">
            <Carreaux petit colonnes={3} valeur={hab.ancre} onChoisir={(v) => { const a = ANCRES.find((x) => x.v === v)!; changerHabitude({ ancre: a.v, heure: a.heure }); }}
              choix={ANCRES.map((a) => ({ v: a.v, t: a.nom }))} />
            <View style={{ marginTop: 8 }}>
              <Carreaux petit valeur={hab.minutes ?? 5} onChoisir={(m) => changerHabitude({ minutes: m })} choix={[5, 10, 15, 20].map((m) => ({ v: m, t: `${m} min` }))} />
            </View>
            <View style={{ marginTop: 8, marginBottom: -12 }}>
              <LigneB titre="Me le rappeler chaque jour" texte={hab.heure != null ? `Vers ${hab.heure} h` : 'Un moment fixe devient plus vite une habitude.'}
                droite={interrupteur(!!hab.rappel, async (v) => {
                  if (v && !hab.ancre) changerHabitude({ ancre: 'fajr', heure: 7 });
                  if (!(await activerRappelHabitude(v))) Alert.alert('Notifications refusées', 'Autorise-les dans Réglages › Salam › Notifications.');
                }, 'Me le rappeler chaque jour')} />
              <LigneB titre="Me rappeler de réviser" derniere
                texte="Une sourate récitée par cœur revient dans 1, 2, 4, 7, 15, 30, 60 puis 120 jours, juste avant qu’elle ne s’oublie. Avec des fautes, plus tôt."
                droite={interrupteur(rev.rappels, async (v) => { if (!(await activerRappels(v))) Alert.alert('Notifications refusées', 'Autorise-les dans Réglages › Salam › Notifications.'); }, 'Me rappeler de réviser')} />
              {rev.rappels && <View style={{ paddingBottom: 14 }}><Carreaux petit valeur={rev.heure} onChoisir={choisirHeure} choix={[7, 9, 13, 18, 21].map((h) => ({ v: h, t: `${h} h` }))} /></View>}
            </View>
          </Groupe>

          <ReglageSauvegarde />

          {!PUBLIQUE && (
            <Groupe titre="Aider Salam" serre>
              <LigneB titre="Prêter ta voix" derniere onPress={() => router.push('/aider')} droite={fleche}
                texte="Lis quelques passages à voix haute pour que l’app corrige mieux. Une vingtaine de minutes, en plusieurs fois si tu veux." />
            </Groupe>
          )}

          <Groupe titre="Tes retours sur les corrections">
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Compte n={confirmees} label="fautes confirmées" couleur={C.faute} />
              <Compte n={justes} label="signalées justes" couleur={C.cobalt} />
            </View>
            <Text style={{ ...t13, marginVertical: 12 }}>Chaque réponse est gardée ici avec le son du passage. Rien ne quitte le téléphone tant que tu ne l’envoies pas.</Text>
            <Action titre={envoi ? 'Préparation…' : 'Envoyer mes retours'} onPress={envoyer} disabled={!avis.length || envoi} />
            {avis.length > 0 && (
              <Pressable onPress={effacer} accessibilityRole="button" style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 4 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.fauteTexte }}>Effacer les retours</Text>
              </Pressable>
            )}
          </Groupe>

          <Groupe titre="À propos" serre>
            <LigneB titre="Revoir l’accueil" onPress={() => router.push('/accueil')} droite={fleche} />
            <LigneB titre="Tes données" texte="Ce qui reste sur le téléphone, et ce que l’app va chercher sur Internet." onPress={() => router.push('/credits?partie=donnees')} droite={fleche} />
            <LigneB titre="Crédits et licences" texte={`Textes, polices, voix, modèles et logiciels. Version ${VERSION}.`} derniere onPress={() => router.push('/credits')} droite={fleche} />
          </Groupe>
        </View>
      </ScrollView>
    </View>
  );
}

const VERSION = Constants.expoConfig?.version ?? '';

function Compte({ n, label, couleur }: { n: number; label: string; couleur: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.fondDoux, borderRadius: RAYON, padding: 14 }}>
      <Text style={{ fontFamily: P.gras, fontSize: 30, color: couleur }}>{n}</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{label}</Text>
    </View>
  );
}

/** − et +, avec un losange par pas */
function Pas({ k, n, onChoisir }: { k: number; n: number; onChoisir: (k: number) => void }) {
  const bouton = (t: string, d: number) => {
    const ok = k + d >= 0 && k + d < n;
    return (
      <Pressable disabled={!ok} onPress={() => onChoisir(k + d)} accessibilityRole="button" accessibilityLabel={d < 0 ? 'Texte plus petit' : 'Texte plus grand'}
        style={({ pressed }) => ({ width: 64, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.cobaltTexte : C.cobaltClair, opacity: ok ? 1 : 0.4 })}>
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: P.gras, fontSize: d < 0 ? 15 : 20, color: C.cobalt }}>{t}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
      {bouton('A−', -1)}
      <View style={{ flex: 1, flexDirection: 'row', gap: 9, justifyContent: 'center' }} accessible accessibilityLabel={`Taille ${k + 1} sur ${n}`}>
        {Array.from({ length: n }, (_, i) => <View key={i} style={{ width: 10, height: 10, borderRadius: 1.5, transform: [{ rotate: '45deg' }], backgroundColor: i <= k ? C.cobalt : C.trait }} />)}
      </View>
      {bouton('A+', 1)}
    </View>
  );
}

/** taille du texte en mode Livre : la page entière du mushaf, ou des lettres agrandies (les lignes sont alors refaites) */
function TailleLivre() {
  const zoom = useZoomLivre(), k = ZOOMS.indexOf(zoom);
  return (
    <>
      <Pas k={k} n={ZOOMS.length} onChoisir={(i) => choisirZoomLivre(ZOOMS[i])} />
      <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, marginTop: 10 }}>
        {k === 0 ? 'Page entière : les 15 lignes du mushaf imprimé.' : 'Texte agrandi : mêmes pages, mais les lignes sont refaites et la page défile.'}
      </Text>
    </>
  );
}
