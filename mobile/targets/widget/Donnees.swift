// Ce que l'app dépose dans l'App Group (src/lib/widget.ts) et le verset du jour (versets.json, scripts/versets-widget.py).
// Tout ce qui dépend de la date est calculé ici : les widgets changent de jour sans que l'app soit ouverte.
import Foundation

let GROUPE = "group.ch.safwan.salam"

struct Carte: Decodable { let s: Int; let nom: String; let prochaine: Double }

/// p : verset court (petit format, écran verrouillé) ; l : largeur du texte arabe en cadratins
struct Verset: Decodable { let s: Int; let v: Int; let a: String; let f: String; let n: String; let p: Bool; let l: Double
  var lieu: String { "\(n) \(s):\(v)" }
  var lien: URL? { URL(string: "salam://verset/\(s)/\(v)") }
}

/// la sourate à réviser maintenant, et celles qui viennent après (en retard, du jour, puis des prochains jours)
struct Revision {
  /// bref : le même moment, abrégé pour une liste étroite
  struct Suite { let nom: String; let quand: String; let bref: String }
  let sourate: Int; let nom: String; let quand: String; let suites: [Suite]
  var lien: URL? { URL(string: "salam://revision/\(sourate)") }
}

private func lire<T: Decodable>(_ cle: String, _ type: T.Type) -> T? {
  guard let d = UserDefaults(suiteName: GROUPE)?.string(forKey: cle)?.data(using: .utf8) else { return nil }
  return try? JSONDecoder().decode(type, from: d)
}
func lireCartes() -> [Carte] { lire("cartes", [Carte].self) ?? [] }
func lireJoursRecites() -> Set<String> { Set(lire("semaine", [String].self) ?? []) }

// MARK: - verset du jour

let VERSETS: [Verset] = {
  guard let url = Bundle.main.url(forResource: "versets", withExtension: "json"), let d = try? Data(contentsOf: url),
        let v = try? JSONDecoder().decode([Verset].self, from: d), v.contains(where: \.p) else {
    return [Verset(s: 1, v: 3, a: "ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", f: "Le Tout Miséricordieux, le Très Miséricordieux", n: "Al-Fatiha", p: true, l: 4.59)]
  }
  return v
}()
private let COURTS = VERSETS.filter(\.p)

/// même verset toute la journée (jour local), et des versets éloignés d'un jour à l'autre
func versetDuJour(_ date: Date, court: Bool) -> Verset {
  let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
  var utc = Calendar(identifier: .gregorian); utc.timeZone = TimeZone(identifier: "UTC")!
  let jour = Int((utc.date(from: c)?.timeIntervalSince1970 ?? 0) / 86400), liste = court ? COURTS : VERSETS
  return liste[((jour % liste.count) * 7919) % liste.count]
}

// MARK: - révision

private let JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"]

/// nil : rien à réviser aujourd'hui
func revision(_ date: Date, _ cartes: [Carte]) -> Revision? {
  let cal = Calendar.current, jour = cal.startOfDay(for: date)
  func ecart(_ c: Carte) -> Int {
    cal.dateComponents([.day], from: jour, to: cal.startOfDay(for: Date(timeIntervalSince1970: c.prochaine / 1000))).day ?? 0
  }
  func quand(_ e: Int) -> String {
    switch e {
    case ..<(-1): return "Depuis \(-e) jours"
    case -1: return "Depuis hier"
    case 0: return "Aujourd’hui"
    case 1: return "Demain"
    default: return JOURS[cal.component(.weekday, from: cal.date(byAdding: .day, value: e, to: jour) ?? jour) - 1]
    }
  }
  func bref(_ e: Int) -> String { e < 0 ? "retard" : e == 0 ? "auj." : e == 1 ? "demain" : "\(quand(e).prefix(3).lowercased())." }
  let triees = cartes.sorted { $0.prochaine < $1.prochaine }.map { (c: $0, e: ecart($0)) }
  guard let p = triees.first, p.e <= 0 else { return nil }
  return Revision(sourate: p.c.s, nom: p.c.nom, quand: quand(p.e),
                  suites: triees.dropFirst().filter { $0.e < 7 }.map { .init(nom: $0.c.nom, quand: quand($0.e), bref: bref($0.e)) })
}

// MARK: - semaine

struct Semaine {
  let jours: [Bool]           // lundi → dimanche
  let aujourdhui: Int         // 0 : lundi
  var total: Int { jours.filter { $0 }.count }
}

func semaine(_ date: Date, _ recites: Set<String>) -> Semaine {
  var cal = Calendar(identifier: .gregorian); cal.timeZone = .current
  let rang = (cal.component(.weekday, from: date) + 5) % 7
  let jours = (0..<7).map { i -> Bool in
    let c = cal.dateComponents([.year, .month, .day], from: cal.date(byAdding: .day, value: i - rang, to: date) ?? date)
    return recites.contains(String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0))   // cleJour, src/lib/assiduite.ts
  }
  return Semaine(jours: jours, aujourdhui: rang)
}
