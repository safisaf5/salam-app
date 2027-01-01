import '../lib/trace';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { chargerPolicesTexte } from '../lib/polices';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, LogBox, Platform, Pressable, Text } from 'react-native';
// simulateur non signé : pas de trousseau pour l'inscription aux notifications à distance (on n'utilise que les locales)
LogBox.ignoreLogs(['[expo-notifications] Error reading persisted']);
import { C, P } from '../theme';
import { useTheme } from '../lib/preferences';
import { useGele } from '../lib/stockage';
import { entretenirHistorique } from '../lib/historique';
import { jourActif, useAssiduite } from '../lib/assiduite';
import { publierSemaine } from '../lib/widget';
import { reprendreTelechargements } from '../lib/horsligne';
import { oublierPartages } from '../lib/sauvegarde';
import { oublierVieux } from '../lib/aTrier';

/** un écran qui plante montre un message et un bouton, au lieu de fermer l'app */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: C.fond, justifyContent: 'center', alignItems: 'center', padding: 28, gap: 14 }}>
      <Text style={{ fontSize: 20, fontWeight: '600', color: C.encre, textAlign: 'center' }}>Cet écran a rencontré un problème</Text>
      <Text style={{ fontSize: 15, lineHeight: 22, color: C.texte, textAlign: 'center' }}>Tes récitations et ta mémorisation sont gardées sur le téléphone.</Text>
      <Text selectable style={{ fontSize: 13.5, color: C.doux, textAlign: 'center' }}>{error.message}</Text>
      <Pressable onPress={retry} accessibilityRole="button" style={{ backgroundColor: C.cobalt, borderRadius: 24, paddingHorizontal: 26, minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: C.sombre ? C.fond : '#fff' }}>Rouvrir</Text>
      </Pressable>
    </View>
  );
}

export default function Racine() {
  // changer de thème : C est modifié en place ; la racine et les écrans ouverts (lecteur, réglages, personnalisation)
  // sont abonnés au thème et se redessinent, sans démonter la pile (l'écoute, la place et les feuilles ouvertes restent)
  useTheme();
  const [ok] = useFonts({
    'Hanken-Regular': require('../../assets/fonts/HankenGrotesk-Regular.ttf'),
    'Hanken-SemiBold': require('../../assets/fonts/HankenGrotesk-SemiBold.ttf'),
    'Hanken-Bold': require('../../assets/fonts/HankenGrotesk-Bold.ttf'),
  });
  // le widget « Ma semaine »
  const jours = useAssiduite();
  useEffect(() => { publierSemaine(Object.keys(jours).filter((k) => jourActif(jours[k]))); }, [jours]);
  const gele = useGele();   // sauvegarde reprise : l'app doit être fermée puis rouverte
  // premier lancement : au bout d'une seconde et demie, on dit ce qui se passe
  const [long, setLong] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLong(true), 1500); return () => clearTimeout(t); }, []);
  // polices du Coran : téléchargées une fois depuis le Complexe du roi Fahd et Google Fonts, puis gardées
  const [texte, setTexte] = useState(false);
  useEffect(() => { chargerPolicesTexte().then(() => setTexte(true)); }, []);
  // après le démarrage : séances interrompues rattrapées dans l'assiduité, vieilles séances et sons inutiles effacés,
  // téléchargements de la dernière fois repris
  useEffect(() => { const t = setTimeout(() => { entretenirHistorique(); oublierPartages(); oublierVieux(); reprendreTelechargements(); }, 4000); return () => clearTimeout(t); }, []);
  if (!ok || !texte) return <View style={{ flex: 1, backgroundColor: C.fond, justifyContent: 'center' }}><ActivityIndicator color={C.cobalt} />{long && <Text style={{ marginTop: 14, fontSize: 14, color: C.doux, textAlign: 'center' }}>Téléchargement des polices du Coran…</Text>}</View>;
  return (
    <>
      <StatusBar style={C.sombre ? 'light' : 'dark'} />
      {/* sur iPhone, c'est chaque écran qui choisit la couleur de l'heure et de la batterie, StatusBar n'y fait rien ; sur Android, StatusBar suffit */}
      <Stack screenOptions={{ headerShown: false, ...(Platform.OS === 'ios' ? { statusBarStyle: C.sombre ? 'light' as const : 'dark' as const } : {}), contentStyle: { backgroundColor: C.fondMenu } }}>
        <Stack.Screen name="index" />
        {/* le menu : trois onglets (Coran, Parcours, Réglages) */}
        <Stack.Screen name="(onglets)" options={{ presentation: 'modal' }} />
        <Stack.Screen name="recitants" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ecritures" options={{ presentation: 'modal' }} />
        <Stack.Screen name="savoir" options={{ presentation: 'modal' }} />
        <Stack.Screen name="lecons" options={{ presentation: 'modal' }} />
        <Stack.Screen name="histoires" options={{ presentation: 'modal' }} />
        <Stack.Screen name="memoriser" options={{ presentation: 'modal' }} />
        <Stack.Screen name="maqams" options={{ presentation: 'modal' }} />
        <Stack.Screen name="historique" options={{ presentation: 'modal' }} />
        <Stack.Screen name="carte" options={{ presentation: 'modal' }} />
        <Stack.Screen name="credits" options={{ presentation: 'modal' }} />
        <Stack.Screen name="personnalisation" options={{ presentation: 'modal' }} />
        <Stack.Screen name="telechargements" options={{ presentation: 'modal' }} />
        <Stack.Screen name="enregistre" options={{ presentation: 'modal' }} />
        {/* sans fermeture en glissant : on défile dans le texte pendant qu'on enregistre */}
        <Stack.Screen name="aider" options={{ presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="partager" options={{ presentation: 'modal' }} />
        <Stack.Screen name="accueil" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
      </Stack>
      {gele && (
        <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: C.fond, justifyContent: 'center', padding: 28, gap: 12 }}>
          <Text style={{ fontFamily: P.gras, fontSize: 26, color: C.encre }}>Sauvegarde reprise</Text>
          <Text style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 24, color: C.texte }}>Ferme Salam (fais glisser son aperçu vers le haut), puis rouvre-la : tes données seront là.</Text>
        </View>
      )}
    </>
  );
}
