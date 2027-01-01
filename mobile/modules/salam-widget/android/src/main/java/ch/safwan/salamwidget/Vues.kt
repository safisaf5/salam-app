package ch.safwan.salamwidget

// Remplit les mises en page (res/layout) pour la taille exacte du widget sur l'écran d'accueil.
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.text.LineBreaker
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.SpannableString
import android.text.StaticLayout
import android.text.TextPaint
import android.text.style.StyleSpan
import android.util.SizeF
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews

private class Regle(c: Context, police: Typeface?) : Mesure {
  private val ecran = c.resources.displayMetrics
  private fun pinceau(sp: Float, gras: Boolean) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
    textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, ecran); typeface = if (gras) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
  }
  private fun mise(t: String, sp: Float, gras: Boolean, largeur: Float) =
    StaticLayout.Builder.obtain(t, 0, t.length, pinceau(sp, gras), maxOf(1, (largeur * ecran.density).toInt())).setBreakStrategy(LineBreaker.BREAK_STRATEGY_BALANCED).build()
  override fun largeur(t: String, sp: Float, gras: Boolean) = pinceau(sp, gras).measureText(t) / ecran.density
  override fun lignes(t: String, sp: Float, gras: Boolean, largeur: Float) = mise(t, sp, gras, largeur).lineCount
  override fun hauteur(t: String, sp: Float, gras: Boolean, largeur: Float) = mise(t, sp, gras, largeur).height / ecran.density
  override val arabe = police?.let { Arabe.unite(it) }
}

internal enum class Genre { REVISION, VERSET, SEMAINE }

internal class Vues(private val c: Context, private val ms: Long = System.currentTimeMillis()) {
  private val police = Arabe.police(c)
  private val regle = Regle(c, police)

  /** une vue par taille possible (debout, couché, téléphone plié ou non) : l'écran d'accueil prend celle qui convient */
  fun construire(genre: Genre, options: Bundle): RemoteViews {
    val dessiner = when (genre) { Genre.REVISION -> revision(); Genre.VERSET -> verset(); Genre.SEMAINE -> semaine() }
    if (Build.VERSION.SDK_INT >= 31) {
      @Suppress("DEPRECATION") val tailles = options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES).orEmpty().distinct().take(8)
      if (tailles.isNotEmpty()) return RemoteViews(tailles.associateWith { dessiner(it.width, it.height) })
    }
    fun lire(cle: String) = options.getInt(cle).toFloat()
    val l = lire(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH); val h = lire(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
    val lCouche = lire(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH); val hCouche = lire(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)
    if (l <= 0 || h <= 0) return dessiner(if (genre == Genre.REVISION) 150f else 320f, 150f)
    if (lCouche <= 0 || hCouche <= 0 || (l == lCouche && h == hCouche)) return dessiner(l, h)
    return RemoteViews(dessiner(lCouche, hCouche), dessiner(l, h))
  }

  private fun revision(): (Float, Float) -> RemoteViews {
    val r = revisionDuJour(Donnees.cartes(c), ms)
    return { l, h ->
      val p = planRevision(r, l, h, regle)
      base(R.layout.salam_widget_revision, l, r.s?.let { "salam://revision/$it" }).apply {
        voir(R.id.salam_widget_etiquette, p.etiquette)
        ecrire(R.id.salam_widget_titre, r.titre, p.tailleTitre)
        voir(R.id.salam_widget_sous, p.sous != null)
        p.sous?.let { ecrire(R.id.salam_widget_sous, it, p.tailleSous) }
        arabe(p.ar, r.ar)
      }
    }
  }

  private fun verset(): (Float, Float) -> RemoteViews {
    val v = Donnees.versetDuJour(c, ms)
    return { l, h ->
      val p = planVerset(v, l, h, regle)
      base(R.layout.salam_widget_verset, l, "salam://verset/${v.s}/${v.v}").apply {
        voir(R.id.salam_widget_tete, p.enTete)
        voir(R.id.salam_widget_etiquette, p.etiquette)
        setTextViewText(R.id.salam_widget_reference, v.reference)
        arabe(p.ar, v.ar)
        voir(R.id.salam_widget_fr, p.fr != null)
        p.fr?.let { ecrire(R.id.salam_widget_fr, it, p.tailleFr); setInt(R.id.salam_widget_fr, "setMaxLines", p.lignesFr) }
      }
    }
  }

