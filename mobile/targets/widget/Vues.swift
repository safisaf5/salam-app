// Dessins des trois widgets, sans rien de WidgetKit : scripts/apercu-widgets.sh les rend en images sur le Mac.
// « teinte » : l'écran d'accueil teinté ou transparent d'iOS ne garde que l'opacité des couleurs, les textes secondaires pâlissent donc par opacité.
import SwiftUI
import WidgetKit

struct Titre: View {
  let texte: String
  init(_ t: String) { texte = t }
  var body: some View { Text(texte).font(.hanken(13, "SemiBold")).foregroundStyle(Teinte.or).lineLimit(1).widgetAccentable() }
}

private struct Secondaire: ViewModifier {
  @Environment(\.widgetRenderingMode) private var rendu
  func body(content: Content) -> some View { content.foregroundStyle(Teinte.doux).opacity(rendu == .fullColor ? 1 : 0.75) }
}
extension View { func secondaire() -> some View { modifier(Secondaire()) } }

// MARK: - à réviser

struct VueRevision: View {
  let r: Revision; let moyen: Bool
  private var sourate: some View {
    VStack(alignment: .leading, spacing: 0) {
      Titre("À réviser")
      Spacer(minLength: 8)
      LigneAjustee(texte: r.nom, tailles: moyen ? [28, 24, 20] : [24, 21, 18, 16]).foregroundStyle(Teinte.encre)
      Text(r.quand).font(.hanken(14, "SemiBold")).foregroundStyle(Teinte.encre).lineLimit(1)
      if !moyen, let s = r.suites.first {
        Text("Puis \(s.nom)").font(.hanken(13)).secondaire().lineLimit(1).minimumScaleFactor(0.85).padding(.top, 2)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
  var body: some View {
    if moyen {
      HStack(alignment: .bottom, spacing: 16) {
        sourate
        VStack(alignment: .leading, spacing: 9) {
          if r.suites.isEmpty {
            Text("Rien d’autre cette semaine").font(.hanken(13)).secondaire()
          }
          ForEach(Array(r.suites.prefix(3).enumerated()), id: \.offset) { _, s in
            HStack(spacing: 8) {
              Losange().stroke(Teinte.accent, lineWidth: 1.2).frame(width: 9, height: 9).widgetAccentable()
              Text(s.nom).font(.hanken(13, "SemiBold")).foregroundStyle(Teinte.encre).lineLimit(1).minimumScaleFactor(0.8)
              Spacer(minLength: 4)
              Text(s.bref).font(.hanken(12)).secondaire().lineLimit(1).fixedSize()
            }
            .accessibilityElement(children: .ignore).accessibilityLabel("\(s.nom), \(s.quand)")
          }
        }
        .frame(maxWidth: .infinity)
      }
    } else { sourate }
  }
}

struct LigneRevision: View {      // écran verrouillé
  let r: Revision
  var body: some View {
    VStack(alignment: .leading, spacing: 1) {
      Text("À réviser").font(.hanken(13, "SemiBold")).foregroundStyle(.secondary)
      Text(r.nom).font(.hanken(18, "Bold")).lineLimit(1).minimumScaleFactor(0.75).widgetAccentable()
      Text(r.suites.first.map { "Puis \($0.nom)" } ?? r.quand).font(.hanken(13)).lineLimit(1).minimumScaleFactor(0.85)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

// MARK: - verset du jour

struct VueVerset: View {
  let verset: Verset; let moyen: Bool
  var body: some View {
    GeometryReader { g in
      VStack(spacing: 0) {
        if moyen {
          HStack { Titre("Verset du jour"); Spacer(minLength: 8); Text(verset.lieu).font(.hanken(13, "SemiBold")).secondaire().lineLimit(1) }
        } else {
          HStack { Titre(verset.lieu).minimumScaleFactor(0.8); Spacer(minLength: 0) }
        }
        Spacer(minLength: 0)
        // ce que laissent en hauteur la ligne du haut et la traduction (deux lignes, trois en petit)
        TexteCoran(verset: verset, largeur: g.size.width, max: min(moyen ? 28 : 24, max(moyen ? 24 : 20, (g.size.height - (moyen ? 52 : 66)) / TexteCoran.ligne)))
          .foregroundStyle(Teinte.encre)
        Spacer(minLength: 0)
        Text(verset.f).font(.hanken(moyen ? 14 : 13)).secondaire()
          .multilineTextAlignment(.center)
          .lineLimit(moyen ? 2 : 3).minimumScaleFactor(0.85)
        if moyen { Spacer(minLength: 0) }
      }
      .frame(width: g.size.width, height: g.size.height)
    }
  }
}

struct LigneVerset: View {        // écran verrouillé
  let verset: Verset
  var body: some View {
    GeometryReader { g in
      VStack(spacing: 0) {
        TexteCoran(verset: verset, largeur: g.size.width, max: 22)
        Text(verset.lieu).font(.hanken(12, "SemiBold")).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
      }
      .frame(width: g.size.width, height: g.size.height)
    }
  }
}

// MARK: - ma semaine

private let LETTRES = ["L", "M", "M", "J", "V", "S", "D"]

extension Semaine {
  var phrase: String {
    switch total {
    case 0: return "Une nouvelle semaine"
    case 1: return "1 jour de récitation"
    case 7: return "Toute la semaine"
    default: return "\(total) jours de récitation"
    }
  }
}

struct VueSemaine: View {
  @Environment(\.widgetRenderingMode) private var rendu
  let s: Semaine
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Titre("Ma semaine")
      Text(s.phrase).font(.hanken(22, "Bold")).foregroundStyle(Teinte.encre).lineLimit(1).minimumScaleFactor(0.8).padding(.top, 2)
      Spacer(minLength: 8)
      HStack(spacing: 0) {
        ForEach(0..<7, id: \.self) { i in
          VStack(spacing: 6) {
            ZStack {
              if s.jours[i] { Losange().fill(Teinte.accent).widgetAccentable() }
              else {
                if rendu == .fullColor { Losange().fill(Teinte.fond) }     // cache le zellige ; en mode teinté, ce serait un losange plein
                Losange().inset(by: 0.75).stroke(Teinte.doux.opacity(i > s.aujourdhui ? 0.35 : 0.7), lineWidth: 1.5)
              }
            }
            .frame(width: 30, height: 30)
            Text(LETTRES[i]).font(.hanken(13, i == s.aujourdhui ? "Bold" : "Regular"))
              .foregroundStyle(i == s.aujourdhui ? Teinte.encre : Teinte.doux)
          }
          if i < 6 { Spacer(minLength: 0) }
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Ma semaine : \(s.total) \(s.total > 1 ? "jours" : "jour") de récitation")
  }
}

/// écran verrouillé, rond : sept losanges autour du nombre de jours, lundi en haut
struct RondSemaine: View {
  let s: Semaine
  var body: some View {
    GeometryReader { g in
      let c = min(g.size.width, g.size.height), t = c * 0.17
      ZStack {
        ForEach(0..<7, id: \.self) { i in
          let a = Double(i) * 2 * .pi / 7 - .pi / 2, r = (c - t) / 2 - 1
          ZStack {
            if s.jours[i] { Losange().fill(.primary).widgetAccentable() } else { Losange().inset(by: 0.6).stroke(.primary.opacity(0.5), lineWidth: 1.2) }
          }
          .frame(width: t, height: t).offset(x: r * cos(a), y: r * sin(a))
        }
        Text("\(s.total)").font(.hanken(c * 0.36, "Bold"))
      }
      .frame(width: g.size.width, height: g.size.height)
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(s.total) \(s.total > 1 ? "jours" : "jour") de récitation cette semaine")
  }
}
