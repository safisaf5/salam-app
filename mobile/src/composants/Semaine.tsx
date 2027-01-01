// La semaine de récitation : un losange par jour, plein quand on a récité, clair quand un jour de gel l'a couvert.
import { Text, View } from 'react-native';
import { C, P } from '../theme';
import type { Serie } from '../lib/assiduite';

const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export function Semaine({ s }: { s: Serie }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {s.semaine.map((j, i) => (
        <View key={j.cle} accessible accessibilityLabel={`${JOURS[i]} ${j.actif ? 'récité' : j.gel ? 'couvert par un gel' : j.futur ? 'à venir' : 'sans récitation'}`} style={{ flex: 1, alignItems: 'center', gap: 11 }}>
          <View style={{ width: 27, height: 27, borderRadius: 4, transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center',
            backgroundColor: j.actif ? C.cobalt : j.gel ? C.cobaltClair : 'transparent', borderWidth: j.actif ? 0 : 1.4, borderColor: j.gel ? C.cobaltTexte : C.pale, borderStyle: j.futur ? 'dashed' : 'solid' }}>
            <View style={{ transform: [{ rotate: '-45deg' }] }}>
              {j.actif && <Text allowFontScaling={false} style={{ fontFamily: P.gras, fontSize: 14, color: C.sombre ? C.fond : '#fff' }}>✓</Text>}
              {j.gel && <Text allowFontScaling={false} style={{ fontFamily: P.demi, fontSize: 13.5, color: C.cobalt }}>❄</Text>}
            </View>
          </View>
          <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: P.demi, fontSize: 14, color: C.doux }}>{LETTRES[i]}</Text>
        </View>
      ))}
    </View>
  );
}
