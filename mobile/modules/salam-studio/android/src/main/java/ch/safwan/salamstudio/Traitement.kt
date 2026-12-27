// Port de ios/Traitement.swift : débruitage spectral → de-esser → égaliseur → compresseur → réverbération →
// loudness à -16 LUFS avec limiteur → fondus. L'égaliseur, le compresseur et la réverbération d'Apple n'existent pas
// ici : ils sont écrits à la main (biquads RBJ, compresseur à genou dur, réverbération de type Freeverb).
package ch.safwan.salamstudio

import kotlin.math.*

class Prereglage(
  val debruitage: Float, val plancher: Float, val passeHaut: Float, val grave: Float, val boue: Float, val presence: Float, val air: Float,
  val deEss: Float, val seuil: Float, val marge: Float, val attaque: Float, val relache: Float,
  val salle: Float?, val amorti: Float, val mix: Float, val queue: Double, val fonduSortie: Double) {
  companion object {
    fun nomme(n: String) = when (n) {
      "mosquee" -> Prereglage(1.4f, 0.22f, 80f, 1f, -2f, 1.5f, 1.5f, 0.6f, -22f, 10f, 0.01f, 0.15f, 0.9f, 0.3f, 0.30f, 3.2, 1.4)
      "studio" -> Prereglage(1.6f, 0.18f, 90f, 2.5f, -3f, 3f, 2f, 0.8f, -28f, 5f, 0.004f, 0.08f, 0.45f, 0.5f, 0.05f, 0.5, 0.3)
      "clair" -> Prereglage(3f, 0.05f, 110f, -1f, -3f, 2.5f, 1f, 0.7f, -22f, 8f, 0.006f, 0.1f, null, 0f, 0f, 0.2, 0.25)
      else -> Prereglage(1f, 0.35f, 70f, 0f, -1.5f, 1.5f, 1f, 0.5f, -18f, 12f, 0.01f, 0.15f, 0.6f, 0.45f, 0.08f, 0.8, 0.4)
    }
  }
}

