// Crédits de l'app : tout ce qui n'a pas été écrit pour Salam, avec sa licence. Affichés dans Réglages › À propos et
// recopiés dans CREDITS.md (scripts/credits.mjs). tests/credits.test.ts vérifie que chaque site contacté par l'app est ici.
export interface Credit { nom: string; texte: string; licence: string; url?: string }
export interface PartieCredits { titre: string; intro?: string; liste: Credit[] }

export const GRATUIT = 'Salam est gratuite, sans publicité et sans achat. Plusieurs sources ne permettent qu’un usage non commercial : la traduction française, et une partie des récitations qui ont servi à entraîner les modèles. Tu peux utiliser et partager l’app et ses textes. Les revendre est interdit.';

/** avis montré avant la première récitation et dans Crédits ; le texte arabe est celui que demande la licence de Quran Muaalem */
export const AVIS = 'Salam corrige avec un modèle d’intelligence artificielle, qui peut se tromper. Elle t’aide à t’exercer, sans plus : ne te repose pas sur elle. Elle ne remplace pas un professeur qualifié, car le Coran s’apprend de bouche à oreille (mushafaha).';
export const AVIS_AR = 'هذا المعلّم القرآني نموذج ذكاء اصطناعي قد يخطئ؛ فهو للإعانة فقط ولا يُعتمد عليه، وليس بديلاً عن معلّمٍ مُتقِنٍ مُجاز؛ لأنّ القرآن لا يُؤخذ إلا بالمشافهة.';

