// Ligne phonétique d'un verset (selon la lecture : Hafs ou Warsh). Toucher un mot ouvre l'explication de ses sons.
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Mot } from '../moteur/coran';
import { expliquer, transcrire } from '../moteur/phonetique';
import { C, P } from '../theme';

export function LignePhonetique({ mots, riwaya, taille }: { mots: Mot[]; riwaya: string; taille: number }) {
  const t = useMemo(() => { try { return transcrire(mots); } catch { return []; } }, [mots]);
  const [choisi, setChoisi] = useState<number | null>(null);
  if (!t.length) return null;
  const fs = Math.round(taille * 0.56);
  const w = choisi != null ? t[choisi] : null;
  // un son expliqué une seule fois par mot (ā⁴ ā⁴ → une ligne)
  const vus = new Set<string>();
  const lignes = w ? w.sons.filter((s) => { const k = s.cle + (s.regle ?? '') + s.t; if (vus.has(k)) return false; vus.add(k); return true; }) : [];
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: P.normal, fontSize: fs, lineHeight: Math.round(fs * 1.55), color: C.doux }}>
        {t.map((m, i) => (
          <Text key={i}>
            <Text suppressHighlighting onPress={() => setChoisi(choisi === i ? null : i)}
              style={{ color: choisi === i ? C.cobalt : C.doux, textDecorationLine: choisi === i ? 'underline' : 'none' }}>
              {m.sons.map((s) => s.t).join('')}
            </Text>
            {i < t.length - 1 ? ' ' : ''}
          </Text>
        ))}
      </Text>
      {w && (
        <Pressable onPress={() => setChoisi(null)} accessibilityHint="Fermer l’explication"
          style={{ backgroundColor: C.fondDoux, borderRadius: 12, padding: 12, gap: 8 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.encre }}>
            {w.sons.map((s) => s.t).join('')} · {riwaya === 'warsh' ? 'Warsh' : 'Hafs'}
          </Text>
          {lignes.map((s, k) => (
            <View key={k} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={{ width: 34, fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{s.t}</Text>
              <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.texte }}>{expliquer(s, riwaya)}</Text>
            </View>
          ))}
        </Pressable>
      )}
    </View>
  );
}
