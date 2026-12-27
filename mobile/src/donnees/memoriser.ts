// Mémoriser : les repères de quelques sourates et les méthodes. Les versets sont notés en Hafs et convertis à l'affichage.
// `cle` : les lettres, sans voyelles, d'un ou plusieurs mots présents dans chacun des versets `v`. L'app les retrouve dans le
// texte et montre le vrai texte, avec ses voyelles. « | » sépare deux façons d'écrire. tests/memoriser.test.ts vérifie chaque clé dans chaque verset.
// Un numéro de verset cité dans une phrase s'écrit {12}, pour être converti lui aussi.

import type { Conseil } from '../moteur/memoriser.ts';

export interface Astuce { t: string; cle?: string; v?: number[] }

export const ASTUCES: Record<number, Astuce[]> = {
  1: [{ t: 'Trois temps : on loue Allah, on Lui dit « c’est Toi que nous adorons », puis on demande. Le milieu est ce verset.', cle: 'اياك نعبد', v: [5] }],
  18: [
    { t: 'Quatre récits se suivent : les jeunes de la caverne (à partir du verset {9}), les deux jardins ({32}), Moïse et l’homme de savoir ({60}), Dhul-Qarnayn ({83}).' },
    { t: 'Moïse et son compagnon repartent trois fois : le bateau, le garçon, le mur.', cle: 'فانطلقا حتى اذا', v: [71, 74, 77] },
    { t: 'Dhul-Qarnayn se met en route trois fois. La première commence par « fa », les deux autres par « thumma ».', cle: 'اتبع سببا', v: [85, 89, 92] },
  ],
  26: [
    { t: 'Cinq messagers parlent avec les mêmes phrases : Nuh, Hud, Salih, Lut, Shu‘ayb. Apprends le modèle une fois, puis seulement ce que chacun dit de différent.', cle: 'المرسلين', v: [105, 123, 141, 160, 176] },
    { t: 'La question qui ouvre chaque récit. Pour les quatre premiers, « leur frère » est dit ; pour Shu‘ayb, non.', cle: 'اذ قال لهم', v: [106, 124, 142, 161, 177] },
  ],
  36: [{ t: 'Trois signes à la file, avec le même début : la terre morte, la nuit, le bateau.', cle: 'وءاية لهم', v: [33, 37, 41] }],
  37: [{ t: 'La paix est dite sur Nuh, Ibrahim, Musa et Harun, Il Yasin, puis sur tous les messagers à la fin. Lut et Yunus sont racontés sans elle : c’est là qu’on se trompe.', cle: 'سلام على', v: [79, 109, 120, 130, 181] }],
  54: [
    { t: 'Quatre peuples s’ouvrent par le même mot : Nuh, ‘Ad, Thamud, Lut. Pharaon, le cinquième, commence autrement ({41}).', cle: 'كذبت', v: [9, 18, 23, 33] },
    { t: 'Ce refrain ferme le récit des quatre premiers.', cle: 'ولقد يسرنا القرءان', v: [17, 22, 32, 40] },
  ],
  55: [
    { t: 'Le refrain revient 31 fois, en quatre groupes : 8 fois après les bienfaits, 7 fois après le Jugement, 8 fois pour les deux premiers jardins, 8 fois pour les deux autres.' },
    { t: 'Les deux paires de jardins se répondent. Dans la première, les sources coulent ; dans la seconde, elles jaillissent.', cle: 'فيهما عينان', v: [50, 66] },
    { t: 'Dans chaque paire, après le refrain, un verset sur les fruits.', cle: 'فيهما', v: [52, 68] },
  ],
  56: [
    { t: 'Trois groupes sont annoncés au début : la droite ({8}), la gauche ({9}), les devanciers ({10}). Ils sont décrits dans un autre ordre : les devanciers, la droite, puis la gauche. Les trois reviennent à la fin ({88}, {90}, {92}).' },
    { t: 'Quatre questions : ce que vous versez, ce que vous labourez, l’eau, le feu.', cle: 'افرءيتم|افرايتم', v: [58, 63, 68, 71] },
  ],
  67: [{ t: 'La fin tient sur un mot qui revient six fois. Entre le premier et le dernier, seuls les versets {25} et {27} ne l’ont pas.', cle: 'قل', v: [23, 24, 26, 28, 29, 30] }],
  69: [{ t: 'Le livre reçu à droite, puis à gauche : deux récits qui commencent pareil.', cle: 'من اوتي كتابه', v: [19, 25] }],
  77: [
    { t: 'Le même verset revient dix fois. Entre deux, il n’y a souvent que deux ou trois versets : retiens la première lettre de chacun.', cle: 'ويل يومئذ للمكذبين', v: [15, 19, 24, 28, 34, 37, 40, 45, 47, 49] },
    { t: 'Trois questions ouvrent trois passages.', cle: 'الم', v: [16, 20, 25] },
  ],
  78: [{ t: 'La liste des bienfaits avance avec « Nous avons fait ». Entre les deux derniers, le verset {12} commence autrement.', cle: 'وجعلنا', v: [9, 10, 11, 13] }],
  79: [{ t: 'Deux fins possibles : celui qui a dépassé les limites, celui qui a craint.', cle: 'اما من', v: [37, 40] }],
  80: [{ t: 'Le chemin de l’homme, étape par étape.', cle: 'ثم', v: [20, 21, 22, 26] }],
  81: [
    { t: 'Douze versets commencent par « quand ». Seul le verset {9} coupe la liste, et la réponse arrive au verset {14}.', cle: 'اذا', v: [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13] },
  ],
  82: [{ t: 'Quatre fois « quand », puis la réponse au verset {5}. Même construction que la sourate 81, plus courte.', cle: 'اذا', v: [1, 2, 3, 4] }],
  83: [{ t: 'Deux livres se répondent : celui des pervers, puis celui des pieux.', cle: 'كلا ان كتاب', v: [7, 18] }],
  84: [{ t: 'Le livre reçu à droite ({7}), puis derrière le dos ({10}). Dans la sourate 69, c’est à gauche.', cle: 'من اوتي كتابه', v: [7, 10] }],
  88: [
    { t: 'Deux groupes de visages, le même jour : les abattus, puis les heureux.', cle: 'وجوه يومئذ', v: [2, 8] },
    { t: 'Quatre choses à regarder : les chameaux, le ciel, les montagnes, la terre. Les trois dernières ont le même début.', cle: 'والى', v: [18, 19, 20] },
  ],
  89: [
    { t: 'Trois puissances d’autrefois, dans cet ordre : ‘Ad ({6}), Thamud ({9}), Pharaon ({10}).' },
    { t: 'L’homme éprouvé deux fois : par l’abondance, puis par le manque.', cle: 'اذا ما ابتليه', v: [15, 16] },
  ],
  91: [{ t: 'Tous les versets finissent par le même son. Au début, les choses vont par deux : soleil et lune, jour et nuit, ciel et terre.' }],
  92: [
    { t: 'Deux portraits en miroir, trois versets chacun : celui qui donne ({5} à {7}), celui qui est avare ({8} à {10}).', cle: 'اما من', v: [5, 8] },
    { t: 'La fin des deux portraits ne change que d’un mot : la facilité, puis la difficulté.', cle: 'فسنيسره', v: [7, 10] },
  ],
  93: [{ t: 'Trois bienfaits rappelés ({6} à {8}), puis trois consignes ({9} à {11}). L’orphelin ouvre les deux listes.', cle: 'اما', v: [9, 10, 11] }],
  94: [{ t: 'Deux versets presque pareils à la suite : le premier commence par « fa », le second non.', cle: 'مع العسر يسرا', v: [5, 6] }],
  96: [{ t: 'Trois « as-tu vu », un verset sur deux.', cle: 'ارءيت|ارايت', v: [9, 11, 13] }],
  97: [{ t: 'La nuit du Destin est nommée trois fois, dans les trois premiers versets.', cle: 'ليلة القدر', v: [1, 2, 3] }],
  99: [{ t: 'Les deux derniers versets ne changent que d’un mot : le bien, puis le mal.', cle: 'يعمل مثقال ذرة', v: [7, 8] }],
  100: [{ t: 'La rime découpe la sourate en trois : versets {1} à {5}, {6} à {8}, {9} à {11}. Apprends-la en trois morceaux.' }],
  101: [{ t: 'Deux balances : la lourde et ce qui l’attend, la légère et ce qui l’attend.', cle: 'موازينه', v: [6, 8] }],
  102: [
    { t: 'Trois fois « mais non » à la suite. Le verset {4} répète le verset {3} avec « thumma » devant.', cle: 'كلا', v: [3, 4, 5] },
    { t: 'Même jeu ensuite : le verset {7} reprend le verset {6} avec « thumma » devant.' },
  ],
  109: [{ t: 'Les versets {3} et {5} sont identiques. Ce sont les versets {2} et {4} qui changent.', cle: 'ولا انتم عابدون ما اعبد', v: [3, 5] }],
  113: [{ t: 'Quatre fois « contre le mal de » : la création, la nuit, celles qui soufflent sur les nœuds, l’envieux.', cle: 'من شر', v: [2, 3, 4, 5] }],
  114: [{ t: 'Trois noms pour ouvrir : Seigneur, Roi, Dieu des hommes. Tous les versets finissent par le son « s ».' }],
};

