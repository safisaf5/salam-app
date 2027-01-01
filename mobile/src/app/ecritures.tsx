// Les Écritures : ce qui se répond entre le Coran, la Torah, les Psaumes et l'Évangile. Deux parties : les passages où des savants
// musulmans voient l'annonce du Prophète ﷺ, avec ce que répondent juifs et chrétiens ; et les mots que l'arabe, l'hébreu et
// l'araméen ont en commun.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chevron } from '../composants/icones';
import { Choix, EnTete, orTexte } from '../composants/Marge';
import { Panneau } from '../composants/Verre';
import { ANNONCES, FORCES, MOTS } from '../donnees/ecritures';
import { versetWarsh } from '../donnees/warsh';
import { fermerEcran, revenirAuTexte } from '../lib/navigation';
import { allerA, useRiwaya, useTheme } from '../lib/preferences';
import { C, P } from '../theme';

const SOURATES: { nom: string }[] = require('../donnees/sourates.json');
const riche = (t: string) => t.split('*').map((x, i) => (i % 2 ? <Text key={i} style={{ fontStyle: 'italic' }}>{x}</Text> : x));

const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').toLowerCase();

export default function Ecritures() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const riwaya = useRiwaya();
  const [partie, setPartie] = useState<'annonces' | 'mots'>('annonces');
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const mots = useMemo(() => { const c = plat(q.trim()); return c ? MOTS.filter((m) => plat(`${m.sens} ${m.arabe} ${m.hebreu ?? ''} ${m.arameen ?? ''}`).includes(c)) : MOTS; }, [q]);
  const lien = (ref: string) => {
    const [s, v] = ref.split(/[:-]/).map(Number), x = riwaya === 'warsh' ? versetWarsh(s, v) : v;
    return (
      <Pressable key={ref} onPress={() => { allerA(s, x); revenirAuTexte(); }} accessibilityRole="link" accessibilityLabel={`Lire ${SOURATES[s - 1].nom} ${s}:${x}`}
        style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 15, borderRadius: 20, justifyContent: 'center', backgroundColor: pressed ? C.cobaltTexte : C.cobaltClair })}>
        <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{SOURATES[s - 1].nom} {s}:{x}</Text>
      </Pressable>
    );
  };
  const texte = { fontFamily: P.normal, fontSize: 16, lineHeight: 24, color: C.texte } as const, petit = { fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux } as const;
  const sous = (t: string) => <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte() }}>{t}</Text>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre="Les Écritures" ar="الكُتُب" onFermer={() => fermerEcran()} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 48, gap: 10 }}>
        <Choix role="tab" valeur={partie} onChoisir={setPartie} choix={[{ v: 'annonces', t: 'Annonces' }, { v: 'mots', t: 'Mots communs' }]} />
        {partie === 'annonces' ? (
          <>
            <Text style={{ ...petit, paddingHorizontal: 6, paddingVertical: 4 }}>Le Coran dit que le Prophète ﷺ est mentionné dans la Torah et l’Évangile (7:157, 61:6), sans citer de passage. Voici ceux auxquels des savants musulmans ont pensé, ce que juifs et chrétiens répondent, et la solidité de chaque rapprochement. Aucun n’est une preuve à lui seul.</Text>
            {ANNONCES.map((a) => {
              const ok = ouverte === a.id;
              return (
                <Panneau key={a.id} style={{ paddingVertical: 4 }}>
                  <Pressable onPress={() => setOuverte(ok ? null : a.id)} accessibilityRole="button" accessibilityState={{ expanded: ok }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: P.gras, fontSize: 18, lineHeight: 23, color: C.encre }}>{a.livre} {a.ref}</Text>
                      <Text style={{ ...petit, marginTop: 1 }}>{FORCES[a.force]}</Text>
                    </View>
                    <View style={{ transform: [{ rotate: ok ? '180deg' : '0deg' }] }}><Chevron couleur={C.doux} /></View>
                  </Pressable>
                  {ok && (
                    <View style={{ gap: 14, paddingBottom: 16 }}>
                      <Text style={{ ...texte, fontFamily: P.demi, backgroundColor: C.fondDoux, borderRadius: 16, padding: 14, overflow: 'hidden' }}>{a.texte}</Text>
                      <View style={{ gap: 3 }}>{sous('Ce que des musulmans y lisent')}<Text style={texte}>{riche(a.lecture)}</Text></View>
                      <View style={{ gap: 3 }}>{sous('Ce que répondent juifs et chrétiens')}<Text style={texte}>{riche(a.objection)}</Text></View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{a.coran.map(lien)}</View>
                      <Text style={petit}>{riche(a.source)}</Text>
                    </View>
                  )}
                </Panneau>
              );
            })}
          </>
        ) : (
          <>
            <Text style={{ ...petit, paddingHorizontal: 6, paddingVertical: 4 }}>L’arabe, l’hébreu et l’araméen, la langue de Jésus, sont des langues sœurs. Beaucoup de mots du Coran y ont un proche parent.</Text>
            <TextInput underlineColorAndroid="transparent" value={q} onChangeText={setQ} placeholder={`Chercher parmi ${MOTS.length} mots`} placeholderTextColor={C.doux} accessibilityLabel="Chercher un mot" autoCorrect={false}
              style={{ minHeight: 50, borderRadius: 25, paddingHorizontal: 20, backgroundColor: C.panneau, borderWidth: 1, borderColor: C.trait, fontFamily: P.normal, fontSize: 16, color: C.encre }} />
            <Panneau style={{ paddingVertical: 4 }}>
              {!mots.length && <Text style={{ ...petit, paddingVertical: 14 }}>Aucun mot trouvé.</Text>}
              {mots.map((m, i) => {
                const cle = m.arabe + m.sens, ok = ouverte === cle;
                return (
                  <View key={cle} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.trait }}>
                  <Pressable onPress={() => setOuverte(ok ? null : cle)} accessibilityRole="button" accessibilityState={{ expanded: ok }} style={({ pressed }) => ({ paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
                    <Text style={{ fontFamily: P.gras, fontSize: 17, color: C.encre }}>{m.sens}{m.faux_ami ? <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.conseilTexte }}>  sens différent</Text> : null}</Text>
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                      {([['arabe', m.arabe], ['hébreu', m.hebreu], ['araméen', m.arameen]] as const).map(([l, x]) => (
                        <View key={l} style={{ flex: 1 }}><Text style={{ fontFamily: P.demi, fontSize: 16, color: x ? C.cobalt : C.doux }}>{x || 'aucun'}</Text><Text style={petit}>{l}</Text></View>
                      ))}
                    </View>
                    </Pressable>
                    {ok && (
                      <View style={{ gap: 10, paddingBottom: 14 }}>
                        {!!m.note && <Text style={{ ...texte, fontSize: 15, lineHeight: 22 }}>{riche(m.note)}</Text>}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{lien(m.coran)}<Text style={{ ...petit, flex: 1 }}>{m.bible}</Text></View>
                      </View>
                    )}
                  </View>
                );
              })}
            </Panneau>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
