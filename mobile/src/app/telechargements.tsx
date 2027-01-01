// « Hors ligne » : ce qui marche sans Internet, les pages du mushaf et la voix des récitateurs à télécharger, la place prise.
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bande, Carreaux, LigneB, TitrePartie } from '../composants/Carreaux';
import { Fermer, Vers } from '../composants/icones';
import { Panneau } from '../composants/Verre';
import { Action, SENS } from '../composants/Marge';
import { autresRecitants, motParMot, recitantDe, recitantsDe, type Recitant } from '../donnees/recitants';
import { enMo, estimer, lireVoix, MARGE, mettreEnPause, placeLibre, reprendre, retirer, SOURATES, souratesGardees, supprimerSourate, supprimerVoix, telecharger, toutSupprimerVoix, useHorsLigne, type Estimation, type LotVu, type Portion, type VoixGardee } from '../lib/horsligne';
import { fermerEcran } from '../lib/navigation';
import { arreterMushaf, MUSHAF_MO, NB_PAGES, relireMushaf, supprimerMushaf, telechargerMushaf, useMushafHorsLigne } from '../lib/polices';
import { useRecitant, useRiwaya, useSourate, useTheme } from '../lib/preferences';
import { parVerset } from '../lib/sonsLocaux';
import { C, P } from '../theme';

const petit = () => ({ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux } as const);
const fleche = () => <Vers />;
const roue = () => <ActivityIndicator color={C.cobalt} />;
const mille = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202F');
const s = (n: number) => (n > 1 ? 's' : '');
const demander = (titre: string, texte: string, bouton: string, faire: () => void) => Alert.alert(titre, texte, [{ text: 'Annuler', style: 'cancel' }, { text: bouton, style: 'destructive', onPress: faire }]);
const Lignes = ({ children }: { children: ReactNode }) => <Panneau>{children}</Panneau>;
function Croix({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 40, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}><Fermer taille={18} couleur={C.doux} /></Pressable>;
}
function Barre({ part }: { part: number }) {
  return <View style={{ height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: C.trait, marginTop: -4, marginBottom: 14 }}><View style={{ height: 5, width: `${Math.min(100, Math.max(0, 100 * part))}%`, backgroundColor: C.cobalt }} /></View>;
}

export default function HorsLigne() {
  useTheme();
  const insets = useSafeAreaInsets(), h = useHorsLigne(), noir = useMushafHorsLigne(false), couleurs = useMushafHorsLigne(true);
  const [lu, setLu] = useState(false), [detail, setDetail] = useState<string | null>(null);
  useEffect(() => { relireMushaf(); lireVoix().catch(() => {}).finally(() => setLu(true)); }, []);
  // l'écran reste allumé : iOS arrête tout dès que le téléphone se verrouille
  const occupe = h.etat === 'marche' || noir.enCours || couleurs.enCours;
  useEffect(() => { if (!occupe) return; activateKeepAwakeAsync('hors-ligne').catch(() => {}); return () => { deactivateKeepAwake('hors-ligne').catch(() => {}); }; }, [occupe]);

  const pris = h.octets + noir.octets + couleurs.octets, voix = h.voix.find((v) => v.cle === detail);
  const libre = useMemo(placeLibre, [Math.round(pris / 20e6), h.etat]);
  const toutEffacer = () => demander('Tout supprimer ?', `Les pages du mushaf et les voix téléchargées (${enMo(pris)}) seront effacées de ce téléphone. Ta mémorisation, tes réglages et tes enregistrements restent.`, 'Supprimer',
    () => { toutSupprimerVoix(); supprimerMushaf(false); supprimerMushaf(true); });
  return (
    <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
      <Bande haut={false} titre="Hors ligne" onFermer={fermerEcran} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right, paddingBottom: 40 + insets.bottom }}>
        <TitrePartie style={{ paddingTop: 18 }}>Déjà sur le téléphone</TitrePartie>
        <Panneau style={{ paddingVertical: 15 }}>
        <Text style={[petit(), { fontSize: 15, lineHeight: 22, color: C.texte }]}>La correction de ta récitation, le texte du Coran en Hafs et en Warsh, la traduction, le tafsir et les histoires marchent sans Internet.</Text>
        <Text style={[petit(), { marginTop: 8 }]}>Les pages du mushaf de Médine et la voix des récitateurs viennent d’Internet. Tu peux les garder ici.</Text>
        </Panneau>

        <TitrePartie>Pages du mushaf</TitrePartie>
        <Lignes>
          <Pages titre="Pages noires" tajwid={false} />
          <Pages titre="Pages colorées" tajwid derniere />
        </Lignes>
        <Text style={[petit(), { marginTop: 8, paddingHorizontal: 6 }]}>Le mushaf de Warsh est déjà dans l’app.</Text>

        {h.lots.length > 0 && <EnCours etat={h.etat} lots={h.lots} />}
        <Nouveau change={`${h.lots.length}|${h.voix.reduce((a, v) => a + v.versets, 0)}`} occupe={h.etat === 'marche'} />

        {(h.voix.length > 0 || !lu) && <TitrePartie>Récitateurs sur le téléphone</TitrePartie>}
        {!lu ? roue() : h.voix.length > 0 && (
          <Lignes>
            {h.voix.map((v, i) => <LigneB key={v.cle} titre={v.r?.nom ?? 'Voix retirée de l’app'} texte={resume(v)} derniere={i === h.voix.length - 1} onPress={() => setDetail(v.cle)} droite={fleche()} />)}
          </Lignes>
        )}

        <TitrePartie>Place</TitrePartie>
        <Panneau style={{ paddingVertical: 15 }}>
        <Text style={[petit(), { fontSize: 15, lineHeight: 22, color: C.texte }]}>{pris ? `Pages et voix téléchargées : ${enMo(pris)}.` : 'Rien de téléchargé pour l’instant.'}{Number.isFinite(libre) ? ` Il reste ${enMo(libre)} libres sur le téléphone.` : ''}</Text>
        {pris > 0 && <View style={{ marginTop: 14 }}><Action contour titre="Tout supprimer" onPress={toutEffacer} /></View>}
        </Panneau>
      </ScrollView>
      {voix && <Detail v={voix} onFermer={() => setDetail(null)} />}
    </View>
  );
}

