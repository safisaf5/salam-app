package ch.safwan.salamwidget

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SalamWidgetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SalamWidget")

    // textes JSON ; null : cette partie n'a pas changé
    AsyncFunction("publier") { cartes: String?, jours: String? ->
      appContext.reactContext?.applicationContext?.let { Donnees.publier(it, cartes, jours); actualiser(it) }
      Unit
    }

    AsyncFunction("actualiser") { appContext.reactContext?.applicationContext?.let { actualiser(it) }; Unit }
  }
}