export const CREDITS: PartieCredits[] = [
  {
    titre: 'Texte du Coran',
    liste: [
      { nom: 'Tanzil Project', texte: 'Texte uthmani de Hafs, signes de pause, découpage en juz et en hizb. Texte vérifié, repris sans changement. Copyright © Tanzil Project.', licence: 'Creative Commons BY 3.0, texte non modifiable', url: 'https://tanzil.net' },
      { nom: 'Quran.ws', texte: 'Texte de Warsh, d’après le mushaf du Complexe du roi Fahd. Les signes de pause sont ceux du mushaf Warsh du Complexe, selon les arrêts d’al-Habti.', licence: 'Creative Commons BY 4.0', url: 'https://github.com/quran-ws/quran-text' },
      { nom: 'Complexe du roi Fahd pour l’impression du Coran', texte: 'Pages des mushafs de Hafs et de Warsh : quel mot se trouve sur quelle page et sur quelle ligne.', licence: 'Usage gratuit autorisé dans les logiciels', url: 'https://qurancomplex.gov.sa' },
      { nom: 'Muhammad Hamidullah', texte: 'Traduction française du sens des versets, copie de Tanzil. En Warsh, les mêmes phrases sont rangées selon la numérotation de cette lecture.', licence: 'Usage non commercial', url: 'https://tanzil.net/trans/' },
    ],
  },
  {
    titre: 'Polices',
    liste: [
      { nom: 'KFGQPC Hafs et Warsh', texte: 'Complexe du roi Fahd. Téléchargées au premier lancement, sans modification.', licence: 'Usage, copie et distribution gratuits ; vente et modification interdites', url: 'https://qurancomplex.gov.sa' },
      { nom: 'QCF V2 et V4', texte: 'Une police par page du mushaf, dessinées par le Complexe du roi Fahd et servies par Quran Foundation. Téléchargées à l’ouverture d’une page. Si le site du Complexe ne répond pas, les polices Hafs et Warsh viennent d’une copie de Nuqayah sur GitHub. Pour les pages en couleurs, l’app change les couleurs sur le téléphone (un texte clair la nuit) ; le dessin des lettres ne change pas.', licence: 'Conditions de Quran Foundation', url: 'https://quran.foundation' },
      { nom: 'Amiri Quran', texte: 'Khaled Hosny et les auteurs du projet Amiri. Téléchargée depuis Google Fonts.', licence: 'SIL Open Font License 1.1', url: 'https://github.com/aliftype/amiri' },
      { nom: 'Hanken Grotesk', texte: 'Alfredo Marco Pradil et les auteurs du projet Hanken Grotesk. Police des menus, livrée avec l’app.', licence: 'SIL Open Font License 1.1', url: 'https://github.com/marcologous/hanken-grotesk' },
    ],
  },
  {
    titre: 'Récitations à écouter',
    intro: 'Elles ne sont pas dans l’app : elles sont lues depuis ces sites quand tu touches « Écouter », ou gardées sur le téléphone si tu les télécharges dans Réglages › Hors ligne.',
    liste: [
      { nom: 'Quran Foundation', texte: 'Voix en Hafs et minutage des mots : Al-Husary, Yasser Ad-Dosari, As-Sudais, Ash-Shuraym, Al-Afasy, Al-Minshawy, Abdul-Basit Abdus-Samad, Ash-Shatri, Hani Ar-Rifai. Données fournies par Quran Foundation (quran.com) ; les sons d’Ad-Dosari et d’Al-Husary viennent de QuranicAudio.', licence: 'Conditions de Quran Foundation', url: 'https://quran.foundation' },
      { nom: 'quran-align', texte: 'Collin Fair, © 2016. Minutage des mots des voix en Hafs, avec des corrections de Quran Foundation.', licence: 'Creative Commons BY 4.0', url: 'https://github.com/cpfair/quran-align' },
      { nom: 'EveryAyah', texte: 'Voix en Hafs : Al-Juhany, Al-Muaiqly, Al-Ghamdi, Al-Ajmy, Al-Hudhaify, Muhammad Ayyub, Al-Qatami, Al-Budair, Al-Qasim, Ali Jaber, Fares Abbad, At-Tablawi. Voix en Warsh : Abdul-Basit, Ibrahim Ad-Dosary, Yassin Al-Jazaery.', licence: 'Le site ne publie pas de conditions', url: 'https://everyayah.com' },
      { nom: 'mp3quran.net', texte: 'Plus de 180 voix avec le minutage des versets. En Hafs : Al-Luhaidan, Bandar Baleela, Badr At-Turki, Khalid Al-Jalil, Idris Abkar, Ath-Thubaity. En Warsh : Al-Husary, Omar Al-Kazabri, Laayoun El Kouchi, Rachid Belalia, Ahmad Deban. Et toutes celles de la liste « Autres récitateurs ».', licence: 'Tout usage permis par le site', url: 'https://www.mp3quran.net' },
    ],
  },
  {
    titre: 'Reconnaissance de la récitation',
    liste: [
      { nom: 'Modèles Salam Hafs et Salam Warsh', texte: 'Versions sg1 et v14, entraînées par safisaf5 à partir du modèle de HisnLabs. Exemples d’entraînement publics : Muaalem v3 et Al-Ikhlas recitations (MIT), RetaSy et récitations d’utilisateurs de GreenTech (Creative Commons BY 4.0), mp3quran.net (tout usage permis par le site). Le reste, une grande partie, vient de jeux de données privés. Les droits de certains de ces enregistrements ne sont pas précisés par leur source, et une partie est limitée à un usage personnel non commercial. Aucun enregistrement n’est dans l’app.', licence: 'Creative Commons BY-NC 4.0', url: 'https://huggingface.co/safisaf5/salam-hafs' },
      { nom: 'HisnLabs tajweed-v2', texte: 'Modèle de départ et règles de correction. Salam a entraîné ce modèle plus loin et réécrit les règles en TypeScript.', licence: 'Apache 2.0', url: 'https://huggingface.co/Hisnlabs/tajweed-v2' },
      { nom: 'quran-transcript', texte: 'The Holy Quran Technologies. Écriture phonétique du Coran, calculée d’avance pour l’app.', licence: 'MIT', url: 'https://github.com/obadx/quran-transcript' },
      { nom: 'Quran Muaalem', texte: 'obadx. Ce modèle a servi à préparer une partie des exemples d’entraînement. Il n’est pas dans l’app.', licence: 'Quran Muaalem License 1.0', url: 'https://github.com/obadx/quran-muaalem' },
      { nom: 'whisper-base-ar-quran', texte: 'Tarteel. Modèle d’écoute à l’origine de celui de HisnLabs.', licence: 'Apache 2.0', url: 'https://huggingface.co/tarteel-ai/whisper-base-ar-quran' },
      { nom: 'Maqam478', texte: 'Sakib Shahriar et Usman Tariq, 2021. 478 récitations rangées par maqam. Elles ont servi à entraîner la reconnaissance des maqams et ne sont pas dans l’app.', licence: 'Le jeu ne donne pas de licence', url: 'https://doi.org/10.6084/m9.figshare.13489359' },
      { nom: 'As-Sakhawi, Hidayat al-murtab', texte: 'Poème du XIIIe siècle sur les versets qui se ressemblent, rangé par lettre. On y cherche déjà un passage par sa première lettre. Les versets semblables de l’app sont cherchés dans le texte, pas repris du poème.', licence: 'Domaine public', url: 'https://github.com/OpenITI/0650AH' },
      { nom: 'MaqamWorld', texte: 'Gammes des huit maqams, ajustées ensuite sur les notes chantées dans Maqam478. Les textes et les phrases fredonnées sont écrits pour Salam.', licence: 'Consulté, rien n’est copié', url: 'https://www.maqamworld.com' },
      { nom: 'ONNX Runtime', texte: 'Microsoft. Fait tourner les modèles sur le téléphone.', licence: 'MIT', url: 'https://onnxruntime.ai' },
      { nom: 'DeepFilterNet 3', texte: 'Hendrik Schröter et ses coauteurs, export de Kimtos Labs. Enlève le bruit d’un verset avant de le partager. Téléchargé seulement si tu le demandes (16 Mo).', licence: 'MIT ou Apache 2.0', url: 'https://huggingface.co/kimtos-labs/denoiser-dfn3' },
    ],
  },
  {
    titre: 'Textes et dessins de Salam',
    liste: [
      { nom: 'Tafsir d’Ibn Kathir', texte: 'Tafsir al-Qur’an al-ʿAzim, d’Ismaʿil ibn Kathir (mort en 1373), dans le domaine public. Traduction nouvelle en français, faite depuis l’arabe et abrégée, versets compris.', licence: 'Libre d’usage, revente interdite', url: 'https://quran.com/fr/1:1/tafsirs/ar-tafsir-ibn-kathir' },
      { nom: 'Récits et leçons', texte: 'Écrits pour Salam. Les récits suivent le Coran et le commentaire d’Ibn Kathir ; une note signale ce qui vient d’avis ou de récits rapportés. Les sujets des leçons sont ceux des affiches d’Arabic101, avec d’autres textes.', licence: 'Libre d’usage, revente interdite', url: 'https://arabic101.org' },
      { nom: 'Notes « À savoir »', texte: '543 notes courtes écrites pour Salam à partir de dix livres de recherche et du tafsir d’Ibn Kathir : contexte, lieux, mots, règles, analyses, signes, passages voisins de la Bible. Chacune donne sa source.', licence: 'Libre d’usage, revente interdite' },
      { nom: 'Bible de Louis Segond, 1910', texte: 'Traduction des passages cités dans les notes et dans « Les Écritures ».', licence: 'Domaine public' },
      { nom: 'Dessins des récits', texte: 'Images générées par ordinateur pour Salam : des animaux, des objets et des lieux, jamais de personnage.', licence: 'Libre d’usage, revente interdite' },
    ],
  },
];

