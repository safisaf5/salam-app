// Images du module, et aperçus des trois widgets sans téléphone. Lancé par apercu.sh, qui compile d'abord Calculs.kt :
// la disposition et la mise en lignes sont donc celles de l'app. Java et Android composent l'arabe avec le même moteur (HarfBuzz).
//   tuiles <dossier res>                   mosaïque répétée en fond, jour et nuit, pour chaque densité
//   modeles <dossier res> <police arabe>   images montrées dans le choix des widgets
//   planche <sortie.png> <police arabe>    les trois widgets, plusieurs tailles, clair et sombre
//   essais <police arabe>                  vérifie les dates, et que chaque verset tient sans signe coupé dans toutes les tailles
import ch.safwan.salamwidget.*;
import java.awt.*;
import java.awt.font.*;
import java.awt.geom.*;
import java.awt.image.BufferedImage;
import java.io.File;
import java.nio.file.*;
import java.util.*;
import java.util.List;
import javax.imageio.ImageIO;

public class Images {
  static final FontRenderContext FRC = new FontRenderContext(null, true, true);
  static Font normal, demi, gras, coran;

  // ---------- couleurs (res/values et res/values-night) ----------
  record Teintes(Color page, Color encre, Color doux, Color or, Color accent, Color vide) {}
  static Color c(String h) { return new Color((int) Long.parseLong(h.length() == 6 ? "ff" + h : h, 16), true); }
  static final Teintes JOUR = new Teintes(c("ffffff"), c("14213d"), c("45506d"), c("86661c"), c("1f4fa3"), c("8b95ad"));
  static final Teintes NUIT = new Teintes(c("1c304d"), c("f3ead2"), c("c3cbdb"), c("d9b866"), c("e0bd6a"), c("93a0ba"));

  // ---------- mosaïque : celle de src/composants/Verre.tsx, quatre étoiles d'un rang, 80 × 20 dp ----------
  static Path2D poly(double... p) { Path2D q = new Path2D.Double(); q.moveTo(p[0], p[1]); for (int i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); return q; }
  static final Path2D ETOILE = poly(0, -19, 5.6, -13.4, 13.4, -13.4, 13.4, -5.6, 19, 0, 13.4, 5.6, 13.4, 13.4, 5.6, 13.4, 0, 19, -5.6, 13.4, -13.4, 13.4, -13.4, 5.6, -19, 0, -13.4, -5.6, -13.4, -13.4, -5.6, -13.4);
  static final Path2D COEUR = poly(0, -7, 7, 0, 0, 7, -7, 0), CROIX = poly(0, -17, 5, -5, 17, 0, 5, 5, 0, 17, -5, 5, -17, 0, -5, -5);

  static BufferedImage tuile(int px, boolean nuit) {
    BufferedImage im = new BufferedImage(px, px / 4, BufferedImage.TYPE_INT_RGB);
    Graphics2D g = im.createGraphics(); qualite(g);
    g.setColor(nuit ? c("16273f") : Color.WHITE); g.fillRect(0, 0, px, px);
    g.scale(px / 224.0, px / 224.0);
    Color[] bleus = { c("1f4fa3"), c("2f6b8f"), c("2a5db5"), c("1b4690") };
    g.setStroke(new BasicStroke(nuit ? 2f : 1.5f));
    for (int i = -1; i <= 4; i++) {
      Shape e = AffineTransform.getTranslateInstance(i * 56 + 28, 28).createTransformedShape(ETOILE), k = AffineTransform.getTranslateInstance(i * 56 + 28, 28).createTransformedShape(COEUR);
      if (nuit) { g.setColor(new Color(201, 162, 74, 150)); g.draw(e); g.draw(k); }
      else { g.setColor(bleus[(i + 4) % 4]); g.fill(e); g.setColor(c("f4e7c3")); g.fill(k); }
      for (int y : new int[] { 0, 56 }) {
        Shape x = AffineTransform.getTranslateInstance(i * 56, y).createTransformedShape(CROIX);
        if (!nuit) { g.setColor(c("dfe8f7")); g.fill(x); }
        g.setColor(nuit ? new Color(201, 162, 74, 120) : c("c9a24a")); g.draw(x);
      }
    }
    g.dispose(); return im;
  }

