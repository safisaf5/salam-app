// Liste du Coran, disposée comme celle de Tarteel : par sourate, par juz ou par hizb (avec ses quarts). Dans la vue
// Sourates, les débuts de juz et de hizb sont posés entre les sourates, comme les repères ۞ dans la marge d'un mushaf.
import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P, POLICE_CORAN } from '../theme';
import { allerA, choisirSourate, useRiwaya, useSourate, useTheme } from '../lib/preferences';
import { NB_VERSETS_WARSH, versetWarsh } from '../donnees/warsh';
import { aReviser, ouvrirRevision, useRevisions } from '../lib/revisions';
import { Choix, EnTete, OR, orTexte, Repere } from '../composants/Marge';
import { listeMarques, useMarques } from '../lib/notes';
import { Signet } from '../composants/icones';
import { dansTraduction, pageDemandee, plat, versetDemande } from '../lib/chercherVerset';
import { fermerEcran } from '../lib/navigation';

const SOURATES: { n: number; nom: string; ar: string; versets: number }[] = require('../donnees/sourates.json');
const MUSHAF: { page: [number, number][]; juz: [number, number][]; quart: [number, number][] } = require('../donnees/mushaf.json');
const PAGES_WARSH: { page: [number, number][] } = require('../donnees/mushaf_warsh.json');
const TRAD: { fr: string[][] } = require('../donnees/traduction.json');
const TRAD_WARSH: { fr: string[][] } = require('../donnees/traduction_warsh.json');
type Vue = 'sourates' | 'juz' | 'hizb' | 'signets';
// les débuts de juz et de hizb sont notés en Hafs : en Warsh, on affiche le numéro du verset Warsh
const vDe = ([s, v]: [number, number], riwaya: string) => (riwaya === 'warsh' ? versetWarsh(s, v) : v);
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
    <View style={{ width: 34, height: 34, transform: [{ rotate: '45deg' }], borderWidth: 1.4, borderColor: actif ? C.cobalt : C.cobaltTexte, borderRadius: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? C.cobalt : 'transparent' }}>
      <Text style={{ transform: [{ rotate: '-45deg' }], fontFamily: P.demi, fontSize: 13, color: actif ? (C.sombre ? C.fond : '#fff') : C.doux }}>{n}</Text>
    </View>
  );
}

const ouvrir = (d: [number, number], riwaya: string) => { allerA(d[0], vDe(d, riwaya)); fermerEcran(); };
const filet = () => <View style={{ height: 1, backgroundColor: C.trait, marginLeft: 70 }} />;

