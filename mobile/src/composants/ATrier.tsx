// « À trier » : les versets récités sans faute, mis de côté. On les réécoute, on coche ceux qu'on garde, le reste s'efface.
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import { trier, uriATrier, type EnAttente } from '../lib/aTrier';
import { priseDe } from '../lib/coranEnregistre';
import { JOURS_A_TRIER } from '../lib/entretien';
import { jouer } from '../lib/lecture';
import { Lecture } from './icones';
import { Action, Losange } from './Marge';

const SOURATES: { nom: string }[] = require('../donnees/sourates.json');
const quand = (t: number) => { const d = new Date(t), j = new Date(); const h = d.toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === j.toDateString() ? `aujourd’hui à ${h}` : `le ${d.toLocaleDateString('fr-CH', { day: 'numeric', month: 'long' })} à ${h}`; };

export function ATrier({ liste, riwaya }: { liste: EnAttente[]; riwaya: string }) {
  const [coches, setCoches] = useState<Set<string>>(new Set());
  const texte = { fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux } as const;
  if (!liste.length) return <Text style={texte}>Rien à trier. Quand tu récites un verset sans faute au niveau Tajwid ou Professeur, il arrive ici, sans t’interrompre.</Text>;
  const gardes = liste.filter((x) => coches.has(x.id));
  // une seule prise gardée par verset : cocher la deuxième décoche la première
  const cocher = (x: EnAttente) => setCoches((c) => {
    const n = new Set(c);
    if (n.has(x.id)) n.delete(x.id); else { for (const y of liste) if (y.s === x.s && y.v === x.v) n.delete(y.id); n.add(x.id); }
    return n;
  });
  // la dernière prise de chaque verset
  const toutCocher = () => { const m = new Map<string, string>(); for (const x of [...liste].sort((a, b) => a.quand - b.quand)) m.set(`${x.s}:${x.v}`, x.id); setCoches(new Set(m.values())); };
  const finir = () => { const g = coches; setCoches(new Set()); trier(riwaya, g); };
  const sourates = [...new Set(liste.map((x) => x.s))].sort((a, b) => a - b);
  return (
    <View style={{ gap: 14 }}>
      <Text style={texte}>Réécoute, coche ce que tu gardes. Le reste s’efface quand tu valides, ou tout seul au bout de {JOURS_A_TRIER} jours.</Text>
      {sourates.map((s) => (
        <View key={s}>
          <Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 17, color: C.encre, paddingBottom: 4 }}>{SOURATES[s - 1].nom}</Text>
          {liste.filter((x) => x.s === s).sort((a, b) => a.v - b.v || b.quand - a.quand).map((x) => {
            const ok = coches.has(x.id), ancien = priseDe(riwaya, x.s, x.v);
            return (
              <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.trait }}>
                <Pressable onPress={() => jouer(uriATrier(x.id))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Écouter le verset ${x.v}`}
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center' }}>
                  <Lecture taille={13} />
                </Pressable>
                <Pressable onPress={() => cocher(x)} accessibilityRole="checkbox" accessibilityState={{ checked: ok }} accessibilityLabel={`Garder le verset ${x.v}, ${quand(x.quand)}`}
                  style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>Verset {x.v}</Text>
                    <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{x.duree.toFixed(1).replace('.', ',')} s, {quand(x.quand)}{ancien ? ' · remplacera celui que tu as déjà' : ''}</Text>
                  </View>
                  <View style={{ width: 34, alignItems: 'center' }}><Losange plein={ok} taille={16} /></View>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
      <Pressable onPress={gardes.length ? () => setCoches(new Set()) : toutCocher} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start' }}>
        <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{gardes.length ? 'Tout décocher' : 'Tout cocher'}</Text>
      </Pressable>
      {gardes.length
        ? <Action titre={gardes.length === liste.length ? `Garder ${gardes.length > 1 ? `les ${gardes.length} versets` : 'le verset'}` : `Garder ${gardes.length > 1 ? `les ${gardes.length} cochés` : 'le verset coché'}, effacer le reste`} onPress={finir} />
        : <Action contour titre="Tout effacer" onPress={() => Alert.alert('Tout effacer ?', 'Ces enregistrements seront supprimés du téléphone.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Effacer', style: 'destructive', onPress: finir }])} />}
    </View>
  );
}
