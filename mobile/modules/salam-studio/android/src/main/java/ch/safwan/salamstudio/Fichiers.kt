// Lecture WAV, écriture AAC (.m4a), courte vidéo du verset, et police WOFF → TTF (Android ne lit pas le WOFF).
package ch.safwan.salamstudio

import android.graphics.*
import android.media.*
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.zip.Inflater
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

fun lireWav(f: File): Pair<FloatArray, Double> {
  val b = ByteBuffer.wrap(f.readBytes()).order(ByteOrder.LITTLE_ENDIAN)
  var o = 12; var sr = 16000; var ch = 1
  while (o + 8 <= b.capacity()) {
    val id = String(b.array(), o, 4, Charsets.US_ASCII); val t = b.getInt(o + 4)
    if (id == "fmt ") { ch = b.getShort(o + 10).toInt(); sr = b.getInt(o + 12) }
    if (id == "data") {
      val n = min(t, b.capacity() - o - 8) / 2 / ch
      return FloatArray(n) { i -> var s = 0f; for (c in 0 until ch) s += b.getShort(o + 8 + (i * ch + c) * 2) / 32768f; s / ch } to sr.toDouble()
    }
    o += 8 + t + (t and 1)
  }
  throw Exception("Ce son ne peut pas être lu.")
}

/** fait tourner un encodeur jusqu'au bout ; remplir(index) donne l'instant (µs) et la taille, ou null à la fin */
private fun encoder(c: MediaCodec, m: MediaMuxer, remplir: (Int) -> Pair<Long, Int>?, pret: () -> Unit) {
  val info = MediaCodec.BufferInfo(); var p = -1; var fini = false; var donne = false
  while (!fini) {
    if (!donne) {
      val i = c.dequeueInputBuffer(5000)
      if (i >= 0) { val r = remplir(i); if (r == null) { c.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); donne = true } else c.queueInputBuffer(i, 0, r.second, r.first, 0) }
    }
    val o = c.dequeueOutputBuffer(info, 5000)
    if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { p = m.addTrack(c.outputFormat); pret() }
    else if (o >= 0) {
      if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) m.writeSampleData(p, c.getOutputBuffer(o)!!, info)
      c.releaseOutputBuffer(o, false)
      if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) fini = true
    }
  }
}

fun ecrireM4a(ch: Array<FloatArray>, f: File, sr: Int = 48000) {
  f.delete()
  val fmt = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, sr, ch.size).apply {
    setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC); setInteger(MediaFormat.KEY_BIT_RATE, 192_000); setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384) }
  val c = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC); val m = MediaMuxer(f.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
  try {
    c.configure(fmt, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); c.start()
    var o = 0; val n = ch[0].size
    encoder(c, m, { i ->
      if (o >= n) null else {
        val b = c.getInputBuffer(i)!!.order(ByteOrder.nativeOrder()); b.clear(); val k = min(b.capacity() / 2 / ch.size, n - o); val t = o * 1_000_000L / sr
        for (j in 0 until k) for (x in ch) b.putShort((x[o + j].coerceIn(-1f, 1f) * 32767).toInt().toShort())
        o += k; t to k * 2 * ch.size
      }
    }, { m.start() })
    m.stop()
  } finally { runCatching { c.stop() }; c.release(); runCatching { m.release() } }
}

class OptionsVideo(val texte: String, val titre: String, val sousTitre: String, val police: File?, val fond: Int, val encre: Int, val accent: Int)
private const val L = 1080; private const val H = 1920; private const val IPS = 12

private fun dessiner(o: OptionsVideo): Bitmap {
  val b = Bitmap.createBitmap(L, H, Bitmap.Config.ARGB_8888); val c = Canvas(b); c.drawColor(o.fond)
  fun centre(t: String, taille: Float, y: Float, gras: Boolean, alpha: Int) = c.drawText(t, L / 2f, y, Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textSize = taille; color = o.encre; this.alpha = alpha; textAlign = Paint.Align.CENTER; typeface = Typeface.create(Typeface.SANS_SERIF, if (gras) Typeface.BOLD else Typeface.NORMAL) })
  centre(o.titre, 46f, 236f, true, 255)
  c.drawRect(L / 2f - 40, 290f, L / 2f + 40, 295f, Paint().apply { color = o.accent })
  val police = o.police?.let { runCatching { Typeface.createFromFile(it) }.getOrNull() } ?: Typeface.DEFAULT
  val larg = L - 180; val haut = H - 380 - 420; var taille = 104f
  while (true) {
    val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = taille; color = o.encre; typeface = police }
    val s = StaticLayout.Builder.obtain(o.texte, 0, o.texte.length, p, larg).setAlignment(Layout.Alignment.ALIGN_CENTER)
      .setTextDirection(TextDirectionHeuristics.RTL).setLineSpacing(18f, 1f).build()
    if (s.height <= haut || taille <= 26f) { c.save(); c.translate(90f, 380f + max(0, haut - s.height) / 2f); s.draw(c); c.restore(); break }
    taille -= 4f
  }
  centre(o.sousTitre, 36f, H - 264f, false, 178)
  return b
}

