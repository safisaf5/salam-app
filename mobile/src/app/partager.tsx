// Partager un verset gardé : on choisit un son (préréglage), on l'écoute, puis on l'envoie par la feuille de partage
// d'iOS, en m4a ou en courte vidéo avec le texte du verset. Tout le traitement se fait sur le téléphone ; rien ne
// sort tant que l'utilisateur n'a pas choisi où l'envoyer.
import { EnTete, Partie } from '../composants/Marge';
import { Panneau } from '../composants/Verre';
import { fermerEcran } from '../lib/navigation';
import { useLocalSearchParams } from 'expo-router';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P, chiffresArabes } from '../theme';
import { ecrire, policeTexteLocale } from '../lib/polices';
import { LecteurFlottant } from '../composants/Lecteur';
import { Lecture } from '../composants/icones';
import { priseDe, uriDe } from '../lib/coranEnregistre';
import { arreterLecture, jouer } from '../lib/lecture';
import { useRiwaya } from '../lib/preferences';
import { TAILLE_MO, modeleDebruiteur, telechargerDebruiteur, useDebruiteur } from '../lib/debruiteur';
import { ressources } from '../lib/ressources';
import { TexteVerset } from '../composants/TexteVerset';
import { versAmiri, versQPC } from '../moteur/ecriture';
import { studioDisponible, traiter, video, type Bilan, type Prereglage } from '../../modules/salam-studio';

const SOURATES: { n: number; nom: string; versets: number }[] = require('../donnees/sourates.json');

const PREREGLAGES: { id: Prereglage; nom: string; texte: string }[] = [
  { id: 'naturel', nom: 'Naturel', texte: 'Ta voix telle quelle, nettoyée et mise au bon volume.' },
  { id: 'mosquee', nom: 'Mosquée', texte: 'Une grande salle : la voix porte et résonne longuement.' },
  { id: 'studio', nom: 'Studio', texte: 'Voix proche et pleine, compressée comme en cabine.' },
  { id: 'clair', nom: 'Clair', texte: 'Débruitage fort, sans écho : pour un enregistrement bruyant.' },
];

