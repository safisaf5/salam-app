import { router } from 'expo-router';
// Récap de fin de prière : combien de rak‘a, ce qui a été récité, les paroles reconnues et les fautes.
// Une faute se réécoute d'un geste ; « Voir » ouvre la sourate, où elle reste en rouge jusqu'à ce qu'on la reprenne.
import { TexteVerset } from './TexteVerset';
import { Action, Feuille } from './Marge';
import { Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import { LecteurFlottant } from './Lecteur';
import type { BilanPriere, FautePriere } from '../lib/recitation';
import { jouer } from '../lib/lecture';
import { Lecture } from './icones';

const SOURATES: { n: number; nom: string }[] = require('../donnees/sourates.json');
const nom = (s: number) => SOURATES[s - 1]?.nom ?? `Sourate ${s}`;

function duree(ms: number) {
  const m = Math.round(ms / 60000);
  return m < 1 ? 'moins d’une minute' : `${m} min`;
}

/** mois du calendrier hégirien (9 = Ramadan), si le téléphone sait le calculer */
function moisHegirien(t: number): number | null {
  try { return Number(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }).format(new Date(t))) || null; }
  catch { return null; }
}

/** quelle prière : le nombre de rak‘a, les salams et l'heure suffisent dans la plupart des cas.
 *  Plus de 4 rak‘a, ou un salam toutes les 2 rak‘a, la nuit : tarawih en Ramadan, qiyam sinon. */
export function quellePriere(b: Pick<BilanPriere, 'rakaat' | 'debut' | 'salams'>): string | null {
  const d = new Date(b.debut), h = d.getHours() + d.getMinutes() / 60;
  const nuit = h >= 19 || h < 4.5;
  if (nuit && (b.rakaat > 4 || (b.salams?.length ?? 0) >= 2)) return moisHegirien(b.debut) === 9 ? 'Tarawih' : 'Qiyam al-layl';
  if (b.rakaat === 3) return 'Maghrib';
  if (b.rakaat === 4) return h >= 11 && h < 15 ? 'Dhuhr' : h >= 15 && h < 18.5 ? 'Asr' : h >= 18.5 || h < 3 ? 'Isha' : null;
  if (b.rakaat === 2) return h >= 3.5 && h < 8 ? 'Fajr' : null;
  return null;
}

function titre(b: BilanPriere) {
  const q = quellePriere(b);
  if (q === 'Tarawih') return `Tarawih · ${b.rakaat} rak‘a`;
  if (q === 'Qiyam al-layl') return `Qiyam · ${b.rakaat} rak‘a`;
  return q ? `Prière de ${q}` : `Prière de ${b.rakaat} rak‘a`;
}

export function RecapPriere({ bilan, onFermer, onVoir }: { bilan: BilanPriere; onFermer: () => void; onVoir: (s: number) => void }) {
  const hafs = (bilan.riwaya ?? 'hafs') === 'hafs';   // Warsh : sa police, sans la conversion vers la police du Complexe (Hafs)
  const graves = bilan.fautes.filter((f) => !f.ok);
  const conseils = bilan.fautes.filter((f) => f.ok);
  const rakaat = Array.from({ length: bilan.rakaat }, (_, i) => i + 1);
  const formules = Object.entries(bilan.formules).sort((a, b) => b[1] - a[1]);
  const ecouter = (f: FautePriere) => {
    const [a, b] = f.contexte ? [f.contexte.debut, f.contexte.fin]
      : f.debut != null && f.fin != null ? [Math.max(0, f.debut - 0.3), f.fin + 0.3] : [0, null];
    jouer(f.audio, a, b);
  };

  return (
    <Feuille plein titre={titre(bilan)} sur={`Durée : ${duree(bilan.fin - bilan.debut)}`} onFermer={onFermer} gap={22} pied={<View style={{ paddingHorizontal: 12, paddingBottom: 8 }}><LecteurFlottant enLigne /></View>}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Chiffre n={bilan.rakaat} legende="rak‘a" couleur={C.cobalt} />
            <Chiffre n={graves.length} legende={graves.length > 1 ? 'fautes' : 'faute'} couleur={graves.length ? C.faute : C.cobalt} />
            <Chiffre n={conseils.length} legende={conseils.length > 1 ? 'conseils' : 'conseil'} couleur={C.conseilTexte} />
          </View>

          <Section titre="Récité">
            {rakaat.map((k) => {
              const ps = bilan.passages.filter((p) => p.rakaa === k);
              if (!ps.length) return null;
              return (
                <View key={k} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.trait }}>
                  <Text style={{ width: 64, fontFamily: P.demi, fontSize: 15, color: C.doux }}>Rak‘a {k}</Text>
                  <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 15, color: C.encre, lineHeight: 22 }}>
                    {ps.map((p) => `${nom(p.s)} ${p.v1 === p.v2 ? p.v1 : `${p.v1}-${p.v2}`}`).join(', ')}
                  </Text>
                </View>
              );
            })}
          </Section>

          {bilan.fautes.length ? (
            <Section titre="À reprendre">
              {bilan.fautes.map((f, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.trait }}>
                  <Pressable onPress={() => ecouter(f)} accessibilityRole="button" accessibilityLabel={`Réécouter ${nom(f.s)} ${f.verset}`}
                    style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: f.ok ? C.conseilFond : C.fauteFond, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                    <Lecture couleur={f.ok ? C.conseilTexte : C.faute} />
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux }}>Rak‘a {f.rakaa} · {nom(f.s)} {f.verset}</Text>
                    <Text numberOfLines={2} style={{ fontFamily: P.normal, fontSize: 14, color: C.encre, lineHeight: 20 }}>
                      {[...f.remarques, ...f.conseils].join(' · ') || 'mot à revoir'}
                    </Text>
                  </View>
                  <TexteVerset mots={[f.texte]} riwaya={hafs ? 'hafs' : 'warsh'} taille={26} style={{ color: f.ok ? C.conseilTexte : C.faute }} />
                </View>
              ))}
              <View style={{ height: 14 }} />
              <Action titre="Reprendre dans le texte" onPress={() => onVoir(bilan.fautes[0].s)} />
            </Section>
          ) : (
            <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.cobalt }}>Aucune faute entendue dans le Coran récité.</Text>
          )}

          <Action contour titre="Réécouter la prière" onPress={() => { onFermer(); setTimeout(() => router.push('/historique'), 350); }} />

          {formules.length ? (
            <Section titre="Paroles reconnues">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {formules.map(([n, k]) => (
                  <View key={n} style={{ paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: C.fondDoux, justifyContent: 'center' }}>
                    <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.encre }}>{n}{k > 1 ? ` ×${k}` : ''}</Text>
                  </View>
                ))}
              </View>
            </Section>
          ) : null}
    </Feuille>
  );
}

function Chiffre({ n, legende, couleur }: { n: number; legende: string; couleur: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.fondDoux, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 16 }}>
      <Text style={{ fontFamily: P.gras, fontSize: 30, color: couleur }}>{n}</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{legende}</Text>
    </View>
  );
}

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <View>
      <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux, marginBottom: 6 }}>{titre}</Text>
      {children}
    </View>
  );
}
