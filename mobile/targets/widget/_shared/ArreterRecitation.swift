// Bouton « Arrêter » de l'activité en direct. Ce dossier _shared est compilé dans le widget et dans l'app : iOS exécute
// l'action dans l'app, sans l'ouvrir ni demander le code. Le module salam-activite écoute ce message et prévient l'écran de récitation.
import AppIntents
import Foundation

@available(iOS 17.0, *)
struct ArreterRecitation: LiveActivityIntent {
  static let title: LocalizedStringResource = "Arrêter la récitation"
  static let isDiscoverable = false

  func perform() async throws -> some IntentResult {
    await MainActor.run { NotificationCenter.default.post(name: Notification.Name("SalamArreterRecitation"), object: nil) }
    try? await Task.sleep(for: .seconds(1))     // le temps que l'activité change, si l'app était endormie
    return .result()
  }
}
