// Widgets de Salam : la sourate à réviser (ou un verset s'il n'y en a pas), le verset du jour, les jours récités de la semaine,
// et l'activité en direct d'une récitation. Données : Donnees.swift. Dessins : Vues.swift et VuesActivite.swift.
import SwiftUI
import WidgetKit

struct Entree<T>: TimelineEntry { let date: Date; let contenu: T }

/// une entrée maintenant et une à chaque minuit des sept jours qui viennent : le widget change de jour tout seul
struct Fournisseur<T>: TimelineProvider {
  let contenu: (Date) -> T
  func placeholder(in context: Context) -> Entree<T> { entree(.now) }
  func getSnapshot(in context: Context, completion: @escaping (Entree<T>) -> Void) { completion(entree(.now)) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entree<T>>) -> Void) {
    let cal = Calendar.current, now = Date.now, jour = cal.startOfDay(for: now)
    let minuits = (1...7).compactMap { cal.date(byAdding: .day, value: $0, to: jour) }
    completion(Timeline(entries: ([now] + minuits).map(entree), policy: .atEnd))
  }
  private func entree(_ d: Date) -> Entree<T> { Entree(date: d, contenu: contenu(d)) }
}

extension View {
  /// iOS retire ce fond de lui-même en mode teinté, transparent ou en veille
  func fondSalam(_ url: URL?, force: Double = 1) -> some View { textesAjustables().containerBackground(for: .widget) { FondZellige(force: force) }.widgetURL(url) }
  /// écran verrouillé : pas de fond à nous
  func sansFond(_ url: URL?) -> some View { textesAjustables().containerBackground(for: .widget) { Color.clear }.widgetURL(url) }
}

// MARK: - à réviser

struct EcranRevision: View {
  @Environment(\.widgetFamily) private var famille
  let date: Date; let r: Revision?
  var body: some View {
    if let r {
      switch famille {
      case .accessoryInline: Text("À réviser : \(r.nom)").widgetURL(r.lien)
      case .accessoryRectangular: LigneRevision(r: r).sansFond(r.lien)
      default: VueRevision(r: r, moyen: famille == .systemMedium).fondSalam(r.lien)
      }
    } else { EcranVerset(date: date) }
  }
}

struct WidgetRevision: Widget {
  var body: some WidgetConfiguration {
    // « SalamWidget » : le nom du premier widget, gardé pour que ceux déjà posés continuent de marcher
    StaticConfiguration(kind: "SalamWidget", provider: Fournisseur { revision($0, lireCartes()) }) { EcranRevision(date: $0.date, r: $0.contenu) }
      .configurationDisplayName("À réviser")
      .description("La sourate à réviser aujourd’hui, puis la suivante. Un verset les jours sans révision.")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
  }
}

// MARK: - verset du jour

struct EcranVerset: View {
  @Environment(\.widgetFamily) private var famille
  let date: Date
  var body: some View {
    let v = versetDuJour(date, court: famille != .systemMedium)
    switch famille {
    case .accessoryInline: Text("Verset du jour : \(v.lieu)").widgetURL(v.lien)
    case .accessoryRectangular: LigneVerset(verset: v).sansFond(v.lien)
    default: VueVerset(verset: v, moyen: famille == .systemMedium).fondSalam(v.lien, force: 0.6)
    }
  }
}

struct WidgetVerset: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SalamVerset", provider: Fournisseur { _ in () }) { EcranVerset(date: $0.date) }
      .configurationDisplayName("Verset du jour")
      .description("Un verset court et sa traduction, un nouveau chaque jour.")
      .supportedFamilies([.systemMedium, .systemSmall, .accessoryRectangular, .accessoryInline])
  }
}

// MARK: - ma semaine

struct EcranSemaine: View {
  @Environment(\.widgetFamily) private var famille
  let s: Semaine
  var body: some View {
    if famille == .accessoryCircular { RondSemaine(s: s).sansFond(nil) } else { VueSemaine(s: s).fondSalam(nil) }
  }
}

struct WidgetSemaine: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SalamSemaine", provider: Fournisseur { semaine($0, lireJoursRecites()) }) { EcranSemaine(s: $0.contenu) }
      .configurationDisplayName("Ma semaine")
      .description("Un losange pour chaque jour où tu as récité.")
      .supportedFamilies([.systemMedium, .accessoryCircular])
  }
}

@main
struct SalamWidgets: WidgetBundle {
  var body: some Widget {
    WidgetRevision()
    WidgetVerset()
    WidgetSemaine()
    ActiviteRecitation()
  }
}
