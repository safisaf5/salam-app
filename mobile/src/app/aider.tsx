// « Aider Salam » : une personne volontaire donne son accord, lit des passages, réécoute, garde, puis envoie elle-même son
// fichier. Trois vues : l'accord (nouvelle personne), les étapes une par une, et le bilan. On s'arrête quand on veut : tout
// est gardé au fur et à mesure. Plusieurs personnes peuvent passer sur le même téléphone, chacune avec son code.
import { Panneau } from '../composants/Verre';
import { ecrireMot } from '../composants/ecriture';
import { POLICE_LIVRE, versQPC } from '../composants/Livre';
import { Redirect } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { C, chiffresArabes, P, policeDe } from '../theme';
import { encreBande, Bande, Carreaux, LigneB, RAYON, TitrePartie } from '../composants/Carreaux';
import { Action } from '../composants/Marge';
import { LecteurFlottant } from '../composants/Lecteur';
import { controler, etapes, type Defaut, type Etape } from '../donnees/aider';
import { choisirPersonne, commencer, effacerPersonne, envoyer, garderPrise, oublierPrise, passer, refDe, reprendrePassees, uriPrise, useAider, type Personne, type Profil } from '../lib/aider';
import { useEnregistreur } from '../lib/enregistreur';
import { SERVEUR_ESSAI } from '../lib/essai';
import { arreterLecture, jouer } from '../lib/lecture';
import { fermerEcran } from '../lib/navigation';
import { ecrire, usePolicesTexte } from '../lib/polices';
import { useRiwaya, useTheme } from '../lib/preferences';
import { ressources } from '../lib/ressources';
import { PUBLIQUE } from '../lib/version';
import { ecrireWav } from '../lib/wav';
import type { Coran } from '../moteur/coran';

const SOURATES: { nom: string }[] = require('../donnees/sourates.json');
const DEFAUTS: Record<Exclude<Defaut, null>, string> = {
  court: 'C’est très court. Le passage est-il entier ?',
  faible: 'On t’entend à peine. Rapproche le téléphone et recommence.',
  sature: 'Le son est trop fort et grésille. Éloigne un peu le téléphone et recommence.',
};
const minutes = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);
const Texte = ({ children }: { children: ReactNode }) => <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}>{children}</Text>;
const LienTexte = ({ titre, onPress, couleur }: { titre: string; onPress: () => void; couleur?: string }) => (
  <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" style={({ pressed }) => ({ paddingVertical: 10, alignSelf: 'flex-start', opacity: pressed ? 0.5 : 1 })}>
    <Text style={{ fontFamily: P.demi, fontSize: 15, color: couleur ?? C.cobalt }}>{titre}</Text>
  </Pressable>
);

export default function Aider() {
  return PUBLIQUE ? <Redirect href="/" /> : <Prets />;
}

function Prets() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const { courante, personnes } = useAider();
  const p = courante ? personnes[courante] : undefined;
  const [bilan, setBilan] = useState(false);
  const liste = useMemo(() => (p ? etapes({ niveau: p.profil.niveau, riwaya: p.profil.riwaya, expres: p.accords.expres }) : []), [p?.code]);
  const reste = p ? liste.filter((e) => !p.prises[e.id] && !p.passees.includes(e.id)) : [];
  useEffect(() => { setBilan(false); }, [courante]);
  useEffect(() => () => arreterLecture(), []);

  if (!p) return <Accord autres={Object.values(personnes)} />;
  if (bilan || !reste.length) return <Bilan p={p} liste={liste} reste={reste.length} onContinuer={() => setBilan(false)} />;
  return <Lire key={reste[0].id} p={p} e={reste[0]} rang={liste.length - reste.length + 1} total={liste.length} onBilan={() => setBilan(true)} />;
}