/** ce que l'app propose pour la sourate ouverte (moteur/memoriser.ts, conseils) */
export const CONSEILS: Record<Conseil, { titre: string; texte: string; action?: { titre: string; ou: 'lettres' | 'exercices' } }> = {
  refrain: { titre: 'Le refrain d’abord', texte: 'Un verset revient sans cesse, tu le sauras vite. Apprends ensuite ce qu’il y a entre deux, comme une liste.', action: { titre: 'Voir ce qu’il y a entre deux', ou: 'lettres' } },
  recit: { titre: 'Suivre l’histoire', texte: 'Cette sourate raconte. Retiens l’ordre des scènes, puis apprends une scène à la fois : chacune appelle la suivante.' },
  rime: { titre: 'Couper où la rime change', texte: 'Le son final change en route. Apprends un morceau par son, puis colle les morceaux.' },
  debuts: { titre: 'S’appuyer sur les débuts', texte: 'Beaucoup de versets commencent par le même mot. Compte-les, et retiens ce qui vient juste après ce mot.' },
  longs: { titre: 'Couper les longs versets', texte: 'Les versets sont longs. Arrête-toi aux signes de pause, apprends chaque morceau, puis enchaîne deux par deux.', action: { titre: 'Écouter puis réciter', ou: 'exercices' } },
  'dun-trait': { titre: 'D’un seul trait', texte: 'Elle est courte. Écoute-la trois fois en entier, puis récite-la en entier, sans la couper.', action: { titre: 'Écouter puis réciter', ou: 'exercices' } },
  semblables: { titre: 'Se méfier des ressemblances', texte: 'Plusieurs de ses versets en rappellent d’autres. Regarde-les côte à côte, plus bas, avant de te mélanger.' },
  lettres: { titre: 'Un appui par verset', texte: 'Pour garder l’ordre des versets, aide-toi du premier mot ou de la première lettre de chacun.', action: { titre: 'Voir les premières lettres', ou: 'lettres' } },
};