  static void qualite(Graphics2D g) {
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
    g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
    g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
    g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
  }

  // ---------- mesures, comme la classe Mesure d'Android (Vues.kt) ----------
  static class Regle implements Mesure {
    final boolean police; final float echelle;      // echelle : taille de texte choisie dans les réglages du téléphone
    Regle(boolean police) { this(police, 1); }
    Regle(boolean police, float echelle) { this.police = police; this.echelle = echelle; }
    static Font f(float sp, boolean g) { return (g ? gras : normal).deriveFont(sp); }
    /** lignes de longueurs proches, comme breakStrategy="balanced" dans les mises en page */
    static List<String> couper(String t, Font f, float l) {
      int n = remplir(t, f, l).size(); float a = l / 4, b = l;
      for (int i = 0; i < 12; i++) { float m = (a + b) / 2; if (remplir(t, f, m).size() > n) a = m; else b = m; }
      return remplir(t, f, b);
    }
    static List<String> remplir(String t, Font f, float l) {
      List<String> out = new ArrayList<>(); String ligne = "";
      for (String m : t.split(" ")) {
        String x = ligne.isEmpty() ? m : ligne + " " + m;
        if (!ligne.isEmpty() && f.getStringBounds(x, FRC).getWidth() > l) { out.add(ligne); ligne = m; } else ligne = x;
      }
      out.add(ligne); return out;
    }
    static float pas(float sp) { return sp * 1.21f; }      // interligne de Roboto, à peu de chose près
    public float largeur(String t, float sp, boolean g) { return (float) f(sp * echelle, g).getStringBounds(t, FRC).getWidth(); }
    public int lignes(String t, float sp, boolean g, float l) { return couper(t, f(sp * echelle, g), l).size(); }
    public float hauteur(String t, float sp, boolean g, float l) { return lignes(t, sp, g, l) * pas(sp * echelle); }
    public kotlin.jvm.functions.Function1<String, Float> getArabe() { return police ? Images::unite : null; }
  }
  static float unite(String t) { return (float) new TextLayout(t, coran.deriveFont(200f), FRC).getAdvance() / 200f; }

  // ---------- dessin d'un widget ----------
  static float texte(Graphics2D g, String t, Font f, Color k, float x, float y, float l, int sens) {   // sens : -1 gauche, 0 milieu, 1 droite
    for (String s : Regle.couper(t, f, l)) {
      float w = (float) f.getStringBounds(s, FRC).getWidth(), pas = Regle.pas(f.getSize2D());
      g.setFont(f); g.setColor(k); g.drawString(s, x + (l - w) * (sens + 1) / 2, y + pas * 0.79f); y += pas;
    }
    return y;
  }
  /** mêmes lignes que l'image d'Arabe.kt */
  static void arabe(Graphics2D g, Bloc b, Color k, float x, float y, float l) {
    Font f = coran.deriveFont(b.getTaille()); float pas = CalculsKt.INTERLIGNE * b.getTaille();
    g.setColor(k);
    for (String s : b.getLignes()) {
      TextLayout t = new TextLayout(s, f, FRC);
      t.draw(g, x + (l - t.getAdvance()) / 2, y + CalculsKt.LIGNE_DE_BASE * b.getTaille()); y += pas;
    }
  }
  static final float BANDE = CalculsKt.BANDE, MARGE = CalculsKt.MARGE, HAUT = BANDE + CalculsKt.MARGE_HAUT, BAS = CalculsKt.MARGE_BAS;

