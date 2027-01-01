package ch.safwan.salamwidget

// Ce que montrent les widgets, et comment le ranger dans la place donnée. Rien d'Android ici : outils/apercu.sh
// compile ce fichier seul et en dessine les images. Les mesures sont en dp.
import java.util.Calendar
import java.util.TimeZone

internal class CarteW(val s: Int, val nom: String, val ar: String, val prochaine: Long)
internal class Verset(val s: Int, val v: Int, val ar: String, val fr: String, val nom: String) { val reference get() = "$nom $s:$v" }

// ---------- dates ----------

/** numéro du jour local, compté depuis 1970 (comme le widget iPhone) */
internal fun numeroJour(ms: Long): Int {
  val c = Calendar.getInstance().apply { timeInMillis = ms }
  val utc = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply { clear(); set(c[Calendar.YEAR], c[Calendar.MONTH], c[Calendar.DAY_OF_MONTH]) }
  return Math.floorDiv(utc.timeInMillis, 86_400_000L).toInt()
}

internal fun prochainMinuit(ms: Long): Long = Calendar.getInstance().apply {
  timeInMillis = ms
  set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
  add(Calendar.DAY_OF_MONTH, 1)
}.timeInMillis

/** même verset toute la journée, le même que sur iPhone, et des versets éloignés d'un jour à l'autre */
internal fun rangDuVerset(ms: Long, total: Int): Int = ((numeroJour(ms) % total) * 7919) % total

// ---------- textes ----------

/** s : sourate à ouvrir (null : ouvrir l'app) ; sous : la même phrase, de la plus complète à la plus courte */
internal class Revision(val s: Int?, val titre: String, val ar: String?, val sous: List<String>)

internal fun revisionDuJour(cartes: List<CarteW>, ms: Long): Revision {
  val rangees = cartes.sortedBy { it.prochaine }
  val dues = rangees.filter { it.prochaine <= ms }
  val c = dues.firstOrNull()
  if (c != null) {
    val r = maxOf(0, numeroJour(ms) - numeroJour(c.prochaine))
    val quand = when (r) { 0 -> "Aujourd’hui"; 1 -> "1 jour de\u00A0retard"; else -> "$r jours de\u00A0retard" }
    val puis = dues.getOrNull(1)?.let { "$quand, puis ${it.nom}" }
    val reste = dues.size - 2
    val autres = if (puis != null && reste > 0) "$puis et $reste autre${if (reste > 1) "s" else ""}" else null
    return Revision(c.s, c.nom, c.ar, listOfNotNull(autres, puis, quand))
  }
  val p = rangees.firstOrNull() ?: return Revision(null, "Rien à réviser", null,
    listOf("Récite une sourate par cœur\u00A0: elle reviendra ici le jour venu.", "Récite une sourate par cœur."))
  val n = numeroJour(p.prochaine) - numeroJour(ms)
  val quand = if (n <= 1) "demain" else "dans $n jours"
  return Revision(null, "Rien aujourd’hui", null, listOf("Prochaine révision\u00A0: ${p.nom}, $quand", "${p.nom} $quand"))
}

internal class JourSemaine(val lettre: String, val nom: String, val actif: Boolean, val aujourdhui: Boolean)
private val NOMS = listOf("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")

/** la semaine en cours, du lundi au dimanche ; jours : clés « 2026-12-18 » des jours récités (src/lib/assiduite.ts) */
internal fun semaine(jours: Set<String>, ms: Long): List<JourSemaine> {
  val c = Calendar.getInstance().apply { timeInMillis = ms; set(Calendar.HOUR_OF_DAY, 12) }
  val rang = (c[Calendar.DAY_OF_WEEK] + 5) % 7
  c.add(Calendar.DAY_OF_MONTH, -rang)
  return NOMS.mapIndexed { i, nom ->
    val mois = c[Calendar.MONTH] + 1; val jour = c[Calendar.DAY_OF_MONTH]
    val cle = "${c[Calendar.YEAR]}-${if (mois < 10) "0" else ""}$mois-${if (jour < 10) "0" else ""}$jour"
    c.add(Calendar.DAY_OF_MONTH, 1)
    JourSemaine(nom.take(1).uppercase(), nom, cle in jours, i == rang)
  }
}

internal fun titreSemaine(n: Int): List<String> = when (n) {
  0 -> listOf("Pas encore de récitation", "À commencer")
  1 -> listOf("1 jour de récitation", "1 jour")
  else -> listOf("$n jours de récitation", "$n jours")
}

