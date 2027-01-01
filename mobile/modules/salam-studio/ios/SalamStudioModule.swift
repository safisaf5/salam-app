import ExpoModulesCore
import UIKit

struct OptionsVideoJS: Record {
  @Field var texte: String = ""
  @Field var titre: String = ""
  @Field var sousTitre: String = ""
  @Field var police: String?
  @Field var fond: String?
  @Field var encre: String?
  @Field var accent: String?
}

private func chemin(_ s: String) -> URL { s.hasPrefix("file://") ? URL(string: s)! : URL(fileURLWithPath: s) }

public final class SalamStudioModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SalamStudio")

    AsyncFunction("traiter") { (entree: String, sortie: String, prereglage: String, modele: String?) -> [String: Any] in
      let b = try traiterFichier(entree: chemin(entree), sortie: chemin(sortie), nom: prereglage, modele: modele.map { chemin($0).path })
      return ["duree": b.duree, "lufs": b.lufs, "crete": b.crete, "lufsAvant": b.lufsAvant, "neuronal": b.neuronal, "uri": chemin(sortie).absoluteString]
    }

    // un dossier téléchargeable à nouveau (voix des récitateurs) ne part pas dans la sauvegarde iCloud
    Function("horsSauvegarde") { (adresse: String) in
      var u = chemin(adresse), v = URLResourceValues()
      v.isExcludedFromBackup = true
      try u.setResourceValues(v)
    }

    AsyncFunction("video") { (audio: String, sortie: String, o: OptionsVideoJS) async throws -> String in
      let opts = OptionsVideo(texte: o.texte, titre: o.titre, sousTitre: o.sousTitre,
                              police: o.police.map { chemin($0).path },
                              fond: couleur(o.fond, .white), encre: couleur(o.encre, .black), accent: couleur(o.accent, .systemBlue))
      try await faireVideo(audio: chemin(audio), sortie: chemin(sortie), options: opts)
      return chemin(sortie).absoluteString
    }
  }
}