  static void carte(Graphics2D g, float l, float h, boolean nuit) {
    Shape avant = g.getClip(), coins = new RoundRectangle2D.Float(0, 0, l, h, 48, 48);
    g.setColor((nuit ? NUIT : JOUR).page); g.fill(coins);
    g.setPaint(new TexturePaint(tuile(320, nuit), new Rectangle2D.Float(0, 0, 80, 20)));
    Area a = new Area(coins); a.intersect(new Area(new Rectangle2D.Float(0, 0, l, 20))); g.fill(a);
    g.setColor(c("c9a24a")); g.fill(new Rectangle2D.Float(0, 20, l, 1.5f)); g.setClip(avant);
  }
  static void revision(Graphics2D g, float l, float h, boolean nuit, Revision r, boolean police) {
    carte(g, l, h, nuit); Teintes t = nuit ? NUIT : JOUR; PlanRevision p = CalculsKt.planRevision(r, l, h, new Regle(police));
    float x = MARGE, y = HAUT, large = l - 2 * x;
    if (p.getAr() != null) {
      float w = (unite(p.getAr().getLignes().get(0)) + 2 * CalculsKt.DEBORD) * p.getAr().getTaille();
      arabe(g, p.getAr(), t.encre, l - x - w, y + (h - BAS - y - p.getAr().getHauteur()) / 2, w); large -= w + 12;
    }
    if (p.getEtiquette()) texte(g, "À réviser", demi.deriveFont(13f), t.or, x, y, large, -1);
    Font fs = normal.deriveFont(p.getTailleSous()), ft = gras.deriveFont(p.getTailleTitre());
    float bas = h - BAS;
    if (p.getSous() != null) { bas -= Regle.couper(p.getSous(), fs, large).size() * Regle.pas(p.getTailleSous()); texte(g, p.getSous(), fs, t.doux, x, bas, large, -1); }
    texte(g, r.getTitre(), ft, t.encre, x, bas - Regle.pas(p.getTailleTitre()), 999, -1);
  }
  static void verset(Graphics2D g, float l, float h, boolean nuit, Verset v, boolean police) {
    carte(g, l, h, nuit); Teintes t = nuit ? NUIT : JOUR; PlanVerset p = CalculsKt.planVerset(v, l, h, new Regle(police));
    float x = MARGE, y = HAUT, large = l - 2 * x, fin = h - BAS;
    if (p.getEnTete()) {
      if (p.getEtiquette()) texte(g, "Verset du jour", demi.deriveFont(13f), t.or, x, y, large, -1);
      texte(g, v.getReference(), normal.deriveFont(13f), t.doux, x, y, large, p.getEtiquette() ? 1 : -1);
      y += Regle.pas(13) + 2;
    }
    Font f = normal.deriveFont(p.getTailleFr()); float hf = p.getFr() == null ? 0 : Regle.couper(p.getFr(), f, large).size() * Regle.pas(p.getTailleFr()), ha = p.getAr() == null ? 0 : p.getAr().getHauteur();
    float haut = y + (fin - y - hf - ha) / 2;
    if (p.getAr() != null) arabe(g, p.getAr(), t.encre, x, haut, large);
    if (p.getFr() != null) texte(g, p.getFr(), f, p.getAr() == null ? t.encre : t.doux, x, haut + ha, large, 0);
  }
  static void semaine(Graphics2D g, float l, float h, boolean nuit, List<JourSemaine> js) {
    carte(g, l, h, nuit); Teintes t = nuit ? NUIT : JOUR; int n = (int) js.stream().filter(JourSemaine::getActif).count();
    PlanSemaine p = CalculsKt.planSemaine(n, l, h, new Regle(true)); float x = MARGE, y = HAUT, large = l - 2 * x;
    if (p.getEtiquette()) y = texte(g, "Ma semaine", demi.deriveFont(13f), t.or, x, y, large, -1) + 2;
    if (p.getTitre() != null) texte(g, p.getTitre(), gras.deriveFont(p.getTailleTitre()), t.encre, x, y, large, -1);
    float pas = large / 7, bas = h - BAS - Regle.pas(13), r = Math.min(24, pas) / 2;
    if (p.getTitre() == null) bas = HAUT + (h - BAS - HAUT - 28 - Regle.pas(13)) / 2 + 28;
    for (int i = 0; i < 7; i++) {
      JourSemaine j = js.get(i); float cx = x + pas * (i + .5f), cy = bas - 4 - 12;
      Shape s = AffineTransform.getTranslateInstance(cx, cy).createTransformedShape(losange(r));
      g.setStroke(new BasicStroke(1.5f)); g.setColor(j.getActif() ? t.accent : t.vide); if (j.getActif()) g.fill(s); g.draw(s);
      if (p.getLettres()) texte(g, j.getLettre(), (j.getAujourdhui() ? gras : normal).deriveFont(13f), t.doux, cx - pas / 2, bas, pas, 0);
    }
  }
  static Shape losange(float r) { float a = r * 0.9f, b = a * 0.16f; Path2D p = new Path2D.Float();
    p.moveTo(-b, -a + b); p.quadTo(0, -a, b, -a + b); p.lineTo(a - b, -b); p.quadTo(a, 0, a - b, b); p.lineTo(b, a - b); p.quadTo(0, a, -b, a - b); p.lineTo(-a + b, b); p.quadTo(-a, 0, -a + b, -b); p.closePath(); return p; }