export interface Methode {
  id: string; titre: string; intro: string; etapes: string[];
  /** ce qui l'appuie : un texte, une étude, ou le fait qu'aucune étude ne l'a mesurée */
  appui: string;
  /** où l'essayer : un exercice de l'écran de lecture, ou un onglet d'ici */
  essai?: { titre: string; ou: 'exercices' | 'lettres' | 'sourate' | 'carte' };
}

export const METHODES: Methode[] = [
  { id: 'efface', titre: 'Écouter peu, réciter vite',
    intro: 'Écouter vingt fois donne l’impression de savoir. Le verset se fixe quand on essaie de le dire sans le lire.',
    etapes: ['Écoute l’imam deux ou trois fois, en suivant le texte.', 'Récite de mémoire tout de suite, même si tu bloques.', 'Regarde l’erreur, réécoute une seule fois, recommence.'],
    appui: 'Roediger et Karpicke (2006) pour l’essai de mémoire ; Finley et ses collègues (2011) pour le texte qui s’efface peu à peu.',
    essai: { titre: 'Écouter puis réciter', ou: 'exercices' } },
  { id: 'dix', titre: 'Peu de versets, bien compris',
    intro: 'Apprends quelques versets, cherche leur sens, et ne passe à la suite qu’après.',
    etapes: ['Lis la traduction du passage, puis le tafsir si un mot t’arrête.', 'Dis en une phrase, avec tes mots, de quoi parle chaque verset.', 'Récite en suivant ces idées dans l’ordre.'],
    appui: 'Un des successeurs, Abu ‘Abd ar-Rahman as-Sulami, rapporte que les Compagnons apprenaient dix versets et ne prenaient pas les dix suivants avant de savoir ce qu’ils contenaient et de le pratiquer (Musnad d’Ahmad 23482, chaîne jugée bonne).' },
  { id: 'jointures', titre: 'La jointure entre deux versets',
    intro: 'On sait le verset 5, on sait le verset 6, et on s’arrête entre les deux. Ce lien s’apprend à part.',
    etapes: ['Récite la fin du verset, puis le début du suivant, sans t’arrêter.', 'Fais-le trois fois, puis passe à la jointure d’après.', 'Garde-les pour la fin de la séance.'],
    appui: 'Se tester sur la suite vaut mieux que relire : après une semaine, 61 % de rappel contre 40 % dans l’étude de Roediger et Karpicke (2006).',
    essai: { titre: 'Continue le verset', ou: 'exercices' } },
  { id: 'trois', titre: 'Le nouveau, le récent, l’ancien',
    intro: 'Une séance en trois parts : un petit passage neuf, ceux des derniers jours, puis une vieille sourate.',
    etapes: ['Commence par le récent, il est fragile.', 'Apprends le neuf : quelques versets suffisent.', 'Finis par une sourate ancienne, une autre chaque jour.'],
    appui: 'Le Prophète ﷺ a dit : « Entretenez ce Coran », car il s’échappe plus vite que des chameaux de leurs liens (al-Bukhari 5033, Muslim 791). Espacer les révisions est un des résultats les mieux établis sur la mémoire (Cepeda et ses collègues, 2006).',
    essai: { titre: 'Mes sourates à revoir', ou: 'carte' } },
  { id: 'recit', titre: 'Suivre l’histoire, scène par scène',
    intro: 'Une sourate qui raconte se retient par ses scènes. L’image de l’une appelle la suivante, et les versets viennent avec.',
    etapes: ['Lis l’histoire en français, une fois, en entier.', 'Dis l’ordre des scènes avec tes mots.', 'Apprends une scène à la fois, puis enchaîne-la avec celle d’avant.'],
    appui: 'L’app a les scènes de chaque sourate dans « Histoires ». Aucune étude trouvée sur le Coran lui-même.',
    essai: { titre: 'Voir les scènes de la sourate', ou: 'sourate' } },
  { id: 'refrain', titre: 'Le refrain, et ce qu’il y a entre',
    intro: 'Dans certaines sourates, un verset revient sans cesse : 31 fois dans Ar-Rahman, 10 fois dans Al-Mursalat. On connaît vite le refrain. Ce qu’on oublie, c’est ce qui vient entre deux.',
    etapes: ['Mets le refrain de côté : tu le sais déjà.', 'Apprends les versets d’entre-deux comme une liste, avec leur première lettre.', 'Groupe-les par sujet, cinq ou six à la fois.', 'Remets le refrain, et récite en entier.'],
    appui: 'L’app compte les répétitions dans le texte et te montre la liste pour chaque sourate.',
    essai: { titre: 'Voir ce qui revient dans la sourate', ou: 'sourate' } },
  { id: 'semblables', titre: 'Les versets qui se ressemblent',
    intro: 'Deux versets presque pareils, dans deux sourates : on commence l’un et on finit l’autre. Il faut les apprendre côte à côte, une fois, en regardant le mot qui change.',
    etapes: ['Lis les deux versets l’un sous l’autre.', 'Repère le mot qui change, et associe-le au nom de la sourate ou au sujet du passage.', 'Récite l’un, puis l’autre, avec le verset qui suit chacun.'],
    appui: 'Les savants ont écrit des livres entiers sur ces versets, pour ceux qui mémorisent. As-Sakhawi dit du sien qu’il réunit les endroits « cachés au lecteur du Livre ».',
    essai: { titre: 'Voir ceux de la sourate', ou: 'sourate' } },
  { id: 'pauses', titre: 'Couper un long verset aux signes de pause',
    intro: 'Un verset de cinq lignes ne s’avale pas d’un coup. Les petits signes au-dessus du texte disent où l’on peut s’arrêter sans abîmer le sens : ce sont de bons morceaux.',
    etapes: ['Repère les signes de pause du verset.', 'Apprends le premier morceau, puis le deuxième, puis les deux ensemble.', 'Ajoute un morceau à la fois, en repartant du début.'],
    appui: 'Les signes sont expliqués dans « Apprendre les règles ».',
    essai: { titre: 'Écouter puis réciter', ou: 'exercices' } },
  { id: 'rime', titre: 'Découper là où la rime change',
    intro: 'Beaucoup de sourates courtes changent de son final quand elles changent de sujet. C’est un bon endroit pour couper en morceaux.',
    etapes: ['Regarde la rime de la sourate.', 'Apprends un morceau par rime.', 'Retiens les versets qui sortent de la rime : ce sont des repères.'],
    appui: 'L’app calcule la rime sur la dernière lettre, quand on s’arrête à la fin du verset.',
    essai: { titre: 'Voir la rime de la sourate', ou: 'sourate' } },
  { id: 'lettres', titre: 'La première lettre de chaque verset',
    intro: 'Quand on bloque, c’est presque toujours sur le début du verset suivant. Une lettre suffit souvent à relancer la suite.',
    etapes: ['Apprends d’abord le passage normalement.', 'Regarde la liste des premières lettres et récite en ne suivant qu’elle.', 'Récite la liste des lettres seule, dans l’ordre.', 'Puis récite sans rien regarder.'],
    appui: 'Au XIIIe siècle, le savant as-Sakhawi (mort en 643 H) a rangé par lettre, dans un poème pour les mémorisateurs, les passages qu’on confond. Des études montrent que la première lettre aide à retrouver un mot ; nous n’en avons pas trouvé sur un texte entier.',
    essai: { titre: 'Voir les lettres de la sourate', ou: 'lettres' } },
  { id: 'priere', titre: 'Dans la prière, surtout la nuit',
    intro: 'Réciter dans la prière oblige à continuer sans texte sous les yeux.',
    etapes: ['Choisis avant la prière le passage que tu vas réciter.', 'Prends du récent dans les prières de nuit, quand tu as le temps.', 'Note après la prière l’endroit où tu as hésité.'],
    appui: 'Dans Sahih Muslim (789), à propos de celui qui a appris le Coran : s’il se lève pour le réciter nuit et jour, il s’en souvient, sinon il l’oublie.' },
  { id: 'voix', titre: 'À voix haute, toujours',
    intro: 'Lire des yeux ne suffit pas. Dis chaque verset assez fort pour t’entendre.',
    etapes: ['Récite à voix haute, même doucement.', 'Suis un seul imam, toujours le même, pour garder le même rythme.', 'Fais-toi écouter par quelqu’un, ou par l’app.'],
    appui: 'Lire à voix haute aide à retenir plus que lire en silence : MacLeod et ses collègues (2010), confirmé en 2024 sur des textes. La compréhension, elle, n’y gagne pas.' },
  { id: 'page', titre: 'Toujours la même page',
    intro: 'Garde le même mushaf, avec la même mise en page. On finit par revoir le verset à sa place : en haut à droite, au milieu, au bas de la page.',
    etapes: ['Choisis « Mushaf » dans la mise en page de l’app, ou garde un seul livre papier.', 'Regarde où commence et où finit chaque verset sur la page.', 'En récitant, essaie de revoir la page.'],
    appui: 'On retient sans le vouloir l’endroit d’une information sur une page : Rothkopf (1971), puis Zechmeister et ses collègues (1975).' },
  { id: 'soir', titre: 'Le soir, puis au réveil',
    intro: 'Apprends le passage neuf le soir et récite-le le matin, avant tout le reste.',
    etapes: ['Récite le passage neuf une dernière fois avant de dormir.', 'Au réveil, essaie de le dire sans regarder.', 'Relis seulement ce qui manque.'],
    appui: 'Plusieurs études montrent un gain quand le sommeil suit l’apprentissage (Gais, Lucas et Born, 2006). Son ampleur est discutée.' },
];