const resume = (v: VoixGardee) => `${v.sourates === 114 ? 'Tout le Coran' : v.sourates ? `${v.sourates} sourate${s(v.sourates)} entière${s(v.sourates)}, ${mille(v.versets)} versets en tout` : `${mille(v.versets)} verset${s(v.versets)}`}. ${enMo(v.octets)}.`;

/** les 604 polices d'un mushaf : toucher télécharge ou arrête, la croix efface */
function Pages({ titre, tajwid, derniere }: { titre: string; tajwid: boolean; derniere?: boolean }) {
  const e = useMushafHorsLigne(tajwid), total = MUSHAF_MO[String(tajwid) as 'true' | 'false'] * 1e6, reste = total * (1 - e.faites / NB_PAGES), fini = e.faites >= NB_PAGES;
  const lancer = () => {
    if (e.enCours) return arreterMushaf(tajwid);
    if (reste + MARGE > placeLibre()) return Alert.alert('Pas assez de place', `Il faut environ ${enMo(reste + MARGE)} libres sur le téléphone, il en reste ${enMo(placeLibre())}.`);
    telechargerMushaf(tajwid);
  };
  const effacer = () => demander(`Supprimer les ${titre.toLowerCase()} ?`, `${e.faites} page${s(e.faites)}, ${enMo(e.octets)}. Chaque page reviendra d’Internet quand tu l’ouvriras.`, 'Supprimer', () => supprimerMushaf(tajwid));
  const texte = fini ? `Les 604 pages sont sur le téléphone. ${enMo(e.octets)}.`
    : e.enCours ? `Page ${e.faites} sur ${NB_PAGES}. Touche pour arrêter, tu reprendras au même endroit.`
    : e.echec ? 'La connexion s’est coupée. Touche pour reprendre.'
    : e.faites ? `${e.faites} page${s(e.faites)} déjà là. Touche pour les autres, environ ${enMo(reste)}.`
    : `${tajwid ? 'Avec les couleurs du tajwid. ' : ''}Environ ${enMo(total)}.`;
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: derniere || e.enCours ? 0 : 1, borderBottomColor: C.trait }}>
        <View style={{ flex: 1 }}><LigneB derniere titre={titre} texte={texte} onPress={fini ? undefined : lancer} droite={e.enCours ? roue() : fini ? undefined : fleche()} /></View>
        {e.faites > 0 && !e.enCours && <Croix label={`Supprimer les ${titre.toLowerCase()}`} onPress={effacer} />}
      </View>
      {e.enCours && <Barre part={e.faites / NB_PAGES} />}
    </>
  );
}

