package ch.safwan.salamwidget

// Le texte arabe en image : un widget n'accepte pas une police téléchargée. L'image est dessinée à la densité de l'écran, en noir
// sur transparent ; la mise en page la teinte (encre le jour, crème la nuit) sans jamais l'étirer.
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.text.Layout
import android.text.SpannableString
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.style.LineHeightSpan
import java.io.File
import kotlin.math.ceil

internal object Arabe {
  private var gardee: Pair<Long, Typeface>? = null

  /** Amiri Quran, que l'app télécharge dans ses documents (src/lib/polices.ts) ; null si elle n'y est pas encore */
  @Synchronized fun police(c: Context): Typeface? {
    val f = File(c.filesDir, "polices/AmiriQuran.ttf")
    val date = f.lastModified()
    if (date == 0L) return null
    gardee?.let { if (it.first == date) return it.second }
    return runCatching {
      // une page web enregistrée à la place d'une police donnerait la police du téléphone
      val debut = f.inputStream().use { e -> ByteArray(4).also { e.read(it) } }
      if (debut.contentEquals(byteArrayOf(0, 1, 0, 0)) || String(debut, Charsets.ISO_8859_1) in listOf("OTTO", "true")) Typeface.createFromFile(f) else null
    }.getOrNull()?.also { gardee = date to it }
  }

  private fun pinceau(police: Typeface, taille: Float) = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG or Paint.LINEAR_TEXT_FLAG).apply {
    typeface = police; textSize = taille; color = Color.BLACK
  }

  /** largeur d'un texte à la taille 1 */
  fun unite(police: Typeface): (String) -> Float { val p = pinceau(police, 200f); return { p.measureText(it) / 200f } }

  fun image(c: Context, b: Bloc, police: Typeface): Bitmap {
    val ecran = c.resources.displayMetrics
    val taille = b.taille * ecran.density
    val p = pinceau(police, taille)
    val large = ceil(b.lignes.maxOf { p.measureText(it) } + 2 * DEBORD * taille).toInt()
    val texte = SpannableString(b.lignes.joinToString("\n"))
    texte.setSpan(Ligne((INTERLIGNE * taille).toInt(), (LIGNE_DE_BASE * taille).toInt()), 0, texte.length, Spanned.SPAN_INCLUSIVE_INCLUSIVE)
    val mise = StaticLayout.Builder.obtain(texte, 0, texte.length, p, large)
      .setAlignment(Layout.Alignment.ALIGN_CENTER).setTextDirection(TextDirectionHeuristics.RTL).setIncludePad(false).build()
    val image = Bitmap.createBitmap(large, mise.height, Bitmap.Config.ARGB_8888)
    image.density = ecran.densityDpi
    mise.draw(Canvas(image))
    return image
  }

  /** toutes les lignes à la même hauteur, la ligne de base toujours au même endroit */
  private class Ligne(private val hauteur: Int, private val base: Int) : LineHeightSpan {
    override fun chooseHeight(t: CharSequence, debut: Int, fin: Int, debutSpan: Int, y: Int, m: Paint.FontMetricsInt) {
      m.ascent = -base; m.descent = hauteur - base; m.top = m.ascent; m.bottom = m.descent
    }
  }
}