// ---------- l'accord ----------
function Accord({ autres }: { autres: Personne[] }) {
  const insets = useSafeAreaInsets();
  const riwaya = useRiwaya();
  const [profil, setProfil] = useState<Partial<Profil>>({ riwaya });
  const [mineur, setMineur] = useState<boolean | null>(null);
  const [ok, setOk] = useState({ mesurer: false, entrainer: false, distribuer: false, expres: false, representant: false });
  const oui = (k: keyof typeof ok, label: string) => (
    <Switch thumbColor="#ffffff" value={ok[k]} onValueChange={(v) => setOk((x) => ({ ...x, [k]: v }))} trackColor={{ true: C.cobalt }} accessibilityLabel={label} />
  );
  const complet = !!(profil.voix && profil.langue && profil.niveau && profil.riwaya) && mineur != null && ok.mesurer && (!mineur || ok.representant);
  return (
    <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
      <Bande haut={false} titre="Prêter ta voix" onFermer={fermerEcran} />
      <ScrollView contentContainerStyle={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right, paddingTop: 16, paddingBottom: 32 + insets.bottom }}>
        <Texte>
          L’app se trompe encore, surtout avec les voix qui ne sont pas celles d’un imam. En lisant quelques passages, tu l’aides à mieux entendre tout le monde. Tu n’as pas besoin de bien réciter : tes hésitations et tes fautes comptent autant que le reste.
        </Texte>

        {autres.length > 0 && (
          <>
            <TitrePartie>Reprendre</TitrePartie>
            <Panneau>
              {autres.map((x, i) => (
                <LigneB key={x.code} titre={`Code ${x.code}`} texte={`${Object.keys(x.prises).length} passage${Object.keys(x.prises).length > 1 ? 's enregistrés' : ' enregistré'}${x.partage ? ', fichier déjà préparé' : ''}`}
                  derniere={i === autres.length - 1} onPress={() => choisirPersonne(x.code)} droite={<Text style={{ fontFamily: P.gras, fontSize: 16, color: C.cobalt }}>›</Text>} />
              ))}
            </Panneau>
          </>
        )}

        <TitrePartie>Ta voix</TitrePartie>
        <Carreaux valeur={profil.voix} onChoisir={(voix) => setProfil((x) => ({ ...x, voix }))} choix={[{ v: 'homme', t: 'Homme' }, { v: 'femme', t: 'Femme' }, { v: 'enfant', t: 'Enfant' }]} />
        <TitrePartie>Ton âge</TitrePartie>
        <Carreaux valeur={mineur == null ? null : mineur ? 'mineur' : 'majeur'} onChoisir={(v) => setMineur(v === 'mineur')} choix={[{ v: 'majeur', t: '18 ans ou plus' }, { v: 'mineur', t: 'Moins de 18 ans' }]} />
        <TitrePartie>La langue que tu parles le plus</TitrePartie>
        <Carreaux valeur={profil.langue} onChoisir={(langue) => setProfil((x) => ({ ...x, langue }))} choix={[{ v: 'arabe', t: 'Arabe' }, { v: 'francais', t: 'Français' }, { v: 'autre', t: 'Autre' }]} />
        <TitrePartie>Ta récitation</TitrePartie>
        <Carreaux valeur={profil.niveau} onChoisir={(niveau) => setProfil((x) => ({ ...x, niveau }))} choix={[{ v: 'debutant', t: 'Je débute' }, { v: 'moyen', t: 'Moyen' }, { v: 'avance', t: 'À l’aise' }]} />
        <TitrePartie>Ta lecture</TitrePartie>
        <Carreaux valeur={profil.riwaya} onChoisir={(r) => setProfil((x) => ({ ...x, riwaya: r }))} choix={[{ v: 'hafs', t: 'Hafs' }, { v: 'warsh', t: 'Warsh' }]} />

        <TitrePartie>Ton accord</TitrePartie>
        <View style={{ gap: 10, paddingBottom: 6 }}>
          <Texte>Rien ne part tout seul. À la fin, tu envoies toi-même ton fichier à la personne qui t’a proposé Salam. Il contient ta voix, un code et les réponses ci-dessus, jamais ton nom.</Texte>
          <Texte>Un professeur de Coran peut écouter les enregistrements pour noter les fautes. Ils ne seront ni publiés ni vendus. Pour les faire supprimer, il suffit de donner ton code à cette personne.</Texte>
        </View>
        <Panneau>
          <LigneB titre="Mesurer l’app avec ma voix" texte="Nécessaire pour participer." droite={oui('mesurer', 'Mesurer l’app avec ma voix')} />
          <LigneB titre="Entraîner l’app avec ma voix" texte="C’est ce qui l’améliore le plus." droite={oui('entrainer', 'Entraîner l’app avec ma voix')} />
          <LigneB titre="Donner l’app entraînée à d’autres" texte="L’app seulement. Les enregistrements ne sont jamais donnés." droite={oui('distribuer', 'Donner l’app entraînée à d’autres')} derniere={!mineur && profil.riwaya === 'warsh'} />
          {profil.riwaya !== 'warsh' && (
            <LigneB titre="Lire aussi avec des fautes exprès" droite={oui('expres', 'Lire aussi avec des fautes exprès')} derniere={!mineur}
              texte="Une quinzaine de versets où l’on te demande une faute précise, pour apprendre à l’app à la reconnaître. Si tu préfères ne pas le faire avec le Coran, laisse éteint." />
          )}
          {mineur && <LigneB titre="Un parent est d’accord" texte="Pour les moins de 18 ans, un parent ou un représentant légal lit cette page et donne son accord." droite={oui('representant', 'Un parent est d’accord')} derniere />}
        </Panneau>
        <View style={{ height: 20 }} />
        <Action titre="Commencer" disabled={!complet} onPress={() => commencer(profil as Profil, { entrainer: ok.entrainer, distribuer: ok.distribuer, expres: ok.expres && profil.riwaya !== 'warsh', mineur: !!mineur })} />
        {/* toujours là, seulement invisible : la page ne bouge pas sous le doigt pendant qu'on donne ses accords */}
        <Text accessibilityElementsHidden={complet} importantForAccessibility={complet ? 'no-hide-descendants' : 'auto'} style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, minHeight: 36, color: C.doux, marginTop: 10, opacity: complet ? 0 : 1 }}>{mineur && !ok.representant ? 'Il manque une réponse, le premier point ou l’accord d’un parent.' : 'Réponds à chaque question et accepte au moins le premier point.'}</Text>
      </ScrollView>
    </View>
  );
}

