import { router } from 'expo-router';
// Récap de fin de prière : combien de rak‘a, ce qui a été récité, les paroles reconnues et les fautes.
// Une faute se réécoute d'un geste ; « Voir » ouvre la sourate, où elle reste en rouge jusqu'à ce qu'on la reprenne.
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P, policeDe } from '../theme';
import { ecrire } from '../lib/polices';
import { LecteurFlottant } from './Lecteur';
import { POLICE_LIVRE, versQPC } from './Livre';
import type { BilanPriere, FautePriere } from '../lib/recitation';
import { jouer } from '../lib/lecture';
import { Fermer, Lecture } from './icones';
import { SENS } from './Marge';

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
  const insets = useSafeAreaInsets();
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
    <Modal visible animationType="slide" presentationStyle="pageSheet" supportedOrientations={SENS} onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.fond, paddingLeft: insets.left, paddingRight: insets.right }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8 }}>
          <Text style={{ flex: 1, fontFamily: P.gras, fontSize: 26, color: C.encre }}>
            {titre(bilan)}
          </Text>
          <Pressable onPress={onFermer} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fermer"><Fermer couleur={C.encre} /></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48, gap: 22 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Chiffre n={bilan.rakaat} legende="rak‘a" couleur={C.cobalt} />
            <Chiffre n={graves.length} legende={graves.length > 1 ? 'fautes' : 'faute'} couleur={graves.length ? C.faute : C.cobalt} />
            <Chiffre n={conseils.length} legende={conseils.length > 1 ? 'conseils' : 'conseil'} couleur={C.conseilTexte} />
          </View>
          <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux, marginTop: -10 }}>Durée : {duree(bilan.fin - bilan.debut)}</Text>

          <Section titre="Récité">
            {rakaat.map((k) => {
              const ps = bilan.passages.filter((p) => p.rakaa === k);
              if (!ps.length) return null;
              return (
                <View key={k} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.trait }}>
                  <Text style={{ width: 64, fontFamily: P.demi, fontSize: 15, color: C.doux }}>Rak‘a {k}</Text>
                  <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 15, color: C.encre, lineHeight: 22 }}>
                    {ps.map((p) => `${nom(p.s)} ${p.v1 === p.v2 ? p.v1 : `${p.v1}–${p.v2}`}`).join(', ')}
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
                  <Text style={{ fontFamily: hafs ? POLICE_LIVRE : policeDe('warsh'), fontSize: 26, lineHeight: 52, color: f.ok ? C.conseilTexte : C.faute }}>{hafs ? versQPC(f.texte) : ecrire('warsh', f.texte)}</Text>
                </View>
              ))}
              <Pressable onPress={() => onVoir(bilan.fautes[0].s)} accessibilityRole="button"
                style={({ pressed }) => ({ marginTop: 14, height: 50, borderRadius: 14, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
                <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.sombre ? C.fond : '#fff' }}>Reprendre dans le texte</Text>
              </Pressable>
            </Section>
          ) : (
            <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.cobalt }}>Aucune faute entendue dans le Coran récité.</Text>
          )}

          <Pressable onPress={() => { onFermer(); setTimeout(() => router.push('/historique'), 350); }} accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 6, height: 46, borderRadius: 14, borderWidth: 1.5, borderColor: C.cobalt, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Réécouter la prière dans l’historique</Text>
          </Pressable>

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
        </ScrollView>
      </View>
      <LecteurFlottant bas={34} />
    </Modal>
  );
}

function Chiffre({ n, legende, couleur }: { n: number; legende: string; couleur: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.fondDoux, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 14 }}>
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
