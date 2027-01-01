// Fiches de lecture : les signes du mushaf et les règles de base, rédigées pour l'app.
// Sujets inspirés des affiches d'Arabic101 (arabic101.org/downloads), texte et exemples refaits ici.
// Les exemples sont pris tels quels du texte uthmani de Tanzil (le texte de l'app), signe de pause collé au mot.

export interface Exemple { ar: string; ref: string; note?: string }
export interface Point { signe?: string; titre: string; texte: string; exemples?: Exemple[] }
export interface Fiche { id: string; titre: string; ar: string; intro: string; points: Point[] }

export const FICHES: Fiche[] = [
  {
    id: 'pauses',
    titre: 'Les signes de pause',
    ar: 'علامات الوقف',
    intro: 'Petits signes posés au-dessus du texte. Ils disent si l’on peut s’arrêter ici pour reprendre son souffle, sans abîmer le sens.',
    points: [
      { signe: 'ۘ', titre: 'Arrêt obligatoire (mîm)', texte: 'On s’arrête. Continuer relierait deux phrases dont le sens n’est pas le même.',
        exemples: [{ ar: 'إِنَّمَا يَسْتَجِيبُ ٱلَّذِينَ يَسْمَعُونَۘ وَٱلْمَوْتَىٰ', ref: '6:36', note: 'Les morts ne font pas partie de « ceux qui entendent ».' }] },
      { signe: 'ۙ', titre: 'Ne pas s’arrêter (lâ)', texte: 'On continue. Si le souffle manque, on reprend un ou deux mots avant ce signe.',
        exemples: [{ ar: 'ٱلْمَلَـٰٓئِكَةُ طَيِّبِينَۙ يَقُولُونَ', ref: '16:32' }] },
      { signe: 'ۗ', titre: 'Arrêt préférable (qalâ)', texte: 'Les deux sont permis, mais s’arrêter est mieux.',
        exemples: [{ ar: 'كَمَآ ءَامَنَ ٱلسُّفَهَآءُۗ أَلَآ', ref: '2:13' }] },
      { signe: 'ۖ', titre: 'Continuer est préférable (salâ)', texte: 'Les deux sont permis, mais continuer est mieux.',
        exemples: [{ ar: 'عَلَىٰ هُدًى مِّن رَّبِّهِمْۖ وَأُو۟لَـٰٓئِكَ', ref: '2:5' }] },
      { signe: 'ۚ', titre: 'Arrêt permis (jîm)', texte: 'S’arrêter ou continuer, les deux se valent.',
        exemples: [{ ar: 'حَذَرَ ٱلْمَوْتِۚ وَٱللَّهُ', ref: '2:19' }] },
      { signe: 'ۛ ۛ', titre: 'Arrêt à l’un des deux (mu‘ânaqa)', texte: 'Deux groupes de trois points se suivent. On s’arrête à l’un ou à l’autre, jamais aux deux.',
        exemples: [{ ar: 'لَا رَيْبَۛ فِيهِۛ هُدًى', ref: '2:2', note: 'Soit « aucun doute », soit « aucun doute en lui ».' }] },
      { titre: 'En Warsh, un seul signe', texte: 'Le mushaf Warsh n’emploie que ۖ, et il y marque un arrêt : on peut s’arrêter là, puis reprendre au mot suivant. Ces arrêts sont ceux de l’imam al-Habti, suivis au Maghreb. L’app les montre quand tu lis en Warsh.' },
      { signe: '۝', titre: 'Fin de verset', texte: 'S’arrêter à la fin de chaque verset est la sunna, même si la phrase continue au verset suivant.' },
    ],
  },
  {
    id: 'signes',
    titre: 'Les autres signes du mushaf',
    ar: 'رموز المصحف',
    intro: 'Ce que veulent dire les petites lettres et les ornements du mushaf de Médine (lecture Hafs).',
    points: [
      { signe: 'ۜ', titre: 'Petite pause sans respirer (sakta)', texte: 'On coupe la voix un court instant, sans reprendre son souffle. En Hafs, il y en a quatre.',
        exemples: [
          { ar: 'وَلَمْ يَجْعَل لَّهُۥ عِوَجَاۜ', ref: '18:1' },
          { ar: 'مِن مَّرْقَدِنَاۜ', ref: '36:52' },
          { ar: 'وَقِيلَ مَنْۜ رَاقٍ', ref: '75:27' },
          { ar: 'كَلَّاۖ بَلْۜ رَانَ', ref: '83:14' },
        ] },
      { signe: '\u0653', titre: 'Allongement (madd)', texte: 'Le trait ondulé au-dessus d’une lettre de prolongation : on l’allonge plus que la normale (voir la fiche des madd).',
        exemples: [{ ar: 'وَلَا ٱلضَّآلِّينَ', ref: '1:7' }] },
      { signe: 'ٰ', titre: 'Petit alif', texte: 'Un alif écrit en petit au-dessus de la lettre : on prononce un « â » long, même si l’alif n’est pas écrit en entier.',
        exemples: [{ ar: 'ذَٰلِكَ ٱلْكِتَـٰبُ', ref: '2:2' }] },
      { signe: 'ۢ', titre: 'Petit mîm', texte: 'Un nûn sâkin ou un tanwîn devant un bâ’ se prononce « m » (iqlâb), avec une ghunna.',
        exemples: [{ ar: 'قَآئِمًۢا بِٱلْقِسْطِۚ', ref: '3:18' }] },
      { signe: '۟', titre: 'Petit zéro rond', texte: 'La lettre qui le porte ne se prononce jamais.',
        exemples: [{ ar: 'وَأُو۟لَـٰٓئِكَ', ref: '2:5' }] },
      { signe: '۠', titre: 'Zéro ovale', texte: 'La lettre ne se prononce pas quand on continue, mais se prononce quand on s’arrête dessus.',
        exemples: [{ ar: 'كَانَتْ قَوَارِيرَا۠', ref: '76:15' }] },
      { signe: '۩', titre: 'Prosternation (sajda)', texte: 'Verset de prosternation : on se prosterne une fois en le récitant. Il y en a quinze dans le Coran.',
        exemples: [{ ar: 'وَٱسْجُدْ وَٱقْتَرِب۩', ref: '96:19' }] },
      { signe: '۞', titre: 'Quart de hizb', texte: 'Ornement qui marque le début d’un quart de hizb dans le mushaf Hafs, d’un huitième dans le mushaf Warsh. Il ne change rien à la lecture.' },
    ],
  },
  {
    id: 'soleil',
    titre: 'Lettres solaires et lunaires',
    ar: 'الحروف الشمسية والقمرية',
    intro: 'Le lâm de l’article « al » se prononce ou disparaît selon la lettre qui le suit.',
    points: [
      { titre: 'Lettres lunaires : le lâm se prononce', texte: 'أ ب ج ح خ ع غ ف ق ك م و ه ي. Moyen de s’en souvenir : « ابغ حجك وخف عقيمه ». Le lâm porte un soukoun.',
        exemples: [{ ar: 'وَٱنشَقَّ ٱلْقَمَرُ', ref: '54:1' }] },
      { titre: 'Lettres solaires : le lâm disparaît', texte: 'ت ث د ذ ر ز س ش ص ض ط ظ ل ن. Le lâm ne se prononce pas et la lettre suivante est doublée (elle porte une chadda).',
        exemples: [{ ar: 'وَٱلشَّمْسِ وَضُحَىٰهَا', ref: '91:1' }, { ar: 'ٱهْدِنَا ٱلصِّرَٰطَ', ref: '1:6' }] },
      { titre: 'Dans l’app', texte: 'Avec les couleurs du tajwid, le lâm solaire est en gris : il est écrit mais muet.' },
    ],
  },
  {
    id: 'hamza',
    titre: 'Hamza de coupure, hamza de liaison',
    ar: 'همزة القطع وهمزة الوصل',
    intro: 'Deux sortes d’alif au début des mots. L’une se prononce toujours, l’autre seulement quand on commence par elle.',
    points: [
      { signe: 'أ إ', titre: 'Hamza de coupure (qat‘)', texte: 'Elle porte un petit hamza. On la prononce toujours, qu’on commence par ce mot ou qu’on y arrive en lisant.',
        exemples: [{ ar: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ', ref: '112:1' }, { ar: 'إِنَّآ أَعْطَيْنَـٰكَ ٱلْكَوْثَرَ', ref: '108:1' }] },
      { signe: 'ٱ', titre: 'Hamza de liaison (wasl)', texte: 'Elle porte une petite tête de sâd. Quand on continue depuis le mot d’avant, elle tombe et on lie directement. Quand on commence par elle, on la prononce.',
        exemples: [{ ar: 'يَـٰبَنِىٓ إِسْرَٰٓءِيلَ ٱذْكُرُوا۟', ref: '2:40', note: 'En continuant : « isrâ’îla-dhkurû ».' }, { ar: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', ref: '1:6', note: 'En commençant : « ihdinâ ».' }] },
      { titre: 'Quelle voyelle en commençant ?', texte: 'Avec l’article « al » : « a ». Devant un verbe : on regarde la troisième lettre. Si elle porte une damma, on dit « u » ; sinon « i ». Quelques noms (ٱبْن، ٱمْرَأَة، ٱسْم، ٱثْنَان) prennent « i ».',
        exemples: [
          { ar: 'ٱدْعُ إِلَىٰ سَبِيلِ رَبِّكَ', ref: '16:125', note: 'Troisième lettre ع avec damma : « ud‘u ».' },
          { ar: 'ٱذْهَبُوا۟', ref: '12:87', note: 'Troisième lettre ه avec fatha : « idhhabû ».' },
          { ar: 'ٱقْتَرَبَتِ ٱلسَّاعَةُ', ref: '54:1', note: '« iqtarabati ».' },
        ] },
      { titre: 'Exceptions', texte: 'Ces verbes ont une damma sur la troisième lettre mais commencent par « i ».',
        exemples: [{ ar: 'أَنِ ٱمْشُوا۟', ref: '38:6', note: '« imshû »' }, { ar: 'ٱئْتُونِى بِهِۦ', ref: '12:50', note: '« î’tûnî »' }] },
      { titre: 'Dans l’app', texte: 'Avec les couleurs du tajwid, l’alif de liaison est en gris quand il tombe.' },
    ],
  },
  {
    id: 'arret',
    titre: 'S’arrêter et reprendre',
    ar: 'الوقف والابتداء',
    intro: 'Où couper sa récitation, et comment prononcer le dernier mot.',
    points: [
      { titre: 'Où s’arrêter', texte: 'À la fin d’un verset, ou à un signe de pause (voir la fiche). Sans signe, on évite de couper une phrase en deux. Si l’on doit s’arrêter au milieu, on reprend deux ou trois mots avant pour garder le sens entier.',
        exemples: [{ ar: 'إِنَّ ٱلَّذِينَ كَفَرُوا۟ سَوَآءٌ عَلَيْهِمْ ءَأَنذَرْتَهُمْ أَمْ لَمْ تُنذِرْهُمْ لَا يُؤْمِنُونَ', ref: '2:6' }] },
      { titre: 'Le dernier mot prend un soukoun', texte: 'La dernière voyelle tombe : « al-mustaqîm », pas « al-mustaqîmi ». Un tanwîn « un » ou « in » tombe aussi.',
        exemples: [{ ar: 'ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', ref: '1:6' }] },
      { titre: 'Le tanwîn « an » devient « â »', texte: 'On ne dit pas « an » mais un « â » long.',
        exemples: [{ ar: 'وَأَغْلَـٰلًا وَسَعِيرًا', ref: '76:4', note: 'À l’arrêt : « sa‘îrâ ».' }] },
      { titre: 'Le tâ’ marbûta devient « h »', texte: 'La lettre ة se lit « t » en continuant et « h » à l’arrêt.',
        exemples: [{ ar: 'وَأَقِيمُوا۟ ٱلصَّلَوٰةَ وَءَاتُوا۟', ref: '2:43', note: 'En continuant : « as-salâta wa ». À l’arrêt : « as-salâh ».' }] },
      { titre: 'Une lettre de prolongation juste avant', texte: 'Quand le mot finit par une lettre de prolongation suivie d’une lettre qu’on rend muette, on peut allonger de 2, 4 ou 6 temps (madd ‘ârid).',
        exemples: [{ ar: 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', ref: '1:3' }] },
    ],
  },
  {
    id: 'madd',
    titre: 'Les madd (allongements)',
    ar: 'المدود',
    intro: 'Les trois lettres de prolongation ا و ي allongent la voyelle d’avant. La durée se compte en temps (harakât), un temps étant une voyelle brève.',
    points: [
      { titre: 'Madd naturel : 2 temps', texte: 'Une lettre de prolongation sans hamza ni soukoun après elle. Toujours 2 temps.',
        exemples: [{ ar: 'قَالَ', ref: '2:30' }] },
      { titre: 'Madd lié (muttasil) : obligatoire', texte: 'Lettre de prolongation puis hamza dans le même mot. En Hafs, 4 ou 5 temps ; en Warsh, 6.',
        exemples: [{ ar: 'جَآءَهُ', ref: '12:50' }, { ar: 'وَأُو۟لَـٰٓئِكَ', ref: '2:5' }] },
      { titre: 'Madd séparé (munfasil) : permis', texte: 'Lettre de prolongation à la fin d’un mot, hamza au début du suivant. En Hafs, 4 ou 5 temps comme le madd lié ; en Warsh, 6.',
        exemples: [{ ar: 'إِلَىٰٓ أَبِيكُمْ', ref: '12:81' }, { ar: 'بِهِۦٓ أَنفُسَهُمْ', ref: '2:90' }] },
      { titre: 'Madd nécessaire (lâzim) : 6 temps', texte: 'Lettre de prolongation suivie d’une chadda ou d’un soukoun qui ne disparaît jamais. Toujours 6 temps.',
        exemples: [{ ar: 'وَلَا ٱلضَّآلِّينَ', ref: '1:7' }, { ar: 'ءَآلْـَٔـٰنَ', ref: '10:51' }] },
      { titre: 'Madd à l’arrêt (‘ârid)', texte: 'Lettre de prolongation avant la dernière lettre d’un mot où l’on s’arrête : 2, 4 ou 6 temps, au choix, mais le même partout.',
        exemples: [{ ar: 'ٱلْعَـٰلَمِينَ', ref: '1:2' }] },
      { titre: 'Dans l’app', texte: 'Rouge foncé : madd nécessaire. Rose : madd lié. Orange : madd séparé ou à l’arrêt.' },
    ],
  },
  {
    id: 'pronoms',
    titre: 'Les pronoms attachés',
    ar: 'الضمائر المتصلة',
    intro: 'Collés à la fin d’un mot, ils disent « mon », « ton », « leur »… Les reconnaître aide à comprendre une grande partie des versets.',
    points: [
      { titre: 'Singulier', texte: 'ـِى / ـنِى : moi, mon. ـكَ : toi, ton (masculin). ـكِ : toi, ton (féminin). ـهُۥ : lui, son. ـهَا : elle, son.',
        exemples: [{ ar: 'رَبِّكَ', ref: '96:1', note: 'ton Seigneur' }, { ar: 'وَضُحَىٰهَا', ref: '91:1', note: 'et sa clarté' }] },
      { titre: 'Duel', texte: 'ـكُمَا : vous deux, votre. ـهُمَا : eux deux, leur.',
        exemples: [{ ar: 'إِحْدَىٰهُمَا', ref: '28:25', note: 'l’une des deux' }] },
      { titre: 'Pluriel', texte: 'ـنَا : nous, notre. ـكُمْ : vous, votre. ـهُمْ : eux, leur (masculin). ـكُنَّ / ـهُنَّ : la même chose au féminin.',
        exemples: [{ ar: 'ٱهْدِنَا', ref: '1:6', note: 'guide-nous' }, { ar: 'عَلَيْهِمْ', ref: '1:7', note: 'sur eux' }] },
    ],
  },
];

/** signes de pause et signes du mushaf : ce qu'ils veulent dire, pour la feuille d'un mot touché */
export const SENS_SIGNES: Record<string, { titre: string; texte: string }> = Object.fromEntries(
  FICHES.slice(0, 2).flatMap((f) => f.points.filter((p) => p.signe).flatMap((p) => p.signe!.split(' ').map((s) => [s, { titre: p.titre, texte: p.texte }]))),
);

/** en Warsh, ۖ n'a pas le même sens qu'en Hafs */
export const ARRET_WARSH = { titre: 'Arrêt (mushaf Warsh)', texte: 'On peut s’arrêter ici et reprendre au mot suivant. Ce sont les arrêts de l’imam al-Habti, suivis au Maghreb.' };
/** ce que demande un signe, dans la lecture ouverte */
export const sensDe = (s: string, riwaya: string) => (riwaya === 'warsh' && s === '\u06D6' ? ARRET_WARSH : SENS_SIGNES[s]);

/** sites pour aller plus loin : on renvoie vers eux plutôt que de recopier leur contenu */
export const LIENS: { titre: string; texte: string; url: string }[] = [
  { titre: 'Affiches Arabic101', texte: 'Les affiches d’origine de ces fiches, en anglais, à télécharger.', url: 'https://arabic101.org/downloads' },
  { titre: 'Arabic101 sur YouTube', texte: 'Leçons vidéo : prononciation des lettres, lecture du Coran.', url: 'https://youtube.com/@Arabic101' },
  { titre: 'Tanzil', texte: 'Le Coran en ligne, avec recherche et traductions. C’est la source du texte de l’app.', url: 'https://tanzil.net' },
  { titre: 'Nquran', texte: 'Les dix lectures (dont Warsh) et leurs différences, mot par mot.', url: 'https://www.nquran.com' },
  { titre: 'SurahQuran', texte: 'Une très longue liste de récitants à écouter.', url: 'https://surahquran.com' },
  { titre: 'Sunnah.com', texte: 'Recueils de hadiths, arabe et traduction côte à côte.', url: 'https://sunnah.com' },
  { titre: 'HadeethEnc', texte: 'Encyclopédie des hadiths authentifiés, avec explications, en français aussi.', url: 'https://hadeethenc.com/fr' },
];
