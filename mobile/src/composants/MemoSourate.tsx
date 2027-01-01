// « La sourate » : ce qui aide à la retenir. D'abord la façon d'apprendre qui lui va, puis les repères écrits à la main, ses scènes si
// elle raconte, et ce que l'app trouve dans le texte :
// refrains, débuts et fins qui reviennent, rime, versets à ne pas confondre avec le mot qui change.
import { Panneau } from './Verre';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import type { Coran } from '../moteur/coran';
import { conseils, differences, extraits, trouver, type Groupe, type Plan } from '../moteur/memoriser';
import { ASTUCES, CONSEILS } from '../donnees/memoriser';
import { recitsDe } from '../donnees/histoires';
import { passageWarsh, versetWarsh } from '../donnees/warsh';
import type { Riwaya } from '../lib/preferences';
import { Losange, OR, orTexte, Partie } from './Marge';
import { TexteVerset } from './TexteVerset';

const SOURATES: { n: number; nom: string }[] = require('../donnees/sourates.json');
const PAIRES: [number, number, number, number][] = require('../donnees/semblables.json');
// ce que l'oreille entend sur la dernière lettre
const SON: Record<string, string> = { نم: 'n » ou « m', ا: 'a', ه: 'h', ن: 'n', م: 'm', ر: 'r', د: 'd', ب: 'b', ل: 'l', ق: 'q', ت: 't', س: 's', ك: 'k', ي: 'i', ط: 't', ظ: 'z', ز: 'z', ف: 'f', ع: '‘', ء: '’', ج: 'j', ص: 's', ض: 'd', ث: 'th', ح: 'h', ش: 'ch', خ: 'kh', غ: 'gh', ذ: 'dh', و: 'ou' };
const texte = () => ({ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }) as const;
const petit = () => ({ fontFamily: P.normal, fontSize: 14, lineHeight: 19, color: C.doux }) as const;

