// Widget de Salam. S'il y a une sourate à réviser aujourd'hui : son nom, le retard et le nombre en attente.
// Sinon : un verset du jour, choisi d'après la date dans versets.json (scripts/versets-widget.py).
// L'app écrit ses cartes de révision dans l'App Group (src/lib/widget.ts) ; l'échéance est recalculée ici,
// si bien que le widget passe tout seul au verset ou à la révision quand le jour change.
import CoreText
import SwiftUI
import WidgetKit

let GROUPE = "group.ch.safwan.salam"

struct CarteW: Decodable { let s: Int; let nom: String; let ar: String; let prochaine: Double }
struct Verset: Decodable { let s: Int; let v: Int; let a: String; let f: String; let n: String }

enum Contenu {
  case revision(CarteW, retard: Int, total: Int, suivantes: [String])
  case verset(Verset)
}

struct Entree: TimelineEntry { let date: Date; let contenu: Contenu }

func lireCartes() -> [CarteW] {
  guard let txt = UserDefaults(suiteName: GROUPE)?.string(forKey: "cartes"), let d = txt.data(using: .utf8) else { return [] }
  return (try? JSONDecoder().decode([CarteW].self, from: d)) ?? []
}

let VERSETS: [Verset] = {
  guard let url = Bundle.main.url(forResource: "versets", withExtension: "json"), let d = try? Data(contentsOf: url),
        let v = try? JSONDecoder().decode([Verset].self, from: d), !v.isEmpty else {
    return [Verset(s: 1, v: 2, a: "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ", f: "Louange à Allah, Seigneur de l'univers.", n: "Al-Fatiha")]
  }
  return v
}()

/// même verset toute la journée (jour local), et des versets éloignés d'un jour à l'autre
func versetDuJour(_ date: Date) -> Verset {
  let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
  var utc = Calendar(identifier: .gregorian); utc.timeZone = TimeZone(identifier: "UTC")!
  let jour = Int((utc.date(from: c)?.timeIntervalSince1970 ?? 0) / 86400)
  return VERSETS[((jour % VERSETS.count) * 7919) % VERSETS.count]
}

func contenu(_ date: Date, _ cartes: [CarteW]) -> Contenu {
  let ms = date.timeIntervalSince1970 * 1000
  let dues = cartes.filter { $0.prochaine <= ms }.sorted { $0.prochaine < $1.prochaine }
  guard let c = dues.first else { return .verset(versetDuJour(date)) }
  let cal = Calendar.current
  let echeance = cal.startOfDay(for: Date(timeIntervalSince1970: c.prochaine / 1000))
  let retard = cal.dateComponents([.day], from: echeance, to: cal.startOfDay(for: date)).day ?? 0
  return .revision(c, retard: max(0, retard), total: dues.count, suivantes: dues.dropFirst().map(\.nom))
}

struct Fournisseur: TimelineProvider {
  func placeholder(in context: Context) -> Entree { Entree(date: .now, contenu: .verset(versetDuJour(.now))) }
  func getSnapshot(in context: Context, completion: @escaping (Entree) -> Void) {
    completion(Entree(date: .now, contenu: contenu(.now, lireCartes())))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entree>) -> Void) {
    let cartes = lireCartes(), cal = Calendar.current, now = Date.now
    // une entrée à chaque minuit (verset, retard) et à chaque échéance des 7 jours qui viennent
    var dates: Set<Date> = [now]
    for j in 1...7 { if let d = cal.date(byAdding: .day, value: j, to: cal.startOfDay(for: now)) { dates.insert(d) } }
    let fin = now.addingTimeInterval(7 * 86400)
    for c in cartes {
      let d = Date(timeIntervalSince1970: c.prochaine / 1000)
      if d > now && d < fin { dates.insert(d) }
    }
    let entrees = dates.sorted().map { Entree(date: $0, contenu: contenu($0, cartes)) }
    completion(Timeline(entries: entrees, policy: .atEnd))
  }
}

// MARK: - apparence (src/theme.ts : cobalt, Hanken Grotesk)

