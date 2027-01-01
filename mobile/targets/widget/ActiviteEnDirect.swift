// Activité en direct d'une récitation : écran verrouillé et Dynamic Island. L'app l'ouvre, la met à jour et la ferme par
// modules/salam-activite. Dessins : VuesActivite.swift.
import ActivityKit
import SwiftUI
import WidgetKit

extension Seance {
  init(_ c: ActivityViewContext<RecitationAttributes>) {
    let e = c.state
    self.init(nom: e.nom, sourate: e.sourate, verset: e.verset, justes: e.justes, reprendre: e.reprendre, avancement: e.avancement,
              debut: e.debut, duree: e.duree, warsh: c.attributes.lecture == "warsh", perdue: c.isStale && !e.finie)
  }
}

struct ActiviteRecitation: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RecitationAttributes.self) { c in
      VueActivite(s: Seance(c)).textesAjustables()
        .background { FondZellige(pas: 28, force: 0.7) }
        .activityBackgroundTint(Teinte.fond)
        .activitySystemActionForegroundColor(Teinte.encre)
    } dynamicIsland: { c in
      let s = Seance(c)
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { IleTitre(s: s).textesAjustables().padding(.leading, 6) }
        DynamicIslandExpandedRegion(.trailing) {
          if !s.perdue { Chrono(s: s, taille: 18).foregroundStyle(Ile.encre).padding(.trailing, 6) }
        }
        DynamicIslandExpandedRegion(.bottom) { IleBas(s: s).textesAjustables().padding(.horizontal, 6).padding(.top, 6) }
      } compactLeading: {
        Image(systemName: s.icone).foregroundStyle(Ile.accent)
      } compactTrailing: {
        Text(s.court).font(.hanken(15, "Bold")).monospacedDigit().foregroundStyle(Ile.encre)
          .accessibilityLabel(s.lieu)
      } minimal: {
        Image(systemName: s.icone).foregroundStyle(Ile.accent)
      }
      .keylineTint(Ile.accent)
    }
  }
}
