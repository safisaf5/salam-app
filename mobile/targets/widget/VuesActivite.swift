// Dessins de l'activité en direct, sans ActivityKit : scripts/apercu-widgets.sh les rend en images sur le Mac.
import SwiftUI

/// ce que l'activité montre
struct Seance {
  var nom: String; var sourate: Int; var verset: Int; var justes: Int; var reprendre: Int; var avancement: Double
  var debut: Date; var duree: Double?; var warsh = false
  /// l'app ne donne plus de nouvelles (fermée, ou endormie par iOS) : plus rien n'est écouté
  var perdue = false

  var finie: Bool { duree != nil }
  var active: Bool { !finie && !perdue }
  var icone: String { active ? "mic.fill" : finie ? "checkmark" : "mic.slash.fill" }
  var titre: String {
    if finie { return "Récitation finie" }
    if perdue { return "Écoute interrompue" }
    return warsh ? "Récitation Warsh en cours" : "Récitation en cours"
  }
  var lieu: String { verset > 0 ? "\(nom), verset \(verset)" : nom }
  var court: String { verset > 0 ? "\(sourate):\(verset)" : "\(sourate)" }
}

/// couleurs de la Dynamic Island, toujours noire : celles de la nuit, et un bleu qui ne se confond pas avec le point orange du micro
enum Ile {
  static let encre = Color(red: 0.953, green: 0.918, blue: 0.824), doux = Color(red: 0.765, green: 0.796, blue: 0.859)
  static let accent = Color(red: 0.616, green: 0.737, blue: 1), faute = Color(red: 1, green: 0.616, blue: 0.580)
}

struct Bilan: View {
  let s: Seance; let encre: Color; let faute: Color
  var body: some View {
    Group {
      if s.perdue { Text("Ouvre Salam pour reprendre").foregroundStyle(encre) }
      else if s.justes + s.reprendre == 0 { Text(!s.finie ? "Récite, Salam t’écoute" : "Aucun mot entendu").foregroundStyle(encre) }
      else {
        let justes = Text("\(s.justes) \(s.justes > 1 ? "mots justes" : "mot juste")").foregroundStyle(encre)
        if s.reprendre > 0 { Text("\(justes)\(Text(", ").foregroundStyle(encre))\(Text("\(s.reprendre) à reprendre").font(.hanken(13, "SemiBold")).foregroundStyle(faute))") } else { justes }
      }
    }
    .font(.hanken(13)).lineLimit(1).minimumScaleFactor(0.8).fixedSize(horizontal: false, vertical: true)
  }
}

/// le temps est compté par iOS, sans que l'app envoie quoi que ce soit ; figé à la fin
struct Chrono: View {
  let s: Seance; let taille: CGFloat
  var body: some View {
    // un texte de minuteur prend toute la largeur offerte : c'est ce modèle caché qui lui donne la sienne
    Text("00:00").hidden().overlay(alignment: .trailing) {
      Group {
        if let d = s.duree { Text(Duration.seconds(d), format: .time(pattern: d >= 3600 ? .hourMinuteSecond : .minuteSecond)) }
        else { Text(timerInterval: s.debut...s.debut.addingTimeInterval(12 * 3600), countsDown: false) }
      }
      .multilineTextAlignment(.trailing).lineLimit(1).minimumScaleFactor(0.6)
    }
    .font(.hanken(taille, "Bold")).monospacedDigit()
  }
}

struct Barre: View {
  let part: Double; let plein: Color; let vide: Color
  var body: some View {
    GeometryReader { g in
      ZStack(alignment: .leading) {
        Capsule().fill(vide)
        if part > 0 { Capsule().fill(plein).frame(width: max(5, g.size.width * min(1, part))) }
      }
    }
    .frame(height: 5)
    .accessibilityLabel("Avancement").accessibilityValue("\(Int((min(1, max(0, part)) * 100).rounded())) %")
  }
}

struct BoutonArreter: View {
  let taille: CGFloat
  private var dessin: some View {
    Circle().fill(Teinte.arret).frame(width: taille, height: taille)
      .overlay { RoundedRectangle(cornerRadius: taille * 0.09, style: .continuous).fill(.white).frame(width: taille * 0.34, height: taille * 0.34) }
  }
  var body: some View {
    #if os(iOS)
    Button(intent: ArreterRecitation()) { dessin }.buttonStyle(.plain).accessibilityLabel("Arrêter la récitation")
    #else
    dessin
    #endif
  }
}

// MARK: - écran verrouillé

struct VueActivite: View {
  let s: Seance
  var body: some View {
    VStack(spacing: 14) {
      HStack(spacing: 14) {
        VStack(alignment: .leading, spacing: 2) {
          Text(s.titre).font(.hanken(13, "SemiBold")).foregroundStyle(Teinte.or).lineLimit(1)
          LigneAjustee(texte: s.lieu, tailles: [20, 18, 16]).foregroundStyle(Teinte.encre)
          Bilan(s: s, encre: Teinte.doux, faute: Teinte.faute)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if !s.perdue { Chrono(s: s, taille: 26).foregroundStyle(Teinte.encre) }
        if s.active { BoutonArreter(taille: 48) }
      }
      Barre(part: s.avancement, plein: Teinte.accent, vide: Teinte.encre.opacity(0.14))
    }
    .padding(16)
  }
}

// MARK: - Dynamic Island ouverte

struct IleTitre: View {
  let s: Seance
  var body: some View {
    HStack(spacing: 6) {
      Image(systemName: s.icone).font(.system(size: 14, weight: .semibold)).foregroundStyle(Ile.accent)
      Text(s.finie ? "Finie" : s.perdue ? "Interrompue" : "En cours").font(.hanken(14, "SemiBold")).foregroundStyle(Ile.doux).lineLimit(1)
    }
  }
}

struct IleBas: View {
  let s: Seance
  var body: some View {
    VStack(spacing: 12) {
      HStack(spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          LigneAjustee(texte: s.lieu, tailles: [19, 17, 15]).foregroundStyle(Ile.encre)
          Bilan(s: s, encre: Ile.doux, faute: Ile.faute)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if s.active { BoutonArreter(taille: 44) }
      }
      Barre(part: s.avancement, plein: Ile.accent, vide: .white.opacity(0.2))
    }
  }
}