extension Font {
  static func hanken(_ taille: CGFloat, _ graisse: String = "Regular") -> Font { .custom("HankenGrotesk-\(graisse)", size: taille) }
  /// texte coranique en Amiri Quran, comme l'app (copiée dans l'App Group par src/lib/widget.ts), sinon police système
  static func coran(_ taille: CGFloat) -> Font { policeCoran() ? .custom("AmiriQuran-Regular", size: taille) : .system(size: taille) }
}

private var coranPrete = false
func policeCoran() -> Bool {
  if coranPrete { return true }
  guard let dossier = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: GROUPE) else { return false }
  let url = dossier.appendingPathComponent("AmiriQuran.ttf")
  guard FileManager.default.fileExists(atPath: url.path) else { return false }
  CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)   // déjà enregistrée : erreur sans conséquence
  coranPrete = UIFont(name: "AmiriQuran-Regular", size: 12) != nil
  return coranPrete
}

func texteRetard(_ r: Int, court: Bool = false) -> String {
  if r == 0 { return "Aujourd’hui" }
  if court { return "\(r) j de retard" }
  return r == 1 ? "1 jour de retard" : "\(r) jours de retard"
}
func texteAttente(_ n: Int, court: Bool = false) -> String {
  if court { return "\(n) en attente" }
  return n == 1 ? "1 sourate en attente" : "\(n) sourates en attente"
}