class Biquad(b0: Double, b1: Double, b2: Double, a0: Double, a1: Double, a2: Double) {
  private val b0 = b0 / a0; private val b1 = b1 / a0; private val b2 = b2 / a0; private val a1 = a1 / a0; private val a2 = a2 / a0
  private var z1 = 0.0; private var z2 = 0.0
  fun pas(x: Double): Double { val y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y }
  fun passer(x: FloatArray) { for (i in x.indices) x[i] = pas(x[i].toDouble()).toFloat() }
  companion object {
    fun passeHaut(f: Double, sr: Double, q: Double = 0.707): Biquad {
      val w = 2 * PI * f / sr; val al = sin(w) / (2 * q); val c = cos(w)
      return Biquad((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al)
    }
    fun cloche(f: Double, g: Double, q: Double, sr: Double): Biquad {
      val a = 10.0.pow(g / 40); val w = 2 * PI * f / sr; val al = sin(w) / (2 * q); val c = cos(w)
      return Biquad(1 + al * a, -2 * c, 1 - al * a, 1 + al / a, -2 * c, 1 - al / a)
    }
    fun plateau(f: Double, g: Double, haut: Boolean, sr: Double): Biquad {
      val a = 10.0.pow(g / 40); val w = 2 * PI * f / sr; val c = cos(w); val s = if (haut) -1.0 else 1.0
      val r = 2 * sqrt(a) * sin(w) / 2 * sqrt(2.0)
      return Biquad(a * ((a + 1) - s * (a - 1) * c + r), s * 2 * a * ((a - 1) - s * (a + 1) * c), a * ((a + 1) - s * (a - 1) * c - r),
        (a + 1) + s * (a - 1) * c + r, -s * 2 * ((a - 1) + s * (a + 1) * c), (a + 1) + s * (a - 1) * c - r)
    }
  }
}

private const val TF = 512
private val COS = DoubleArray(TF / 2) { cos(2 * PI * it / TF) }
private val SIN = DoubleArray(TF / 2) { sin(2 * PI * it / TF) }
private fun fft(re: DoubleArray, im: DoubleArray, inverse: Boolean) {   // toujours 512 points
  val n = TF; var j = 0; val s = if (inverse) 1 else -1
  for (i in 1 until n) {
    var b = n shr 1; while (j and b != 0) { j = j xor b; b = b shr 1 }; j = j xor b
    if (i < j) { val r = re[i]; re[i] = re[j]; re[j] = r; val m = im[i]; im[i] = im[j]; im[j] = m }
  }
  var l = 2
  while (l <= n) {
    var i = 0
    while (i < n) {
      for (k in 0 until l / 2) {
        val cr = COS[k * n / l]; val ci = s * SIN[k * n / l]
        val a = i + k; val b = a + l / 2
        val tr = re[b] * cr - im[b] * ci; val ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti
      }
      i += l
    }
    l = l shl 1
  }
}

/** soustraction spectrale, bruit estimé sur les 15 % de trames les plus calmes */
fun debruiter(x: FloatArray, force: Float, plancher: Float): FloatArray {
  val n = 512; val h = 128; val b = n / 2 + 1
  if (x.size <= n * 2 || force <= 0) return x
  val fen = DoubleArray(n) { sqrt(0.5 - 0.5 * cos(2 * PI * it / n)) }
  val pad = FloatArray(x.size + 2 * n); x.copyInto(pad, n)
  val t = (pad.size - n) / h + 1
  fun trame(k: Int, re: DoubleArray, im: DoubleArray) { for (i in 0 until n) { re[i] = pad[k * h + i] * fen[i]; im[i] = 0.0 }; fft(re, im, false) }
  val re = DoubleArray(n); val im = DoubleArray(n)
  val mag = Array(t) { k -> trame(k, re, im); FloatArray(b) { hypot(re[it], im[it]).toFloat() } }
  val energies = DoubleArray(t) { k -> mag[k].sumOf { it.toDouble() * it } }
  val calmes = (0 until t).sortedBy { energies[it] }.take(max(3, t * 15 / 100))
  val bruit = DoubleArray(b) { k -> sqrt(calmes.sumOf { mag[it][k].toDouble() * mag[it][k] } / calmes.size) }
  val sortie = DoubleArray(pad.size); val norme = DoubleArray(pad.size); val prec = DoubleArray(b) { 1.0 }
  for (k in 0 until t) {
    val g = DoubleArray(b) { val q = bruit[it] / max(mag[k][it].toDouble(), 1e-9); max(plancher.toDouble(), sqrt(max(0.0, 1 - force * q * q))) }
    val gs = g.copyOf()
    for (i in 1 until b - 1) gs[i] = (g[i - 1] + 2 * g[i] + g[i + 1]) / 4
    for (i in 0 until b) { gs[i] = max(gs[i], 0.55 * prec[i] + 0.45 * gs[i]); prec[i] = gs[i] }
    trame(k, re, im)
    for (i in 0 until b) { re[i] *= gs[i]; im[i] *= gs[i]; if (i in 1 until n / 2) { re[n - i] *= gs[i]; im[n - i] *= gs[i] } }
    fft(re, im, true)
    for (i in 0 until n) { sortie[k * h + i] += re[i] / n * fen[i]; norme[k * h + i] += fen[i] * fen[i] }
  }
  return FloatArray(x.size) { val j = it + n; if (norme[j] > 1e-6) (sortie[j] / norme[j]).toFloat() else 0f }
}

fun deEsser(x: FloatArray, sr: Double, force: Float): FloatArray {
  if (force <= 0) return x
  val hp = Biquad.passeHaut(min(4500.0, sr * 0.28), sr, 0.8)
  val aA = exp(-1 / (0.002 * sr)); val aR = exp(-1 / (0.06 * sr)); var eS = 0.0; var eX = 0.0
  val gMin = 1 - 0.85 * force
  return FloatArray(x.size) { i ->
    val s = hp.pas(x[i].toDouble()); val a = abs(s); val b = abs(x[i].toDouble())
    eS = if (a > eS) aA * eS + (1 - aA) * a else aR * eS + (1 - aR) * a
    eX = if (b > eX) aA * eX + (1 - aA) * b else aR * eX + (1 - aR) * b
    val r = eS / (eX + 1e-6); val g = if (r > 0.35) max(gMin, 0.35 / r) else 1.0
    (x[i] - s * (1 - g)).toFloat()
  }
}

/** sinus cardinal fenêtré, 16 échantillons de chaque côté */
fun reechantillonner(x: FloatArray, de: Double, vers: Double): FloatArray {
  if (de == vers) return x
  val c = min(1.0, vers / de) * 0.96; val m = 16
  // la position ne prend que quelques fractions (3 de 16 à 48 kHz) : un jeu de coefficients par fraction
  var a = de.toLong(); var b = vers.toLong(); while (b != 0L) { val t = a % b; a = b; b = t }
  val haut = de.toLong() / a; val bas = (vers.toLong() / a).toInt()
  val noyaux = Array(bas) { f -> FloatArray(2 * m) { j ->
    val d = f.toDouble() / bas - (j - m + 1); val u = PI * d * c
    ((if (abs(u) < 1e-9) 1.0 else sin(u) / u) * (if (abs(d) < m) 0.5 + 0.5 * cos(PI * d / m) else 0.0) * c).toFloat()
  } }
  return FloatArray((x.size * bas.toLong() / haut).toInt()) { i ->
    val q = i * haut; val k0 = (q / bas).toInt(); val h = noyaux[(q % bas).toInt()]; var s = 0f
    for (j in max(0, m - 1 - k0) until min(2 * m, x.size - k0 + m - 1)) s += x[k0 - m + 1 + j] * h[j]
    s
  }
}

private fun compresser(x: FloatArray, sr: Double, p: Prereglage) {
  // sur iOS, la « marge » est ce qui reste au-dessus du seuil après compression : même effet avec ce rapport
  val pente = 1 - p.marge / -p.seuil
  val aA = exp(-1 / (p.attaque * sr)); val aR = exp(-1 / (p.relache * sr)); var e = 0.0
  for (i in x.indices) {
    val a = abs(x[i].toDouble()); e = if (a > e) aA * e + (1 - aA) * a else aR * e + (1 - aR) * a
    val db = 20 * log10(max(e, 1e-9))
    if (db > p.seuil) x[i] = (x[i] * 10.0.pow(-(db - p.seuil) * pente / 20)).toFloat()
  }
}

private class Peigne(n: Int, val g: Float, val amorti: Float) { val b = FloatArray(n); var i = 0; var f = 0f
  fun pas(x: Float): Float { val y = b[i]; f = y * (1 - amorti) + f * amorti; b[i] = x + f * g; if (++i == b.size) i = 0; return y } }
private class PasseTout(n: Int) { val b = FloatArray(n); var i = 0
  fun pas(x: Float): Float { val z = b[i]; b[i] = x + z * 0.5f; if (++i == b.size) i = 0; return z - x } }
private val PEIGNES = intArrayOf(1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617); private val TOUTES = intArrayOf(556, 441, 341, 225)

/** mono → stéréo, avec la réverbération du préréglage et sa queue */
private fun salle(x: FloatArray, sr: Double, p: Prereglage): Array<FloatArray> {
  val n = x.size + (p.queue * sr).toInt(); val k = sr / 44100
  return Array(2) { cote ->
    val y = FloatArray(n); x.copyInto(y)
    val taille = p.salle ?: return@Array y
    val ecart = cote * 23
    val pe = PEIGNES.map { Peigne(((it + ecart) * k).toInt(), 0.7f + 0.28f * taille, p.amorti) }
    val pt = TOUTES.map { PasseTout(((it + ecart) * k).toInt()) }
    for (i in 0 until n) {
      val e = (if (i < x.size) x[i] else 0f) * 0.03f; var s = 0f
      for (c in pe) s += c.pas(e)
      for (a in pt) s = a.pas(s)
      y[i] = y[i] * (1 - p.mix) + s * p.mix * 2.2f
    }
    y
  }
}

fun lufs(ch: Array<FloatArray>, sr: Double = 48000.0): Double {
  val bloc = (0.4 * sr).toInt(); val pas = (0.1 * sr).toInt(); val n = ch[0].size
  if (n < bloc) return -70.0
  val carres = ch.map { x ->
    val f1 = Biquad(1.53512485958697, -2.69169618940638, 1.19839281085285, 1.0, -1.69065929318241, 0.73248077421585)
    val f2 = Biquad(1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621)
    val c = DoubleArray(n + 1); for (i in 0 until n) { val y = f2.pas(f1.pas(x[i].toDouble())); c[i + 1] = c[i] + y * y }; c
  }
  val blocs = (0..n - bloc step pas).map { o -> carres.sumOf { (it[o + bloc] - it[o]) / bloc } }
  fun l(z: Double) = -0.691 + 10 * log10(max(z, 1e-12))
  val a = blocs.filter { l(it) > -70 }; if (a.isEmpty()) return -70.0
  val rel = l(a.average()) - 10
  return l(a.filter { l(it) > rel }.average())
}

/** gain vers la cible, puis limiteur à anticipation (5 ms) sous le plafond ; rend le niveau d'avant */
fun normaliser(ch: Array<FloatArray>, cible: Double, plafond: Float, sr: Double = 48000.0): Double {
  val avant = lufs(ch, sr); val g = 10.0.pow((cible - avant) / 20).toFloat()
  for (c in ch) for (i in c.indices) c[i] *= g
  val n = ch[0].size; val la = (0.005 * sr).toInt(); val gain = FloatArray(n) { 1f }
  for (i in 0 until n) { val m = ch.maxOf { abs(it[i]) }; if (m > plafond) { val r = plafond / m; for (j in max(0, i - la)..i) if (gain[j] > r) gain[j] = r } }
  val rel = (1 / (0.08 * sr)).toFloat(); val att = 1f / la
  for (i in 1 until n) gain[i] = min(gain[i], gain[i - 1] + rel)
  for (i in n - 2 downTo 0) gain[i] = min(gain[i], gain[i + 1] + att)
  for (c in ch) for (i in 0 until n) c[i] *= gain[i]
  return avant
}

fun fondus(ch: Array<FloatArray>, entree: Double, sortie: Double, sr: Double = 48000.0) {
  val n = ch[0].size; val a = min(n / 2, (entree * sr).toInt()); val b = min(n / 2, (sortie * sr).toInt())
  for (c in ch) { for (i in 0 until a) c[i] *= (0.5 - 0.5 * cos(PI * i / a)).toFloat(); for (i in 0 until b) c[n - 1 - i] *= (0.5 - 0.5 * cos(PI * i / b)).toFloat() }
}

class Resultat(val ch: Array<FloatArray>, val lufs: Double, val crete: Double, val lufsAvant: Double)

/** toute la chaîne, sans rien d'Android : x mono à sr Hz → stéréo 48 kHz */
fun traiterSon(entree: FloatArray, sr: Double, nom: String): Resultat {
  val p = Prereglage.nomme(nom); val s = 48000.0
  var x = deEsser(debruiter(entree, p.debruitage, p.plancher), sr, p.deEss)
  x = reechantillonner(x, sr, s)
  for (f in listOf(Biquad.passeHaut(p.passeHaut.toDouble(), s), Biquad.plateau(160.0, p.grave.toDouble(), false, s), Biquad.cloche(350.0, p.boue.toDouble(), 0.7, s),
    Biquad.cloche(3000.0, p.presence.toDouble(), 0.75, s), Biquad.plateau(6000.0, p.air.toDouble(), true, s))) f.passer(x)
  compresser(x, s, p)
  val ch = salle(x, s, p)
  val avant = normaliser(ch, -16.0, 10.0.pow(-1.5 / 20).toFloat())
  fondus(ch, 0.05, p.fonduSortie)
  return Resultat(ch, lufs(ch), 20 * log10(max(1e-9, ch.maxOf { c -> c.maxOf { abs(it) } }.toDouble())), avant)
}
