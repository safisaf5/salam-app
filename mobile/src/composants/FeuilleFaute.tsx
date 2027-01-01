// Une faute ouverte. De haut en bas, dans l'ordre où on s'en sert :
//  1. le mot en grand, ce qui a été entendu et ce qui était attendu ;
//  2. écouter : « le mot » seul ou « avec les mots autour » (3 avant, 3 après), toi puis l'imam, au même endroit ;
//  3. finir : « Corrigé » (le mot repasse en bleu) ou « Ce n'était pas une faute » (part dans les retours).
import { useRef, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { C, P, POLICE_CORAN, policeDe } from '../theme';
import { ecrire } from '../lib/polices';
import { LecteurFlottant } from './Lecteur';
import { POLICE_LIVRE, versQPC } from './Livre';

/** n > 0 : les n premiers mots ; n < 0 : les -n derniers */
const garde = (t: string, n: number) => { const m = t.split(' '); return (n > 0 ? m.slice(0, n) : m.slice(n)).join(' '); };
import { choisirRecitant, useRecitant, useRiwaya } from '../lib/preferences';
import type { Faute } from '../lib/recitation';
import { MAKHRAJ } from '../donnees/makhraj';
import { passage } from '../donnees/minutage';
import { motParMot, recitantDe, recitantsDe, versetAudio, type Recitant } from '../donnees/recitants';
import { abandonner, annoncer, encoreVoulue, arreterLecture, jouer } from '../lib/lecture';
import { Lecture } from './icones';
import { Action, Choix, Feuille, Losange } from './Marge';

/** « ح prononcé au lieu de خ » → { entendu: 'ح', attendu: 'خ' } */
function lettres(remarques: string[]): { entendu: string; attendu: string } | null {
  for (const r of remarques) {
    const m = r.match(/«\s*(\S+)\s*»\s+prononcé à la place de\s+«\s*(\S+)\s*»/) ?? r.match(/(\S+)\s+prononcé au lieu de\s+(\S+)/);
    if (m) {
      const a = [...m[1]].find((c) => MAKHRAJ[c]), b = [...m[2]].find((c) => MAKHRAJ[c]);
      if (a && b) return { entendu: a, attendu: b };
    }
  }
  return null;
}

type Portee = 'mot' | 'contexte';

export function FeuilleFaute({ fautes, index, sourate, onFermer, onChanger, onCorrige, onPasFaute, motsAutour, nbMots }: {
  fautes: Faute[]; index: number | null; sourate: number; onFermer: () => void; onChanger: (i: number) => void;
  onCorrige: (f: Faute) => void; onPasFaute: (f: Faute) => void;
  motsAutour: (f: Faute) => { avant: string; apres: string };
  nbMots: (f: Faute) => number;                                // du verset de la faute
}) {
  const riwaya = useRiwaya();
  const [lent, setLent] = useState(false);
  const [portee, setPortee] = useState<Portee>('mot');
  const [joue, setJoue] = useState<'toi' | 'imam' | null>(null);
  const [souci, setSouci] = useState('');
  const ecoute = useRef(0);   // la dernière écoute demandée : une plus ancienne qui finit n'éteint pas son bouton
  const recitant = recitantDe(useRecitant(), riwaya);
  useEffect(() => () => arreterLecture(), []);
  const faute = index == null ? null : fautes[index];
  useEffect(() => { setSouci(''); }, [index, faute?.place]);   // « Corrigé » garde le même index pour la faute suivante
  // la faute n'existe plus (liste vide, autre sourate) : on referme, sinon la feuille s'ouvrirait seule à la prochaine faute
  useEffect(() => { if (index != null && !faute) onFermer(); }, [index, faute]);
  if (!faute) return null;
  const grave = !faute.ok;
  const paire = lettres(faute.remarques);
  const vitesse = lent ? 0.75 : 1;
  const autour = motsAutour(faute);
  const qpc = (t: string) => (riwaya === 'hafs' ? versQPC(t) : ecrire(riwaya, t));

  const marquer = (q: 'toi' | 'imam', p: Promise<unknown>) => {
    const moi = ++ecoute.current;
    setJoue(q); setSouci('');
    p.catch(() => { if (moi === ecoute.current) setSouci(q === 'imam' ? 'Pas de connexion : l’imam ne peut pas être chargé.' : 'Le son de ce passage n’est plus disponible.'); })
      .finally(() => setTimeout(() => { if (moi === ecoute.current) setJoue(null); }, 600));
  };
  const toi = () => {
    const zone = faute.zones.find(Boolean) ?? null;
    const [a, b] = portee === 'contexte' && faute.contexte ? [faute.contexte.debut, faute.contexte.fin]
      : faute.debut != null && faute.fin != null ? [Math.max(0, faute.debut - 0.12), faute.fin + 0.12]
      : zone ? [zone.debut, zone.fin] : [0, null];
    marquer('toi', jouer(faute.audio, a, b, vitesse));
  };
  const imam = (r: Recitant = recitant) => marquer('imam', (async () => {
    const k = faute.mot - 1, n = annoncer(r.nom);
    try {
      const v = await versetAudio(r, sourate, faute.verset, nbMots(faute), k);
      if (!encoreVoulue(n)) return;   // un autre imam a été touché entre-temps
      const x = portee === 'contexte' ? passage(v.mots, Math.max(0, k - 3), Math.min(v.mots.length - 1, k + 3)) : passage(v.mots, k, k);
      const info = { titre: r.nom, suivi: v.mots.length ? { s: sourate, v: faute.verset, mots: v.mots } : undefined };
      // pas d'instants pour les mots chez ce récitant : le verset entier
      await jouer(v.url, x?.debut ?? v.debut, x?.fin ?? v.fin, vitesse, info);
    } catch (e) { abandonner(n); throw e; }
  })());
  const suivante = () => (index! + 1 < fautes.length ? onChanger(index!) : onFermer());   // la liste raccourcit : la suivante prend cette place

  return (
    <Feuille sur={`Verset ${faute.verset}, ${index! + 1} sur ${fautes.length}`} titre={grave ? 'À reprendre' : 'Un conseil'} couleur={grave ? C.fauteTexte : C.conseilTexte} onFermer={onFermer} pied={
      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, gap: 2, borderTopWidth: 1, borderTopColor: C.trait }}>
        <LecteurFlottant enLigne />
        <Action titre="C’est corrigé" onPress={() => { onCorrige(faute); suivante(); }} />
        <View style={{ flexDirection: 'row' }}>
          <Pressable onPress={() => { onPasFaute(faute); suivante(); }} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>Ce n’était pas une faute</Text>
          </Pressable>
          {index! + 1 < fautes.length && (
            <Pressable onPress={() => onChanger(index! + 1)} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Voir la suivante</Text>
            </Pressable>
          )}
        </View>
      </View>
    }>
          {/* le mot, entouré de ses voisins en gris : on voit où il tombe dans la phrase */}
          {/* deux voisins de chaque côté, la ligne tient sur l'écran ; police du Complexe en Hafs, comme le texte */}
          <Text numberOfLines={2} style={{ fontFamily: riwaya === 'hafs' ? POLICE_LIVRE : policeDe(riwaya), fontSize: 24, lineHeight: 92, marginTop: -14, marginBottom: -12, textAlign: 'center', writingDirection: 'rtl', color: C.pale }}>
            {autour.avant ? `${qpc(garde(autour.avant, -2))} ` : ''}
            <Text style={{ fontSize: 46, color: grave ? C.faute : C.conseilTexte }}>{qpc(faute.texte)}</Text>
            {autour.apres ? ` ${qpc(garde(autour.apres, 2))}` : ''}
          </Text>

          {paire ? (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Lettre titre="Entendu" lettre={paire.entendu} couleur={C.fauteTexte} fond={C.fauteFond} />
              <Lettre titre="Attendu" lettre={paire.attendu} couleur={C.cobalt} fond={C.attenduFond} />
            </View>
          ) : null}
          {faute.remarques.filter((r) => !paire || !/prononcé (au lieu|à la place) de/.test(r)).map((r, i) => (
            <View key={`r${i}`} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ paddingTop: 7 }}><Losange plein taille={9} couleur={C.faute} /></View>
              <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 16, lineHeight: 23, color: C.texte }}>{r}</Text>
            </View>
          ))}
          {faute.conseils.map((r, i) => (
            <View key={`c${i}`} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ paddingTop: 7 }}><Losange plein taille={9} couleur={C.conseil} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.conseilTexte, marginBottom: 2 }}>Conseil</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 23, color: C.texte }}>{r}</Text>
              </View>
            </View>
          ))}

          {/* écouter */}
          <View style={{ gap: 12 }}>
            <Choix valeur={portee} onChoisir={setPortee} choix={[{ v: 'mot', t: 'Le mot seul' }, { v: 'contexte', t: 'Avec les mots autour' }]} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Bouton couleur={C.faute} actif={joue === 'toi'} onPress={toi} titre="Toi" sous="ta récitation" />
              <Bouton couleur={C.cobalt} actif={joue === 'imam'} onPress={() => imam()} titre={recitant.nom} sous="référence" />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Pressable onPress={() => setLent(!lent)} accessibilityRole="switch" accessibilityState={{ checked: lent }} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 17, borderRadius: 22, justifyContent: 'center', backgroundColor: lent ? C.cobalt : C.cobaltClair, opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontFamily: P.demi, fontSize: 15, color: lent ? (C.sombre ? C.fond : '#fff') : C.cobalt }}>Plus lent</Text>
              </Pressable>
              <Pressable onPress={() => { onFermer(); setTimeout(() => router.push('/recitants'), 320); }} accessibilityRole="link" style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 17, borderRadius: 22, justifyContent: 'center', backgroundColor: C.cobaltClair, opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Tous les récitateurs</Text>
              </Pressable>
            </View>
            {!motParMot(recitant) && <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux }}>Avec {recitant.nom}, on entend le verset entier : sa récitation n’est pas découpée mot par mot.</Text>}
            {!!souci && <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.fauteTexte }}>{souci}</Text>}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {recitantsDe(riwaya).map((r) => {
                const actif = r.id === recitant.id;
                return (
                  <Pressable key={r.id} onPress={() => { choisirRecitant(r.id); imam(r); }} accessibilityRole="button" accessibilityState={{ selected: actif }}
                    style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: actif ? C.cobalt : C.fondDoux, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                    <Text style={{ fontFamily: P.demi, fontSize: 15, color: actif ? (C.sombre ? C.fond : '#fff') : C.encre }}>{r.nom}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <Text style={{ fontFamily: P.normal, fontSize: 13.5, lineHeight: 19, color: C.doux }}>
            Le mot reste en rouge tant qu’il n’est pas marqué. Ton choix et ce son restent sur ton téléphone ; tu peux les envoyer depuis les Réglages pour améliorer la correction.
          </Text>
    </Feuille>
  );
}

function Lettre({ titre, lettre, couleur, fond }: { titre: string; lettre: string; couleur: string; fond: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: fond, borderRadius: 22, paddingHorizontal: 12, paddingVertical: 13, alignItems: 'center' }}>
      <Text style={{ fontFamily: P.demi, fontSize: 14.5, color: couleur }}>{titre}</Text>
      <Text allowFontScaling={false} style={{ fontFamily: POLICE_CORAN, fontSize: 40, lineHeight: 98, marginTop: -30, color: couleur }}>{lettre}</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 19, marginTop: -4, color: C.encre, textAlign: 'center' }}>{MAKHRAJ[lettre]}</Text>
    </View>
  );
}

function Bouton({ titre, sous, onPress, couleur, actif }: { titre: string; sous: string; onPress: () => void; couleur: string; actif: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={titre === 'Toi' ? 'Écouter ta récitation' : `Écouter ${titre}`}
      style={({ pressed }) => ({ flex: 1, minHeight: 64, borderRadius: 32, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: couleur, opacity: pressed || actif ? 0.8 : 1 })}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
        <Lecture taille={14} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: P.demi, fontSize: 16, color: C.sombre ? C.fond : '#fff' }}>{titre}</Text>
        <Text numberOfLines={1} style={{ fontFamily: P.normal, fontSize: 13.5, color: C.sombre ? C.fond : 'rgba(255,255,255,0.9)' }}>{sous}</Text>
      </View>
    </Pressable>
  );
}