// ---------- une étape ----------
function Lire({ p, e, rang, total, onBilan }: { p: Personne; e: Etape; rang: number; total: number; onBilan: () => void }) {
  const insets = useSafeAreaInsets();
  const riwaya = p.profil.riwaya;
  usePolicesTexte();
  const [coran, setCoran] = useState<Coran | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => { let la = true; ressources(riwaya).then((r) => { if (la) setCoran(r.coran); }).catch(() => { if (la) setErreur(true); }); return () => { la = false; }; }, [riwaya]);
  const [prise, setPrise] = useState<{ x: Float32Array; coupe: boolean; duree: number; defaut: Defaut; uri: string } | null>(null);
  const [n, setN] = useState(0);   // numéro de l'essai : un nom de fichier neuf à chaque fois
  const enr = useEnregistreur((x, coupe) => {
    const c = controler(x);
    let uri = '';
    try { uri = ecrireWav(x, `aider-essai-${n % 2}.wav`); } catch { /* plus de place : la réécoute ne marchera pas, garder le dira */ }
    setN((k) => k + 1);
    setPrise({ x, coupe, duree: c.duree, defaut: c.defaut, uri });
  });
  const ecoute = enr.etat === 'ecoute';
  useEffect(() => { activateKeepAwakeAsync('aider').catch(() => {}); return () => { deactivateKeepAwake('aider').catch(() => {}); }; }, []);
  // un double appui ne doit pas atteindre le bouton qui vient d'apparaître au même endroit (refaire, passer…)
  const depuis = useRef(Date.now());
  useEffect(() => { depuis.current = Date.now(); }, [prise]);
  const pret = (f: () => void) => () => { if (Date.now() - depuis.current > 500) f(); };
  const garde = useRef(false);
  const garder = () => {
    if (!prise || garde.current) return;
    garde.current = true; arreterLecture();
    try { garderPrise(p.code, e, prise.x, prise.coupe); } catch { garde.current = false; Alert.alert('Pas enregistré', 'Le téléphone n’a plus assez de place. Libère un peu d’espace, puis réessaie.'); }
  };
  const refaire = () => { arreterLecture(); setPrise(null); };
  const quitter = (f: () => void) => {
    if (!ecoute && !prise) return f();
    Alert.alert('Laisser ce passage ?', 'Il n’est pas encore gardé.', [{ text: 'Rester', style: 'cancel' }, { text: 'Laisser', style: 'destructive', onPress: f }]);
  };
  // bouton retour d'Android : même question que la croix
  const retour = useRef(quitter); retour.current = quitter;
  useEffect(() => { const s = BackHandler.addEventListener('hardwareBackPress', () => { retour.current(fermerEcran); return true; }); return () => s.remove(); }, []);

  const { de, a } = refDe(e, riwaya);
  const k = e.consigne;
  const police = riwaya === 'hafs' ? POLICE_LIVRE : policeDe(riwaya);
  const gros = { fontFamily: police, fontSize: 30, lineHeight: 66, color: C.texte } as const;
  return (
    <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
      <Bande haut={false} titre={`${SOURATES[e.s - 1].nom} ${de === a ? de : `${de}-${a}`}`} onFermer={() => quitter(fermerEcran)}>
        <Text style={{ fontFamily: P.demi, fontSize: 15, color: encreBande() }}>Passage {rang} sur {total}</Text>
        <View style={{ height: 5, borderRadius: RAYON, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 10, overflow: 'hidden' }}>
          <View style={{ width: `${((rang - 1) / total) * 100}%`, height: 5, backgroundColor: '#e8d6a6' }} />
        </View>
      </Bande>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right, paddingTop: 16, paddingBottom: 24 }}>
        {k ? (
          <View style={{ backgroundColor: C.conseilFond, borderRadius: 24, padding: 18, gap: 4 }}>
            <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.conseilTexte }}>{k.type === 'aucune' ? 'Une hésitation, exprès' : 'Une faute, exprès'}</Text>
            <Text style={{ fontFamily: P.gras, fontSize: 19, lineHeight: 26, color: C.encre }}>{k.titre}</Text>
            <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}>{k.texte}</Text>
          </View>
        ) : (
          <Texte>Récite à voix haute, à ton rythme, en commençant directement au premier verset affiché. Si tu te trompes, continue comme d’habitude.</Texte>
        )}
        {coran ? (
          <Text style={{ ...gros, textAlign: 'right', writingDirection: 'rtl', marginTop: 14 }}>
            {Array.from({ length: a - de + 1 }, (_, i) => coran.verset(e.s, de + i)).map((v) => (
              <Text key={v.v}>
                {v.t.map((m, i) => <Text key={i}><Text style={k?.mot === i + 1 ? { color: C.cobalt, backgroundColor: C.cobaltClair } : undefined}>{riwaya === 'hafs' ? versQPC(m) : ecrireMot(riwaya, m)}</Text>{i === v.t.length - 1 ? '\u00A0' : ' '}</Text>)}
                <Text style={{ color: C.cobalt, fontSize: 24 }}>{ecrire(riwaya, `\u06DD${chiffresArabes(v.v)}`)}{' '}</Text>
              </Text>
            ))}
          </Text>
        ) : erreur ? <Texte>Le texte n’a pas pu être chargé. Ferme cet écran et rouvre-le.</Texte> : <ActivityIndicator color={C.cobalt} style={{ marginTop: 40 }} />}
      </ScrollView>

      <View style={{ borderTopWidth: 1, borderTopColor: C.trait, paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right, paddingTop: 14, paddingBottom: 12 + insets.bottom, gap: 10 }}>
        {prise ? (
          <>
            <Text accessibilityLiveRegion="polite" style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: prise.defaut || prise.coupe ? C.conseilTexte : C.doux }}>
              {prise.defaut ? DEFAUTS[prise.defaut] : prise.coupe ? 'L’enregistrement a été coupé (appel, autre app ou trois minutes passées). Vérifie qu’il est entier.' : `Enregistré, ${minutes(prise.duree)}.${k ? ' La consigne est bien suivie ?' : ''}`}
            </Text>
            <LecteurFlottant enLigne />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Action contour titre="Réécouter" disabled={!prise.uri} onPress={() => { jouer(prise.uri).catch(() => {}); }} /></View>
              <View style={{ flex: 1 }}><Action contour titre="Refaire" onPress={pret(refaire)} /></View>
            </View>
            <Action titre="Garder et continuer" couleur={C.cobalt} onPress={pret(garder)} />
          </>
        ) : (
          <>
            {ecoute && (
              <View accessible accessibilityLabel={`Enregistrement en cours, ${Math.round(enr.duree)} secondes`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1, height: 8, borderRadius: RAYON, backgroundColor: C.fondDoux, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.round(enr.niveau * 100)}%`, height: 8, backgroundColor: C.cobalt }} />
                </View>
                <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux, minWidth: 40, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{Math.floor(enr.duree / 60)}:{String(Math.floor(enr.duree % 60)).padStart(2, '0')}</Text>
              </View>
            )}
            <Action titre={ecoute ? 'J’ai fini' : enr.etat === 'attente' ? 'Ouverture du micro…' : 'Enregistrer'} couleur={ecoute ? C.faute : C.cobalt} hauteur={58}
              disabled={!coran || enr.etat === 'attente'} onPress={ecoute ? enr.arreter : enr.demarrer}
              onLongPress={enr.simuler && !ecoute ? () => enr.simuler!(`${SERVEUR_ESSAI}/fatiha.wav`) : undefined} />
            {!ecoute && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <LienTexte titre="Passer celui-ci" couleur={C.doux} onPress={pret(() => passer(p.code, e.id))} />
                <LienTexte titre="Voir et envoyer" onPress={pret(onBilan)} />
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}

// ---------- le bilan ----------
function Bilan({ p, liste, reste, onContinuer }: { p: Personne; liste: Etape[]; reste: number; onContinuer: () => void }) {
  const insets = useSafeAreaInsets();
  const [envoi, setEnvoi] = useState<number | null>(null);
  const faites = liste.filter((e) => p.prises[e.id]);
  const secondes = faites.reduce((s, e) => s + p.prises[e.id].duree, 0);
  const passees = p.passees.length;
  const partir = async () => {
    if (envoi != null) return;
    setEnvoi(0);
    try { await envoyer(p, liste, setEnvoi); } catch (x) { Alert.alert('Envoi', String((x as Error)?.message ?? x)); }
    setEnvoi(null);
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
      <Bande haut={false} titre={reste ? 'Où tu en es' : 'Merci !'} onFermer={fermerEcran} />
      <ScrollView contentContainerStyle={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right, paddingTop: 16, paddingBottom: 110 + insets.bottom }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {[[`${faites.length} / ${liste.length}`, 'passages'], [minutes(secondes), 'de récitation'], [p.code, 'ton code']].map(([a, b]) => (
            <View key={b} style={{ flex: 1, backgroundColor: C.panneau, borderRadius: 22, padding: 14 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: P.gras, fontSize: 24, color: C.encre }}>{a}</Text>
              <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{b}</Text>
            </View>
          ))}
        </View>
        <View style={{ height: 14 }} />
        <Texte>
          {!faites.length ? 'Rien d’enregistré pour l’instant.' : p.partage ? 'Ton fichier a été préparé. Si tu n’es pas sûr de l’avoir envoyé, recommence : cela ne pose aucun problème.'
            : 'Envoie ton fichier à la personne qui t’a proposé Salam, par la messagerie ou l’app de ton choix. Note ton code : il sert à retrouver ou à faire supprimer tes enregistrements.'}
        </Texte>
        <View style={{ height: 16 }} />
        <View style={{ gap: 8 }}>
          {reste > 0 && <Action titre={faites.length ? 'Continuer' : 'Commencer à lire'} couleur={C.cobalt} onPress={onContinuer} />}
          <Action titre={envoi != null ? `Préparation ${Math.round(envoi * 100)} %` : 'Envoyer mes enregistrements'} contour={reste > 0} couleur={reste > 0 ? undefined : C.cobalt} disabled={!faites.length || envoi != null} onPress={partir} />
        </View>
        {passees > 0 && <LienTexte titre={passees > 1 ? `Reprendre les ${passees} passages laissés de côté` : 'Reprendre le passage laissé de côté'} onPress={() => { reprendrePassees(p.code); onContinuer(); }} />}

        {faites.length > 0 && <TitrePartie>Tes passages</TitrePartie>}
        {faites.length > 0 && <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux, paddingBottom: 10 }}>Touche un passage pour l’écouter.</Text>}
        {faites.length > 0 && <Panneau>
          {faites.map((e, i) => {
            const { de, a } = refDe(e, p.profil.riwaya), x = p.prises[e.id];
            const nom = `${SOURATES[e.s - 1].nom} ${de === a ? de : `${de}-${a}`}`;
            const defaut = x.defaut === 'faible' ? ', voix très faible' : x.defaut === 'sature' ? ', son trop fort' : x.defaut === 'court' ? ', très court' : '';
            const ecouter = () => { jouer(uriPrise(p.code, e.id), 0, null, 1, { titre: nom }).catch(() => Alert.alert('Son introuvable', 'Cet enregistrement n’est plus sur le téléphone.')); };
            const refaire = () => Alert.alert('Refaire ce passage ?', 'L’enregistrement actuel sera effacé.', [
              { text: 'Annuler', style: 'cancel' }, { text: 'Refaire', style: 'destructive', onPress: () => { arreterLecture(); oublierPrise(p.code, e.id); onContinuer(); } }]);
            return (   // deux boutons côte à côte, pas l'un dans l'autre : VoiceOver ne verrait que la ligne
              <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: i === faites.length - 1 ? 0 : 1, borderBottomColor: C.trait }}>
                <Pressable onPress={ecouter} accessibilityRole="button" accessibilityLabel={`Écouter ${nom}`} style={({ pressed }) => ({ flex: 1, paddingVertical: 12, opacity: pressed ? 0.55 : 1 })}>
                  <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>{nom}</Text>
                  <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux, marginTop: 3 }}>{`${minutes(x.duree)}${defaut}${e.consigne ? `. ${e.consigne.titre}` : ''}`}</Text>
                </Pressable>
                <Pressable onPress={refaire} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Refaire ${nom}`} style={({ pressed }) => ({ paddingVertical: 12, opacity: pressed ? 0.55 : 1 })}>
                  <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>Refaire</Text>
                </Pressable>
              </View>
            );
          })}
        </Panneau>}

        <TitrePartie>Ce téléphone</TitrePartie>
        <LienTexte titre="Passer à une autre personne" onPress={() => choisirPersonne(null)} />
        <LienTexte titre="Effacer mes enregistrements" couleur={C.fauteTexte} onPress={() => Alert.alert('Effacer tes enregistrements ?', 'Ils seront supprimés de ce téléphone, sans retour possible. Un fichier déjà envoyé reste chez la personne qui l’a reçu : donne-lui ton code pour qu’elle le supprime aussi.', [
          { text: 'Annuler', style: 'cancel' }, { text: 'Effacer', style: 'destructive', onPress: () => { arreterLecture(); effacerPersonne(p.code); } }])} />
      </ScrollView>
      <LecteurFlottant bas={20 + insets.bottom} />
    </View>
  );
}
