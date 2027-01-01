// Une récitation en direct à la fois : ouvrir, mettre à jour (au plus toutes les 2 secondes), finir.
import ActivityKit
import UIKit

@available(iOS 17.0, *)
actor Direct {
  static let partage = Direct()
  typealias Etat = RecitationAttributes.ContentState
  private static let ecart: TimeInterval = 2
  /// sans nouvelles de l'app pendant ce temps, l'activité dit que l'écoute est interrompue (app fermée ou endormie)
  private static let silence: TimeInterval = 150

  private var activite: Activity<RecitationAttributes>?
  private var etat: Etat?
  private var envoi = Date.distantPast
  private var attente: Task<Void, Never>?      // la mise à jour retenue jusqu'à la fin des 2 secondes
  private var pouls: Task<Void, Never>?        // dit que l'app écoute toujours, même quand rien ne change

  /// une activité restée ouverte (app fermée en pleine récitation) : plus personne ne la mettra à jour
  func fermerOrphelines() async {
    for a in Activity<RecitationAttributes>.activities where a.id != activite?.id { await a.end(nil, dismissalPolicy: .immediate) }
  }

  func demarrer(sourate: Int, nom: String, lecture: String, verset: Int, avancement: Double) async -> Bool {
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
    await arreterTout()
    let e = Etat(sourate: sourate, nom: nom, verset: verset, justes: 0, reprendre: 0, avancement: avancement, debut: .now, duree: nil)
    do {
      activite = try Activity.request(attributes: RecitationAttributes(sourate: sourate, nom: nom, lecture: lecture), content: contenu(e), pushType: nil)
    } catch { NSLog("[salam] activité en direct : \(error)"); return false }
    etat = e; envoi = .now
    pouls = Task { [weak self] in
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(60))
        if !Task.isCancelled { await self?.battre() }
      }
    }
    return true
  }

  func maj(_ changer: @Sendable (inout Etat) -> Void) async {
    guard var e = etat, !e.finie else { return }
    changer(&e)
    guard e != etat else { return }
    etat = e
    let reste = Self.ecart - Date.now.timeIntervalSince(envoi)
    if reste <= 0 { await envoyer() } else if attente == nil {
      attente = Task { [weak self] in
        try? await Task.sleep(for: .seconds(reste))
        if !Task.isCancelled { await self?.envoyer() }
      }
    }
  }

  /// le bouton Arrêter : l'activité le montre tout de suite, puis l'app finit de corriger et appelle finir
  func arretDemande() async {
    guard var e = etat, !e.finie else { return }
    e.duree = Date.now.timeIntervalSince(e.debut); etat = e
    await envoyer()
    let id = activite?.id
    try? await Task.sleep(for: .seconds(60))
    if activite?.id == id { await finir(justes: nil, reprendre: nil, visible: false) }      // l'app n'a pas répondu
  }

  /// visible : l'app est à l'écran, le bilan s'y affiche déjà ; sinon il reste cinq minutes sur l'écran verrouillé
  func finir(justes: Int?, reprendre: Int?, visible: Bool) async {
    guard let a = activite, var e = etat else { return }
    if let justes { e.justes = justes }
    if let reprendre { e.reprendre = reprendre }
    if e.duree == nil { e.duree = Date.now.timeIntervalSince(e.debut) }
    oublier()
    await a.end(ActivityContent(state: e, staleDate: nil), dismissalPolicy: visible ? .immediate : .after(.now + 300))
  }

  func arreterTout() async {
    oublier()
    await fermerOrphelines()
  }

  /// l'app passe en arrière-plan sans avoir le droit d'y écouter : iOS va l'endormir et couper le micro
  func interrompre() async { await envoyer(perime: .now) }
  func reprendre() async { await envoyer() }

  private func battre() async { if Date.now.timeIntervalSince(envoi) > 50 { await envoyer() } }
  private func contenu(_ e: Etat, perime: Date = .now + silence) -> ActivityContent<Etat> { ActivityContent(state: e, staleDate: perime) }
  private func envoyer(perime: Date? = nil) async {
    attente?.cancel(); attente = nil
    guard let a = activite, let e = etat else { return }
    envoi = .now
    await a.update(contenu(e, perime: perime ?? .now + Self.silence))
  }
  private func oublier() {
    attente?.cancel(); pouls?.cancel(); attente = nil; pouls = nil
    activite = nil; etat = nil
  }
}
