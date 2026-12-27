// Un verset : sa traduction, ce qu'il y a à savoir dessus, poser un signet, écrire une note, l'écouter, lire le tafsir. S'ouvre en touchant le numéro du verset,
// ou par un appui long sur un de ses mots.
import { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { marqueDe, marquer, useMarques } from '../lib/notes';
import { pistesVerset, recitantDe } from '../donnees/recitants';
import { jouerEnEntier } from '../lib/lecture';
import { useRecitant } from '../lib/preferences';
import { traductionDe } from '../lib/traduction';
import { notesDe } from '../donnees/complements';
import { ASavoir } from './ASavoir';
import { Signet } from './icones';
import { LecteurFlottant } from './Lecteur';
import { Filet, Intitule, Ligne, OR, SENS, TeteFeuille } from './Marge';

const SOURATES: { nom: string }[] = require('../donnees/sourates.json');

export function FeuilleVerset({ s, v, riwaya, onTafsir, onFermer }: { s: number; v: number; riwaya: 'hafs' | 'warsh'; onTafsir?: () => void; onFermer: () => void }) {
  useMarques();
  const insets = useSafeAreaInsets();
  const m = marqueDe(riwaya, s, v);
  const recitant = recitantDe(useRecitant(), riwaya);
  const [note, setNote] = useState(m?.note ?? '');
  const [erreur, setErreur] = useState('');
  const fr = traductionDe(s, v, riwaya);
  const savoir = notesDe(s, v, riwaya);
  // la note s'enregistre en fermant, quelle que soit la façon de fermer, et dès que l'app passe à l'arrière-plan : fermée
  // de là, elle perdait ce qui venait d'être écrit
  const derniere = useRef(note); derniere.current = note;
  useEffect(() => {
    const garder = () => {
      const t = derniere.current.trim();
      if (t !== (marqueDe(riwaya, s, v)?.note ?? '')) marquer(riwaya, s, v, { note: t });
    };
    const a = AppState.addEventListener('change', (e) => { if (e !== 'active') garder(); });
    return () => { a.remove(); garder(); };
  }, [riwaya, s, v]);
  // la note est en bas de la feuille : elle remonte au-dessus du clavier quand il s'ouvre, et quand elle s'allonge
  const feuille = useRef<ScrollViewInstance>(null);
  const versNote = () => feuille.current?.scrollToEnd({ animated: true });
  const siClavier = () => { if (Keyboard.isVisible()) versNote(); };   // Android ne raccourcit la feuille qu'après avoir annoncé le clavier
  useEffect(() => { const a = Keyboard.addListener('keyboardDidShow', versNote); return () => a.remove(); }, []);
  const ecouter = async () => {
    setErreur('');
    try {
      for (const u of await pistesVerset(recitant, s, v)) if (!(await jouerEnEntier(u, 0, null, 1, { titre: `${recitant.nom} · ${s}:${v}` }))) break;
    } catch { setErreur('Pas de connexion : l’imam ne peut pas être écouté.'); }
  };
  return (
    <Modal visible transparent animationType="slide" supportedOrientations={SENS} onRequestClose={onFermer}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,33,61,0.28)' }}>
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer" />
        <View style={{ maxHeight: '86%', backgroundColor: C.fond, borderTopLeftRadius: 14, borderTopRightRadius: 14, paddingLeft: insets.left, paddingRight: insets.right }}>
          <TeteFeuille sur="Verset" titre={`${SOURATES[s - 1].nom} ${s}:${v}`} onFermer={onFermer} />
          {/* 2:282 remplit l'écran à lui seul : toute la feuille défile */}
          <ScrollView ref={feuille} onLayout={siClavier} onContentSizeChange={siClavier} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 12, paddingBottom: 20 + insets.bottom }}>
            {fr ? <Text style={{ fontFamily: P.normal, fontSize: 17, lineHeight: 26, color: C.encre }}>{fr}</Text>
              : <Text style={{ fontFamily: P.normal, fontStyle: 'italic', fontSize: 15, lineHeight: 22, color: C.doux }}>Traduction avec le verset suivant.</Text>}
            {!!fr && <Text style={{ fontFamily: P.normal, fontSize: 12, color: C.doux, marginTop: 6 }}>Traduction de Muhammad Hamidullah</Text>}
            {savoir.length > 0 && <><Intitule>À savoir</Intitule><ASavoir notes={savoir} /></>}
            <Filet style={{ marginTop: 12 }} />
            <Ligne titre={m?.signet ? 'Retirer le signet' : 'Poser un signet'} onPress={() => marquer(riwaya, s, v, { signet: !m?.signet })}
              droite={<Signet taille={22} couleur={m?.signet ? OR : C.pale} plein={!!m?.signet} />} />
            <Ligne titre="Écouter le verset" texte={erreur || recitant.nom} onPress={ecouter} derniere={!onTafsir} />
            <LecteurFlottant enLigne />
            {onTafsir && <Ligne titre="Lire le tafsir" texte="Ibn Kathir" onPress={onTafsir} derniere />}
            <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux, marginTop: 14, marginBottom: 6 }}>Ma note</Text>
            <TextInput underlineColorAndroid="transparent" value={note} onChangeText={setNote} multiline textAlignVertical="top" placeholder="Un sens, une règle, un mot qui accroche…" placeholderTextColor={C.pale}
              accessibilityLabel="Ma note sur ce verset"
              style={{ minHeight: 96, maxHeight: 220, borderWidth: 1.2, borderColor: C.trait, borderRadius: 8, padding: 12, fontFamily: P.normal, fontSize: 16, lineHeight: 23, color: C.texte }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
