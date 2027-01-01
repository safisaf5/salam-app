package ch.safwan.salamwidget

// Les trois widgets, et leur mise à jour : quand l'app publie, quand on les pose ou les redimensionne, et à minuit.
import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log

private val FOURNISSEURS = mapOf(Genre.REVISION to WidgetRevision::class.java, Genre.VERSET to WidgetVerset::class.java, Genre.SEMAINE to WidgetSemaine::class.java)

private fun poses(c: Context, m: AppWidgetManager, genre: Genre) = m.getAppWidgetIds(ComponentName(c, FOURNISSEURS.getValue(genre)))

private fun dessiner(c: Context, m: AppWidgetManager, genre: Genre, ids: IntArray) {
  if (ids.isEmpty()) return
  val vues = Vues(c)
  for (id in ids) runCatching { m.updateAppWidget(id, vues.construire(genre, m.getAppWidgetOptions(id) ?: Bundle.EMPTY)) }.onFailure { Log.w("salam", "widget $genre", it) }
}

/** redessine tous les widgets posés et prépare le prochain minuit */
internal fun actualiser(c: Context) {
  val m = AppWidgetManager.getInstance(c) ?: return      // appareil sans widgets
  for (g in Genre.entries) dessiner(c, m, g, poses(c, m, g))
  programmerMinuit(c)
}

/** Un seul réveil par jour, et il ne réveille pas le téléphone (RTC) : écran éteint, il attend qu'on le rallume. Aucune
 *  autorisation à demander. Sans widget posé, rien n'est programmé. */
internal fun programmerMinuit(c: Context) {
  val m = AppWidgetManager.getInstance(c) ?: return
  val alarmes = c.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
  val envoi = PendingIntent.getBroadcast(c, 0, Intent(c, Reveil::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  if (Genre.entries.all { poses(c, m, it).isEmpty() }) alarmes.cancel(envoi)
  else alarmes.setWindow(AlarmManager.RTC, prochainMinuit(System.currentTimeMillis()) + 1000, 10 * 60_000L, envoi)
}

/** minuit, heure ou fuseau changés */
class Reveil : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) = actualiser(c) }

abstract class Fournisseur internal constructor(private val genre: Genre) : AppWidgetProvider() {
  // aussi appelé après un redémarrage du téléphone et une mise à jour de l'app, qui effacent le réveil
  override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { dessiner(c, m, genre, ids); programmerMinuit(c) }
  override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, options: Bundle) = dessiner(c, m, genre, intArrayOf(id))
  override fun onDisabled(c: Context) = programmerMinuit(c)
}
class WidgetRevision : Fournisseur(Genre.REVISION)
class WidgetVerset : Fournisseur(Genre.VERSET)
class WidgetSemaine : Fournisseur(Genre.SEMAINE)
