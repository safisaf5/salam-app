// Voir apercu-widgets.sh. Chaque planche est rendue en clair puis en sombre, à la taille réelle (images en 3x).
import AppKit
import SwiftUI
import WidgetKit

@main
@MainActor
struct Apercu {
  static let sortie = URL(fileURLWithPath: CommandLine.arguments[2])
  static let debut = Date.now.addingTimeInterval(-272)

  static func widget(_ l: CGFloat, _ h: CGFloat, force: Double = 1, @ViewBuilder _ v: () -> some View) -> some View {
    v().padding(16).frame(width: l, height: h)
      .background { FondZellige(force: force) }
      .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
  }
  static func ecran(_ l: CGFloat, _ h: CGFloat, @ViewBuilder _ v: () -> some View) -> some View {
    v().frame(width: l, height: h).environment(\.colorScheme, .dark).foregroundStyle(.white)
      .padding(10).background(Color(red: 0.2, green: 0.27, blue: 0.38), in: RoundedRectangle(cornerRadius: 12))
  }
  static func ile(_ l: CGFloat, _ r: CGFloat, @ViewBuilder _ v: () -> some View) -> some View {
    v().frame(width: l).background(.black, in: RoundedRectangle(cornerRadius: r, style: .continuous)).environment(\.colorScheme, .dark)
  }

  static func image(_ nom: String, _ v: some View) {
    for sombre in [false, true] {
      NSApplication.shared.appearance = NSAppearance(named: sombre ? .darkAqua : .aqua)
      let r = ImageRenderer(content: v.padding(20).background(sombre ? Color(white: 0.09) : Color(white: 0.9)).environment(\.colorScheme, sombre ? .dark : .light))
      r.scale = 3
      guard let c = r.cgImage, let d = NSBitmapImageRep(cgImage: c).representation(using: .png, properties: [:]) else { fatalError(nom) }
      try! d.write(to: sortie.appendingPathComponent("\(nom)-\(sombre ? "nuit" : "jour").png"))
    }
  }