const ETATS: Record<string, string> = {
  marche: 'Garde l’app ouverte. Si tu la fermes, le téléchargement reprendra quand tu reviendras.',
  pause: 'En pause.',
  coupe: 'Pas de connexion. Le téléchargement reprendra tout seul.',
  place: 'Le téléphone est presque plein. Libère de la place, puis reprends.',
  repos: 'Le site de ce récitateur n’a pas donné tous les versets.',
};
function EnCours({ etat, lots }: { etat: string; lots: LotVu[] }) {
  const suite = etat === 'marche' ? 'Mettre en pause' : etat === 'repos' ? 'Réessayer' : 'Reprendre';
  return (
    <>
      <TitrePartie>{etat === 'repos' ? 'Incomplet' : 'En cours'}</TitrePartie>
      <Text style={[petit(), { marginBottom: 10, paddingHorizontal: 6, color: etat === 'coupe' || etat === 'place' ? C.fauteTexte : C.doux }]}>{ETATS[etat]}</Text>
      <Lignes>
        {lots.map((l) => (
          <View key={l.id}>
            <LigneB derniere titre={`${l.nom}, ${l.titre}`} droite={<Croix label={`Retirer ${l.nom}, ${l.titre}`} onPress={() => retirer(l.id)} />}
              texte={`${mille(l.versetsFaits)} verset${s(l.versetsFaits)} sur ${mille(l.versets)}. ${enMo(l.octets)}${l.total ? ` sur environ ${enMo(l.total)}` : ''}.${l.rates ? ` ${l.rates} fichier${s(l.rates)} introuvable${s(l.rates)}.` : ''}`} />
            <Barre part={l.total ? l.octets / l.total : l.versetsFaits / l.versets} />
          </View>
        ))}
      </Lignes>
      <View style={{ marginTop: 6 }}><Action contour titre={suite} onPress={etat === 'marche' ? mettreEnPause : reprendre} /></View>
    </>
  );
}

/** choisir un récitateur et une portion ; la taille s'affiche avant de lancer */
function Nouveau({ change, occupe }: { change: string; occupe: boolean }) {
  const riwaya = useRiwaya(), prefere = useRecitant(), ouverte = useSourate();
  const [choisi, setChoisi] = useState<string | null>(null), [quoi, setQuoi] = useState<Portion['quoi']>('sourate'), [sourate, setSourate] = useState(ouverte), [juz, setJuz] = useState(30);
  const [liste, setListe] = useState<'voix' | 'sourate' | 'juz' | null>(null), [t, setT] = useState<Estimation | 'calcul'>('calcul');
  const r = recitantDe(choisi ?? prefere, riwaya), n = quoi === 'sourate' ? sourate : quoi === 'juz' ? juz : 0;
  useEffect(() => {
    let ici = true;
    setT('calcul');
    const d = setTimeout(() => estimer(r, riwaya, { quoi, n }).then((e) => { if (ici) setT(e); }, () => { if (ici) setT({ versets: 0, manque: 1, octets: null }); }), 300);
    return () => { ici = false; clearTimeout(d); };
  }, [r.id, riwaya, quoi, n, occupe ? '' : change]);   // pendant un téléchargement, on ne repèse pas à chaque verset
  const la = t !== 'calcul' && !t.manque;
  const lancer = () => telecharger(r, riwaya, { quoi, n }, t === 'calcul' ? undefined : t).catch((e) => Alert.alert('Pas assez de place', String(e?.message ?? e)));
  const voix = useMemo(() => [...recitantsDe(riwaya), ...autresRecitants(riwaya)], [riwaya]);
  return (
    <>
      <TitrePartie>Télécharger un récitateur</TitrePartie>
      <Panneau style={{ paddingBottom: 16 }}>
      <LigneB derniere titre={r.nom} texte={motParMot(r) ? 'On peut réécouter un mot seul.' : 'On réécoute le verset entier.'} onPress={() => setListe('voix')} droite={fleche()} />
      <Carreaux petit valeur={quoi} onChoisir={setQuoi} choix={[{ v: 'sourate', t: 'Une sourate' }, { v: 'juz', t: 'Un juz' }, { v: 'tout', t: 'Tout le Coran' }]} />
      {quoi !== 'tout' && <LigneB derniere titre={quoi === 'sourate' ? `${sourate}. ${SOURATES[sourate - 1].nom}` : `Juz ${juz}`} onPress={() => setListe(quoi)} droite={fleche()}
        texte={quoi === 'juz' && !parVerset(r) ? 'Ce récitateur a un fichier par sourate : celles du juz arrivent en entier.' : undefined} />}
      <Text style={[petit(), { marginTop: quoi === 'tout' ? 12 : 2, marginBottom: 12 }]}>
        {t === 'calcul' ? 'Calcul de la taille…' : la ? 'Déjà sur le téléphone.' : t.octets == null ? 'Taille inconnue : le site ne répond pas.' : `${mille(t.versets)} versets, environ ${enMo(t.octets)}${t.octets < 100e6 ? '' : '. Mieux vaut être en wifi'}.`}
      </Text>
      <Action titre="Télécharger" disabled={t === 'calcul' || la} onPress={lancer} />
      </Panneau>
      {liste === 'voix' && <Liste titre="Récitateurs" chercher onFermer={() => setListe(null)} choix={voix.map((x: Recitant) => ({ v: x.id, t: x.nom, actif: x.id === r.id }))} onChoisir={setChoisi} />}
      {liste === 'sourate' && <Liste titre="Sourates" chercher onFermer={() => setListe(null)} choix={SOURATES.map((x) => ({ v: x.n, t: `${x.n}. ${x.nom}`, actif: x.n === sourate }))} onChoisir={setSourate} />}
      {liste === 'juz' && <Liste titre="Juz" onFermer={() => setListe(null)} choix={Array.from({ length: 30 }, (_, i) => ({ v: i + 1, t: `Juz ${i + 1}`, actif: i + 1 === juz }))} onChoisir={setJuz} />}
    </>
  );
}