struct VueRevision: View {
  let carte: CarteW; let retard: Int; let total: Int; let suivantes: [String]; let famille: WidgetFamily
  var body: some View {
    if famille == .systemSmall {
      VStack(alignment: .leading, spacing: 0) {
        Text("À réviser").font(.hanken(13, "SemiBold")).foregroundStyle(.white.opacity(0.8))
        Spacer(minLength: 4)
        Text(carte.nom).font(.hanken(22, "Bold")).lineLimit(1).minimumScaleFactor(0.6)
        Text(carte.ar).font(.coran(22)).foregroundStyle(.white.opacity(0.85)).lineLimit(1)
          .frame(height: 26)   // Amiri a de très hautes lignes : sans ça, le nom latin rétrécit
        Spacer(minLength: 4)
        Text(texteRetard(retard)).font(.hanken(15, "SemiBold")).lineLimit(1).minimumScaleFactor(0.8)
        Text(texteAttente(total)).font(.hanken(13)).foregroundStyle(.white.opacity(0.8)).lineLimit(1).minimumScaleFactor(0.7)
      }
      .foregroundStyle(.white)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    } else {
      HStack(alignment: .top, spacing: 12) {
        VStack(alignment: .leading, spacing: 0) {
          Text("À réviser").font(.hanken(13, "SemiBold")).foregroundStyle(.white.opacity(0.8))
          Spacer(minLength: 4)
          Text(carte.nom).font(.hanken(28, "Bold")).lineLimit(1).minimumScaleFactor(0.6)
          Text(texteRetard(retard)).font(.hanken(15, "SemiBold"))
          Spacer(minLength: 4)
          Text(texteAttente(total)).font(.hanken(13, "SemiBold")).foregroundStyle(.white.opacity(0.9))
          Text(suivantes.isEmpty ? "Rien d’autre aujourd’hui" : "Puis " + suivantes.prefix(3).joined(separator: ", "))
            .font(.hanken(13)).foregroundStyle(.white.opacity(0.75)).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        Text(carte.ar).font(.coran(40)).foregroundStyle(.white.opacity(0.9))
          .lineLimit(1).minimumScaleFactor(0.5).frame(maxWidth: 120, alignment: .trailing)
      }
      .foregroundStyle(.white)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
  }
}

struct VueVerset: View {
  let verset: Verset; let famille: WidgetFamily
  var ref: String { "\(verset.n) \(verset.s):\(verset.v)" }
  var arabe: some View {
    Text(verset.a)
      .foregroundStyle(Color("encre"))
      .multilineTextAlignment(.trailing)
      .lineLimit(2).minimumScaleFactor(0.5)
      .frame(maxWidth: .infinity, alignment: .trailing)
  }
  var body: some View {
    if famille == .systemSmall {
      VStack(alignment: .leading, spacing: 6) {
        arabe.font(.coran(22))
        Text(verset.f).font(.hanken(13)).foregroundStyle(Color("doux"))
          .lineLimit(3).minimumScaleFactor(0.8)
          .frame(maxWidth: .infinity, alignment: .leading)
        Spacer(minLength: 0)
        Text(ref).font(.hanken(12, "SemiBold")).foregroundStyle(Color("cobalt")).lineLimit(1).minimumScaleFactor(0.7)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    } else {
      VStack(alignment: .leading, spacing: 0) {
        HStack {
          Text("Verset du jour").font(.hanken(13, "SemiBold")).foregroundStyle(Color("cobalt"))
          Spacer()
          Text(ref).font(.hanken(13)).foregroundStyle(Color("doux")).lineLimit(1)
        }
        Spacer(minLength: 4)
        arabe.font(.coran(28))
        Spacer(minLength: 4)
        Text(verset.f).font(.hanken(15)).foregroundStyle(Color("doux"))
          .lineLimit(2).minimumScaleFactor(0.8)
          .frame(maxWidth: .infinity, alignment: .leading)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
  }
}

struct VueEcran: View {
  @Environment(\.widgetFamily) var famille
  let entree: Entree

  var body: some View {
    switch famille {
    case .accessoryInline: inline
    case .accessoryRectangular: rectangulaire
    default: accueil
    }
  }

  @ViewBuilder var accueil: some View {
    switch entree.contenu {
    case let .revision(c, retard, total, suivantes):
      VueRevision(carte: c, retard: retard, total: total, suivantes: suivantes, famille: famille)
        .containerBackground(for: .widget) { Color("revisionFond") }
        .widgetURL(URL(string: "salam://revision/\(c.s)"))
    case let .verset(v):
      VueVerset(verset: v, famille: famille)
        .containerBackground(for: .widget) { Color("fond") }
        .widgetURL(URL(string: "salam://verset/\(v.s)/\(v.v)"))
    }
  }

  @ViewBuilder var rectangulaire: some View {
    switch entree.contenu {
    case let .revision(c, retard, total, _):
      VStack(alignment: .leading, spacing: 0) {
        Text("À réviser").font(.hanken(13, "Bold"))
        Text(c.nom).font(.hanken(15, "SemiBold")).lineLimit(1)
        Text("\(texteRetard(retard, court: true)) · \(texteAttente(total, court: true))").font(.hanken(13)).lineLimit(1).minimumScaleFactor(0.8)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .containerBackground(for: .widget) { Color.clear }
      .widgetURL(URL(string: "salam://revision/\(c.s)"))
    case let .verset(v):
      VStack(alignment: .leading, spacing: 0) {
        Text(v.a).font(.coran(16)).lineLimit(2).minimumScaleFactor(0.7)
          .frame(maxWidth: .infinity, alignment: .trailing).multilineTextAlignment(.trailing)
        Text("\(v.n) \(v.s):\(v.v)").font(.hanken(13, "SemiBold")).lineLimit(1)
      }
      .containerBackground(for: .widget) { Color.clear }
      .widgetURL(URL(string: "salam://verset/\(v.s)/\(v.v)"))
    }
  }

  @ViewBuilder var inline: some View {
    switch entree.contenu {
    case let .revision(c, retard, _, _):
      Text("À réviser : \(c.nom)\(retard > 0 ? " · \(retard) j" : "")")
        .widgetURL(URL(string: "salam://revision/\(c.s)"))
    case let .verset(v):
      Text("Verset du jour · \(v.n) \(v.s):\(v.v)")
        .widgetURL(URL(string: "salam://verset/\(v.s)/\(v.v)"))
    }
  }
}

struct SalamWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SalamWidget", provider: Fournisseur()) { VueEcran(entree: $0) }
      .configurationDisplayName("Salam")
      .description("La sourate à réviser aujourd’hui, sinon un verset du jour.")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
  }
}

@main
struct SalamWidgets: WidgetBundle {
  var body: some Widget { SalamWidget() }
}