fun faireVideo(audio: File, sortie: File, o: OptionsVideo) {
  sortie.delete()
  val ex = MediaExtractor().apply { setDataSource(audio.path) }
  val pa = (0 until ex.trackCount).first { ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith("audio/") }
  ex.selectTrack(pa); val fa = ex.getTrackFormat(pa); val duree = fa.getLong(MediaFormat.KEY_DURATION)
  // l'image est dessinée une fois ; à chaque image, elle est recopiée sur la surface de l'encodeur avec la barre avancée
  val img = dessiner(o); val barre = Paint(); val x0 = 140f; val x1 = L - 140f; val y0 = H - 196f
  val n = max(2, ceil(duree / 1e6 * IPS).toInt())
  val fmt = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, L, H).apply {
    setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface); setInteger(MediaFormat.KEY_BIT_RATE, 2_500_000)
    setInteger(MediaFormat.KEY_FRAME_RATE, IPS); setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2) }
  val c = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC); val m = MediaMuxer(sortie.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
  var son = -1; var piste = -1; val dessins = LongArray(n + 1); var dernier = -1; val info = MediaCodec.BufferInfo()
  /** écrit ce qui est encodé. La surface date les images à l'heure du dessin, et l'encodeur peut en sauter : on retrouve
   *  de quelle image il s'agit par cette heure, et on lui rend sa place dans la vidéo. */
  fun vider(fin: Boolean) {
    while (true) {
      val k = c.dequeueOutputBuffer(info, if (fin) 10_000 else 0)
      if (k == MediaCodec.INFO_TRY_AGAIN_LATER) { if (fin) continue else return }
      if (k == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { piste = m.addTrack(c.outputFormat); son = m.addTrack(fa); m.start(); continue }
      if (k < 0) continue
      if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
        var rang = dernier + 1
        while (rang < n && dessins[rang + 1] != 0L && dessins[rang + 1] <= info.presentationTimeUs) rang++
        dernier = min(n, rang)
        info.presentationTimeUs = min(duree, dernier * 1_000_000L / IPS); m.writeSampleData(piste, c.getOutputBuffer(k)!!, info) }
      c.releaseOutputBuffer(k, false)
      if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
    }
  }
  try {
    c.configure(fmt, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); val surface = c.createInputSurface(); c.start()
    for (k in 0..n) {
      dessins[k] = System.nanoTime() / 1000
      val toile = surface.lockHardwareCanvas()
      toile.drawBitmap(img, 0f, 0f, null)
      barre.color = o.encre; barre.alpha = 31; toile.drawRect(x0, y0, x1, y0 + 6, barre)
      barre.color = o.accent; toile.drawRect(x0, y0, x0 + (x1 - x0) * k / n, y0 + 6, barre)
      surface.unlockCanvasAndPost(toile)
      vider(false)
      Thread.sleep(4)          // laisse l'encodeur suivre : moins d'images sautées
    }
    c.signalEndOfInputStream(); vider(true)
    val tampon = ByteBuffer.allocate(1 shl 18)
    while (true) { val t = ex.readSampleData(tampon, 0); if (t < 0) break; info.set(0, t, ex.sampleTime, MediaCodec.BUFFER_FLAG_KEY_FRAME); m.writeSampleData(son, tampon, info); ex.advance() }
    m.stop(); surface.release()
  } finally { runCatching { c.stop() }; c.release(); runCatching { m.release() }; ex.release(); img.recycle() }
}

/** WOFF 1 : les tables d'une police, chacune compressée en zlib ; on les remet à plat */
fun woffEnTtf(entree: File, sortie: File) {
  val b = ByteBuffer.wrap(entree.readBytes())
  if (b.getInt(0) != 0x774F4646) throw Exception("Ce fichier n’est pas une police WOFF.")
  val n = b.getShort(12).toInt(); var o = 12 + 16 * n
  var pui = 1; var log = 0; while (pui * 2 <= n) { pui *= 2; log++ }
  val tmp = File(sortie.path + ".part")
  RandomAccessFile(tmp, "rw").use { f ->
    f.setLength(0); f.writeInt(b.getInt(4)); f.writeShort(n); f.writeShort(pui * 16); f.writeShort(log); f.writeShort(n * 16 - pui * 16)
    for (i in 0 until n) {
      val e = 44 + 20 * i; val pos = b.getInt(e + 4); val comp = b.getInt(e + 8); val taille = b.getInt(e + 12)
      val d = ByteArray(taille)
      if (comp < taille) Inflater().run { setInput(b.array(), pos, comp); var k = 0; while (k < taille) { val r = inflate(d, k, taille - k); if (r == 0) throw Exception("Police abîmée."); k += r }; end() }
      else System.arraycopy(b.array(), pos, d, 0, taille)
      f.seek(12L + 16 * i); f.writeInt(b.getInt(e)); f.writeInt(b.getInt(e + 16)); f.writeInt(o); f.writeInt(taille)
      f.seek(o.toLong()); f.write(d); val bord = (4 - taille % 4) % 4; if (bord > 0) f.write(ByteArray(bord)); o += taille + bord
    }
  }
  sortie.delete(); if (!tmp.renameTo(sortie)) throw Exception("Police impossible à enregistrer.")
}