const simple = (x: string) => x.normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();
function Liste<T extends string | number>({ titre, choix, onChoisir, onFermer, chercher }: { titre: string; choix: { v: T; t: string; actif: boolean }[]; onChoisir: (v: T) => void; onFermer: () => void; chercher?: boolean }) {
  const insets = useSafeAreaInsets(), [q, setQ] = useState('');
  return (
    <Modal visible animationType="slide" supportedOrientations={SENS} onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
        <Bande titre={titre} onFermer={onFermer} />
        {chercher && <TextInput underlineColorAndroid="transparent" value={q} onChangeText={setQ} placeholder="Chercher un nom" placeholderTextColor={C.doux} accessibilityLabel="Chercher un nom" autoCorrect={false}
          style={{ marginLeft: 14 + insets.left, marginRight: 14 + insets.right, marginTop: 14, marginBottom: 6, minHeight: 50, borderRadius: 25, paddingHorizontal: 20, backgroundColor: C.panneau, borderWidth: 1, borderColor: C.trait, fontFamily: P.normal, fontSize: 16, color: C.texte }} />}
        <FlatList data={choix.filter((c) => simple(c.t).includes(simple(q)))} keyExtractor={(c) => String(c.v)} keyboardShouldPersistTaps="handled" initialNumToRender={20}
          contentContainerStyle={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right, paddingBottom: 40 + insets.bottom }}
          renderItem={({ item }) => (
            <Pressable onPress={() => { onChoisir(item.v); onFermer(); }} accessibilityRole="radio" accessibilityState={{ checked: item.actif }}
              style={({ pressed }) => ({ paddingVertical: 14, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: C.trait, opacity: pressed ? 0.55 : 1 })}>
              <Text style={{ fontFamily: item.actif ? P.gras : P.demi, fontSize: 16, color: item.actif ? C.cobalt : C.encre }}>{item.t}</Text>
            </Pressable>
          )} />
      </View>
    </Modal>
  );
}

/** une voix gardée : ses sourates, à supprimer une par une ou toutes */
function Detail({ v, onFermer }: { v: VoixGardee; onFermer: () => void }) {
  const insets = useSafeAreaInsets(), nom = v.r?.nom ?? 'Voix retirée de l’app';
  const tout = () => demander(`Supprimer ${nom} ?`, `${resume(v)} Sa voix reviendra d’Internet quand tu l’écouteras.`, 'Supprimer', () => { onFermer(); supprimerVoix(v.cle); });
  return (
    <Modal visible animationType="slide" supportedOrientations={SENS} onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
        <Bande titre={nom} onFermer={onFermer} />
        <FlatList data={souratesGardees(v.cle)} keyExtractor={(x) => String(x.s)} initialNumToRender={20}
          contentContainerStyle={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right, paddingBottom: 40 + insets.bottom }}
          ListHeaderComponent={<View style={{ paddingVertical: 16, gap: 12 }}><Text style={petit()}>{resume(v)}</Text><Action contour titre="Supprimer cette voix" onPress={tout} /></View>}
          renderItem={({ item: x }) => {
            const titre = SOURATES[x.s - 1]?.nom ?? String(x.s);
            return <LigneB titre={`${x.s}. ${titre}`} texte={`${x.versets < x.sur ? `${x.versets} verset${s(x.versets)} sur ${x.sur}` : `${x.sur} versets`}, ${enMo(x.octets)}`}
              droite={<Croix label={`Supprimer ${titre}`} onPress={() => demander(`Supprimer ${titre} ?`, `${nom}, ${enMo(x.octets)}.`, 'Supprimer', () => supprimerSourate(v.cle, x.s))} />} />;
          }} />
      </View>
    </Modal>
  );
}
