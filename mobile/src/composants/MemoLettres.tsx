// « Premières lettres » : la sourate réduite à la première lettre de chaque verset (ou à ses deux premiers mots). On récite en ne
// suivant que ça ; toucher une case montre le verset. Le verset qui revient sans cesse est un losange doré, et la ligne
// s'arrête après lui : on voit d'un coup ce qu'il y a entre deux refrains.
import { Panneau } from './Verre';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { C, P } from '../theme';
import type { Coran } from '../moteur/coran';
import type { Plan, Repere } from '../moteur/memoriser';
import type { Riwaya } from '../lib/preferences';
import { policePrete } from '../lib/polices';
import { POLICE_LIVRE } from './Livre';
import { Action, Choix, Losange, OR, orTexte } from './Marge';
import { TexteVerset } from './TexteVerset';

const PAS = 60, ENTIERE = 100;   // au-delà de 100 versets, la sourate se montre par parties de 60

export function MemoLettres({ coran, plan, riwaya, ouvrir, reciter }: { coran: Coran; plan: Plan; riwaya: Riwaya; ouvrir: (s: number, v: number) => void; reciter: () => void }) {
  const [aide, setAide] = useState<'lettre' | 'mots'>('lettre');
  const [vu, setVu] = useState<number | null>(null);
  const [part, setPart] = useState(0);
  const { s, n } = plan;
  const parts = n <= ENTIERE ? 1 : Math.ceil(n / PAS);
  const refrain = useMemo(() => new Set(plan.refrains.filter((g) => g.versets.length >= 3).flatMap((g) => g.versets)), [plan]);
  // une ligne par passage entre deux refrains ; sans refrain, une seule suite de cases
  const lignes = useMemo(() => {
    const l: Repere[][] = [[]];
    for (const r of parts === 1 ? plan.reperes : plan.reperes.slice(part * PAS, (part + 1) * PAS)) {
      l[l.length - 1].push(r);
      if (refrain.has(r.v)) l.push([]);
    }
    return l.filter((x) => x.length);
  }, [plan, part, parts, refrain]);
  const motsDe = (v: number) => coran.verset(s, v).t;
  const petit = { fontFamily: P.normal, fontSize: 14, lineHeight: 19, color: C.doux } as const;
  return (
    <View style={{ gap: 14, paddingTop: 14 }}>
      <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}>
        {aide === 'lettre' ? 'Une case par verset, de droite à gauche. Récite en ne suivant que les lettres. Si tu bloques, touche la case : le verset s’affiche.' : 'Une ligne par verset. Récite en ne suivant que les premiers mots. Si tu bloques, touche la ligne : le verset s’affiche en entier.'}
      </Text>
      <Choix valeur={aide} onChoisir={(v) => { setAide(v); setVu(null); }} choix={[{ v: 'lettre', t: 'Lettres' }, { v: 'mots', t: 'Premiers mots' }]} />
      {refrain.size > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Losange plein taille={10} couleur={OR} />
          <Text style={{ ...petit, flex: 1 }}>Le losange est un verset qui revient.{aide === 'lettre' ? ' Chaque ligne va d’un refrain au suivant.' : ''}</Text>
        </View>
      )}
      {parts > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Choix valeur={part} onChoisir={(v) => { setPart(v); setVu(null); }} choix={Array.from({ length: parts }, (_, i) => ({ v: i, t: `${i * PAS + 1} à ${Math.min(n, (i + 1) * PAS)}`, label: `Versets ${i * PAS + 1} à ${Math.min(n, (i + 1) * PAS)}` }))} />
        </ScrollView>
      )}

      {aide === 'lettre' ? (
        <View style={{ gap: 6 }}>
          {lignes.map((l) => (
            <View key={l[0].v} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>
                {l.map((r) => {
                  const or = refrain.has(r.v), actif = vu === r.v;
                  return (
                    <Pressable key={r.v} onPress={() => setVu(actif ? null : r.v)} accessibilityRole="button" accessibilityState={{ expanded: actif }}
                      accessibilityLabel={or ? `Verset ${r.v}, refrain` : `Verset ${r.v}, commence par ${r.lettre}`}
                      style={{ width: 46, height: 62, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.2, borderColor: actif ? C.cobalt : or ? 'transparent' : C.trait, backgroundColor: actif ? C.cobaltClair : 'transparent' }}>
                      {/* la lettre a une hauteur à elle, plus grande que sa place : Android coupait sinon le bas de ق, و, ل */}
                      <View style={{ width: 44, height: 38, alignItems: 'center', justifyContent: 'center' }}>
                        {or ? <Losange plein taille={11} couleur={OR} />
                          : <Text allowFontScaling={false} style={{ position: 'absolute', left: 0, right: 0, top: -22, height: 76, textAlign: 'center', includeFontPadding: false, fontFamily: policePrete(POLICE_LIVRE), fontSize: 29, lineHeight: 72, color: C.encre }}>{r.lettre}</Text>}
                      </View>
                      <Text allowFontScaling={false} style={{ fontFamily: P.demi, fontSize: 13, color: or ? orTexte() : C.doux }}>{r.v}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {l.some((r) => r.v === vu) && (
                <View accessibilityLiveRegion="polite" style={{ backgroundColor: C.panneau, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 8, gap: 4 }}>
                  <TexteVerset mots={motsDe(vu!)} riwaya={riwaya} taille={24} />
                  <Pressable onPress={() => ouvrir(s, vu!)} accessibilityRole="button" hitSlop={8} style={{ paddingVertical: 4 }}>
                    <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>Ouvrir le verset {vu} dans le texte</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </View>
      ) : (
        <Panneau filets>
          {lignes.flat().map((r) => {
            const t = motsDe(r.v), actif = vu === r.v, or = refrain.has(r.v);
            return (
              <Pressable key={r.v} onPress={() => setVu(actif ? null : r.v)} accessibilityRole="button" accessibilityState={{ expanded: actif }} accessibilityLabel={`Verset ${r.v}`}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: or && !actif ? 5 : 4, borderBottomWidth: 1, borderBottomColor: C.trait, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ fontFamily: P.demi, fontSize: 14, color: or ? orTexte() : C.doux, width: 34 }}>{r.v}</Text>
                {or && !actif ? <View style={{ flex: 1, alignItems: 'flex-end', paddingRight: 6 }}><Losange plein taille={9} couleur={OR} /></View>
                  : <TexteVerset mots={t} a={actif ? t.length : Math.min(2, t.length)} riwaya={riwaya} taille={23} style={{ flex: 1 }} />}
              </Pressable>
            );
          })}
        </Panneau>
      )}
      <Action titre="Réciter avec les premiers mots" onPress={reciter} />
      <Text style={petit}>L’app cache le texte, ne laisse que le premier mot de chaque verset, et t’écoute.</Text>
    </View>
  );
}
