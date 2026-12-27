// Chaîne « studio » d'un verset gardé, tout sur le téléphone :
// débruitage spectral → de-esser → (AVAudioEngine hors ligne : égaliseur, compresseur, réverbération) →
// loudness à -16 LUFS (BS.1770) avec limiteur → fondus → AAC 48 kHz stéréo (.m4a).
import AVFoundation
import Accelerate

struct Prereglage {
  var debruitage: Float      // force de la soustraction spectrale
  var plancher: Float        // gain minimal laissé au bruit (0 à 1)
  var passeHaut: Float       // Hz
  var grave: Float           // dB, plateau bas à 160 Hz (effet de proximité)
  var boue: Float            // dB, cloche à 350 Hz
  var presence: Float        // dB, cloche à 3 kHz
  var air: Float             // dB, plateau haut à 6 kHz
  var deEss: Float           // 0 à 1
  var seuil: Float           // compresseur, dB
  var marge: Float           // compresseur, headroom dB (petit = plus compressé)
  var attaque: Float
  var relache: Float
  var salle: AVAudioUnitReverbPreset?
  var mix: Float             // part de réverbération, 0 à 100
  var queue: Double          // secondes ajoutées pour la queue de réverbération
  var fonduSortie: Double
  var limiteNeuronale: Float = 20  // atténuation maximale du bruit par DeepFilterNet, en dB

  static func nomme(_ n: String) -> Prereglage {
    switch n {
    case "mosquee":
      return Prereglage(debruitage: 1.4, plancher: 0.22, passeHaut: 80, grave: 1, boue: -2, presence: 1.5, air: 1.5, deEss: 0.6,
                        seuil: -22, marge: 10, attaque: 0.01, relache: 0.15, salle: .largeHall2, mix: 30, queue: 3.2, fonduSortie: 1.4, limiteNeuronale: 18)
    case "studio":
      return Prereglage(debruitage: 1.6, plancher: 0.18, passeHaut: 90, grave: 2.5, boue: -3, presence: 3, air: 2, deEss: 0.8,
                        seuil: -28, marge: 5, attaque: 0.004, relache: 0.08, salle: .smallRoom, mix: 5, queue: 0.5, fonduSortie: 0.3, limiteNeuronale: 22)
    case "clair":
      return Prereglage(debruitage: 3, plancher: 0.05, passeHaut: 110, grave: -1, boue: -3, presence: 2.5, air: 1, deEss: 0.7,
                        seuil: -22, marge: 8, attaque: 0.006, relache: 0.1, salle: nil, mix: 0, queue: 0.2, fonduSortie: 0.25, limiteNeuronale: 30)
    default: // naturel
      return Prereglage(debruitage: 1, plancher: 0.35, passeHaut: 70, grave: 0, boue: -1.5, presence: 1.5, air: 1, deEss: 0.5,
                        seuil: -18, marge: 12, attaque: 0.01, relache: 0.15, salle: .mediumRoom, mix: 8, queue: 0.8, fonduSortie: 0.4, limiteNeuronale: 12)
    }
  }
}

struct Bilan { let duree: Double; let lufs: Double; let crete: Double; let lufsAvant: Double; let neuronal: Bool }

enum ErreurStudio: Error { case lecture(String), moteur(String), ecriture(String) }

// MARK: - filtres biquad (RBJ)

struct Biquad {
  var b0: Float, b1: Float, b2: Float, a1: Float, a2: Float
  var z1: Float = 0, z2: Float = 0
  init(b0: Float, b1: Float, b2: Float, a0: Float, a1: Float, a2: Float) {
    self.b0 = b0 / a0; self.b1 = b1 / a0; self.b2 = b2 / a0; self.a1 = a1 / a0; self.a2 = a2 / a0
  }
  static func passeHaut(_ f: Float, _ sr: Float, q: Float = 0.707) -> Biquad {
    let w = 2 * Float.pi * f / sr, al = sin(w) / (2 * q), c = cos(w)
    return Biquad(b0: (1 + c) / 2, b1: -(1 + c), b2: (1 + c) / 2, a0: 1 + al, a1: -2 * c, a2: 1 - al)
  }
  mutating func pas(_ x: Float) -> Float {
    let y = b0 * x + z1
    z1 = b1 * x - a1 * y + z2
    z2 = b2 * x - a2 * y
    return y
  }
}

// MARK: - lecture et écriture

