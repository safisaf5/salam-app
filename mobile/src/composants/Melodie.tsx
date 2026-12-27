// Les dessins des maqams : l'échelle des notes (où tombe chaque note, avec les touches du piano en repère) et la courbe de la voix.
import { ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { useMemo, useState } from 'react';
import { C, P } from '../theme';
import { OR, orTexte } from './Marge';
import { centsDe, type FicheMaqam } from '../donnees/maqams';
import { sansSautsOctave } from '../moteur/melodie';

/** les huit notes, du repos à l'octave ; les traits du bas sont les demi-tons, comme sur un piano */
export function Echelle({ m, actif }: { m: FicheMaqam; actif?: number | null }) {
  const [l, setL] = useState(0), x = (c: number) => 12 + (c / 1200) * (l - 24);
  const degres = [1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <View onLayout={(e) => setL(e.nativeEvent.layout.width)} accessible accessibilityRole="image"
      accessibilityLabel={`Notes du ${m.nom}, en centièmes de demi-ton depuis la note de repos : ${m.cents.join(', ')}`}>
      {l > 0 && (
        <>
          <Svg width={l} height={58}>
            {Array.from({ length: 13 }, (_, i) => <Line key={i} x1={x(i * 100)} x2={x(i * 100)} y1={44} y2={52} stroke={C.pale} strokeWidth={1.2} />)}
            <Line x1={x(0)} x2={x(1200)} y1={24} y2={24} stroke={C.trait} strokeWidth={2} />
            {degres.map((d) => {
              const c = centsDe(m, d), quart = Math.abs(c / 100 - Math.round(c / 100)) > 0.25, repos = d === 1 || d === 8, chante = actif === d || (actif === 0 && d === 7);
              return <Circle key={d} cx={x(c)} cy={24} r={chante ? 11 : 7.5} fill={chante ? C.cobalt : repos ? OR : quart ? C.cobaltClair : C.fond} stroke={repos && !chante ? OR : C.cobalt} strokeWidth={d === m.cle ? 3 : 1.6} />;
            })}
          </Svg>
          <View style={{ height: 18 }}>
            {degres.map((d) => (
              <Text key={d} maxFontSizeMultiplier={1.2} style={{ position: 'absolute', left: x(centsDe(m, d)) - 12, width: 24, textAlign: 'center', fontFamily: d === m.cle ? P.gras : P.normal, fontSize: 12.5, color: d === 1 || d === 8 ? orTexte() : d === m.cle ? C.cobalt : C.doux }}>{d}</Text>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const PX = 30;                                                  // points par seconde
/** la voix dans le temps ; repos : la note de repos (demi-tons MIDI). Les lignes sont les notes du maqam, en or la note de repos */
export function Courbe({ h: brut, m, repos, hauteur = 190 }: { h: Float32Array; m: FicheMaqam; repos: number; hauteur?: number }) {
  const h = useMemo(() => sansSautsOctave(brut), [brut]);
  const v: number[] = []; for (let i = 0; i < h.length; i++) if (h[i] > 0) v.push(h[i]);
  v.sort((a, b) => a - b);
  if (!v.length) return null;
  const bas = Math.min(v[Math.floor(v.length * 0.02)], repos) - 1.5, haut = Math.max(v[Math.floor(v.length * 0.98)], repos + 5) + 1.5;
  const largeur = Math.max(280, (h.length / 50) * PX + 20), y = (s: number) => hauteur - ((s - bas) / (haut - bas)) * hauteur;
  let d = '', trait = false;
  for (let i = 0; i < h.length; i += 2) {
    if (!(h[i] > 0) || h[i] < bas || h[i] > haut) { trait = false; continue; }
    if (i > 1 && Math.abs(h[i] - h[i - 2]) > 4) trait = false;     // un saut n'est pas chanté : pas de trait vertical
    d += `${trait ? 'L' : 'M'}${(10 + (i / 50) * PX).toFixed(1)} ${y(h[i]).toFixed(1)}`; trait = true;
  }
  const lignes: { s: number; d: number }[] = [];
  for (let k = -13; k <= 16; k++) { const s = repos + centsDe(m, k) / 100; if (s > bas && s < haut) lignes.push({ s, d: ((k - 1) % 7 + 7) % 7 + 1 }); }
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 20, height: hauteur }}>
        {lignes.filter((q, i) => i === 0 || q.d === 1 || y(lignes[i - 1].s) - y(q.s) > 10).map((q, i) => <Text key={i} maxFontSizeMultiplier={1} style={{ position: 'absolute', top: y(q.s) - 7, fontFamily: q.d === 1 ? P.gras : P.normal, fontSize: 10.5, color: q.d === 1 ? orTexte() : C.doux }}>{q.d}</Text>)}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} accessibilityLabel="Courbe de ta voix">
        <Svg width={largeur} height={hauteur}>
          <Rect width={largeur} height={hauteur} fill={C.fondDoux} />
          {lignes.map((q, i) => <Line key={i} x1={0} x2={largeur} y1={y(q.s)} y2={y(q.s)} stroke={q.d === 1 ? OR : C.trait} strokeWidth={q.d === 1 ? 1.8 : 1} />)}
          <Path d={d} stroke={C.cobalt} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </ScrollView>
    </View>
  );
}
