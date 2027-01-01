// Ce que l'app et le widget se disent pendant une récitation (activité en direct).
// Ce fichier existe en deux copies identiques : targets/widget/ (le dessin) et modules/salam-activite/ios/ (l'app).
// iOS reconnaît l'activité au nom de la structure et à ses champs : toute modification se fait dans les deux.
import ActivityKit
import Foundation

@available(iOS 17.0, *)
struct RecitationAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// la sourate en cours : elle peut changer en route (prière, récitation libre)
    var sourate: Int
    var nom: String
    var verset: Int
    var justes: Int
    var reprendre: Int
    var avancement: Double     // 0 à 1
    var debut: Date
    var duree: Double?         // secondes, une fois la récitation finie
    var finie: Bool { duree != nil }
  }
  /// la sourate de départ
  var sourate: Int
  var nom: String
  var lecture: String          // « hafs » ou « warsh »
}
