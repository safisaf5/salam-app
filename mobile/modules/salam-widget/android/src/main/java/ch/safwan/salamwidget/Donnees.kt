package ch.safwan.salamwidget

// Ce que l'app a publié (src/lib/widgetAndroid.ts), et les versets du jour livrés avec le module.
import android.content.Context
import org.json.JSONArray

internal object Donnees {
  private fun memoire(c: Context) = c.getSharedPreferences("salam_widget", Context.MODE_PRIVATE)
  private fun liste(c: Context, cle: String) = runCatching { JSONArray(memoire(c).getString(cle, "[]")) }.getOrDefault(JSONArray())

  /** null : on garde ce qui était publié */
  fun publier(c: Context, cartes: String?, jours: String?) {
    val e = memoire(c).edit()
    if (cartes != null) e.putString("cartes", cartes)
    if (jours != null) e.putString("jours", jours)
    e.apply()
  }

  fun cartes(c: Context): List<CarteW> = liste(c, "cartes").let { l ->
    (0 until l.length()).mapNotNull { i -> l.optJSONObject(i)?.let { CarteW(it.optInt("s"), it.optString("nom"), it.optString("ar"), it.optLong("prochaine")) } }
  }
  fun jours(c: Context): Set<String> = liste(c, "jours").let { l -> (0 until l.length()).map { l.optString(it) }.toSet() }

  private val secours = Verset(1, 2, "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ", "Louange à Allah, Seigneur de l’univers.", "Al-Fatiha")
  fun versetDuJour(c: Context, ms: Long): Verset = runCatching {
    val l = JSONArray(c.assets.open("salam_widget_versets.json").bufferedReader().use { it.readText() })
    l.getJSONObject(rangDuVerset(ms, l.length())).run { Verset(getInt("s"), getInt("v"), getString("a"), getString("f"), getString("n")) }
  }.getOrDefault(secours)
}
