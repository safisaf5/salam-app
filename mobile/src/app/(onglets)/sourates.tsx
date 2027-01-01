// Onglet Coran : reprendre où l'on s'est arrêté, réviser, mémoriser, puis tout le Coran par sourate, par juz ou par hizb (avec
// ses quarts). Dans la vue Sourates, les débuts de juz et de hizb sont posés entre les sourates, comme dans la marge d'un mushaf.
import { router } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BARRE_ONGLETS, C, P, POLICE_CORAN } from '../../theme';
import { allerA, choisirSourate, useOuReprendre, useRiwaya, useSourate, useTheme } from '../../lib/preferences';
import { NB_VERSETS_WARSH, versetWarsh } from '../../donnees/warsh';
import { aReviser, ouvrirRevision, useRevisions } from '../../lib/revisions';
import { Choix, EnTete, OR, orTexte, Repere, RondVerre } from '../../composants/Marge';
import { listeMarques, useMarques } from '../../lib/notes';
import { Fermer, Lecture, Loupe, Signet, Vers } from '../../composants/icones';
import { dansTraduction, pageDemandee, plat, versetDemande } from '../../lib/chercherVerset';
import { fermerEcran, revenirAuTexte } from '../../lib/navigation';
import { quartsDe, reperesDe } from '../../lib/reperes';
import { Panneau } from '../../composants/Verre';
import { METHODES } from '../../donnees/memoriser';

const SOURATES: { n: number; nom: string; ar: string; versets: number }[] = require('../../donnees/sourates.json');
const MUSHAF: { page: [number, number][]; juz: [number, number][]; quart: [number, number][] } = require('../../donnees/mushaf.json');
const PAGES_WARSH: { page: [number, number][] } = require('../../donnees/mushaf_warsh.json');
const TRAD: { fr: string[][] } = require('../../donnees/traduction.json');
const TRAD_WARSH: { fr: string[][] } = require('../../donnees/traduction_warsh.json');
type Vue = 'sourates' | 'juz' | 'hizb' | 'signets';
// les débuts de juz et de hizb sont notés en Hafs ; en Warsh, ceux du mushaf Warsh, à quelques versets près
const EN_WARSH = new Map(quartsDe('hafs').slice(0, 240).map(([s, v], i) => [`${s}:${v}`, quartsDe('warsh')[i][1]]));
const vDe = ([s, v]: [number, number], riwaya: string) => (riwaya === 'warsh' ? EN_WARSH.get(`${s}:${v}`) ?? versetWarsh(s, v) : v);
const debut = (d: [number, number], riwaya: string) => `${SOURATES[d[0] - 1].nom} ${d[0]}:${vDe(d, riwaya)}`;

const JUZ = MUSHAF.juz.slice(0, 30).map((d, i) => ({ n: i + 1, d }));
const HIZB = Array.from({ length: 60 }, (_, i) => ({ n: i + 1, quarts: MUSHAF.quart.slice(i * 4, i * 4 + 4) }));

// repères de la vue Sourates : un par hizb (le hizb impair ouvre aussi un juz), rangés par sourate
type Rep = { hizb: number; d: [number, number] };
const REPERES = new Map<number, Rep[]>();
HIZB.forEach((h) => { const d = h.quarts[0]; REPERES.set(d[0], [...(REPERES.get(d[0]) ?? []), { hizb: h.n, d }]); });
type Item = { k: 'sourate'; s: (typeof SOURATES)[number] } | { k: 'repere'; r: Rep }
  | { k: 'verset'; s: number; v: number; titre: string; texte?: string } | { k: 'vide' };
const AVEC_REPERES: Item[] = SOURATES.flatMap((s) => {
  const reps = REPERES.get(s.n) ?? [];
  const avant = reps.filter((r) => r.d[1] === 1), apres = reps.filter((r) => r.d[1] > 1);
  return [...avant.map((r): Item => ({ k: 'repere', r })), { k: 'sourate', s } as Item, ...apres.map((r): Item => ({ k: 'repere', r }))];
});

function Losange({ n, actif }: { n: number; actif?: boolean }) {
  return (
    <View style={{ width: 34, height: 34, transform: [{ rotate: '45deg' }], borderWidth: 1.4, borderColor: actif ? C.cobalt : OR, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? C.cobalt : 'transparent' }}>
      <Text style={{ transform: [{ rotate: '-45deg' }], fontFamily: P.demi, fontSize: 14, color: actif ? (C.sombre ? C.fond : '#fff') : C.encre }}>{n}</Text>
    </View>
  );
}