function LigneSourate({ s, ici, riwaya }: { s: (typeof SOURATES)[number]; ici: boolean; riwaya: string }) {
  return (
    <Pressable onPress={() => { choisirSourate(s.n); fermerEcran(); }} accessibilityRole="button" accessibilityLabel={`${s.n}, ${s.nom}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 20, paddingVertical: 12,
        backgroundColor: pressed || ici ? C.fondDoux : C.fond, borderLeftWidth: 3, borderLeftColor: ici ? C.cobalt : 'transparent' })}>
      <Losange n={s.n} actif={ici} />
      <View style={{ flex: 1, marginLeft: 16 }}>
        <Text style={{ fontFamily: P.demi, fontSize: 16, color: ici ? C.cobalt : C.texte }}>{s.nom}</Text>
        <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux, marginTop: 2 }}>{riwaya === 'warsh' ? NB_VERSETS_WARSH[s.n - 1] : s.versets} versets</Text>
      </View>
      <Text style={{ fontFamily: POLICE_CORAN, fontSize: 22, color: ici ? C.cobalt : C.encre }}>{s.ar}</Text>
    </Pressable>
  );
}

export default function Sourates() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const actuelle = useSourate();
  const riwaya = useRiwaya();
  const rev = useRevisions();
  const dues = aReviser();
  const suivies = Object.keys(rev.cartes).length;
  const marques = listeMarques(useMarques(), riwaya);
  const [vue, setVue] = useState<Vue>('sourates');
  const [q, setQ] = useState('');
  // en paysage, le clavier couvre la moitié du bas : pendant la saisie, le titre et les onglets lui laissent la place
  const { width, height } = useWindowDimensions();
  const [saisie, setSaisie] = useState(false);
  const serre = saisie && width > height;
  const qLent = useDeferredValue(q);   // la recherche dans la traduction ne freine pas la frappe
  const liste = useMemo((): Item[] => {
    const q = qLent, t = plat(q.trim());
    if (!t) return AVEC_REPERES;
    const warsh = riwaya === 'warsh', trad = (warsh ? TRAD_WARSH : TRAD).fr;
    const verset = (s: number, v: number, titre: string): Item => ({ k: 'verset', s, v, titre, texte: trad[s - 1]?.[v - 1] });
    const vd = versetDemande(q, (s) => (warsh ? NB_VERSETS_WARSH[s - 1] : SOURATES[s - 1].versets));
    if (vd) return [verset(vd.s, vd.v, `${SOURATES[vd.s - 1].nom} ${vd.s}:${vd.v}`)];
    const p = pageDemandee(q);
    if (p) { const [s, v] = (warsh ? PAGES_WARSH : MUSHAF).page[p - 1]; return [verset(s, v, `Page ${p} · ${SOURATES[s - 1].nom} ${s}:${v}`)]; }
    const noms: Item[] = SOURATES.filter((s) => String(s.n) === t || plat(s.nom).includes(t) || s.ar.includes(q.trim())).map((s) => ({ k: 'sourate', s }));
    const out = [...noms, ...dansTraduction(q, trad).map((x) => verset(x.s, x.v, `${SOURATES[x.s - 1].nom} ${x.s}:${x.v}`))];
    return out.length ? out : [{ k: 'vide' }];
  }, [qLent, riwaya]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['top', 'left', 'right']}>
      {!serre && <EnTete titre="Coran" ar="الفِهْرِس" onFermer={() => fermerEcran()} />}
      {!serre && <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20, paddingTop: 10 }}>
        <Choix role="tab" valeur={vue} onChoisir={setVue} choix={[{ v: 'sourates', t: 'Sourates' }, { v: 'juz', t: 'Juz' }, { v: 'hizb', t: 'Hizb' }, { v: 'signets', t: 'Signets' }]} />
      </View>}

      {/* entre deux filets : Ma mémorisation (avec les sourates à réviser aujourd'hui) et les histoires */}
      {!serre && <View style={{ flexDirection: 'row', marginHorizontal: 20, marginTop: 6, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.trait }}>
        {([['/carte', 'Ma mémorisation', dues.length ? `${dues.length} à réviser aujourd’hui` : suivies ? `${suivies} sourate${suivies > 1 ? 's' : ''} suivie${suivies > 1 ? 's' : ''}` : 'Révisions et astuces'],
          ['/histoires', 'Histoires', 'Récits et paraboles']] as const).map(([lien, titre, sous], i) => (
          <Pressable key={lien} onPress={() => router.push(lien)} accessibilityRole="link" accessibilityLabel={`${titre}, ${sous}`}
            style={({ pressed }) => ({ flex: i ? 1 : 1.15, paddingVertical: 11, paddingLeft: i ? 14 : 0, borderLeftWidth: i, borderLeftColor: C.trait, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>{titre} <Text style={{ color: C.cobalt }}>›</Text></Text>
            <Text numberOfLines={1} style={{ fontFamily: P.normal, fontSize: 13, color: C.doux, marginTop: 1 }}>{sous}</Text>
          </Pressable>
        ))}
      </View>}

      {vue === 'sourates' && (
        <>
          {dues.length > 0 && !q && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6, paddingHorizontal: 20, paddingTop: 10 }}>
              <Text style={{ fontFamily: P.demi, fontSize: 13, color: orTexte() }}>Par cœur aujourd’hui</Text>
              {dues.map((c) => (
                <Pressable key={c.s} onPress={() => { ouvrirRevision(c.s, choisirSourate); fermerEcran(); }} accessibilityRole="button" hitSlop={6}>
                  {({ pressed }) => <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt, textDecorationLine: 'underline', opacity: pressed ? 0.5 : 1 }}>{SOURATES[c.s - 1].nom}</Text>}
                </Pressable>
              ))}
            </View>
          )}
          <TextInput underlineColorAndroid="transparent" value={q} onChangeText={setQ} onFocus={() => setSaisie(true)} onBlur={() => setSaisie(false)} placeholder="Kahf, 2:255, page 50, un mot…" accessibilityLabel="Chercher une sourate, un verset, une page ou un mot de la traduction" returnKeyType="search" placeholderTextColor={C.pale} autoCorrect={false} clearButtonMode="while-editing"
            style={{ marginHorizontal: 20, marginTop: 8, paddingVertical: 10, borderBottomWidth: 1.2, borderBottomColor: C.encre, fontFamily: P.normal, fontSize: 16, color: C.texte }} />
          <FlatList
            data={liste}
            keyExtractor={(x) => (x.k === 'sourate' ? `s${x.s.n}` : x.k === 'verset' ? `v${x.s}:${x.v}` : x.k === 'vide' ? 'vide' : `h${x.r.hizb}`)}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            initialNumToRender={20}
            renderItem={({ item, index }) => {
              if (item.k === 'vide') return <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.doux, padding: 20 }}>Rien trouvé. Essaie un nom de sourate, un verset (2:255), une page (page 50) ou un mot de la traduction.</Text>;
              if (item.k === 'verset') return (
                <Pressable onPress={() => { allerA(item.s, item.v); fermerEcran(); }} accessibilityRole="button"
                  style={({ pressed }) => ({ paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.trait, backgroundColor: pressed ? C.fondDoux : C.fond })}>
                  <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{item.titre}</Text>
                  {!!item.texte && <Text numberOfLines={3} style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.texte, marginTop: 3 }}>{item.texte}</Text>}
                </Pressable>
              );
              if (item.k === 'repere') {
                const { hizb, d } = item.r, juz = hizb % 2 === 1;
                const texte = `${juz ? `Juz ${(hizb + 1) / 2} · hizb ${hizb}` : `Hizb ${hizb}`}${d[1] > 1 ? ` · verset ${vDe(d, riwaya)}` : ''}`;
                return <Repere texte={texte} onPress={() => ouvrir(d, riwaya)} label={`${texte}, ${debut(d, riwaya)}`} fort={juz} />;
              }
              const suivant = liste[index + 1];
              return (
                <>
                  <LigneSourate s={item.s} ici={item.s.n === actuelle} riwaya={riwaya} />
                  {suivant?.k === 'sourate' && filet()}
                </>
              );
            }}
          />
        </>
      )}

      {vue === 'signets' && (
        <FlatList
          data={marques}
          keyExtractor={(m) => `${m.s}:${m.h}`}
          ItemSeparatorComponent={filet}
          contentContainerStyle={{ paddingTop: 6 }}
          ListEmptyComponent={<Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.doux, padding: 20 }}>Aucun signet. En lisant, touche le numéro d’un verset pour poser un signet ou écrire une note.</Text>}
          renderItem={({ item: m }) => (
            <Pressable onPress={() => ouvrir([m.s, m.h], riwaya)} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20, paddingVertical: 12, gap: 16, backgroundColor: pressed ? C.fondDoux : C.fond })}>
              <View style={{ width: 34, alignItems: 'center', paddingTop: 2 }}><Signet couleur={m.signet ? OR : C.trait} plein={m.signet} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.texte }}>{SOURATES[m.s - 1].nom} {m.s}:{m.v}</Text>
                <Text numberOfLines={m.note ? 4 : 2} style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: m.note ? C.texte : C.doux, marginTop: 2 }}>
                  {m.note || (riwaya === 'warsh' ? TRAD_WARSH : TRAD).fr[m.s - 1]?.[m.v - 1]}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}

      {vue === 'juz' && (
        <FlatList
          data={JUZ}
          keyExtractor={(j) => String(j.n)}
          ItemSeparatorComponent={filet}
          contentContainerStyle={{ paddingTop: 6 }}
          renderItem={({ item: j }) => (
            <Pressable onPress={() => ouvrir(j.d, riwaya)} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: pressed ? C.fondDoux : C.fond })}>
              <Losange n={j.n} />
              <View style={{ flex: 1, marginLeft: 16 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.texte }}>Juz {j.n}</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux, marginTop: 2 }}>{debut(j.d, riwaya)}</Text>
              </View>
              <Text style={{ fontFamily: POLICE_CORAN, fontSize: 22, color: C.encre }}>{SOURATES[j.d[0] - 1].ar}</Text>
            </Pressable>
          )}
        />
      )}

      {vue === 'hizb' && (
        <FlatList
          data={HIZB}
          keyExtractor={(h) => String(h.n)}
          ItemSeparatorComponent={filet}
          contentContainerStyle={{ paddingTop: 6 }}
          renderItem={({ item: h }) => (
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 }}>
              <Pressable onPress={() => ouvrir(h.quarts[0], riwaya)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Losange n={h.n} />
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.texte }}>Hizb {h.n} <Text style={{ fontFamily: P.normal, fontSize: 13, color: orTexte() }}>· juz {Math.ceil(h.n / 2)}</Text></Text>
                  <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux, marginTop: 2 }}>{debut(h.quarts[0], riwaya)}</Text>
                </View>
              </Pressable>
              {/* les quarts : trois repères dans la marge, séparés par des filets or */}
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {h.quarts.slice(1).map((d, k) => (
                  <Pressable key={k} onPress={() => ouvrir(d, riwaya)} hitSlop={{ top: 10, bottom: 10 }} accessibilityRole="button"
                    accessibilityLabel={`Hizb ${h.n}, ${['quart', 'moitié', 'trois quarts'][k]} : ${debut(d, riwaya)}`}
                    style={({ pressed }) => ({ width: 34, alignItems: 'center', paddingVertical: 4, borderLeftWidth: k ? 1 : 0, borderLeftColor: C.trait, opacity: pressed ? 0.5 : 1 })}>
                    <Text style={{ fontFamily: P.gras, fontSize: 15, color: C.cobalt }}>{['¼', '½', '¾'][k]}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}
