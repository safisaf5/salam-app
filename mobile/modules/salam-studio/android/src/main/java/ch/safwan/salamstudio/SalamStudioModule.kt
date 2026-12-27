package ch.safwan.salamstudio

import android.graphics.Color
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File

class OptionsVideoJS : Record {
  @Field val texte: String = ""
  @Field val titre: String = ""
  @Field val sousTitre: String = ""
  @Field val police: String? = null
  @Field val fond: String? = null
  @Field val encre: String? = null
  @Field val accent: String? = null
}

private fun fichier(s: String) = File(if (s.startsWith("file:")) Uri.parse(s).path!! else s)
private fun couleur(s: String?, d: Int) = runCatching { Color.parseColor(s) }.getOrDefault(d)

class SalamStudioModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SalamStudio")

    // DeepFilterNet n'est pas porté sur Android : le modèle est ignoré, la soustraction spectrale sert toujours
    AsyncFunction("traiter") { entree: String, sortie: String, prereglage: String, _: String? ->
      val (x, sr) = lireWav(fichier(entree)); val r = traiterSon(x, sr, prereglage); val f = fichier(sortie)
      ecrireM4a(r.ch, f)
      mapOf("duree" to r.ch[0].size / 48000.0, "lufs" to r.lufs, "crete" to r.crete, "lufsAvant" to r.lufsAvant, "neuronal" to false, "uri" to Uri.fromFile(f).toString())
    }

    AsyncFunction("video") { audio: String, sortie: String, o: OptionsVideoJS ->
      val f = fichier(sortie)
      faireVideo(fichier(audio), f, OptionsVideo(o.texte, o.titre, o.sousTitre, o.police?.let { fichier(it) }, couleur(o.fond, Color.WHITE), couleur(o.encre, Color.BLACK), couleur(o.accent, Color.BLUE)))
      Uri.fromFile(f).toString()
    }

    AsyncFunction("woffEnTtf") { entree: String, sortie: String -> woffEnTtf(fichier(entree), fichier(sortie)) }
  }
}
