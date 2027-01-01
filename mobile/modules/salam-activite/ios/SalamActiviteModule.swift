// Pont vers l'activité en direct (Direct.swift). Sous iOS 17, tout est sans effet.
import ExpoModulesCore
import UIKit

struct DepartJS: Record {
  @Field var sourate: Int = 1
  @Field var nom: String = ""
  @Field var lecture: String = "hafs"
  @Field var verset: Int = 0
  @Field var avancement: Double = 0
}

struct MajJS: Record {
  @Field var sourate: Int?
  @Field var nom: String?
  @Field var verset: Int?
  @Field var justes: Int?
  @Field var reprendre: Int?
  @Field var avancement: Double?
}

/// le nom du message posté par le bouton Arrêter (targets/widget/_shared/ArreterRecitation.swift)
private let ARRETER = Notification.Name("SalamArreterRecitation")

public final class SalamActiviteModule: Module {
  private var guets: [NSObjectProtocol] = []

  public func definition() -> ModuleDefinition {
    Name("SalamActivite")
    Events("onArreter")

    OnCreate { [weak self] in
      guard #available(iOS 17.0, *) else { return }
      Task { await Direct.partage.arreterTout() }      // restée ouverte au dernier lancement
      let centre = NotificationCenter.default
      self?.guets = [
        centre.addObserver(forName: ARRETER, object: nil, queue: .main) { _ in
          Task { await Direct.partage.arretDemande() }
          self?.sendEvent("onArreter", [:])
        },
        // l'app se ferme : on attend, deux secondes au plus, que l'activité le soit aussi
        centre.addObserver(forName: UIApplication.willTerminateNotification, object: nil, queue: .main) { _ in
          let fini = DispatchSemaphore(value: 0)
          Task.detached { await Direct.partage.arreterTout(); fini.signal() }
          _ = fini.wait(timeout: .now() + 2)
        },
      ]
    }
    OnDestroy { guets.forEach(NotificationCenter.default.removeObserver); guets = [] }

    // l'app continue ou non d'écouter quand on la quitte : c'est un réglage, le JavaScript le dit
    AsyncFunction("interrompre") { () async in if #available(iOS 17.0, *) { await Direct.partage.interrompre() } }
    AsyncFunction("reprendre") { () async in if #available(iOS 17.0, *) { await Direct.partage.reprendre() } }

    AsyncFunction("demarrer") { (d: DepartJS) async -> Bool in
      guard #available(iOS 17.0, *) else { return false }
      return await Direct.partage.demarrer(sourate: d.sourate, nom: d.nom, lecture: d.lecture, verset: d.verset, avancement: d.avancement)
    }

    AsyncFunction("maj") { (m: MajJS) async in
      guard #available(iOS 17.0, *) else { return }
      let (sourate, nom, verset, justes, reprendre, avancement) = (m.sourate, m.nom, m.verset, m.justes, m.reprendre, m.avancement)
      await Direct.partage.maj { e in
        if let sourate { e.sourate = sourate }
        if let nom { e.nom = nom }
        if let verset { e.verset = verset }
        if let justes { e.justes = justes }
        if let reprendre { e.reprendre = reprendre }
        if let avancement { e.avancement = avancement }
      }
    }

    AsyncFunction("finir") { (justes: Int?, reprendre: Int?) async in
      guard #available(iOS 17.0, *) else { return }
      let visible = await MainActor.run { UIApplication.shared.applicationState == .active }
      await Direct.partage.finir(justes: justes, reprendre: reprendre, visible: visible)
    }
  }
}