/** ce que l'app fait des données : même contenu que PRIVACY.md */
export const DONNEES: { titre: string; texte: string }[] = [
  { titre: 'Ta voix', texte: 'Le micro ne sert que pendant une récitation ou un enregistrement que tu as lancé. Il se ferme quand tu quittes l’app ou verrouilles le téléphone, sauf sur iPhone si tu as allumé « Continuer écran verrouillé » dans les Réglages. Le son est analysé sur le téléphone, sans Internet. Les récitations, les fautes et l’historique restent dans l’app.' },
  { titre: 'Pas de compte, pas de mesure', texte: 'Salam ne demande ni nom ni adresse. Elle n’a ni publicité, ni outil de statistiques, ni serveur à elle.' },
  { titre: 'Ce que l’app va chercher sur Internet', texte: 'Les polices du Coran, les pages du mushaf et les récitations que tu écoutes ou que tu télécharges. Les sites qui les fournissent (Complexe du roi Fahd, Quran Foundation, QuranicAudio, Google Fonts, EveryAyah, mp3quran.net, GitHub, Hugging Face) voient alors l’adresse IP du téléphone, comme pour une page web. Ils ne reçoivent ni ta voix ni tes résultats.' },
  { titre: 'Ce que tu envoies toi-même', texte: 'Un verset partagé, une sauvegarde ou tes retours sur les corrections ne partent que si tu les envoies, avec l’app et à la personne de ton choix.' },
  { titre: 'Sauvegardes du téléphone', texte: 'Sur iPhone, les données de l’app font partie de ta sauvegarde iCloud ou d’ordinateur si tu en as activé une, sauf les voix téléchargées. Sur Android, Salam les exclut des sauvegardes automatiques.' },
  { titre: 'Effacer', texte: 'Supprimer l’app efface tout. Tu peux aussi effacer une séance, tes retours, un enregistrement ou une voix téléchargée dans les écrans correspondants.' },
];