const ouvrir = (d: [number, number], riwaya: string) => { allerA(d[0], vDe(d, riwaya)); revenirAuTexte(); };
/** une rangée de la grande liste : bord à bord dans le panneau, filet au-dessus sauf pour la première */
const rangee = (pressed: boolean, filet: boolean, ici = false) => ({ flexDirection: 'row' as const, alignItems: 'center' as const, paddingHorizontal: 18, paddingVertical: 12, borderTopWidth: filet ? 1 : 0, borderTopColor: C.trait, backgroundColor: pressed || ici ? C.fondDoux : 'transparent' });
const titreL = (ici = false) => ({ fontFamily: P.demi, fontSize: 17, color: ici ? C.cobalt : C.texte });
const sousL = () => ({ fontFamily: P.normal, fontSize: 14, color: C.doux, marginTop: 1 });
const arabe = (ici = false) => ({ fontFamily: POLICE_CORAN, fontSize: 21, lineHeight: 52, marginVertical: -8, color: ici ? C.cobalt : C.encre });

type Ligne = Item | { k: 'juz'; n: number; d: [number, number] } | { k: 'hizb'; n: number; quarts: [number, number][] } | { k: 'signet'; m: ReturnType<typeof listeMarques>[number] } | { k: 'aucun' };
const cleDe = (x: Ligne) => (x.k === 'sourate' ? `s${x.s.n}` : x.k === 'verset' ? `v${x.s}:${x.v}` : x.k === 'repere' ? `h${x.r.hizb}` : x.k === 'juz' ? `j${x.n}` : x.k === 'hizb' ? `q${x.n}` : x.k === 'signet' ? `m${x.m.s}:${x.m.h}` : x.k);