/** des numéros de versets à toucher */
function Numeros({ v, ouvrir }: { v: number[]; ouvrir: (v: number) => void }) {
  const [tout, setTout] = useState(false);
  const l = tout ? v : v.slice(0, 14);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {l.map((x) => (
        <Pressable key={x} onPress={() => ouvrir(x)} accessibilityRole="button" accessibilityLabel={`Ouvrir le verset ${x}`} hitSlop={4}
          style={({ pressed }) => ({ minWidth: 40, height: 36, paddingHorizontal: 9, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.cobaltClair : C.fondDoux })}>
          <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>{x}</Text>
        </Pressable>
      ))}
      {l.length < v.length && (
        <Pressable onPress={() => setTout(true)} accessibilityRole="button" hitSlop={4} style={{ height: 36, justifyContent: 'center', paddingHorizontal: 6 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>+ {v.length - l.length}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** une liste qui n'en montre d'abord que quelques-uns */
function Suite<T>({ liste, n, faire }: { liste: T[]; n: number; faire: (x: T, i: number) => ReactNode }) {
  const [combien, setCombien] = useState(n);
  return (
    <>
      {liste.slice(0, combien).map(faire)}
      {combien < liste.length && (
        <Pressable onPress={() => setCombien(combien + 12)} accessibilityRole="button" style={{ paddingVertical: 12 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Voir la suite ({liste.length - combien})</Text>
        </Pressable>
      )}
    </>
  );
}

const Bloc = ({ children }: { children: ReactNode }) => <View style={{ gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.trait }}>{children}</View>;

export function MemoSourate({ coran, plan, riwaya, ouvrir, essayer }: { coran: Coran; plan: Plan; riwaya: Riwaya; ouvrir: (s: number, v: number) => void; essayer: (ou: 'lettres' | 'exercices') => void }) {
  const { s } = plan, warsh = riwaya === 'warsh';
  const num = (v: number) => (warsh ? versetWarsh(s, v) : v);
  const ici = (v: number) => ouvrir(s, v);
  const reperes = ASTUCES[s] ?? [];
  // les plus proches d'abord : ce sont elles qu'on confond. Deux versets Hafs réunis en Warsh ne se comparent pas à eux-mêmes
  const paires = useMemo(() => {
    const vues = new Set<string>();
    return PAIRES.filter((p) => p[0] === s || p[2] === s).map(([a, b, c, d]) => {
      const x = { s: a, v: warsh ? versetWarsh(a, b) : b }, y = { s: c, v: warsh ? versetWarsh(c, d) : d };
      return x.s === s ? [x, y] : [y, x];
    }).filter(([x, y]) => { const k = `${x.s}:${x.v}-${y.s}:${y.v}`; if (vues.has(k) || (x.s === y.s && x.v === y.v)) return false; vues.add(k); return true; });
  }, [s, warsh]);
  const scenes = useMemo(() => recitsDe(s), [s]);
  const pour = conseils(plan, Array.from({ length: plan.n }, (_, i) => coran.verset(s, i + 1).t.length), scenes.length, paires.length);
  const mots = (g: Groupe, fin: boolean) => (
    <Bloc key={`${fin}${g.versets[0]}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontFamily: P.gras, fontSize: 15, color: orTexte() }}>{g.versets.length} fois</Text>
        <TexteVerset mots={g.mots.split(' ')} riwaya={riwaya} taille={23} style={{ flex: 1 }} />
      </View>
      <Numeros v={g.versets} ouvrir={ici} />
    </Bloc>
  );
  const { rime } = plan;
  const hors = rime.blocs.filter((b) => b.lettre !== rime.lettre);
  const nbHors = hors.reduce((n, b) => n + b.a - b.de + 1, 0);
  const dire = (b: { de: number; a: number }) => (b.de === b.a ? `${b.de}` : `${b.de} à ${b.a}`);
  return (
    <View>
      <Partie titre="Pour cette sourate" />
      <Panneau filets>
      {pour.map((k) => (
        <Bloc key={k}>
          <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>{CONSEILS[k].titre}</Text>
          <Text style={texte()}>{CONSEILS[k].texte}</Text>
          {CONSEILS[k].action && (
            <Pressable onPress={() => essayer(CONSEILS[k].action!.ou)} accessibilityRole="button" hitSlop={6} style={({ pressed }) => ({ alignSelf: 'flex-start', opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{CONSEILS[k].action!.titre} ›</Text>
            </Pressable>
          )}
        </Bloc>
      ))}
      </Panneau>

      {scenes.length > 1 && (
        <>
          <Partie titre="Les scènes, dans l’ordre" />
          <Panneau filets>
          <Suite liste={scenes} n={8} faire={({ r, v, a }) => {
            const x = warsh ? passageWarsh(s, v, a) : { de: v, a };
            return (
              <Pressable key={`${r.id}${v}`} onPress={() => router.push({ pathname: '/histoires', params: { recit: r.id } })} accessibilityRole="link"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.trait, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte(), width: 62 }}>{x.de}{x.a > x.de ? ` à ${x.a}` : ''}</Text>
                <Text style={{ ...texte(), flex: 1 }}>{r.titre}</Text>
              </Pressable>
            );
          }} />
          </Panneau>
        </>
      )}

      {reperes.length > 0 && (
        <>
          <Partie titre="À retenir" />
          <Panneau filets>
          {reperes.map((a, i) => {
            const v = a.v?.map(num), t = v && coran.verset(s, v[0]).t, ou = t && a.cle ? trouver(t, a.cle) : null;
            return (
              <Bloc key={i}>
                <Text style={texte()}>{a.t.replace(/\{(\d+)\}/g, (_, x) => String(num(+x)))}</Text>
                {ou && t && <TexteVerset mots={t.slice(ou[0], ou[1])} riwaya={riwaya} taille={23} />}
                {v && <Numeros v={[...new Set(v)]} ouvrir={ici} />}
              </Bloc>
            );
          })}
          </Panneau>
        </>
      )}

      {plan.refrains.length > 0 && (
        <>
          <Partie titre={plan.refrains[0].versets.length > 2 ? 'Le refrain' : 'Versets répétés'} />
          <Panneau filets>
          <Text style={{ ...petit(), paddingTop: 14 }}>Le même verset, plusieurs fois. Retiens surtout ce qui vient après chacun.</Text>
          <Suite liste={plan.refrains} n={6} faire={(g) => mots(g, false)} />
          </Panneau>
        </>
      )}

      {plan.debuts.length > 0 && (
        <>
          <Partie titre="Ils commencent pareil" />
          <Panneau filets>
          <Suite liste={plan.debuts} n={5} faire={(g) => mots(g, false)} />
          </Panneau>
        </>
      )}

      {plan.fins.length > 0 && (
        <>
          <Partie titre="Ils finissent pareil" />
          <Panneau filets>
          <Suite liste={plan.fins} n={5} faire={(g) => mots(g, true)} />
          </Panneau>
        </>
      )}

      {plan.n > 3 && (
        <>
          <Partie titre="La rime" />
          <Panneau filets>
          <Bloc>
            {nbHors === 0 ? <Text style={texte()}>Tous les versets finissent par le son « {SON[rime.lettre] ?? rime.lettre} ».</Text>
              : rime.part >= 0.75 ? (
                <>
                  <Text style={texte()}>
                    {Math.round(rime.part * 100)} % des versets finissent par le son « {SON[rime.lettre] ?? rime.lettre} ».{nbHors <= 14 ? ' Ceux qui en sortent sont de bons repères :' : ` ${nbHors} versets en sortent.`}
                  </Text>
                  {nbHors <= 14 && <Numeros v={hors.flatMap((b) => Array.from({ length: b.a - b.de + 1 }, (_, i) => b.de + i))} ouvrir={ici} />}
                </>
              ) : rime.blocs.length <= 14 && plan.n / rime.blocs.length >= 2 ? (
                <>
                  <Text style={texte()}>La rime change en route. Tu peux couper la sourate à ces endroits :</Text>
                  {rime.blocs.map((b) => (
                    <Pressable key={b.de} onPress={() => ici(b.de)} accessibilityRole="button" accessibilityLabel={`Ouvrir le verset ${b.de}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 3 }}>
                      <Losange plein taille={8} couleur={OR} />
                      <Text style={{ ...texte(), width: 118 }}>{b.de === b.a ? 'Verset' : 'Versets'} {dire(b)}</Text>
                      <Text style={{ ...texte(), fontFamily: P.demi, color: C.cobalt }}>« {SON[b.lettre] ?? b.lettre} »</Text>
                    </Pressable>
                  ))}
                </>
              ) : <Text style={texte()}>La rime change souvent. La plus fréquente est « {SON[rime.lettre] ?? rime.lettre} » ({Math.round(rime.part * 100)} % des versets).</Text>}
          </Bloc>
          </Panneau>
        </>
      )}

      <Partie titre="À ne pas confondre" />
      {paires.length === 0 ? <Panneau style={{ paddingVertical: 14 }}><Text style={petit()}>Aucun verset de cette sourate ne ressemble assez à un autre pour qu’on les mélange.</Text></Panneau> : (
        <Panneau filets>
          <Text style={{ ...petit(), paddingTop: 14 }}>Des versets qui se ressemblent. En couleur, les mots qui changent. Les plus proches d’abord.</Text>
          <Suite key={s} liste={paires} n={6} faire={([x, y]) => {
            const a = coran.verset(x.s, x.v).t, b = coran.verset(y.s, y.v).t, d = differences(a, b), e = extraits(a, b), meme = !d.a.size && !d.b.size;
            const apres = (z: { s: number; v: number }) => (z.v < coran.nbVersets(z.s) ? coran.verset(z.s, z.v + 1).t.slice(0, 4) : null);
            const un = (z: { s: number; v: number }, t: string[], marques: Set<number>, [de, fin]: [number, number], couleur: string) => (
              <Pressable onPress={() => ouvrir(z.s, z.v)} accessibilityRole="button" accessibilityLabel={`Ouvrir ${SOURATES[z.s - 1].nom} ${z.v}`} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ fontFamily: P.demi, fontSize: 14, color: couleur }}>{SOURATES[z.s - 1].nom} {z.v}</Text>
                <TexteVerset mots={t} riwaya={riwaya} taille={22} marques={marques} couleur={couleur} de={de} a={fin} />
              </Pressable>
            );
            const pa = apres(x), pb = apres(y);
            return (
              <Bloc key={`${x.s}:${x.v}-${y.s}:${y.v}`}>
                {un(x, a, d.a, e.a, C.cobalt)}
                {meme ? (
                  <>
                    <Text style={petit()}>Exactement les mêmes mots dans {SOURATES[y.s - 1].nom} {y.v}. C’est la suite qui les distingue :</Text>
                    {([[x, pa, C.cobalt], [y, pb, C.conseilTexte]] as const).map(([z, m, c]) => (
                      <Pressable key={`${z.s}:${z.v}`} onPress={() => ouvrir(z.s, z.v)} accessibilityRole="button" accessibilityLabel={`Ouvrir ${SOURATES[z.s - 1].nom} ${z.v}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Text style={{ fontFamily: P.demi, fontSize: 14, color: c, width: 104 }}>{SOURATES[z.s - 1].nom} {z.v}</Text>
                        {m ? <TexteVerset mots={[...m, '']} a={m.length} riwaya={riwaya} taille={20} style={{ flex: 1, color: c }} /> : <Text style={{ ...petit(), flex: 1, textAlign: 'right' }}>fin de la sourate</Text>}
                      </Pressable>
                    ))}
                  </>
                ) : un(y, b, d.b, e.b, C.conseilTexte)}
              </Bloc>
            );
          }} />
        </Panneau>
      )}
    </View>
  );
}
