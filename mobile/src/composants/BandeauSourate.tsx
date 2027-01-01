// Bandeau de début de sourate, dessiné comme dans les mushafs imprimés : un cadre cobalt bordé d'or, un semis de
// losanges (le zellige de l'app), un cartouche blanc pour le nom, et deux médaillons : rang de la sourate, nombre de versets.
import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C, chiffresArabes } from '../theme';
import { policePrete } from '../lib/polices';
import { POLICE_LIVRE } from './Livre';

const OR = '#c9a24a';
const OR_PALE = '#e8d6a6';

export function BandeauSourate({ n, nom, versets, hauteur = 58 }: { n: number; nom: string; versets: number; hauteur?: number }) {
  const [w, setW] = useState(0);
  const H = hauteur, cy = H / 2;
  const r = Math.min(15, H * 0.27);                    // médaillons
  const cw = Math.min(w * 0.5, 230), ch = H - 16;      // cartouche central
  const x0 = (w - cw) / 2, x1 = x0 + cw, pointe = ch * 0.42;
  // losanges entre les médaillons et le cartouche, de chaque côté
  const losanges: number[] = [];
  if (w) {
    const pas = H * 0.32;
    for (let x = 18 + r * 2 + pas * 0.6; x < x0 - pas * 0.4; x += pas) { losanges.push(x); losanges.push(w - x); }
  }
  const l = H * 0.09;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch', height: H }}>
      {w > 0 && (
        <Svg width={w} height={H} style={{ position: 'absolute' }}>
          <Rect x={1} y={1} width={w - 2} height={H - 2} rx={7} fill={C.sombre ? C.cobaltClair : C.cobalt} stroke={OR} strokeWidth={2} />
          <Rect x={5} y={5} width={w - 10} height={H - 10} rx={4} fill="none" stroke={OR_PALE} strokeWidth={0.8} />
          {losanges.map((x, i) => (
            <Path key={i} d={`M${x} ${cy - l} L${x + l} ${cy} L${x} ${cy + l} L${x - l} ${cy} Z`} fill="none" stroke={OR} strokeWidth={1} />
          ))}
          <Path d={`M${x0} ${cy} L${x0 + pointe} ${cy - ch / 2} L${x1 - pointe} ${cy - ch / 2} L${x1} ${cy} L${x1 - pointe} ${cy + ch / 2} L${x0 + pointe} ${cy + ch / 2} Z`}
            fill={C.sombre ? C.fondDoux : '#fff'} stroke={OR} strokeWidth={1.6} />
          <Path d={`M${x0 + 5} ${cy} L${x0 + pointe + 2} ${cy - ch / 2 + 3.5} L${x1 - pointe - 2} ${cy - ch / 2 + 3.5} L${x1 - 5} ${cy} L${x1 - pointe - 2} ${cy + ch / 2 - 3.5} L${x0 + pointe + 2} ${cy + ch / 2 - 3.5} Z`}
            fill="none" stroke={OR_PALE} strokeWidth={0.8} />
          <Circle cx={18 + r} cy={cy} r={r} fill={C.sombre ? C.fondDoux : '#fff'} stroke={OR} strokeWidth={1.5} />
          <Circle cx={w - 18 - r} cy={cy} r={r} fill={C.sombre ? C.fondDoux : '#fff'} stroke={OR} strokeWidth={1.5} />
        </Svg>
      )}
      {w > 0 && (
        <>
          <Text allowFontScaling={false} style={{ position: 'absolute', left: 18, width: r * 2, top: cy - r, height: r * 2, lineHeight: r * 2, textAlign: 'center', fontFamily: policePrete(POLICE_LIVRE), fontSize: r * 0.95, color: C.cobalt }}
            accessibilityLabel={`${versets} versets`}>{chiffresArabes(versets)}</Text>
          <Text allowFontScaling={false} style={{ position: 'absolute', right: 18, width: r * 2, top: cy - r, height: r * 2, lineHeight: r * 2, textAlign: 'center', fontFamily: policePrete(POLICE_LIVRE), fontSize: r * 0.95, color: C.cobalt }}
            accessibilityLabel={`sourate ${n}`}>{chiffresArabes(n)}</Text>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit
            style={{ position: 'absolute', left: x0 + pointe * 0.6, right: w - x1 + pointe * 0.6, top: 0, height: H, lineHeight: H, textAlign: 'center', fontFamily: policePrete(POLICE_LIVRE), fontSize: Math.round(H * 0.36), color: C.cobalt }}>
            سُورَةُ {nom.replace(/\u0622/g, '\u0627\u0653')}
          </Text>
        </>
      )}
    </View>
  );
}