export default function Sourates() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const actuelle = useSourate();
  const riwaya = useRiwaya();
  const rev = useRevisions();
  const dues = aReviser();
  const suivies = Object.keys(rev.cartes).length;
  const marques = listeMarques(useMarques(), riwaya);
  const place = useOuReprendre();
  const [vue, setVue] = useState<Vue>('sourates');
  const [q, setQ] = useState('');
  const [cherche, setCherche] = useState(false);
  const champ = useRef<React.ComponentRef<typeof TextInput>>(null);
  const qLent = useDeferredValue(q);   // la recherche dans la traduction ne freine pas la frappe
  const trouves = useMemo((): Item[] | null => {
    const q = qLent, t = plat(q.trim());
    if (!t) return null;
    const warsh = riwaya === 'warsh', trad = (warsh ? TRAD_WARSH : TRAD).fr;
    const verset = (s: number, v: number, titre: string): Item => ({ k: 'verset', s, v, titre, texte: trad[s - 1]?.[v - 1] });
    const vd = versetDemande(q, (s) => (warsh ? NB_VERSETS_WARSH[s - 1] : SOURATES[s - 1].versets));
    if (vd) return [verset(vd.s, vd.v, `${SOURATES[vd.s - 1].nom} ${vd.s}:${vd.v}`)];
    const p = pageDemandee(q);
    if (p) { const [s, v] = (warsh ? PAGES_WARSH : MUSHAF).page[p - 1]; return [verset(s, v, `Page ${p}, ${SOURATES[s - 1].nom} ${s}:${v}`)]; }
    const noms: Item[] = SOURATES.filter((s) => String(s.n) === t || plat(s.nom).includes(t) || s.ar.includes(q.trim())).map((s) => ({ k: 'sourate', s }));
    const out = [...noms, ...dansTraduction(q, trad).map((x) => verset(x.s, x.v, `${SOURATES[x.s - 1].nom} ${x.s}:${x.v}`))];
    return out.length ? out : [{ k: 'vide' }];
  }, [qLent, riwaya]);
  const liste: Ligne[] = trouves ?? (vue === 'sourates' ? AVEC_REPERES : vue === 'juz' ? JUZ.map((j) => ({ k: 'juz' as const, ...j })) : vue === 'hizb' ? HIZB.map((h) => ({ k: 'hizb' as const, ...h }))
    : marques.length ? marques.map((m) => ({ k: 'signet' as const, m })) : [{ k: 'aucun' as const }]);

  const fin = () => { setQ(''); setCherche(false); };
  // Android : le bouton retour quitte d'abord la recherche
  useEffect(() => { if (!cherche) return; const a = BackHandler.addEventListener('hardwareBackPress', () => { fin(); return true; }); return () => a.remove(); }, [cherche]);
  const s0 = place?.s ?? actuelle, v0 = place?.v ?? 1, ou = reperesDe(riwaya, s0, v0);
  const ligne = (x: Ligne, i: number) => {
    const f = i > 0 && liste[i - 1].k !== 'repere';
    switch (x.k) {
      case 'vide': return <Text style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 23, color: C.doux, padding: 18 }}>Rien trouvé. Essaie un nom de sourate, un verset (2:255), une page (page 50) ou un mot de la traduction.</Text>;
      case 'aucun': return <Text style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 23, color: C.doux, padding: 18 }}>Aucun signet. En lisant, touche le numéro d’un verset pour poser un signet ou écrire une note.</Text>;
      case 'verset': return (
        <Pressable onPress={() => { allerA(x.s, x.v); revenirAuTexte(); }} accessibilityRole="button" style={({ pressed }) => ({ ...rangee(pressed, f), flexDirection: 'column', alignItems: 'stretch' })}>
          <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.cobalt }}>{x.titre}</Text>
          {!!x.texte && <Text numberOfLines={3} style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 21, color: C.texte, marginTop: 3 }}>{x.texte}</Text>}
        </Pressable>
      );
      case 'repere': {
        const { hizb, d } = x.r, juz = hizb % 2 === 1;
        const texte = `${juz ? `Juz ${(hizb + 1) / 2}, hizb ${hizb}` : `Hizb ${hizb}`}${d[1] > 1 ? `, verset ${vDe(d, riwaya)}` : ''}`;
        return <Repere texte={texte} onPress={() => ouvrir(d, riwaya)} label={`${texte}, ${debut(d, riwaya)}`} fort={juz} />;
      }
      case 'sourate': {
        const s = x.s, ici = s.n === actuelle;
        return (
          <Pressable onPress={() => { choisirSourate(s.n); revenirAuTexte(); }} accessibilityRole="button" accessibilityLabel={`${s.n}, ${s.nom}${ici ? ', ouverte' : ''}`} style={({ pressed }) => rangee(pressed, f, ici)}>
            <Losange n={s.n} actif={ici} />
            <View style={{ flex: 1, marginLeft: 18 }}>
              <Text style={titreL(ici)}>{s.nom}</Text>
              <Text style={sousL()}>{riwaya === 'warsh' ? NB_VERSETS_WARSH[s.n - 1] : s.versets} versets</Text>
            </View>
            <Text style={arabe(ici)}>{s.ar}</Text>
          </Pressable>
        );
      }
      case 'juz': return (
        <Pressable onPress={() => ouvrir(x.d, riwaya)} accessibilityRole="button" style={({ pressed }) => rangee(pressed, f)}>
          <Losange n={x.n} />
          <View style={{ flex: 1, marginLeft: 18 }}><Text style={titreL()}>Juz {x.n}</Text><Text style={sousL()}>{debut(x.d, riwaya)}</Text></View>
          <Text style={arabe()}>{SOURATES[x.d[0] - 1].ar}</Text>
        </Pressable>
      );
      case 'hizb': return (
        <View style={rangee(false, f)}>
          <Pressable onPress={() => ouvrir(x.quarts[0], riwaya)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <Losange n={x.n} />
            <View style={{ flex: 1, marginLeft: 18 }}><Text style={titreL()}>Hizb {x.n} <Text style={{ fontFamily: P.normal, fontSize: 14, color: orTexte() }}>juz {Math.ceil(x.n / 2)}</Text></Text><Text style={sousL()}>{debut(x.quarts[0], riwaya)}</Text></View>
          </Pressable>
          {/* les quarts du hizb */}
          {x.quarts.slice(1).map((d, k) => (
            <Pressable key={k} onPress={() => ouvrir(d, riwaya)} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="button" accessibilityLabel={`Hizb ${x.n}, ${['quart', 'moitié', 'trois quarts'][k]} : ${debut(d, riwaya)}`}
              style={({ pressed }) => ({ width: 42, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.cobaltClair : 'transparent' })}>
              <Text style={{ fontFamily: P.gras, fontSize: 17, color: C.cobalt }}>{['¼', '½', '¾'][k]}</Text>
            </Pressable>
          ))}
        </View>
      );
      case 'signet': return (
        <Pressable onPress={() => ouvrir([x.m.s, x.m.h], riwaya)} accessibilityRole="button" style={({ pressed }) => ({ ...rangee(pressed, f), alignItems: 'flex-start', gap: 14 })}>
          <View style={{ paddingTop: 2 }}><Signet couleur={x.m.signet ? OR : C.pale} plein={x.m.signet} /></View>
          <View style={{ flex: 1 }}>
            <Text style={titreL()}>{SOURATES[x.m.s - 1].nom} {x.m.s}:{x.m.v}</Text>
            <Text numberOfLines={x.m.note ? 4 : 2} style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 21, color: x.m.note ? C.texte : C.doux, marginTop: 2 }}>{x.m.note || (riwaya === 'warsh' ? TRAD_WARSH : TRAD).fr[x.m.s - 1]?.[x.m.v - 1]}</Text>
          </View>
        </Pressable>
      );
    }
  };
  // la liste est un seul panneau : coins ronds en haut et en bas, rangées au milieu
  const bord = (i: number) => ({ marginHorizontal: 14, backgroundColor: C.panneau, overflow: 'hidden' as const,
    ...(i === 0 ? { borderTopLeftRadius: 26, borderTopRightRadius: 26 } : {}), ...(i === liste.length - 1 ? { borderBottomLeftRadius: 26, borderBottomRightRadius: 26 } : {}) });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      {cherche ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 }}>
          <View style={{ flex: 1, minHeight: 50, borderRadius: 25, backgroundColor: C.panneau, borderWidth: 1, borderColor: C.trait, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Loupe taille={20} couleur={C.doux} />
            <TextInput ref={champ} autoFocus underlineColorAndroid="transparent" value={q} onChangeText={setQ} placeholder="Kahf, 2:255, page 50, un mot…" accessibilityLabel="Chercher une sourate, un verset, une page ou un mot de la traduction" returnKeyType="search"
              placeholderTextColor={C.doux} autoCorrect={false} style={{ flex: 1, paddingVertical: 12, fontFamily: P.normal, fontSize: 17, color: C.texte }} />
          </View>
          <RondVerre onPress={fin} label="Arrêter la recherche"><Fermer taille={19} couleur={C.encre} /></RondVerre>
        </View>
      ) : (
        <EnTete titre="Coran" ar="القُرْآن" onFermer={() => fermerEcran()} apres={<RondVerre onPress={() => setCherche(true)} label="Chercher" taille={44}><Loupe taille={21} couleur={C.encre} /></RondVerre>} />
      )}
      <FlatList
        data={liste}
        key={trouves ? 'recherche' : vue}
        keyExtractor={cleDe}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={16}
        contentContainerStyle={{ paddingBottom: BARRE_ONGLETS + 30 }}
        ListHeaderComponent={trouves || cherche ? undefined : (
          <View style={{ paddingHorizontal: 14, paddingTop: 14, gap: 10 }}>
            <Pressable onPress={() => { allerA(s0, v0); revenirAuTexte(); }} accessibilityRole="button" accessibilityLabel={`Reprendre ${SOURATES[s0 - 1].nom}, verset ${v0}`} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
              <Panneau style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte() }}>Reprendre</Text>
                  <Text style={{ fontFamily: P.gras, fontSize: 21, lineHeight: 27, color: C.encre }}>{SOURATES[s0 - 1].nom}, verset {v0}</Text>
                  <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 19, color: C.doux }}>Page {ou.page}, juz {ou.juz}, hizb {ou.hizb}</Text>
                </View>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center' }}><Lecture taille={18} /></View>
              </Panneau>
            </Pressable>
            <Panneau style={{ paddingVertical: 4 }}>
              {dues.length > 0 && (
                <View style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.trait, gap: 10 }}>
                  <Text style={{ fontFamily: P.demi, fontSize: 17, color: C.encre }}>{dues.length > 1 ? `${dues.length} sourates à réviser` : 'Une sourate à réviser'} aujourd’hui</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {dues.slice(0, 8).map((c) => (
                      <Pressable key={c.s} onPress={() => { ouvrirRevision(c.s, choisirSourate); revenirAuTexte(); }} accessibilityRole="button" accessibilityLabel={`Réviser ${SOURATES[c.s - 1].nom} par cœur`}
                        style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', backgroundColor: pressed ? C.cobaltTexte : C.cobaltClair })}>
                        <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{SOURATES[c.s - 1].nom}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
              {([
                ['Méthodes pour mémoriser', `${METHODES.length} façons d’apprendre par cœur, à essayer ici`, { pathname: '/memoriser', params: { onglet: 'methodes' } }],
                [`Mémoriser ${SOURATES[actuelle - 1].nom}`, 'Ses repères, ses passages qui se ressemblent', '/memoriser'],
                ['Mes sourates par cœur', suivies ? `${suivies} sourate${suivies > 1 ? 's' : ''} suivie${suivies > 1 ? 's' : ''}` : 'Ce que tu retiens, et quand réviser', '/carte'],
              ] as const).map(([titre, sous, lien], i) => (
                <Pressable key={titre} onPress={() => router.push(lien)} accessibilityRole="link" accessibilityLabel={`${titre}, ${sous}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.trait, opacity: pressed ? 0.6 : 1 })}>
                  <View style={{ flex: 1 }}><Text style={titreL()}>{titre}</Text><Text style={sousL()}>{sous}</Text></View>
                  <Vers />
                </Pressable>
              ))}
            </Panneau>
            <Choix role="tab" style={{ marginTop: 6, marginBottom: 2 }} valeur={vue} onChoisir={setVue} choix={[{ v: 'sourates', t: 'Sourates' }, { v: 'juz', t: 'Juz' }, { v: 'hizb', t: 'Hizb' }, { v: 'signets', t: 'Signets' }]} />
          </View>
        )}
        ListHeaderComponentStyle={{ marginBottom: 10 }}
        renderItem={({ item, index }) => <View style={bord(index)}>{ligne(item, index)}</View>}
      />
    </SafeAreaView>
  );
}