export default function Partager() {
  const { s: sS, v: sV } = useLocalSearchParams<{ s: string; v: string }>();
  const s = Number(sS), v = Number(sV);
  const riwaya = useRiwaya();
  const prise = priseDe(riwaya, s, v);
  const nomSourate = SOURATES.find((x) => x.n === s)?.nom ?? `Sourate ${s}`;
  const [texte, setTexte] = useState('');
  const [choix, setChoix] = useState<Prereglage>('naturel');
  const [avecVideo, setAvecVideo] = useState(false);
  const [occupe, setOccupe] = useState<string | null>(null);       // préréglage en calcul, ou « partage »
  const [bilans, setBilans] = useState<Partial<Record<Prereglage, Bilan>>>({});
  const caches = useRef<Partial<Record<Prereglage, Promise<Bilan>>>>({});
  const debruiteur = useDebruiteur();
  // le débruiteur vient d'arriver : les aperçus déjà calculés sont refaits avec lui
  useEffect(() => { caches.current = {}; setBilans({}); }, [debruiteur === 'pret']);

  useEffect(() => {
    ressources(riwaya).then((r) => setTexte(r.coran.verset(s, v).t.join(' '))).catch(() => {});
    return () => arreterLecture();
  }, [riwaya, s, v]);

  // un dossier par prise : un nouvel enregistrement du verset ne reprend pas l'ancien son traité
  const dossier = () => {
    const d = new Directory(Paths.cache, 'studio', `${riwaya}-${s}-${v}-${prise?.quand ?? 0}${modeleDebruiteur() ? '-dfn' : ''}`);
    if (!d.exists) d.create({ intermediates: true });
    return d;
  };

  const preparer = (id: Prereglage): Promise<Bilan> => {
    if (!caches.current[id]) {
      const nom = PREREGLAGES.find((x) => x.id === id)!.nom;
      const sortie = new File(dossier(), `Verset ${s}-${v} ${nom}.m4a`);
      const p = traiter(uriDe(riwaya, s, v), sortie.uri, id, modeleDebruiteur());
      caches.current[id] = p;
      p.then((b) => setBilans((x) => ({ ...x, [id]: b }))).catch(() => { delete caches.current[id]; });
    }
    return caches.current[id]!;
  };

  const ecouter = async (id: Prereglage) => {
    setChoix(id);
    setOccupe(id);
    try { const b = await preparer(id); setOccupe(null); await jouer(b.uri); }
    catch (e) { setOccupe(null); Alert.alert('Traitement impossible', String((e as Error)?.message ?? e)); }
  };

  const partager = async () => {
    setOccupe('partage');
    arreterLecture();
    try {
      const b = await preparer(choix);
      let uri = b.uri;
      if (avecVideo) {
        const nom = PREREGLAGES.find((x) => x.id === choix)!.nom;
        const sortie = new File(dossier(), `Verset ${s}-${v} ${nom}.mp4`);
        const police = policeTexteLocale(riwaya), hafs = riwaya !== 'warsh';
        const amiri = new File(Paths.document, 'polices', 'AmiriQuran.ttf');
        uri = await video(b.uri, sortie.uri, {
          texte: `${!hafs ? ecrire(riwaya, texte) : police.exists ? versQPC(texte) : versAmiri(texte)} ${hafs && !police.exists ? `﴿${chiffresArabes(v)}﴾` : ecrire(riwaya, `\u06DD${chiffresArabes(v)}`)}`,
          titre: `${s}. ${nomSourate}`,
          sousTitre: `Verset ${v} · ${riwaya === 'warsh' ? 'Warsh' : 'Hafs'}`,
          police: police.exists ? police.uri : amiri.exists ? amiri.uri : undefined,
          fond: C.fond, encre: C.encre, accent: C.cobalt,
        });
      }
      setOccupe(null);
      await Sharing.shareAsync(uri, avecVideo
        ? { mimeType: 'video/mp4', UTI: 'public.mpeg-4' }
        : { mimeType: 'audio/mp4', UTI: 'com.apple.m4a-audio' });
    } catch (e) {
      setOccupe(null);
      Alert.alert('Partage impossible', String((e as Error)?.message ?? e));
    }
  };

  if (!prise) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'bottom', 'left', 'right']}>
        <EnTete titre="Partager" onFermer={() => fermerEcran()} />
        <Text style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 23, color: C.encre, padding: 20 }}>Ce verset n’est plus enregistré.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre={`Partager ${s}:${v}`} onFermer={() => fermerEcran()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 72, gap: 14 }}>
        <Panneau style={{ paddingVertical: 14, gap: 10 }}>
        {!!texte && (
          <TexteVerset mots={texte.split(' ')} riwaya={riwaya === 'warsh' ? 'warsh' : 'hafs'} taille={27} centre style={{ color: C.encre }} />
        )}
        <Pressable onPress={() => jouer(uriDe(riwaya, s, v))} accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start' }}>
          <Lecture taille={12} couleur={C.cobalt} />
          <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>Écouter l’original</Text>
        </Pressable>
        </Panneau>

        {!studioDisponible && (
          <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.fauteTexte }}>Cette version de l’app ne contient pas encore le traitement du son.</Text>
        )}

        <Partie titre="Son" style={{ paddingTop: 10, paddingBottom: 0 }} />
        {PREREGLAGES.map((x) => {
          const actif = choix === x.id;
          const b = bilans[x.id];
          return (
            <Pressable key={x.id} onPress={() => setChoix(x.id)} accessibilityRole="radio" accessibilityState={{ checked: actif }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 24, borderWidth: actif ? 2 : 1,
                borderColor: actif ? C.cobalt : C.trait, backgroundColor: actif ? C.cobaltClair : C.panneau }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>{x.nom}</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>{x.texte}</Text>
                {b && <Text style={{ fontFamily: P.normal, fontSize: 13.5, color: C.doux }}>{b.duree.toFixed(1).replace('.', ',')} s · {b.lufs.toFixed(1).replace('.', ',')} LUFS</Text>}
              </View>
              <Pressable onPress={() => ecouter(x.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Écouter le son ${x.nom}`}
                disabled={!studioDisponible || !!occupe}
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center', opacity: studioDisponible ? 1 : 0.4 }}>
                {occupe === x.id ? <ActivityIndicator color={C.sombre ? C.fond : '#fff'} size="small" /> : <Lecture taille={14} />}
              </Pressable>
            </Pressable>
          );
        })}

        {studioDisponible && Platform.OS === 'ios' && debruiteur !== 'pret' && (
          <View style={{ backgroundColor: C.panneau, borderRadius: 24, padding: 18, gap: 8 }}>
            <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>Débruitage avancé</Text>
            <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>
              Un réseau de neurones (DeepFilterNet) enlève mieux le bruit de fond. {TAILLE_MO} Mo à télécharger une fois ; ensuite tout reste sur le téléphone.
            </Text>
            {debruiteur === 'telechargement' ? <ActivityIndicator color={C.cobalt} style={{ alignSelf: 'flex-start' }} /> : (
              <Pressable accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => telechargerDebruiteur().catch((e) => Alert.alert('Téléchargement impossible', String(e?.message ?? e)))}>
                <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{debruiteur === 'erreur' ? 'Réessayer le téléchargement' : `Télécharger (${TAILLE_MO} Mo)`}</Text>
              </Pressable>
            )}
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 24, backgroundColor: C.panneau }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>Vidéo avec le texte</Text>
            <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>Le verset en arabe sur fond uni, format vertical.</Text>
          </View>
          <Switch thumbColor="#ffffff" value={avecVideo} onValueChange={setAvecVideo} trackColor={{ true: C.cobalt }} accessibilityLabel="Vidéo avec le texte" />
        </View>

        <Pressable onPress={partager} disabled={!studioDisponible || !!occupe} accessibilityRole="button"
          style={({ pressed }) => ({ height: 52, borderRadius: 26, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center',
            opacity: !studioDisponible ? 0.4 : pressed ? 0.85 : 1 })}>
          {occupe === 'partage' ? <ActivityIndicator color={C.sombre ? C.fond : '#fff'} />
            : <Text style={{ fontFamily: P.demi, fontSize: 17, color: C.sombre ? C.fond : '#fff' }}>{avecVideo ? 'Partager la vidéo' : 'Partager le son'}</Text>}
        </Pressable>
        <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>
          Le son est traité sur ton téléphone. Rien n’est envoyé tant que tu ne choisis pas où le partager.
        </Text>
      </ScrollView>
      <LecteurFlottant bas={34} />
    </SafeAreaView>
  );
}