func lireMono(_ url: URL) throws -> ([Float], Double) {
  let f = try AVAudioFile(forReading: url)
  let fmt = f.processingFormat
  guard let buf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: AVAudioFrameCount(f.length)) else { throw ErreurStudio.lecture("tampon") }
  try f.read(into: buf)
  let n = Int(buf.frameLength), ch = Int(fmt.channelCount)
  guard let d = buf.floatChannelData else { throw ErreurStudio.lecture("format") }
  var x = [Float](repeating: 0, count: n)
  for c in 0..<ch { for i in 0..<n { x[i] += d[c][i] / Float(ch) } }
  return (x, fmt.sampleRate)
}

// MARK: - débruitage : soustraction spectrale, bruit estimé sur les passages les plus calmes de chaque bande

func debruiter(_ x: [Float], force: Float, plancher: Float) -> [Float] {
  let N = 512, H = 128, B = N / 2 + 1
  guard x.count > N * 2, force > 0, let dft = try? vDSP.DiscreteFourierTransform(count: N, direction: .forward, transformType: .complexComplex, ofType: Float.self),
        let idft = try? vDSP.DiscreteFourierTransform(count: N, direction: .inverse, transformType: .complexComplex, ofType: Float.self) else { return x }
  // fenêtre racine de Hann en analyse et en synthèse
  let fen = (0..<N).map { sqrt(0.5 - 0.5 * cos(2 * Float.pi * Float($0) / Float(N))) }
  let pad = [Float](repeating: 0, count: N) + x + [Float](repeating: 0, count: N)
  let T = (pad.count - N) / H + 1
  var re = [[Float]](), im = [[Float]](), mag = [[Float]]()
  re.reserveCapacity(T); im.reserveCapacity(T); mag.reserveCapacity(T)
  let zero = [Float](repeating: 0, count: N)
  for t in 0..<T {
    let o = t * H
    let trame = vDSP.multiply(fen, Array(pad[o..<o + N]))
    let (r, i) = dft.transform(real: trame, imaginary: zero)
    re.append(r); im.append(i)
    var m = [Float](repeating: 0, count: B)
    for k in 0..<B { m[k] = (r[k] * r[k] + i[k] * i[k]).squareRoot() }
    mag.append(m)
  }
  // bruit : puissance moyenne de chaque bande sur les 15 % de trames les plus calmes (pauses, souffle de la pièce)
  let energies = (0..<T).map { t in mag[t].reduce(0) { $0 + $1 * $1 } }
  let calmes = (0..<T).sorted { energies[$0] < energies[$1] }.prefix(max(3, T * 15 / 100))
  var bruit = [Float](repeating: 0, count: B)
  for t in calmes { for k in 0..<B { bruit[k] += mag[t][k] * mag[t][k] } }
  for k in 0..<B { bruit[k] = (bruit[k] / Float(calmes.count)).squareRoot() }
  var sortie = [Float](repeating: 0, count: pad.count), norme = [Float](repeating: 0, count: pad.count)
  var gPrec = [Float](repeating: 1, count: B)
  for t in 0..<T {
    var g = [Float](repeating: 1, count: B)
    for k in 0..<B {
      let m = max(mag[t][k], 1e-9), q = bruit[k] / m
      g[k] = max(plancher, (max(0, 1 - force * q * q)).squareRoot())
    }
    // lissage en fréquence (3 bandes) puis en temps (montée immédiate, descente douce) : moins de « bruit musical »
    var gs = g
    for k in 1..<(B - 1) { gs[k] = (g[k - 1] + 2 * g[k] + g[k + 1]) / 4 }
    for k in 0..<B { gs[k] = max(gs[k], 0.55 * gPrec[k] + 0.45 * gs[k]); gPrec[k] = gs[k] }
    var r = re[t], i = im[t]
    for k in 0..<B { r[k] *= gs[k]; i[k] *= gs[k]; if k > 0 && k < N / 2 { r[N - k] *= gs[k]; i[N - k] *= gs[k] } }
    let (y, _) = idft.transform(real: r, imaginary: i)
    let o = t * H
    for n in 0..<N { sortie[o + n] += y[n] / Float(N) * fen[n]; norme[o + n] += fen[n] * fen[n] }
  }
  var out = [Float](repeating: 0, count: x.count)
  for i in 0..<x.count { let j = i + N; out[i] = norme[j] > 1e-6 ? sortie[j] / norme[j] : 0 }
  return out
}

