// Historique : toutes les séances (récitation et prière) gardées sur le téléphone, avec leur audio. Une séance s'ouvre
// pour l'écouter d'un trait, ou souffle par souffle, avec les fautes, les conseils et les avis déjà donnés.
import { Panneau } from '../composants/Verre';
import { TexteVerset } from '../composants/TexteVerset';
import { useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { LecteurFlottant } from '../composants/Lecteur';
import { Chevron, Lecture } from '../composants/icones';
import { audioComplet, audioDe, lireSeance, supprimerSeance, tailleHistorique, useSeances, type ResumeH, type SeanceH, type SouffleH } from '../lib/historique';
import { jouer } from '../lib/lecture';
import { useAvis } from '../lib/retours';
import { Choix, EnTete, Losange, orTexte } from '../composants/Marge';
import { fermerEcran } from '../lib/navigation';
import { useTheme } from '../lib/preferences';

const NOMS: { nom: string }[] = require('../donnees/sourates.json');
const nom = (s: number) => NOMS[s - 1]?.nom ?? `Sourate ${s}`;
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const deux = (n: number) => String(n).padStart(2, '0');
function quand(ms: number) {
  const d = new Date(ms), auj = new Date();
  const h = `${deux(d.getHours())} h ${deux(d.getMinutes())}`;
  if (d.toDateString() === auj.toDateString()) return `Aujourd’hui, ${h}`;
  const hier = new Date(auj); hier.setDate(auj.getDate() - 1);
  if (d.toDateString() === hier.toDateString()) return `Hier, ${h}`;
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}${d.getFullYear() !== auj.getFullYear() ? ` ${d.getFullYear()}` : ''}, ${h}`;
}
const duree = (x: number) => { const s = Math.round(x); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${deux(s % 60)}`; };   // arrondi avant : 119,7 s donnait « 1 min 60 »
const temps = (s: number) => `${Math.floor(s / 60)}:${deux(Math.floor(s % 60))}`;

function BoutonLecture({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, backgroundColor: pressed ? C.encre : C.cobalt, alignItems: 'center', justifyContent: 'center' })}>
      <Lecture taille={14} />
    </Pressable>
  );
}

function Ligne({ r, onPress }: { r: ResumeH; onPress: () => void }) {
  const titre = r.sourates.slice(0, 3).map(nom).join(', ') + (r.sourates.length > 3 ? ` et ${r.sourates.length - 3} autre${r.sourates.length > 4 ? 's' : ''}` : '');
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => ({ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.trait, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.55 : 1 })}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte() }}>{quand(r.debut)} · {r.mode === 'priere' ? 'Prière' : 'Récitation'} · {duree(r.duree)}</Text>
        <Text style={{ fontFamily: P.demi, fontSize: 17, color: C.encre }}>{titre}</Text>
        <Text style={{ fontFamily: P.normal, fontSize: 14, color: r.fautes ? C.fauteTexte : C.doux }}>
          {r.mots ? `${r.mots} mot${r.mots > 1 ? 's' : ''} · ${r.fautes ? `${r.fautes} faute${r.fautes > 1 ? 's' : ''}` : 'aucune faute'}${r.conseils ? ` · ${r.conseils} conseil${r.conseils > 1 ? 's' : ''}` : ''}` : 'rien de reconnu'}
        </Text>
      </View>
      <View style={{ transform: [{ rotate: '-90deg' }] }}><Chevron couleur={C.doux} /></View>
    </Pressable>
  );
}

function Souffle({ x, s, avis }: { x: SeanceH; s: SouffleH; avis: Map<string, string> }) {
  const fautes = (s.mots ?? []).filter((m) => !m.ok || m.conseil);
  const vs = (s.mots ?? []).map((m) => m.verset).filter((v): v is number => v != null);
  const titre = s.formule ? s.formule : s.mots && s.s ? `${nom(s.s)} ${Math.min(...vs)}${Math.max(...vs) > Math.min(...vs) ? `-${Math.max(...vs)}` : ''}` : 'Non reconnu';
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.trait, paddingVertical: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BoutonLecture onPress={() => jouer(audioDe(x.id, s))} label={`Écouter ce passage, ${titre}`} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 15, color: s.mots || s.formule ? C.encre : C.doux }}>{titre}</Text>
          <Text style={{ fontFamily: P.normal, fontSize: 13.5, color: C.doux }}>{temps(Math.max(0, s.t))} · {duree(s.duree)}</Text>
        </View>
      </View>
      {s.mots && s.mots.length > 0 && (
        <TexteVerset mots={s.mots.map((m) => m.texte)} riwaya={x.riwaya === 'warsh' ? 'warsh' : 'hafs'} taille={22} couleurs={s.mots.map((m) => (!m.ok ? C.faute : m.conseil ? C.conseilTexte : undefined))} />
      )}
      {fautes.map((m, i) => {
        const a = s.id ? avis.get(`${s.id}#${m.place}`) : undefined;
        return (
          <View key={i} style={{ paddingVertical: 8, gap: 4, borderTopWidth: 1, borderTopColor: C.trait, borderStyle: 'dashed' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Losange plein taille={8} couleur={m.ok ? C.conseil : C.faute} />
              {m.debut != null && m.fin != null && (
                <BoutonLecture onPress={() => jouer(audioDe(x.id, s), Math.max(0, m.debut! - 0.4), m.fin! + 0.4)} label={`Écouter le mot ${m.texte}`} />
              )}
              <TexteVerset mots={[m.texte]} riwaya={x.riwaya === 'warsh' ? 'warsh' : 'hafs'} taille={23} style={{ flex: 1, color: m.ok ? C.conseilTexte : C.fauteTexte }} />
            </View>
            {[...m.remarques, ...m.conseils].map((t, k) => <Text key={k} style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.texte }}>{t}</Text>)}
            {a && <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux }}>{a === 'faute' ? 'Ton avis : c’était bien une faute' : 'Ton avis : pas une faute'}</Text>}
          </View>
        );
      })}
    </View>
  );
}

