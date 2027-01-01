// Feuille du bas : tafsir d'Ibn Kathir pour un verset. Passage commenté, traduction de ses versets, commentaire.
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { C, P } from '../theme';
import { Choix, Feuille, OR_PALE, orTexte } from './Marge';
import { choisirVersionTafsir, passage, useReglageTafsir, VERSIONS_TAFSIR, type Passage } from '../lib/tafsir';

const SOURATES: { n: number; nom: string }[] = require('../donnees/sourates.json');

const plage = (d: number, f: number) => (d === f ? `du verset ${d}` : `des versets ${d} à ${f}`);

/** *…* en italique */
const riche = (t: string) => t.split('*').map((x, i) => (i % 2 ? <Text key={i} style={{ fontStyle: 'italic' }}>{x}</Text> : x));

function Paragraphe({ t }: { t: string }) {
  if (t.startsWith('# ')) return <Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 17, lineHeight: 24, color: C.encre, marginTop: 6 }}>{riche(t.slice(2))}</Text>;
  return <Text style={{ fontFamily: P.normal, fontSize: 17, lineHeight: 27, color: C.encre }}>{riche(t)}</Text>;
}

export function FeuilleTafsir({ s, v, riwaya, onFermer }: { s: number; v: number; riwaya: 'hafs' | 'warsh'; onFermer: () => void }) {
  const { version } = useReglageTafsir();
  const { height } = useWindowDimensions();
  const [p, setP] = useState<Passage | null>(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let vivant = true;
    setP(null); setErreur('');
    passage(s, v, riwaya, version)
      .then((x) => { if (vivant) setP(x); })
      .catch((e: Error) => { if (vivant) setErreur(e.message === 'absent' ? 'Ce tafsir n’est pas sur le serveur.' : version === 'neuf' ? 'Le tafsir n’a pas pu s’ouvrir. Ferme cette feuille et réessaie.' : 'Tafsir introuvable. Vérifie le serveur dans les réglages.'); });
    return () => { vivant = false; };
  }, [s, v, riwaya, version]);

  const nom = SOURATES[s - 1]?.nom ?? `Sourate ${s}`;
  const hafsDiffere = riwaya === 'warsh' && p && (p.hafs.length > 1 || p.hafs[0] !== v);

  return (
    <Feuille plein hauteur={height * 0.86} defile={false} sur="Tafsir d’Ibn Kathir" titre={`${nom} ${s}:${v}`} onFermer={onFermer} enfants={
      <View style={{ gap: 10 }}>
        {hafsDiffere && <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{`Warsh ${s}:${v} = Hafs ${p!.hafs.map((h) => `${s}:${h}`).join(' et ')}`}</Text>}
        {VERSIONS_TAFSIR.length > 1 && <Choix style={{ marginTop: 8 }} valeur={p?.version ?? version} onChoisir={choisirVersionTafsir} choix={VERSIONS_TAFSIR.map((x) => ({ v: x.id, t: x.nom }))} />}
        {p && p.version !== version && <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>La version modernisée n’est pas encore prête pour cette sourate : voici le texte du livre.</Text>}
      </View>
    }>
          {!p && !erreur && <ActivityIndicator color={C.cobalt} style={{ marginTop: 40 }} />}
          {!!erreur && <Text style={{ fontFamily: P.normal, fontSize: 15, color: C.faute, padding: 22 }}>{erreur}</Text>}
          {p && (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 8, paddingBottom: 32, gap: 14 }}>
              {p.groupes.length === 0 && <Text style={{ fontFamily: P.normal, fontSize: 15, color: C.doux }}>Pas de commentaire pour ce verset.</Text>}
              {p.intro.length > 0 && (
                <View style={{ gap: 14 }}>
                  <Text style={{ fontFamily: P.gras, fontSize: 14, color: orTexte() }}>{`Introduction : ${p.titre}`}</Text>
                  {p.intro.map((t, i) => <Paragraphe key={i} t={t} />)}
                </View>
              )}
              {p.groupes.map((g) => (
                <View key={`${g.debut}-${g.fin}`} style={{ gap: 14 }}>
                  <Text style={{ fontFamily: P.gras, fontSize: 14, color: orTexte() }}>
                    {`Commentaire ${plage(g.debut, g.fin)}`}
                  </Text>
                  {!!g.traduction && (
                    <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.sombre ? C.trait : OR_PALE, paddingVertical: 12 }}>
                      <Text style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 24, color: C.encre, fontStyle: 'italic' }}>{g.traduction}</Text>
                    </View>
                  )}
                  {!!g.versets && (
                    <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.sombre ? C.trait : OR_PALE, paddingVertical: 12, gap: 8 }}>
                      {g.versets.map((t, i) => {
                        const n = g.debut + i, ici = p.hafs.includes(n);   // le verset touché ressort parmi ceux du passage
                        return (
                          <View key={n} style={{ flexDirection: 'row', gap: 10 }}>
                            <Text style={{ fontFamily: P.gras, fontSize: 14, lineHeight: 24, minWidth: 24, color: ici ? orTexte() : C.doux }}>{n}</Text>
                            <Text style={{ flex: 1, fontFamily: ici ? P.demi : P.normal, fontSize: 16, lineHeight: 24, color: C.encre }}>{riche(t)}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                  {g.commentaire.map((t, i) => <Paragraphe key={i} t={t} />)}
                </View>
              ))}
              <Text style={{ fontFamily: P.normal, fontSize: 13.5, lineHeight: 19, color: C.doux, marginTop: 8 }}>
                {p.version === 'neuf'
                  ? 'Traduction nouvelle, faite depuis l’arabe et abrégée : les chaînes de transmission, les récits répétés et la grammaire pure n’y sont pas.'
                  : 'Version du texte ajoutée en local.'}
              </Text>
            </ScrollView>
          )}
    </Feuille>
  );
}