  // ---------- commandes ----------
  static void ecrire(BufferedImage im, String f) throws Exception { new File(f).getAbsoluteFile().getParentFile().mkdirs(); ImageIO.write(im, "png", new File(f)); }
  interface Dessin { void faire(Graphics2D g); }
  static BufferedImage image(float l, float h, double e, Color fond, Dessin d) {
    BufferedImage im = new BufferedImage((int) Math.round(l * e), (int) Math.round(h * e), BufferedImage.TYPE_INT_ARGB); Graphics2D g = im.createGraphics(); qualite(g);
    if (fond != null) { g.setColor(fond); g.fillRect(0, 0, im.getWidth(), im.getHeight()); }
    g.scale(e, e); d.faire(g); g.dispose(); return im;
  }
  static List<Verset> lireVersets(Path f) throws Exception {
    List<Verset> out = new ArrayList<>();
    var m = java.util.regex.Pattern.compile("\\{\"s\":(\\d+),\"v\":(\\d+),\"a\":\"([^\"]*)\",\"f\":\"((?:[^\"\\\\]|\\\\.)*)\",\"n\":\"([^\"]*)\"\\}").matcher(Files.readString(f));
    while (m.find()) out.add(new Verset(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), m.group(3), m.group(4).replace("\\\"", "\""), m.group(5)));
    return out;
  }
  static final long JOUR_MS = 86_400_000L;
  static List<CarteW> cartes(long ms, int... jours) {
    String[][] noms = { { "67", "Al-Mulk", "الملك" }, { "36", "Ya-Sin", "يس" }, { "18", "Al-Kahf", "الكهف" }, { "83", "Al-Mutaffifin", "المطففين" } };
    List<CarteW> out = new ArrayList<>(); for (int i = 0; i < jours.length; i++) out.add(new CarteW(Integer.parseInt(noms[i % 4][0]), noms[i % 4][1], noms[i % 4][2], ms - jours[i] * JOUR_MS - 9 + i)); return out;
  }
  static Set<String> cles(long ms, int... avant) { Set<String> s = new HashSet<>(); for (int a : avant) s.add(new java.text.SimpleDateFormat("yyyy-MM-dd").format(new Date(ms - a * JOUR_MS))); return s; }

  public static void main(String[] a) throws Exception {
    Path widget = Path.of(a[1]);          // targets/widget : polices de l'interface et versets
    normal = Font.createFont(0, widget.resolve("HankenGrotesk-Regular.ttf").toFile()); demi = Font.createFont(0, widget.resolve("HankenGrotesk-SemiBold.ttf").toFile()); gras = Font.createFont(0, widget.resolve("HankenGrotesk-Bold.ttf").toFile());
    if (a.length > 3) coran = Font.createFont(0, new File(a[3]));
    List<Verset> versets = lireVersets(widget.resolve("versets.json"));
    Verset court = versets.stream().filter(v -> v.getS() == 94 && v.getV() == 5).findFirst().orElse(versets.get(0));
    long vendredi = new GregorianCalendar(2027, 0, 1, 12, 0).getTimeInMillis();
    List<JourSemaine> js = CalculsKt.semaine(cles(vendredi, 4, 3, 1, 0), vendredi);
    switch (a[0]) {
      case "tuiles" -> {
        String[] d = { "mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi" }; int[] px = { 80, 120, 160, 240, 320 };
        for (int i = 0; i < 5; i++) for (boolean n : new boolean[] { false, true }) ecrire(tuile(px[i], n), a[2] + "/drawable-" + (n ? "night-" : "") + d[i] + "/salam_widget_tuile.png");
      }
      case "modeles" -> {
        String d = a[2] + "/drawable-nodpi/salam_widget_modele_";
        ecrire(image(170, 170, 2, null, g -> revision(g, 170, 170, false, CalculsKt.revisionDuJour(cartes(vendredi, 0, 0), vendredi), true)), d + "revision.png");
        ecrire(image(350, 170, 2, null, g -> verset(g, 350, 170, false, court, true)), d + "verset.png");
        ecrire(image(350, 170, 2, null, g -> semaine(g, 350, 170, false, js)), d + "semaine.png");
        // le verset d'exemple de l'aperçu vivant (Android 12) : noir sur transparent, teinté par la mise en page
        Bloc b = CalculsKt.composer(CalculsKt.versAmiri(court.getAr()), 300, 90, 20, 30, Images::unite); float w = (unite(b.getLignes().get(0)) + 2 * CalculsKt.DEBORD) * b.getTaille();
        ecrire(image(w, b.getHauteur(), 3, null, g -> arabe(g, b, Color.BLACK, 0, 0, w)), a[2] + "/drawable-xxhdpi/salam_widget_exemple.png");
      }
      case "planche" -> planche(a[2], versets, court, js, vendredi);
      case "essais" -> { dates(); verifier(versets); }
    }
  }

  static void planche(String sortie, List<Verset> versets, Verset court, List<JourSemaine> js, long ms) throws Exception {
    Verset longV = versets.stream().max(Comparator.comparingInt(v -> v.getAr().length())).get(), moyen = versets.get(CalculsKt.rangDuVerset(ms, versets.size()));
    Revision deux = CalculsKt.revisionDuJour(cartes(ms, 0, 0), ms), retard = CalculsKt.revisionDuJour(cartes(ms, 3, 2, 1, 0), ms), demain = CalculsKt.revisionDuJour(cartes(ms, -1), ms), rien = CalculsKt.revisionDuJour(List.of(), ms);
    BufferedImage im = image(1240, 1900, 1.5, c("9fb0c4"), g -> {
      for (int n = 0; n < 2; n++) {
        boolean nuit = n == 1; AffineTransform t0 = g.getTransform(); g.translate(0, n * 950); g.setColor(c(nuit ? "0b1320" : "b9c6d6")); g.fillRect(0, 0, 1240, 950);
        Object[][] w = {
          { 20, 20, (Dessin) x -> revision(x, 170, 170, nuit, deux, true) }, { 210, 20, (Dessin) x -> verset(x, 350, 170, nuit, court, true) }, { 580, 20, (Dessin) x -> semaine(x, 350, 170, nuit, js) },
          { 950, 20, (Dessin) x -> revision(x, 130, 170, nuit, retard, true) }, { 1100, 20, (Dessin) x -> revision(x, 110, 110, nuit, deux, true) },
          { 20, 210, (Dessin) x -> revision(x, 350, 170, nuit, retard, true) }, { 390, 210, (Dessin) x -> verset(x, 350, 170, nuit, longV, true) }, { 760, 210, (Dessin) x -> verset(x, 350, 170, nuit, moyen, true) },
          { 20, 400, (Dessin) x -> verset(x, 350, 270, nuit, longV, true) }, { 390, 400, (Dessin) x -> verset(x, 170, 170, nuit, court, true) }, { 580, 400, (Dessin) x -> verset(x, 270, 110, nuit, moyen, true) },
          { 870, 400, (Dessin) x -> verset(x, 350, 170, nuit, longV, false) }, { 390, 590, (Dessin) x -> semaine(x, 350, 84, nuit, js) }, { 760, 590, (Dessin) x -> semaine(x, 190, 110, nuit, js) },
          { 970, 590, (Dessin) x -> revision(x, 250, 84, nuit, retard, true) },
          { 20, 690, (Dessin) x -> revision(x, 170, 170, nuit, demain, true) }, { 210, 690, (Dessin) x -> revision(x, 170, 170, nuit, rien, true) }, { 400, 720, (Dessin) x -> verset(x, 700, 200, nuit, longV, true) } };
        for (Object[] o : w) { AffineTransform t = g.getTransform(); g.translate((int) o[0], (int) o[1]); ((Dessin) o[2]).faire(g); g.setTransform(t); }
        g.setTransform(t0);
      }
    });
    ecrire(im, sortie);
  }

  static void exiger(boolean b, String quoi) { if (!b) throw new IllegalStateException(quoi); }
  /** comparé à java.time, sur trois ans et plusieurs fuseaux, changements d'heure compris */
  static void dates() {
    for (String zone : new String[] { "Europe/Zurich", "America/Los_Angeles", "Asia/Riyadh", "Pacific/Auckland", "America/Sao_Paulo" }) {
      TimeZone.setDefault(TimeZone.getTimeZone(zone)); var z = java.time.ZoneId.of(zone);
      for (var d = java.time.LocalDate.of(2026, 1, 1); d.getYear() < 2029; d = d.plusDays(1)) for (int h : new int[] { 0, 2, 12, 23 }) {
        long ms = d.atTime(h, 30).atZone(z).toInstant().toEpochMilli();
        exiger(CalculsKt.numeroJour(ms) == d.toEpochDay(), "jour " + d + " " + zone);
        exiger(CalculsKt.prochainMinuit(ms) == d.plusDays(1).atStartOfDay(z).toInstant().toEpochMilli(), "minuit " + d + " " + zone);
        var lundi = d.with(java.time.DayOfWeek.MONDAY); List<JourSemaine> s = CalculsKt.semaine(new HashSet<>(List.of(lundi.toString(), d.toString())), ms);
        for (int i = 0; i < 7; i++) { var x = lundi.plusDays(i); exiger(s.get(i).getActif() == (x.equals(lundi) || x.equals(d)) && s.get(i).getAujourdhui() == x.equals(d), "semaine " + d); }
      }
    }
    TimeZone.setDefault(null); long ms = new GregorianCalendar(2027, 2, 30, 9, 0).getTimeInMillis(), minuit = new GregorianCalendar(2027, 2, 27).getTimeInMillis();   // changement d'heure le 28
    String r = CalculsKt.revisionDuJour(List.of(new CarteW(67, "Al-Mulk", "", minuit)), ms).getSous().get(0).replace('\u00a0', ' '); exiger(r.equals("3 jours de retard"), r);
    System.out.println("dates ok");
  }

  static void verifier(List<Verset> versets) {
    LineMetrics m = coran.deriveFont(100f).getLineMetrics("ا", FRC); double base = CalculsKt.LIGNE_DE_BASE * 100, pas = CalculsKt.INTERLIGNE * 100, haut = 1e9, bas = 1e9, cote = 1e9; int mots = 0;
    for (Verset v : versets) for (String s : CalculsKt.versAmiri(v.getAr()).split(" ")) {
      TextLayout t = new TextLayout(s, coran.deriveFont(100f), FRC); Rectangle2D r = t.getBounds(); mots++;
      haut = Math.min(haut, base + r.getMinY()); bas = Math.min(bas, pas - base - r.getMaxY()); cote = Math.min(cote, CalculsKt.DEBORD * 100 + Math.min(r.getMinX(), t.getAdvance() - r.getMaxX()));
      if (coran.canDisplayUpTo(s) >= 0) throw new IllegalStateException("signe absent de la police : " + s);
    }
    System.out.printf("police : montée %.3f, descente %.3f ; %d mots, marge la plus petite dans la ligne : %.3f en haut, %.3f en bas, %.3f de côté (en tailles)%n", m.getAscent() / 100, m.getDescent() / 100, mots, haut / 100, bas / 100, cote / 100);
    for (float[] t : new float[][] { { 350, 170 }, { 350, 200 }, { 320, 150 }, { 270, 110 }, { 250, 110 }, { 170, 170 }, { 350, 270 }, { 180, 110 }, { 700, 200 } }) {
      int sans = 0, seul = 0, petit = 0, lignes = 0; float min = 99, somme = 0;
      for (Verset v : versets) {
        PlanVerset p = CalculsKt.planVerset(v, t[0], t[1], new Regle(true)); Bloc b = p.getAr();
        if (b == null) { sans++; continue; }
        String tout = String.join(" ", b.getLignes()); if (!tout.equals(CalculsKt.versAmiri(v.getAr()))) throw new IllegalStateException("texte changé " + v.getS() + ":" + v.getV());
        for (String s : b.getLignes()) if (new TextLayout(s, coran.deriveFont(b.getTaille()), FRC).getAdvance() > t[0] - 2 * MARGE + 0.5) throw new IllegalStateException("ligne trop large " + v.getS() + ":" + v.getV());
        min = Math.min(min, b.getTaille()); somme += b.getTaille(); if (b.getTaille() < 20) petit++; if (!p.getEnTete()) lignes++; if (p.getFr() == null) seul++;
      }
      System.out.printf("%.0f × %.0f dp : taille %.1f en moyenne, %.1f au moins ; %d sous 20, %d sans en-tête, %d en arabe seul, %d en traduction seule%n", t[0], t[1], somme / Math.max(1, versets.size() - sans), min, petit, lignes, seul, sans);
    }
    // grands textes (réglage du téléphone) : rien ne doit dépasser de la page
    for (float e : new float[] { 1, 1.3f, 1.6f, 2 }) for (float[] t : new float[][] { { 350, 170 }, { 250, 110 }, { 180, 110 }, { 170, 170 }, { 110, 110 }, { 180, 84 }, { 110, 70 } }) {
      Regle r = new Regle(true, e); float large = t[0] - 2 * MARGE, place = t[1] - HAUT - BAS; int finies = 0;
      for (Verset v : versets) {
        PlanVerset p = CalculsKt.planVerset(v, t[0], t[1], r); if (p.getLignesFr() < 20) { finies++; continue; }
        float h = (p.getEnTete() ? r.hauteur("L", 13, false, large) + 2 : 0) + (p.getAr() == null ? 0 : p.getAr().getHauteur()) + (p.getFr() == null ? 0 : r.hauteur(p.getFr(), p.getTailleFr(), false, large));
        exiger(h <= place + 0.1, "verset trop haut " + v.getReference() + " à " + t[0] + " × " + t[1] + ", texte × " + e);
      }
      for (int n = 0; n < 8; n++) { PlanSemaine p = CalculsKt.planSemaine(n, t[0], t[1], r);
        exiger(28 + (p.getLettres() ? r.hauteur("L", 13, false, large) : 0) + (p.getTitre() == null ? 0 : r.hauteur(p.getTitre(), p.getTailleTitre(), true, large)) <= place + 0.1, "semaine trop haute, texte × " + e); }
      System.out.printf("texte × %.1f, %.0f × %.0f dp : tout tient, %d traductions finies par « … »%n", e, t[0], t[1], finies);
    }
  }
}