// MARK: - de-esser : on retire une part de la bande haute quand elle domine le signal

func deEsser(_ x: [Float], sr: Float, force: Float) -> [Float] {
  guard force > 0 else { return x }
  var hp = Biquad.passeHaut(min(4500, sr * 0.28), sr, q: 0.8)
  let aA = exp(-1 / (0.002 * sr)), aR = exp(-1 / (0.06 * sr))
  var eS: Float = 0, eX: Float = 0
  var y = x
  let seuil: Float = 0.35, gMin = 1 - 0.85 * force
  for i in 0..<x.count {
    let s = hp.pas(x[i])
    let as_ = abs(s), ax = abs(x[i])
    eS = as_ > eS ? aA * eS + (1 - aA) * as_ : aR * eS + (1 - aR) * as_
    eX = ax > eX ? aA * eX + (1 - aA) * ax : aR * eX + (1 - aR) * ax
    let r = eS / (eX + 1e-6)
    let g = r > seuil ? max(gMin, seuil / r) : 1
    y[i] = x[i] - s * (1 - g)
  }
  return y
}

// MARK: - moteur hors ligne : égaliseur, compresseur, réverbération (Audio Units d'Apple)

func passerMoteur(_ x: [Float], sr: Double, p: Prereglage) throws -> [[Float]] {
  let SR = 48000.0
  let engine = AVAudioEngine()
  guard let fmtSrc = AVAudioFormat(standardFormatWithSampleRate: sr, channels: 1),
        let fmt = AVAudioFormat(standardFormatWithSampleRate: SR, channels: 2),
        let src = AVAudioPCMBuffer(pcmFormat: fmtSrc, frameCapacity: AVAudioFrameCount(x.count)) else { throw ErreurStudio.moteur("format") }
  src.frameLength = AVAudioFrameCount(x.count)
  x.withUnsafeBufferPointer { b in src.floatChannelData![0].update(from: b.baseAddress!, count: x.count) }

  try engine.enableManualRenderingMode(.offline, format: fmt, maximumFrameCount: 4096)
  let player = AVAudioPlayerNode(), conv = AVAudioMixerNode()
  let eq = AVAudioUnitEQ(numberOfBands: 5)
  let bandes: [(AVAudioUnitEQFilterType, Float, Float, Float)] = [
    (.highPass, p.passeHaut, 0, 0.7), (.lowShelf, 160, p.grave, 0.7), (.parametric, 350, p.boue, 1.0),
    (.parametric, 3000, p.presence, 0.9), (.highShelf, 6000, p.air, 0.7)]
  for (k, (t, f, g, bw)) in bandes.enumerated() {
    let b = eq.bands[k]; b.filterType = t; b.frequency = f; b.gain = g; b.bandwidth = bw * 2; b.bypass = false
  }
  let comp = AVAudioUnitEffect(audioComponentDescription: AudioComponentDescription(
    componentType: kAudioUnitType_Effect, componentSubType: kAudioUnitSubType_DynamicsProcessor,
    componentManufacturer: kAudioUnitManufacturer_Apple, componentFlags: 0, componentFlagsMask: 0))
  let reverb = AVAudioUnitReverb()
  reverb.loadFactoryPreset(p.salle ?? .smallRoom)
  reverb.wetDryMix = p.salle == nil ? 0 : p.mix
  reverb.bypass = p.salle == nil

  for n in [player, conv, eq, comp, reverb] as [AVAudioNode] { engine.attach(n) }
  engine.connect(player, to: conv, format: fmtSrc)
  engine.connect(conv, to: eq, format: fmt)
  engine.connect(eq, to: comp, format: fmt)
  engine.connect(comp, to: reverb, format: fmt)
  engine.connect(reverb, to: engine.mainMixerNode, format: fmt)

  let au = comp.audioUnit
  func param(_ id: AudioUnitParameterID, _ v: Float) { AudioUnitSetParameter(au, id, kAudioUnitScope_Global, 0, v, 0) }
  param(kDynamicsProcessorParam_Threshold, p.seuil)
  param(kDynamicsProcessorParam_HeadRoom, p.marge)
  param(kDynamicsProcessorParam_AttackTime, p.attaque)
  param(kDynamicsProcessorParam_ReleaseTime, p.relache)
  param(kDynamicsProcessorParam_ExpansionRatio, 1.5)
  param(kDynamicsProcessorParam_ExpansionThreshold, -60)

  try engine.start()
  player.scheduleBuffer(src, at: nil)
  player.play()
  let total = Int(Double(x.count) / sr * SR) + Int(p.queue * SR)
  var L = [Float](), R = [Float]()
  L.reserveCapacity(total); R.reserveCapacity(total)
  guard let out = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: engine.manualRenderingMaximumFrameCount) else { throw ErreurStudio.moteur("sortie") }
  while L.count < total {
    let n = min(AVAudioFrameCount(total - L.count), out.frameCapacity)
    let st = try engine.renderOffline(n, to: out)
    guard st == .success else { if st == .error { throw ErreurStudio.moteur("rendu") }; continue }
    let d = out.floatChannelData!, k = Int(out.frameLength)
    L.append(contentsOf: UnsafeBufferPointer(start: d[0], count: k))
    R.append(contentsOf: UnsafeBufferPointer(start: d[1], count: k))
  }
  player.stop(); engine.stop()
  return [L, R]
}