/** mêmes remplacements que versAmiri (src/moteur/ecriture.ts) : tanwin « ouverts », sinon un petit mîm de trop s'affiche */
internal fun versAmiri(t: String): String = t
  .replace("\u064B\u06ED", "\u08F0").replace("\u064C\u06ED", "\u08F1").replace("\u064D\u06E2", "\u08F2")
  .replace("\u064B\u06E2", "\u064E\u06E2").replace("\u064C\u06E2", "\u064F\u06E2").replace("\u064D\u06ED", "\u0650\u06ED")

// ---------- mise en lignes du texte arabe ----------

/** hauteur d'une ligne, en nombre de fois la taille : les signes d'Amiri Quran montent et descendent loin */
internal const val INTERLIGNE = 2.45f
/** ligne de base, depuis le haut de la ligne. La police la place à 1,815 : les signes du bas dépassaient alors de la ligne d'un
 *  quart de taille, et le bord de l'image les coupait. À 1,485, tous les mots des versets du jour tiennent entiers */
internal const val LIGNE_DE_BASE = 1.485f
/** de l'air à gauche et à droite : quelques lettres débordent un peu de leur largeur */
internal const val DEBORD = 0.18f

internal class Bloc(val lignes: List<String>, val taille: Float) { val hauteur get() = lignes.size * INTERLIGNE * taille }

/** Le texte entier, à la plus grande taille qui tient : on coupe seulement entre deux mots, en lignes de longueurs proches.
 *  null si même la petite taille ne tient pas : on ne rogne jamais. unite : largeur d'un texte à la taille 1 */
internal fun composer(texte: String, largeur: Float, hauteur: Float, tailleMin: Float, tailleMax: Float, unite: (String) -> Float): Bloc? {
  val mots = texte.split(' ').filter { it.isNotEmpty() }
  if (mots.isEmpty() || largeur <= 0 || hauteur <= 0) return null
  val l = FloatArray(mots.size) { unite(mots[it]) }
  val blanc = unite("${mots[0]} ${mots[0]}") - 2 * l[0]
  val max = (hauteur / (INTERLIGNE * tailleMin)).toInt().coerceAtMost(mots.size)
  var mieux: Bloc? = null
  for (n in 1..max) {
    val coupes = couper(l, blanc, n)
    val lignes = coupes.map { (a, b) -> mots.subList(a, b).joinToString(" ") }
    val large = lignes.maxOf(unite)
    val t = minOf(tailleMax, largeur / (large + 2 * DEBORD), hauteur / (INTERLIGNE * n))
    if (t >= tailleMin && t > (mieux?.taille ?: 0f) + 0.01f) mieux = Bloc(lignes, t)
  }
  return mieux
}

/** n lignes dont la plus longue est la plus courte possible */
private fun couper(l: FloatArray, blanc: Float, n: Int): List<Pair<Int, Int>> {
  val m = l.size
  val cumul = FloatArray(m + 1).also { for (i in 0 until m) it[i + 1] = it[i] + l[i] }
  fun large(a: Int, b: Int) = cumul[b] - cumul[a] + blanc * (b - a - 1)
  val cout = Array(n + 1) { FloatArray(m + 1) { Float.MAX_VALUE } }
  val debut = Array(n + 1) { IntArray(m + 1) }
  cout[0][0] = 0f
  for (k in 1..n) for (b in k..m) for (a in k - 1 until b) {
    val c = maxOf(cout[k - 1][a], large(a, b))
    if (c < cout[k][b]) { cout[k][b] = c; debut[k][b] = a }
  }
  val out = ArrayList<Pair<Int, Int>>()
  var b = m
  for (k in n downTo 1) { out.add(0, debut[k][b] to b); b = debut[k][b] }
  return out
}

// ---------- disposition ----------

/** mesure des textes ; celle de l'appareil suit la taille de texte choisie dans les réglages du téléphone */
internal interface Mesure {
  fun largeur(t: String, sp: Float, gras: Boolean): Float
  fun lignes(t: String, sp: Float, gras: Boolean, largeur: Float): Int
  fun hauteur(t: String, sp: Float, gras: Boolean, largeur: Float): Float
  /** largeur d'un texte arabe à la taille 1 ; null tant que la police n'est pas téléchargée */
  val arabe: ((String) -> Float)?
}

/** bande de zellige et filet en haut, puis marges de la page (les mêmes que res/values/dimens.xml) */
internal const val BANDE = 21.5f
internal const val MARGE = 16f
internal const val MARGE_HAUT = 6f
internal const val MARGE_BAS = 10f
private const val PETIT = 13f

private fun utile(l: Float, h: Float) = (l - 2 * MARGE) to (h - BANDE - MARGE_HAUT - MARGE_BAS)

/** sous null : juste la place du titre */
internal class PlanRevision(val etiquette: Boolean, val tailleTitre: Float, val sous: String?, val tailleSous: Float, val ar: Bloc?)

