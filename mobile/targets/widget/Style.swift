// Apparence commune des widgets et de l'activité en direct : polices, couleurs (expo-target.config.js), zellige.
import CoreText
import SwiftUI

enum Teinte {
  static let fond = Color("fond"), encre = Color("encre"), doux = Color("doux"), accent = Color("principal"), or = Color("or")
  static let etoile = Color("etoile"), joint = Color("joint"), faute = Color("faute"), arret = Color("arret")
}

extension View {
  /// les textes suivent la taille choisie dans iOS, jusqu'à celle qui tient encore dans un widget
  func textesAjustables() -> some View { dynamicTypeSize(...DynamicTypeSize.xLarge) }
}

extension Font {
  static func hanken(_ taille: CGFloat, _ graisse: String = "Regular") -> Font { .custom("HankenGrotesk-\(graisse)", size: taille) }
}

/// une ligne dans la plus grande taille qui tient : le rétrécissement automatique d'iOS descend plus bas qu'il ne faudrait
struct LigneAjustee: View {
  let texte: String; let tailles: [CGFloat]
  var body: some View {
    ViewThatFits(in: .horizontal) {
      ForEach(tailles, id: \.self) { Text(texte).font(.hanken($0, "Bold")).lineLimit(1) }
      Text(texte).font(.hanken(tailles.last ?? 14, "Bold")).lineLimit(1).minimumScaleFactor(0.8)
    }
  }
}

// MARK: - texte du Coran

/// Amiri Quran n'est pas livrée avec le widget : l'app la télécharge et en dépose une copie dans l'App Group (src/lib/widget.ts)
private var coranPrete = false
func policeCoran() -> Bool {
  if coranPrete { return true }
  let la = { CTFontCopyPostScriptName(CTFontCreateWithName("AmiriQuran-Regular" as CFString, 12, nil)) as String == "AmiriQuran-Regular" }
  if !la(), let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: GROUPE)?.appendingPathComponent("AmiriQuran.ttf"),
     FileManager.default.fileExists(atPath: url.path) { CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil) }
  coranPrete = la()
  return coranPrete
}

/// Un verset sur une ligne, jamais réduit ni étiré : la taille vient de sa largeur mesurée d'avance.
/// Amiri demande 2,45 fois sa taille en hauteur. Ses lettres descendent plus bas que sa ligne (jusqu'à 0,9 fois la taille) et
/// laissent du vide en haut : on remonte donc le texte dans sa ligne, et rien n'est rogné ni posé sur la traduction.
struct TexteCoran: View {
  let verset: Verset; let largeur: CGFloat; let max: CGFloat
  static let ligne: CGFloat = 2.45
  static let remonte: CGFloat = 0.27
  var taille: CGFloat { min(max, (largeur / verset.l).rounded(.down)) }
  var body: some View {
    Text(verset.a)
      .font(policeCoran() ? .custom("AmiriQuran-Regular", fixedSize: taille) : .system(size: taille * 0.8))
      .lineLimit(1).fixedSize()
      .padding(.bottom, Self.remonte * taille).padding(.top, -Self.remonte * taille)
      .frame(height: Self.ligne * taille)
      .environment(\.layoutDirection, .rightToLeft)
  }
}

// MARK: - zellige

/// Étoiles à huit branches posées bout à bout : les vides entre elles dessinent les croix, comme sur un mur de carreaux.
struct Etoiles: Shape {
  var pas: CGFloat = 34
  func path(in r: CGRect) -> Path {
    var p = Path()
    let grand = pas / 2, petit = grand * 0.7654    // cos 45° / cos 22,5° : deux carrés croisés
    // alignées sur le coin haut droit, là où le motif est le plus visible
    for j in 0...Int(r.height / pas) + 1 {
      for i in 0...Int(r.width / pas) + 1 {
        let c = CGPoint(x: r.maxX - CGFloat(i) * pas, y: r.minY + CGFloat(j) * pas)
        for k in 0..<16 {
          let a = CGFloat(k) * .pi / 8, l = k.isMultiple(of: 2) ? grand : petit
          let q = CGPoint(x: c.x + l * cos(a), y: c.y + l * sin(a))
          if k == 0 { p.move(to: q) } else { p.addLine(to: q) }
        }
        p.closeSubpath()
      }
    }
    return p
  }
}

/// fond des widgets : le zellige part du coin haut droit et s'efface avant le texte
struct FondZellige: View {
  var pas: CGFloat = 32
  var force: Double = 1       // moins fort quand du texte passe dans le coin
  var body: some View {
    GeometryReader { g in
      ZStack {
        Teinte.fond
        ZStack {
          Etoiles(pas: pas).fill(Teinte.etoile)
          Etoiles(pas: pas).stroke(Teinte.joint, lineWidth: 0.8)
        }
        .mask(RadialGradient(stops: [.init(color: .black, location: 0), .init(color: .black.opacity(0.7), location: 0.4), .init(color: .clear, location: 1)],
                             center: .topTrailing, startRadius: 0, endRadius: g.size.height * 0.98))
        .opacity(force)
      }
    }
  }
}

/// le losange des carreaux, plein ou en contour
struct Losange: InsettableShape {
  var retrait: CGFloat = 0
  func inset(by d: CGFloat) -> Losange { Losange(retrait: retrait + d) }
  func path(in cadre: CGRect) -> Path {
    let r = cadre.insetBy(dx: retrait * 1.414, dy: retrait * 1.414)
    var p = Path()
    p.move(to: CGPoint(x: r.midX, y: r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY))
    p.addLine(to: CGPoint(x: r.midX, y: r.maxY)); p.addLine(to: CGPoint(x: r.minX, y: r.midY)); p.closeSubpath()
    return p
  }
}