// MARK: - loudness intégrée (ITU-R BS.1770-4, 48 kHz)

func lufs(_ ch: [[Float]], sr: Double = 48000) -> Double {
  let bloc = Int(0.4 * sr), pas = Int(0.1 * sr)
  guard let n = ch.first?.count, n >= bloc else { return -70 }
  var carres = [[Double]]()
  for x in ch {
    var f1 = Biquad(b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a0: 1, a1: -1.69065929318241, a2: 0.73248077421585)
    var f2 = Biquad(b0: 1, b1: -2, b2: 1, a0: 1, a1: -1.99004745483398, a2: 0.99007225036621)
    var c = [Double](repeating: 0, count: n + 1)       // sommes cumulées des carrés
    for i in 0..<n { let y = Double(f2.pas(f1.pas(x[i]))); c[i + 1] = c[i] + y * y }
    carres.append(c)
  }
  var blocs = [Double]()
  var o = 0
  while o + bloc <= n {
    var z = 0.0
    for c in carres { z += (c[o + bloc] - c[o]) / Double(bloc) }
    blocs.append(z); o += pas
  }
  let l = { (z: Double) in -0.691 + 10 * log10(max(z, 1e-12)) }
  let abs_ = blocs.filter { l($0) > -70 }
  guard !abs_.isEmpty else { return -70 }
  let rel = l(abs_.reduce(0, +) / Double(abs_.count)) - 10
  let gardes = abs_.filter { l($0) > rel }
  return l(gardes.reduce(0, +) / Double(max(1, gardes.count)))
}

/** gain vers la cible, puis limiteur à anticipation (5 ms) sous le plafond */
func normaliser(_ ch: inout [[Float]], cible: Double, plafond: Float, sr: Double = 48000) -> Double {
  let avant = lufs(ch, sr: sr)
  let g = Float(pow(10, (cible - avant) / 20))
  for c in 0..<ch.count { vDSP.multiply(g, ch[c], result: &ch[c]) }
  let n = ch[0].count, la = Int(0.005 * sr)
  var gain = [Float](repeating: 1, count: n)
  for i in 0..<n {
    var m: Float = 0
    for c in ch { m = max(m, abs(c[i])) }
    if m > plafond {
      let r = plafond / m
      for j in max(0, i - la)...i where gain[j] > r { gain[j] = r }
    }
  }
  let rel = Float(1 / (0.08 * sr))
  for i in 1..<n { gain[i] = min(gain[i], gain[i - 1] + rel) }                  // remontée douce
  let att = Float(1) / Float(la)
  if n > 1 { for i in stride(from: n - 2, through: 0, by: -1) { gain[i] = min(gain[i], gain[i + 1] + att) } }
  for c in 0..<ch.count { vDSP.multiply(ch[c], gain, result: &ch[c]) }
  return avant
}

func fondus(_ ch: inout [[Float]], entree: Double, sortie: Double, sr: Double = 48000) {
  let n = ch[0].count, a = min(n / 2, Int(entree * sr)), b = min(n / 2, Int(sortie * sr))
  for c in 0..<ch.count {
    for i in 0..<a { ch[c][i] *= 0.5 - 0.5 * cos(Float.pi * Float(i) / Float(a)) }
    for i in 0..<b { ch[c][n - 1 - i] *= 0.5 - 0.5 * cos(Float.pi * Float(i) / Float(b)) }
  }
}