function Detail({ id, onRetour }: { id: string; onRetour: () => void }) {
  const x = useMemo(() => lireSeance(id), [id]);
  const tousAvis = useAvis();
  const avis = useMemo(() => new Map(tousAvis.map((a) => [a.id, a.verdict] as [string, string])), [tousAvis]);
  const [voir, setVoir] = useState<'fautes' | 'tout'>('fautes');
  if (!x) return <Text style={{ padding: 20, fontFamily: P.normal, color: C.doux }}>Séance introuvable.</Text>;
  const liste = voir === 'tout' ? x.souffles : x.souffles.filter((s) => s.mots?.some((m) => !m.ok || m.conseil));
  const total = x.souffles.reduce((a, s) => a + s.duree, 0);
  const supprimer = () => Alert.alert('Supprimer cette séance ?', 'Son audio et ses corrections seront effacés du téléphone. Les avis déjà donnés restent.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => { supprimerSeance(id); onRetour(); } },
  ]);
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 48, gap: 12 }}>
      <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{quand(x.debut)} · {x.mode === 'priere' ? `Prière${x.rakaat ? `, ${x.rakaat} rak‘a` : ''}` : 'Récitation'} · {x.riwaya === 'warsh' ? 'Warsh' : 'Hafs'}</Text>
      <Pressable onPress={() => { const u = audioComplet(id); if (u) jouer(u); }} accessibilityRole="button"
        style={({ pressed }) => ({ backgroundColor: C.cobalt, opacity: pressed ? 0.85 : 1, borderRadius: 27, paddingHorizontal: 20, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 })}>
        <Lecture taille={16} />
        <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.sombre ? C.fond : '#fff' }}>Écouter toute la séance ({duree(total)})</Text>
      </Pressable>
      <Choix valeur={voir} onChoisir={setVoir} choix={[{ v: 'fautes', t: 'Fautes et conseils' }, { v: 'tout', t: `Tout (${x.souffles.length} passage${x.souffles.length > 1 ? 's' : ''})` }]} />
      {liste.length === 0 && <Text style={{ fontFamily: P.normal, fontSize: 15, color: C.doux }}>Aucune faute ni conseil dans cette séance.</Text>}
      {liste.map((s) => <Souffle key={s.wav} x={x} s={s} avis={avis} />)}
      <Pressable onPress={supprimer} accessibilityRole="button" style={{ marginTop: 20, alignSelf: 'flex-start', padding: 8 }}>
        <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.faute }}>Supprimer cette séance</Text>
      </Pressable>
    </ScrollView>
  );
}

export default function Historique() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const seances = useSeances();
  const [ouverte, setOuverte] = useState<string | null>(null);
  // Android : le bouton retour revient à la liste avant de fermer l'écran
  useEffect(() => { if (!ouverte) return; const a = BackHandler.addEventListener('hardwareBackPress', () => { setOuverte(null); return true; }); return () => a.remove(); }, [ouverte]);
  const place = useMemo(() => tailleHistorique(), [seances]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre="Mes séances" ar="السِّجِلّ" onFermer={() => fermerEcran()} avant={ouverte ? (
        <Pressable onPress={() => setOuverte(null)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Retour à la liste" style={{ marginBottom: 8 }}>
          <View style={{ transform: [{ rotate: '90deg' }] }}><Chevron taille={22} couleur={C.cobalt} /></View>
        </Pressable>
      ) : undefined} />
      {ouverte ? <Detail id={ouverte} onRetour={() => setOuverte(null)} /> : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 48 }}>
          <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, paddingHorizontal: 6, paddingBottom: 12 }}>
            {seances.length
              ? `Tes séances, avec ta voix et les corrections. Tout reste sur le téléphone (${(place / 1e6).toFixed(0)} Mo).`
              : 'Tes récitations et tes prières apparaîtront ici, avec ta voix et les corrections, pour les réécouter.'}
          </Text>
          {seances.length > 0 && <Panneau>{seances.map((r) => <Ligne key={r.id} r={r} onPress={() => setOuverte(r.id)} />)}</Panneau>}
        </ScrollView>
      )}
      <LecteurFlottant bas={34} />
    </SafeAreaView>
  );
}