  static func main() {
    _ = NSApplication.shared
    for f in Bundle.main.urls(forResourcesWithExtension: "ttf", subdirectory: nil) ?? [] { CTFontManagerRegisterFontsForURL(f as CFURL, .process, nil) }
    precondition(policeCoran(), "police du Coran absente")

    let r = Revision(sourate: 67, nom: "Al-Mulk", quand: "Aujourd’hui", suites: [.init(nom: "Ya-Sin", quand: "Demain", bref: "demain"), .init(nom: "Al-Waqi’a", quand: "Jeudi", bref: "jeu."), .init(nom: "Ar-Rahman", quand: "Samedi", bref: "sam.")])
    let longue = Revision(sourate: 74, nom: "Al-Muddaththir", quand: "Depuis 12 jours", suites: [.init(nom: "Al-Mutaffifin", quand: "Depuis 3 jours", bref: "retard"), .init(nom: "Al-Munafiqun", quand: "Mercredi", bref: "mer.")])
    let verset = { (s: Int, v: Int) in VERSETS.first { $0.s == s && $0.v == v }! }
    let sem = Semaine(jours: [true, true, false, true, true, false, false], aujourdhui: 4)

    image("petits", HStack(spacing: 16) {
      widget(158, 158) { VueRevision(r: r, moyen: false) }
      widget(158, 158, force: 0.6) { VueVerset(verset: verset(94, 6), moyen: false) }
      widget(148, 148) { VueRevision(r: longue, moyen: false) }
      widget(148, 148, force: 0.6) { VueVerset(verset: verset(85, 14), moyen: false) }
      widget(148, 148, force: 0.6) { VueVerset(verset: verset(112, 2), moyen: false) }
    })
    image("moyens", VStack(spacing: 16) {
      HStack(spacing: 16) {
        widget(338, 158, force: 0.6) { VueVerset(verset: verset(94, 5), moyen: true) }
        widget(338, 158) { VueSemaine(s: sem) }
      }
      HStack(spacing: 16) {
        widget(338, 158, force: 0.6) { VueVerset(verset: verset(36, 58), moyen: true) }
        widget(338, 158) { VueRevision(r: r, moyen: true) }
      }
      HStack(spacing: 16) {
        widget(321, 148, force: 0.6) { VueVerset(verset: verset(64, 18), moyen: true) }
        widget(321, 148) { VueRevision(r: longue, moyen: true) }
      }
      HStack(spacing: 16) {
        widget(364, 170, force: 0.6) { VueVerset(verset: verset(68, 4), moyen: true) }
        widget(321, 148) { VueSemaine(s: Semaine(jours: [true] + Array(repeating: false, count: 6), aujourdhui: 0)) }
      }
    })
    image("ecran-verrouille", HStack(spacing: 16) {
      ecran(160, 72) { LigneRevision(r: r) }
      ecran(157, 72) { LigneVerset(verset: verset(94, 6)) }
      ecran(157, 72) { LigneVerset(verset: verset(85, 14)) }
      ecran(72, 72) { RondSemaine(s: sem) }
      ecran(72, 72) { RondSemaine(s: Semaine(jours: Array(repeating: true, count: 7), aujourdhui: 6)) }
    })

    // écran d'accueil teinté ou transparent : iOS retire le fond et ne garde que l'opacité du dessin
    let teinte = { (l: CGFloat, v: AnyView) in
      Color.white.mask { v.padding(16) }.frame(width: l, height: 158).background(Color(red: 0.36, green: 0.45, blue: 0.52), in: RoundedRectangle(cornerRadius: 24, style: .continuous)).environment(\.widgetRenderingMode, .accented)
    }
    image("teinte", HStack(spacing: 16) {
      teinte(158, AnyView(VueRevision(r: r, moyen: false)))
      teinte(338, AnyView(VueVerset(verset: verset(94, 5), moyen: true)))
      teinte(338, AnyView(VueSemaine(s: sem)))
    })
    // textes agrandis de 12 % (la plus grande taille gardée), ce qui revient à un cadre plus petit d'autant sur le plus petit iPhone
    image("grands-textes", HStack(spacing: 16) {
      widget(135, 135) { VueRevision(r: longue, moyen: false) }
      widget(135, 135, force: 0.6) { VueVerset(verset: verset(112, 2), moyen: false) }
      widget(290, 135, force: 0.6) { VueVerset(verset: verset(64, 18), moyen: true) }
      widget(290, 135) { VueSemaine(s: sem) }
    })

    var s = Seance(nom: "Al-Kahf", sourate: 18, verset: 12, justes: 148, reprendre: 2, avancement: 0.11, debut: debut)
    let encours = s
    s.duree = 1124; s.avancement = 0.4; let finie = s
    s.duree = nil; s.perdue = true; let perdue = s
    let depart = Seance(nom: "Al-Muddaththir", sourate: 74, verset: 12, justes: 0, reprendre: 0, avancement: 0, debut: .now, warsh: true)
    let activite = { (x: Seance) in VueActivite(s: x).frame(width: 371).background { FondZellige(pas: 28, force: 0.7) }.clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous)) }
    let ouverte = { (x: Seance) in
      ile(371, 44) {
        VStack(spacing: 6) {
          HStack { IleTitre(s: x); Spacer(); if !x.perdue { Chrono(s: x, taille: 18).foregroundStyle(Ile.encre) } }.padding(.horizontal, 6).frame(height: 30)
          IleBas(s: x).padding(.horizontal, 6)
        }.padding(16)
      }
    }
    image("activite", HStack(alignment: .top, spacing: 20) {
      VStack(spacing: 16) { activite(encours); activite(depart); activite(finie); activite(perdue) }
      VStack(spacing: 16) {
        ile(250, 19) {
          HStack { Image(systemName: encours.icone).foregroundStyle(Ile.accent); Spacer(); Text(encours.court).font(.hanken(15, "Bold")).foregroundStyle(Ile.encre) }.padding(.horizontal, 14).frame(height: 37)
        }
        ouverte(encours); ouverte(depart); ouverte(finie)
      }
    })

    // tous les versets, pour relire : rien ne doit être rogné ni toucher la traduction
    for (nom, court) in [("versets-moyens", false), ("versets-petits", true)] {
      let liste = VERSETS.filter { court ? $0.p : !$0.p }, n = court ? 7 : 5
      image(nom, VStack(spacing: 10) {
        ForEach(0..<(liste.count + n - 1) / n, id: \.self) { l in
          HStack(spacing: 10) {
            ForEach(liste[l * n..<min(liste.count, (l + 1) * n)], id: \.lieu) { v in
              if court { widget(148, 148, force: 0.6) { VueVerset(verset: v, moyen: false) } } else { widget(321, 148, force: 0.6) { VueVerset(verset: v, moyen: true) } }
            }
          }
        }
      })
    }
  }
}