func ecrireM4a(_ ch: [[Float]], _ url: URL, sr: Double = 48000) throws {
  try? FileManager.default.removeItem(at: url)
  let reglages: [String: Any] = [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: sr, AVNumberOfChannelsKey: ch.count,
                                 AVEncoderBitRateKey: 192_000]
  let f = try AVAudioFile(forWriting: url, settings: reglages, commonFormat: .pcmFormatFloat32, interleaved: false)
  let n = ch[0].count, morceau = 8192
  var o = 0
  while o < n {
    let k = min(morceau, n - o)
    guard let b = AVAudioPCMBuffer(pcmFormat: f.processingFormat, frameCapacity: AVAudioFrameCount(k)) else { throw ErreurStudio.ecriture("tampon") }
    b.frameLength = AVAudioFrameCount(k)
    for c in 0..<ch.count { ch[c].withUnsafeBufferPointer { p in b.floatChannelData![c].update(from: p.baseAddress! + o, count: k) } }
    try f.write(from: b)
    o += k
  }
}

// MARK: - DeepFilterNet (si le modèle a été téléchargé)

private var dfnCharge: (chemin: String, modele: SalamDFN)?

func reechantillonner(_ x: [Float], de: Double, vers: Double) throws -> [Float] {
  if de == vers { return x }
  guard let fe = AVAudioFormat(standardFormatWithSampleRate: de, channels: 1), let fs = AVAudioFormat(standardFormatWithSampleRate: vers, channels: 1),
        let conv = AVAudioConverter(from: fe, to: fs), let be = AVAudioPCMBuffer(pcmFormat: fe, frameCapacity: AVAudioFrameCount(x.count)),
        let bs = AVAudioPCMBuffer(pcmFormat: fs, frameCapacity: AVAudioFrameCount(Double(x.count) * vers / de) + 1024) else { throw ErreurStudio.moteur("conversion") }
  conv.sampleRateConverterQuality = AVAudioQuality.max.rawValue
  be.frameLength = AVAudioFrameCount(x.count)
  x.withUnsafeBufferPointer { b in be.floatChannelData![0].update(from: b.baseAddress!, count: x.count) }
  var donne = false
  var err: NSError?
  conv.convert(to: bs, error: &err) { _, statut in
    if donne { statut.pointee = .endOfStream; return nil }
    donne = true; statut.pointee = .haveData; return be
  }
  if let e = err { throw e }
  return Array(UnsafeBufferPointer(start: bs.floatChannelData![0], count: Int(bs.frameLength)))
}

func debruiterNeuronal(_ x: [Float], modele: String, limite: Float) throws -> [Float] {
  if dfnCharge?.chemin != modele { dfnCharge = (modele, try SalamDFN(chemin: modele)) }
  var y = [Float](repeating: 0, count: x.count)
  try x.withUnsafeBufferPointer { e in try y.withUnsafeMutableBufferPointer { s in
    try dfnCharge!.modele.debruiter(e.baseAddress!, sortie: s.baseAddress!, nombre: x.count, limite: limite)
  } }
  return y
}

func traiterFichier(entree: URL, sortie: URL, nom: String, modele: String? = nil) throws -> Bilan {
  let p = Prereglage.nomme(nom)
  var (x, sr) = try lireMono(entree)
  var neuronal = false
  if let m = modele, FileManager.default.fileExists(atPath: m) {
    do {
      let x48 = try reechantillonner(x, de: sr, vers: 48000)
      x = try debruiterNeuronal(x48, modele: m, limite: p.limiteNeuronale); sr = 48000; neuronal = true
    } catch { dfnCharge = nil }   // modèle abîmé : on garde la soustraction spectrale
  }
  if !neuronal { x = debruiter(x, force: p.debruitage, plancher: p.plancher) }
  x = deEsser(x, sr: Float(sr), force: p.deEss)
  var ch = try passerMoteur(x, sr: sr, p: p)
  let avant = normaliser(&ch, cible: -16, plafond: pow(10, -1.5 / 20))
  fondus(&ch, entree: 0.05, sortie: p.fonduSortie)
  try ecrireM4a(ch, sortie)
  var crete: Float = 0
  for c in ch { crete = max(crete, vDSP.maximumMagnitude(c)) }
  return Bilan(duree: Double(ch[0].count) / 48000, lufs: lufs(ch), crete: 20 * log10(Double(max(crete, 1e-9))), lufsAvant: avant, neuronal: neuronal)
}
