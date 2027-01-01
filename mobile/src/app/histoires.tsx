// Histoires : tous les récits et les paraboles du Coran au même endroit, par personnage ou par sourate. On en ouvre un : il est
// raconté simplement, puis viennent ses passages, verset par verset, avec leur traduction.
import { Panneau } from '../composants/Verre';
import { router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Image, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { Chevron } from '../composants/icones';
import { Choix, EnTete, Losange, orTexte, Partie } from '../composants/Marge';
import { TexteVerset } from '../composants/TexteVerset';
import { notesDesPassages, type Note } from '../donnees/complements';
import { DESSINS } from '../donnees/dessins';
import { ASavoir } from '../composants/ASavoir';
import { GROUPES, RECITS, recitsDe, type Recit } from '../donnees/histoires';
import { passageWarsh } from '../donnees/warsh';
import { fermerEcran } from '../lib/navigation';
import { allerA, useRiwaya, useTheme } from '../lib/preferences';
import { texteDuCoran } from '../lib/ressources';
import { traductionDe } from '../lib/traduction';
import type { Coran } from '../moteur/coran';

const SOURATES: { n: number; nom: string }[] = require('../donnees/sourates.json');
const plat = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f‘’']/g, '').toLowerCase();
const ou = (r: Recit) => { const n = [...new Set(r.passages.map(([s]) => SOURATES[s - 1].nom))]; return n.length > 3 ? `${n.slice(0, 3).join(', ')} et ${n.length - 3} autre${n.length > 4 ? 's' : ''}` : n.join(', '); };

const Dessin = ({ r, taille }: { r: Recit; taille: number }) => (DESSINS[r.motif] ? <Image source={DESSINS[r.motif]} style={{ width: taille, height: taille }} resizeMode="contain" accessible={false} /> : <View style={{ width: taille }} />);

function Rangee({ r, sous, ouvrir }: { r: Recit; sous: string; ouvrir: () => void }) {
  return (
    <Pressable onPress={ouvrir} accessibilityRole="button" accessibilityLabel={`${r.titre}, ${sous}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.trait, opacity: pressed ? 0.55 : 1 })}>
      <Dessin r={r} taille={44} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: P.demi, fontSize: 16, lineHeight: 21, color: C.encre }}>{r.titre}</Text>
        <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux, marginTop: 1 }}>{sous}</Text>
      </View>
    </Pressable>
  );
}

/** un passage : ses premiers versets, puis la suite si on la demande */
function Passage({ coran, s, de, a, riwaya }: { coran: Coran | null; s: number; de: number; a: number; riwaya: 'hafs' | 'warsh' }) {
  const [tout, setTout] = useState(false);
  const p = riwaya === 'warsh' ? passageWarsh(s, de, a) : { de, a }, n = p.a - p.de + 1;
  const vs = Array.from({ length: tout || n <= 4 ? n : 3 }, (_, i) => p.de + i);
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.trait, paddingVertical: 14, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: P.gras, fontSize: 16, color: C.encre }}>{SOURATES[s - 1].nom} {p.de}{p.a > p.de ? ` à ${p.a}` : ''}</Text>
        <Pressable onPress={() => { allerA(s, p.de); if (router.canDismiss()) router.dismissAll(); else fermerEcran(); }} accessibilityRole="button" hitSlop={10} accessibilityLabel={`Ouvrir ${SOURATES[s - 1].nom} ${p.de} dans le texte`}>
          <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>Ouvrir dans le texte</Text>
        </Pressable>
      </View>
      {coran && vs.map((v) => {
        const fr = traductionDe(s, v, riwaya);
        return (
          <View key={v} style={{ gap: 2 }}>
            <TexteVerset mots={coran.verset(s, v).t} riwaya={riwaya} taille={24} />
            <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}><Text style={{ fontFamily: P.demi, color: orTexte() }}>{v}  </Text>{fr || 'Traduction avec le verset suivant.'}</Text>
          </View>
        );
      })}
      {vs.length < n && (
        <Pressable onPress={() => setTout(true)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Voir les {n - vs.length} versets suivants</Text>
        </Pressable>
      )}
    </View>
  );
}

function Histoire({ r, riwaya, fermer }: { r: Recit; riwaya: 'hafs' | 'warsh'; fermer: () => void }) {
  const [coran, setCoran] = useState<Coran | null>(null);
  const savoir = useMemo(() => notesDesPassages(r.passages), [r]);
  const ref = (n: Note) => { const x = riwaya === 'warsh' ? passageWarsh(n.s, n.v, n.a) : { de: n.v, a: n.a }; return `${SOURATES[n.s - 1].nom} ${x.de}${x.a > x.de ? ` à ${x.a}` : ''}`; };
  useEffect(() => { let la = true; texteDuCoran(riwaya).then((c) => { if (la) setCoran(c); }, () => {}); return () => { la = false; }; }, [riwaya]);
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 4, paddingBottom: 60 }}>
      <Pressable onPress={fermer} accessibilityRole="button" hitSlop={10} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6, alignSelf: 'flex-start' }}>
        <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>‹ Toutes les histoires</Text>
      </Pressable>
      <Panneau style={{ paddingTop: 14, paddingBottom: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 12 }}>
        <Dessin r={r} taille={92} />
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: P.gras, fontSize: 23, lineHeight: 29, color: C.encre }}>{r.titre}</Text>
      </View>
      <View style={{ gap: 12 }}>
        {r.texte.map((t, i) => <Text key={i} style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 25, color: C.texte }}>{t}</Text>)}
        {!!r.note && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ paddingTop: 6 }}><Losange plein taille={8} couleur={C.conseil} /></View>
            <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 14, lineHeight: 19, color: C.doux }}>À savoir : {r.note}</Text>
          </View>
        )}
      </View>
      </Panneau>
      {savoir.length > 0 && (
        <>
          <Partie titre="Pour aller plus loin" />
          <Panneau style={{ paddingVertical: 6 }}><ASavoir notes={savoir} ou={ref} /></Panneau>
        </>
      )}
      <Partie titre={r.passages.length > 1 ? `Les ${r.passages.length} passages` : 'Le passage'} />
      <Panneau style={{ paddingVertical: 6 }}>{r.passages.map(([s, de, a]) => <Passage key={`${riwaya}${s}:${de}`} coran={coran} s={s} de={de} a={a} riwaya={riwaya} />)}</Panneau>
    </ScrollView>
  );
}

export default function Histoires() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const p = useLocalSearchParams<{ recit?: string }>();
  const riwaya = useRiwaya();
  const [ouverte, setOuverte] = useState<Recit | null>(() => RECITS.find((r) => r.id === p.recit) ?? null);
  useEffect(() => { const r = RECITS.find((x) => x.id === p.recit); if (r) setOuverte(r); }, [p.recit]);   // lien reçu quand l'écran est déjà ouvert
  const [ordre, setOrdre] = useState<'qui' | 'ou'>('qui');
  const [groupe, setGroupe] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const cherche = plat(useDeferredValue(q).trim());
  const trouves = useMemo(() => (cherche.length < 2 ? null : RECITS.filter((r) => plat(r.titre).includes(cherche) || r.passages.some(([s]) => plat(SOURATES[s - 1].nom).includes(cherche)))), [cherche]);
  const sourates = useMemo(() => SOURATES.map((s) => ({ s, l: recitsDe(s.n) })).filter((x) => x.l.length), []);
  const y = useRef(0), liste = useRef<ScrollViewInstance>(null);
  // bouton retour d'Android : de l'histoire à la liste, puis on ferme
  useEffect(() => { const a = BackHandler.addEventListener('hardwareBackPress', () => { if (!ouverte) return false; setOuverte(null); return true; }); return () => a.remove(); }, [ouverte]);
  const tete = (cle: string, titre: string, n: number) => {
    const ok = groupe === cle;
    return (
      <Pressable onPress={() => setGroupe(ok ? null : cle)} accessibilityRole="button" accessibilityState={{ expanded: ok }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, opacity: pressed ? 0.55 : 1 })}>
        <Text style={{ flex: 1, fontFamily: ok ? P.gras : P.demi, fontSize: 17, color: ok ? C.cobalt : C.encre }}>{titre}</Text>
        <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{n}</Text>
        <View style={{ transform: [{ rotate: ok ? '180deg' : '0deg' }] }}><Chevron couleur={ok ? C.cobalt : C.pale} /></View>
      </Pressable>
    );
  };
  const bloc = (i: number) => ({ borderTopWidth: i ? 1 : 0, borderTopColor: C.trait });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre="Histoires" ar="القَصَص" onFermer={() => fermerEcran()} />
      {ouverte ? <Histoire key={ouverte.id} r={ouverte} riwaya={riwaya} fermer={() => setOuverte(null)} /> : (
        <ScrollView ref={liste} onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={64} contentOffset={{ x: 0, y: y.current }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 60 }}>
          <TextInput value={q} onChangeText={setQ} placeholder={`Chercher parmi ${RECITS.length} récits et paraboles`} placeholderTextColor={C.doux} underlineColorAndroid="transparent" clearButtonMode="while-editing" autoCorrect={false} accessibilityLabel="Chercher une histoire"
            style={{ marginTop: 14, minHeight: 50, borderRadius: 25, paddingHorizontal: 20, backgroundColor: C.panneau, borderWidth: 1, borderColor: C.trait, fontFamily: P.normal, fontSize: 16, color: C.texte }} />
          {trouves ? (
            <Panneau style={{ marginTop: 12, paddingVertical: 4 }}>
              {trouves.length === 0 && <Text style={{ fontFamily: P.normal, fontSize: 15, color: C.doux, paddingVertical: 14 }}>Aucune histoire avec ce mot.</Text>}
              {trouves.map((r) => <Rangee key={r.id} r={r} sous={ou(r)} ouvrir={() => setOuverte(r)} />)}
            </Panneau>
          ) : (
            <>
              <Choix style={{ paddingTop: 12 }} valeur={ordre} onChoisir={(v) => { setOrdre(v); setGroupe(null); }} choix={[{ v: 'qui', t: 'Par personnage' }, { v: 'ou', t: 'Par sourate' }]} />
              <Panneau style={{ marginTop: 12, paddingVertical: 2 }}>
              {ordre === 'qui' ? GROUPES.map((g, i) => (
                <View key={g.titre} style={bloc(i)}>
                  {tete(g.titre, g.titre, g.recits.length)}
                  {groupe === g.titre && <View style={{ paddingBottom: 10 }}>{g.recits.map((r) => <Rangee key={r.id} r={r} sous={ou(r)} ouvrir={() => setOuverte(r)} />)}</View>}
                </View>
              )) : sourates.map(({ s, l }, i) => (
                <View key={s.n} style={bloc(i)}>
                  {tete(`s${s.n}`, `${s.n}. ${s.nom}`, l.length)}
                  {groupe === `s${s.n}` && <View style={{ paddingBottom: 10 }}>{l.map(({ r, v, a }) => { const x = riwaya === 'warsh' ? passageWarsh(s.n, v, a) : { de: v, a }; return <Rangee key={`${r.id}${v}`} r={r} sous={x.a > x.de ? `Versets ${x.de} à ${x.a}` : `Verset ${x.de}`} ouvrir={() => setOuverte(r)} />; })}</View>}
                </View>
              ))}
              </Panneau>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
