// Courte vidéo verticale (1080×1920) : le texte arabe du verset sur un fond uni, une fine barre de progression,
// et le son traité. Image dessinée une fois, puis images H.264 à 12 i/s, puis assemblage avec l'audio.
import AVFoundation
import CoreText
import UIKit

struct OptionsVideo {
  var texte: String
  var titre: String
  var sousTitre: String
  var police: String?
  var fond: UIColor
  var encre: UIColor
  var accent: UIColor
}

func couleur(_ hex: String?, _ defaut: UIColor) -> UIColor {
  guard var h = hex?.trimmingCharacters(in: .whitespaces), h.hasPrefix("#") else { return defaut }
  h.removeFirst()
  guard h.count == 6, let v = UInt32(h, radix: 16) else { return defaut }
  return UIColor(red: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
}

private func policeArabe(_ chemin: String?, _ taille: CGFloat) -> UIFont {
  if let c = chemin, let data = FileManager.default.contents(atPath: c) as CFData?,
     let d = CTFontManagerCreateFontDescriptorFromData(data) {
    return CTFontCreateWithFontDescriptor(d, taille, nil) as UIFont
  }
  return UIFont(name: "GeezaPro", size: taille) ?? .systemFont(ofSize: taille)
}

private func policeLatine(_ taille: CGFloat, gras: Bool) -> UIFont {
  UIFont(name: gras ? "HankenGrotesk-SemiBold" : "HankenGrotesk-Regular", size: taille)
    ?? .systemFont(ofSize: taille, weight: gras ? .semibold : .regular)
}

let LARGEUR = 1080, HAUTEUR = 1920

func dessinerFond(_ o: OptionsVideo) -> CGImage? {
  let format = UIGraphicsImageRendererFormat(); format.scale = 1; format.opaque = true
  let r = UIGraphicsImageRenderer(size: CGSize(width: LARGEUR, height: HAUTEUR), format: format)
  let img = r.image { ctx in
    o.fond.setFill(); ctx.fill(CGRect(x: 0, y: 0, width: LARGEUR, height: HAUTEUR))
    let centre = NSMutableParagraphStyle(); centre.alignment = .center
    // titre en haut
    let t = NSAttributedString(string: o.titre, attributes: [.font: policeLatine(46, gras: true), .foregroundColor: o.encre, .paragraphStyle: centre])
    t.draw(in: CGRect(x: 80, y: 190, width: LARGEUR - 160, height: 70))
    o.accent.setFill(); ctx.fill(CGRect(x: LARGEUR / 2 - 40, y: 290, width: 80, height: 5))
    // texte arabe : la plus grande taille qui tient dans le cadre
    let ar = NSMutableParagraphStyle(); ar.alignment = .center; ar.baseWritingDirection = .rightToLeft; ar.lineSpacing = 18
    let cadre = CGRect(x: 90, y: 380, width: LARGEUR - 180, height: HAUTEUR - 380 - 420)
    var taille: CGFloat = 104
    var texte = NSAttributedString()
    while true {
      texte = NSAttributedString(string: o.texte, attributes: [.font: policeArabe(o.police, taille), .foregroundColor: o.encre, .paragraphStyle: ar])
      let h = texte.boundingRect(with: CGSize(width: cadre.width, height: .greatestFiniteMagnitude), options: [.usesLineFragmentOrigin, .usesFontLeading], context: nil).height
      if h <= cadre.height || taille <= 26 {
        texte.draw(with: CGRect(x: cadre.minX, y: cadre.midY - min(h, cadre.height) / 2, width: cadre.width, height: min(h, cadre.height) + 4),
                   options: [.usesLineFragmentOrigin, .usesFontLeading, .truncatesLastVisibleLine], context: nil)
        break
      }
      taille -= 4
    }
    let s = NSAttributedString(string: o.sousTitre, attributes: [.font: policeLatine(36, gras: false), .foregroundColor: o.encre.withAlphaComponent(0.7), .paragraphStyle: centre])
    s.draw(in: CGRect(x: 80, y: HAUTEUR - 300, width: LARGEUR - 160, height: 60))
  }
  return img.cgImage
}

func faireVideo(audio: URL, sortie: URL, options o: OptionsVideo) async throws {
  let actif = AVURLAsset(url: audio)
  let duree = try await actif.load(.duration)
  guard let fond = dessinerFond(o) else { throw ErreurStudio.ecriture("image") }
  let muette = sortie.deletingLastPathComponent().appendingPathComponent("muette-\(UUID().uuidString).mp4")
  defer { try? FileManager.default.removeItem(at: muette) }

  // 1. images
  let w = try AVAssetWriter(outputURL: muette, fileType: .mp4)
  let entree = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: LARGEUR, AVVideoHeightKey: HAUTEUR,
    AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 2_500_000]])
  entree.expectsMediaDataInRealTime = false
  let adapt = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: entree, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: LARGEUR, kCVPixelBufferHeightKey as String: HAUTEUR])
  w.add(entree)
  guard w.startWriting() else { throw ErreurStudio.ecriture(w.error?.localizedDescription ?? "vidéo") }
  w.startSession(atSourceTime: .zero)
  let ips: Int32 = 12
  let n = max(2, Int(ceil(duree.seconds * Double(ips))))
  let espace = CGColorSpaceCreateDeviceRGB()
  for i in 0...n {
    while !entree.isReadyForMoreMediaData { try await Task.sleep(nanoseconds: 2_000_000) }
    guard let pool = adapt.pixelBufferPool else { throw ErreurStudio.ecriture("pool") }
    var pb: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb)
    guard let px = pb else { throw ErreurStudio.ecriture("pixel") }
    CVPixelBufferLockBaseAddress(px, [])
    if let ctx = CGContext(data: CVPixelBufferGetBaseAddress(px), width: LARGEUR, height: HAUTEUR, bitsPerComponent: 8,
                           bytesPerRow: CVPixelBufferGetBytesPerRow(px), space: espace,
                           bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue) {
      ctx.draw(fond, in: CGRect(x: 0, y: 0, width: LARGEUR, height: HAUTEUR))
      // barre de progression (repère CG : origine en bas)
      let f = CGFloat(i) / CGFloat(n)
      ctx.setFillColor(o.encre.withAlphaComponent(0.12).cgColor)
      ctx.fill(CGRect(x: 140, y: 190, width: CGFloat(LARGEUR - 280), height: 6))
      ctx.setFillColor(o.accent.cgColor)
      ctx.fill(CGRect(x: 140, y: 190, width: CGFloat(LARGEUR - 280) * f, height: 6))
    }
    CVPixelBufferUnlockBaseAddress(px, [])
    let t = i == n ? duree : CMTime(value: CMTimeValue(i), timescale: ips)
    adapt.append(px, withPresentationTime: t)
  }
  entree.markAsFinished()
  await w.finishWriting()
  if w.status != .completed { throw ErreurStudio.ecriture(w.error?.localizedDescription ?? "vidéo") }

  // 2. assemblage image + son
  let comp = AVMutableComposition()
  let v = AVURLAsset(url: muette)
  guard let pisteV = try await v.loadTracks(withMediaType: .video).first,
        let pisteA = try await actif.loadTracks(withMediaType: .audio).first,
        let cv = comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid),
        let ca = comp.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw ErreurStudio.ecriture("pistes") }
  let plage = CMTimeRange(start: .zero, duration: duree)
  try cv.insertTimeRange(plage, of: pisteV, at: .zero)
  try ca.insertTimeRange(plage, of: pisteA, at: .zero)
  try? FileManager.default.removeItem(at: sortie)
  guard let exp = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetPassthrough) else { throw ErreurStudio.ecriture("export") }
  exp.outputURL = sortie
  exp.outputFileType = .mp4
  await withCheckedContinuation { (k: CheckedContinuation<Void, Never>) in exp.exportAsynchronously { k.resume() } }
  if exp.status != .completed { throw ErreurStudio.ecriture(exp.error?.localizedDescription ?? "export") }
}