  private fun semaine(): (Float, Float) -> RemoteViews {
    val jours = semaine(Donnees.jours(c), ms)
    return { l, h ->
      val p = planSemaine(jours.count { it.actif }, l, h, regle)
      base(R.layout.salam_widget_semaine, l, null).apply {
        voir(R.id.salam_widget_haut, p.titre != null)
        voir(R.id.salam_widget_etiquette, p.etiquette)
        p.titre?.let { ecrire(R.id.salam_widget_titre, it, p.tailleTitre) }
        jours.forEachIndexed { i, j ->
          setImageViewResource(LOSANGES[i], if (j.actif) R.drawable.salam_widget_losange_plein else R.drawable.salam_widget_losange_vide)
          setContentDescription(LOSANGES[i], if (j.actif) "${j.nom}, récité" else j.nom)
          voir(LETTRES[i], p.lettres)
          setTextViewText(LETTRES[i], if (j.aujourdhui) SpannableString(j.lettre).apply { setSpan(StyleSpan(Typeface.BOLD), 0, length, 0) } else j.lettre)
        }
      }
    }
  }

  // ---------- morceaux communs ----------

  private fun base(page: Int, largeur: Float, lien: String?): RemoteViews = RemoteViews(c.packageName, page).apply {
    if (Build.VERSION.SDK_INT < 31) {
      setImageViewBitmap(R.id.salam_widget_bande_jour, bande(largeur, false))
      if (Build.VERSION.SDK_INT >= 29) setImageViewBitmap(R.id.salam_widget_bande_nuit, bande(largeur, true))   // pas de mode sombre avant Android 10
    }
    val intention = lien?.let { Intent(Intent.ACTION_VIEW, Uri.parse(it)).setPackage(c.packageName) } ?: c.packageManager.getLaunchIntentForPackage(c.packageName)
    if (intention != null) setOnClickPendingIntent(android.R.id.background,
      PendingIntent.getActivity(c, 0, intention.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
  }

  private fun RemoteViews.voir(id: Int, oui: Boolean) = setViewVisibility(id, if (oui) View.VISIBLE else View.GONE)
  private fun RemoteViews.ecrire(id: Int, t: String, sp: Float) { setTextViewText(id, t); setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, sp) }
  private fun RemoteViews.arabe(b: Bloc?, texte: String?) {
    voir(R.id.salam_widget_arabe, b != null && police != null)
    if (b == null || police == null) return
    setImageViewBitmap(R.id.salam_widget_arabe, Arabe.image(c, b, police))
    setContentDescription(R.id.salam_widget_arabe, texte)
  }

  /** bande de zellige avec les deux coins du haut arrondis : avant Android 12, l'écran d'accueil ne sait pas arrondir un widget */
  private fun bande(largeur: Float, nuit: Boolean): Bitmap {
    val k = Configuration(c.resources.configuration)
    k.uiMode = (k.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or (if (nuit) Configuration.UI_MODE_NIGHT_YES else Configuration.UI_MODE_NIGHT_NO)
    val tuile = BitmapFactory.decodeResource(c.createConfigurationContext(k).resources, R.drawable.salam_widget_tuile)
    val rayon = c.resources.getDimension(R.dimen.salam_widget_rayon)
    val image = Bitmap.createBitmap((largeur * c.resources.displayMetrics.density).toInt(), c.resources.getDimensionPixelSize(R.dimen.salam_widget_bande), Bitmap.Config.ARGB_8888)
    val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(tuile, Shader.TileMode.REPEAT, Shader.TileMode.CLAMP) }
    Canvas(image).drawRoundRect(0f, 0f, image.width.toFloat(), image.height + 2 * rayon, rayon, rayon, p)
    return image
  }

  private companion object {
    val LOSANGES = intArrayOf(R.id.salam_widget_j1, R.id.salam_widget_j2, R.id.salam_widget_j3, R.id.salam_widget_j4, R.id.salam_widget_j5, R.id.salam_widget_j6, R.id.salam_widget_j7)
    val LETTRES = intArrayOf(R.id.salam_widget_l1, R.id.salam_widget_l2, R.id.salam_widget_l3, R.id.salam_widget_l4, R.id.salam_widget_l5, R.id.salam_widget_l6, R.id.salam_widget_l7)
  }
}