internal fun planRevision(r: Revision, l: Float, h: Float, m: Mesure): PlanRevision {
  val (large, haut) = utile(l, h)
  // le nom arabe de la sourate, à droite, quand le widget est large
  val arabe = m.arabe
  val ar = if (r.ar != null && arabe != null && large >= 220) composer(r.ar, large * 0.4f, haut, 20f, 38f, arabe) else null
  val reste = if (ar != null && arabe != null) large - (arabe(ar.lignes[0]) + 2 * DEBORD) * ar.taille - 12 else large
  val sp = listOf(26f, 24f, 22f, 20f, 18f, 16f, 14f).let { t -> t.firstOrNull { m.largeur(r.titre, it, true) <= reste } ?: t.last() }
  val hEt = m.hauteur("À réviser", PETIT, false, reste) + 2
  for ((etiquette, titre) in listOf(true to sp, false to sp, false to minOf(sp, 20f), false to minOf(sp, 17f))) {
    val place = haut - m.hauteur(r.titre, titre, true, reste) - if (etiquette) hEt else 0f
    for (s in r.sous) for (t in listOf(14f, PETIT))
      if (m.lignes(s, t, false, reste) <= 3 && m.hauteur(s, t, false, reste) <= place) return PlanRevision(etiquette, titre, s, t, ar)
  }
  return PlanRevision(false, minOf(sp, 20f), null, PETIT, ar)
}

/** ar null : la traduction seule ; fr null : l'arabe seul, quand les deux ne tiennent pas. enTete faux : la référence passe à la fin de la traduction. etiquette faux : pas la place
 *  d'écrire « Verset du jour » à côté de la référence. lignesFr : au-delà, la traduction finit par « … » */
internal class PlanVerset(val enTete: Boolean, val etiquette: Boolean, val ar: Bloc?, val fr: String?, val tailleFr: Float, val lignesFr: Int = 20)

internal fun planVerset(v: Verset, l: Float, h: Float, m: Mesure): PlanVerset {
  val (large, haut) = utile(l, h)
  val hTete = m.hauteur("Verset du jour", PETIT, false, large) + 2
  val etiquette = m.largeur("Verset du jour", PETIT, true) + 12 + m.largeur(v.reference, PETIT, false) <= large
  val avecRef = "${v.fr} (${v.reference.replace(' ', '\u00A0')})"
  val arabe = m.arabe
  if (arabe != null) {
    val texte = versAmiri(v.ar)
    var mieux: PlanVerset? = null
    for (enTete in listOf(true, false)) for (sp in listOf(15f, 14f, PETIT, 12f)) {
      val fr = if (enTete) v.fr else avecRef
      val libre = haut - m.hauteur(fr, sp, false, large) - if (enTete) hTete else 0f
      val b = composer(texte, large, libre, 17f, 34f, arabe) ?: continue
      if (b.taille >= 22) return PlanVerset(enTete, etiquette, b, fr, sp)
      if (b.taille > (mieux?.ar?.taille ?: 0f) + 0.5f) mieux = PlanVerset(enTete, etiquette, b, fr, sp)
    }
    if (mieux != null) return mieux
    composer(texte, large, haut - hTete, 17f, 34f, arabe)?.let { return PlanVerset(true, etiquette, it, null, 12f) }
  }
  for (enTete in listOf(true, false)) for (sp in listOf(18f, 16f, 15f, 14f, PETIT, 12f)) {
    val fr = if (enTete) v.fr else avecRef
    if (m.hauteur(fr, sp, false, large) <= haut - if (enTete) hTete else 0f) return PlanVerset(enTete, etiquette, null, fr, sp)
  }
  return PlanVerset(false, etiquette, null, avecRef, 12f, maxOf(1, (haut / m.hauteur("L", 12f, false, large)).toInt()))
}

internal class PlanSemaine(val etiquette: Boolean, val titre: String?, val tailleTitre: Float, val lettres: Boolean = true)

internal fun planSemaine(n: Int, l: Float, h: Float, m: Mesure): PlanSemaine {
  val (large, haut) = utile(l, h)
  // losange 24, espace 4, lettre, et un peu d'air au-dessus
  val hLettre = m.hauteur("L", PETIT, false, large)
  val libre = haut - 34 - hLettre
  for (etiquette in listOf(true, false)) for (sp in listOf(22f, 20f, 18f, 16f)) for (t in titreSemaine(n)) {
    val place = libre - if (etiquette) m.hauteur("Ma semaine", PETIT, false, large) + 2 else 0f
    if (m.largeur(t, sp, true) <= large && m.hauteur(t, sp, true, large) <= place) return PlanSemaine(etiquette, t, sp)
  }
  return PlanSemaine(false, null, 16f, 28 + hLettre <= haut)
}
