import { createTilawa, prepareMicrophone } from "@tilawa/core/web";
import type { CheckerEvent, EngineEvent, Microphone, Tilawa, TilawaSession } from "@tilawa/core";
import refUrl from "@tilawa/core/assets/ref-v3.json?url";
import sourates from "./sourates.json";
import { analyserSegment, analyserWaqf, sante, type MotAnalyse, type Niveau, type RemarqueWaqf } from "./api";
import { extraire, recoller, wav, type Morceau } from "./audio";

// ---------- Libellés ----------
const LIBELLES: Record<string, string> = {
  wrong_word: "Mot remplacé", omitted_word: "Mot oublié", added_word: "Mot ajouté", skipped_passage: "Passage sauté",
  short_vowel: "Voyelle", missing_shadda: "Chadda", madd_natural: "Madd trop court",
  consonant_h_ha: "ح / ه", consonant_ain_hamza: "ع / ء", consonant_sad_sin: "ص / س", consonant_dad_dal: "ض / د",
  consonant_ta_ta: "ط / ت", consonant_qaf_kaf: "ق / ك", consonant_dhal_zay: "ذ / ز", consonant_tha_sin: "ث / س",
  tafkheem: "Tafkhim", ghunna: "Ghunna", qalqalah: "Qalqala",
};
const MEMO = new Set(["wrong_word", "omitted_word", "added_word", "skipped_passage"]);
const CHIFFRES = "٠١٢٣٤٥٦٧٨٩";
const arabe = (n: number) => String(n).replace(/\d/g, (d) => CHIFFRES[+d]);

// ---------- Éléments ----------
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const selSourate = $<HTMLSelectElement>("sourate");
const inDe = $<HTMLInputElement>("de");
const inA = $<HTMLInputElement>("a");
const btnMasquer = $<HTMLButtonElement>("masquer");
const chTajwid = $<HTMLInputElement>("tajwid");
const chApres = $<HTMLInputElement>("apres");
const selNiveau = $<HTMLSelectElement>("niveau");
const inTaille = $<HTMLInputElement>("taille");
const selTheme = $<HTMLSelectElement>("theme");
const dlgReglages = $<HTMLDialogElement>("reglages");
const panneau = $("panneau");
const mushaf = $("mushaf");
const listeDirect = $("liste-direct");
const compte = $("compte");
const btn = $<HTMLButtonElement>("micro");
const etat = $("etat");
const rapport = $("rapport");

// ---------- Préférences (gardées sur l'appareil) ----------
const PREFS = "salam.prefs";
type Prefs = { sourate: number; de: number; a: number; taille: number; theme: string; tajwid: boolean; apres: boolean; niveau: Niveau };
function lirePrefs(): Partial<Prefs> {
  try { return JSON.parse(localStorage.getItem(PREFS) ?? "{}"); } catch { return {}; }
}
function ecrirePrefs() {
  const p = passage();
  const prefs: Prefs = { sourate: p.surah, de: p.fromAyah, a: p.toAyah, taille: +inTaille.value, theme: selTheme.value,
    tajwid: chTajwid.checked, apres: chApres.checked, niveau: selNiveau.value as Niveau };
  localStorage.setItem(PREFS, JSON.stringify(prefs));
}
function appliquerApparence() {
  document.documentElement.style.setProperty("--echelle", inTaille.value);
  if (selTheme.value) document.documentElement.dataset.theme = selTheme.value;
  else delete document.documentElement.dataset.theme;
}

// ---------- Texte ----------
type Ayah = { s: number; a: number; w: string[] };
let versets = new Map<string, Ayah>();
let reference: unknown = null;
const motsEl = new Map<string, HTMLElement>();
const versetsEl = new Map<string, HTMLElement>();
const cle = (s: number, a: number, w: number) => `${s}:${a}:${w}`;
const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";

async function chargerTexte() {
  etat.textContent = "Chargement du texte…";
  reference = await (await fetch(refUrl)).json();
  for (const ay of (reference as { ayahs: Ayah[] }).ayahs) versets.set(`${ay.s}:${ay.a}`, ay);
  for (const s of sourates) selSourate.add(new Option(`${s.n}. ${s.nom}`, String(s.n)));
  const pr = lirePrefs();
  selSourate.value = String(pr.sourate ?? 1);
  majBornes(pr.de, pr.a);
  if (pr.taille) inTaille.value = String(pr.taille);
  if (pr.theme !== undefined) selTheme.value = pr.theme;
  if (pr.tajwid !== undefined) chTajwid.checked = pr.tajwid;
  if (pr.apres !== undefined) chApres.checked = pr.apres;
  if (pr.niveau !== undefined) selNiveau.value = pr.niveau;
  appliquerApparence();
  afficherPassage();
  etat.textContent = "Appuie sur le micro pour réciter.";
}

function passage() {
  const s = +selSourate.value;
  const max = sourates[s - 1].versets;
  const de = Math.min(Math.max(1, +inDe.value || 1), max);
  const a = Math.min(Math.max(de, +inA.value || de), max);
  return { surah: s, fromAyah: de, toAyah: a };
}

function majBornes(de = 1, a?: number) {
  const max = sourates[+selSourate.value - 1].versets;
  inDe.max = inA.max = String(max);
  inDe.value = String(Math.min(de, max));
  inA.value = String(Math.min(a ?? Math.min(max, de + 6), max));
}

function afficherPassage() {
  const p = passage();
  const info = sourates[p.surah - 1];
  $("titre-sourate").textContent = `${p.surah}. ${info.nom}`;
  $("titre-versets").textContent = `Versets ${p.fromAyah} à ${p.toAyah} sur ${info.versets}`;
  mushaf.replaceChildren();
  motsEl.clear();
  versetsEl.clear();
  if (p.fromAyah === 1) {
    const ent = document.createElement("span");
    ent.className = "entete-sourate";
    ent.textContent = `سورة ${info.nom}`;
    mushaf.append(ent);
    if (p.surah !== 1 && p.surah !== 9) {
      const b = document.createElement("span");
      b.className = "basmala";
      b.textContent = BASMALA;
      mushaf.append(b);
    }
  }
  for (let a = p.fromAyah; a <= p.toAyah; a++) {
    const ay = versets.get(`${p.surah}:${a}`)!;
    const v = document.createElement("span");
    v.className = "verset";
    ay.w.forEach((txt, i) => {
      const el = document.createElement("span");
      el.className = "mot";
      el.textContent = txt;
      motsEl.set(cle(p.surah, a, i + 1), el);
      v.append(el, " ");
    });
    const fin = document.createElement("span");
    fin.className = "fin-verset";
    fin.textContent = `\u06DD${arabe(a)}`;
    v.append(fin);
    versetsEl.set(`${p.surah}:${a}`, v);
    mushaf.append(v, " ");
  }
}

// Réglages
const ouvrirReglages = () => { if (!micro) dlgReglages.showModal(); };
$("ouvrir-reglages").addEventListener("click", ouvrirReglages);
$("titre").addEventListener("click", ouvrirReglages);
selSourate.addEventListener("change", () => { majBornes(); afficherPassage(); });
inDe.addEventListener("change", () => { if (+inA.value < +inDe.value) inA.value = inDe.value; afficherPassage(); });
inA.addEventListener("change", afficherPassage);
inTaille.addEventListener("input", appliquerApparence);
selTheme.addEventListener("change", appliquerApparence);
dlgReglages.addEventListener("close", () => { afficherPassage(); ecrirePrefs(); });

// Masquer le texte (mode mémorisation)
btnMasquer.addEventListener("click", () => {
  const actif = btnMasquer.getAttribute("aria-pressed") !== "true";
  btnMasquer.setAttribute("aria-pressed", String(actif));
  mushaf.classList.toggle("masque", actif);
});

// Panneau des fautes
function basculerPanneau(ouvrir: boolean = panneau.hidden === true) {
  panneau.hidden = !ouvrir;
  document.body.classList.toggle("panneau-ouvert", ouvrir);
}
$("voir-fautes").addEventListener("click", () => basculerPanneau());
$("fermer-panneau").addEventListener("click", () => basculerPanneau(false));

// Toucher le texte cache ou montre la barre du haut (lecture plein écran)
mushaf.addEventListener("click", () => document.body.classList.toggle("immersif"));

// ---------- Session ----------
let tilawa: Tilawa | null = null;
let session: TilawaSession | null = null;
let micro: Microphone | null = null;
let morceaux: Morceau[] = [];
let premierInstant = new Map<string, number>();       // mot -> premier timeMs où il a été suivi
let ordreRecite: { s: number; a: number; w: number; t: number }[] = [];
let fautes = new Map<string, CheckerEvent>();
let actuel: HTMLElement | null = null;
let versetActuel: HTMLElement | null = null;

async function preparerTilawa() {
  if (tilawa) return tilawa;
  btn.disabled = true;
  tilawa = await createTilawa({
    telemetry: false,
    reference: reference as never,
    onProgress: (p) => { etat.textContent = `Téléchargement du modèle : ${Math.round(p.fraction * 100)} %`; },
  });
  btn.disabled = false;
  return tilawa;
}

function surEvenement(e: EngineEvent) {
  if (e.type === "position" && (e.state === "locked" || e.state === "ambiguous") && e.observed[0]) {
    const { surah: s, ayah: a, word: w } = e.observed[0].word;
    const k = cle(s, a, w);
    if (!premierInstant.has(k)) {
      premierInstant.set(k, e.timeMs);
      ordreRecite.push({ s, a, w, t: e.timeMs });
    }
    const el = motsEl.get(k);
    const v = `${s}:${a}`;
    if (dernierVerset && dernierVerset !== v && !analysesDirect.has(dernierVerset)) {
      const [ps, pa] = dernierVerset.split(":").map(Number);
      void analyserVersetDirect(ps, pa, e.timeMs);
    }
    dernierVerset = v;
    versetActuel?.classList.remove("en-cours");
    versetActuel = versetsEl.get(`${s}:${a}`) ?? null;
    versetActuel?.classList.add("en-cours");
    if (el) {
      el.classList.add("lu");
      actuel?.classList.remove("actuel");
      el.classList.add("actuel");
      actuel = el;
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }
  if (e.type === "checker") {
    const visible = e.state === "confirmed" || (e.state === "suspected" && e.due);
    if (visible) fautes.set(e.id, e);
    else if (e.state === "resolved" || e.state === "uncertain") fautes.delete(e.id);
    else return;
    rendreFautes();
  }
}

function rendreFautes() {
  for (const el of motsEl.values()) el.classList.remove("faute", "oublie", "tajwid");
  listeDirect.replaceChildren();
  for (const f of fautes.values()) {
    const { surah: s, ayah: a, word: w } = f.location;
    const el = motsEl.get(cle(s, a, w));
    const memo = MEMO.has(f.errorClass);
    if (el) el.classList.add(memo ? (f.errorClass === "omitted_word" || f.errorClass === "skipped_passage" ? "oublie" : "faute") : "tajwid");
    const li = document.createElement("li");
    li.className = memo ? "memo" : "pron";
    const mot = versets.get(`${s}:${a}`)?.w[w - 1] ?? "";
    li.innerHTML = `<span class="ar" dir="rtl">${mot}</span><span class="quoi">${LIBELLES[f.errorClass] ?? f.errorClass}</span><span class="ou">${s}:${a}</span>`;
    li.addEventListener("click", () => el?.scrollIntoView({ block: "center", behavior: "smooth" }));
    listeDirect.append(li);
  }
  for (const [v, mots] of analysesDirect) {
    const [s, a] = v.split(":").map(Number);
    for (const m of mots) {
      if (m.ok || !m.remarques.length) continue;
      const el = motsEl.get(cle(s, a, m.index));
      if (el && !el.classList.contains("faute") && !el.classList.contains("oublie")) el.classList.add("tajwid");
      const li = document.createElement("li");
      li.className = "pron";
      li.innerHTML = `<span class="ar" dir="rtl">${m.texte}</span><span class="quoi">${m.remarques.join(" ; ")}</span><span class="ou">${s}:${a}</span>`;
      li.addEventListener("click", () => el?.scrollIntoView({ block: "center", behavior: "smooth" }));
      listeDirect.append(li);
    }
  }
  const total = listeDirect.children.length;
  compte.textContent = String(total);
  compte.toggleAttribute("data-zero", total === 0);
  $("aucune").hidden = total > 0;
}

// ---------- Analyse détaillée pendant la récitation ----------
// Dès qu'on passe au verset suivant, le verset fini part au service : ses fautes de tajwid s'affichent sans attendre
// la fin. Les versets de plus de 25 s attendent l'analyse finale (il faudrait les découper).
let analysesDirect = new Map<string, MotAnalyse[]>();
let dernierVerset: string | null = null;
let serviceOk = false;

async function analyserVersetDirect(s: number, a: number, tSuivantMs: number) {
  if (!serviceOk || !chApres.checked) return;
  const ts = [...premierInstant.entries()].filter(([k]) => k.startsWith(`${s}:${a}:`)).map(([, t]) => t);
  if (!ts.length) return;
  const t0 = Math.max(0, Math.min(...ts) - MARGE_AVANT_MS);
  const t1 = tSuivantMs - MARGE_AVANT_MS / 2;
  if (t1 - t0 > MAX_SEGMENT_MS || t1 <= t0) return;
  const k = `${s}:${a}`;
  analysesDirect.set(k, []);   // réservé : pas deux analyses du même verset
  try {
    const pcm = extraire(recoller(morceaux), t0, t1);
    const n = versets.get(k)?.w.length ?? 1;
    analysesDirect.set(k, await analyserSegment(wav(pcm), s, a, 1, n, "hafs", selNiveau.value as Niveau));
    rendreFautes();
  } catch {
    analysesDirect.delete(k);
  }
}

async function demarrer() {
  const prepare = prepareMicrophone(); // dans le clic : nécessaire sur iOS Safari
  try {
    await preparerTilawa();
  } catch (err) {
    prepare.release();
    etat.textContent = `Impossible de charger le modèle : ${(err as Error).message}`;
    return;
  }
  afficherPassage();
  mushaf.classList.toggle("masque", btnMasquer.getAttribute("aria-pressed") === "true");
  rapport.hidden = true;
  morceaux = []; premierInstant = new Map(); ordreRecite = []; fautes = new Map(); actuel = null; versetActuel = null;
  analysesDirect = new Map(); dernierVerset = null;
  rendreFautes();
  document.body.classList.add("immersif");
  session = tilawa!.startMemorization(passage(), {
    confirm: { after: "next-word" },
    pronunciation: chTajwid.checked,
  });
  session.subscribe(surEvenement);
  session.onAudio((pcm, debutMs) => morceaux.push({ pcm: pcm.slice(), debutMs }));
  micro = await tilawa!.listen(session, { prepared: prepare });
  btn.classList.add("actif");
  btn.setAttribute("aria-label", "Arrêter la récitation");
  etat.textContent = "J'écoute…";
}

async function arreter() {
  btn.disabled = true;
  etat.textContent = "Fin de la récitation…";
  await micro?.stop();
  micro = null;
  btn.classList.remove("actif");
  document.body.classList.remove("immersif");
  btn.setAttribute("aria-label", "Commencer la récitation");
  const n = session?.mistakes().length ?? 0;
  etat.textContent = `${n} faute${n > 1 ? "s" : ""} en direct.`;
  if (chApres.checked) await analyseDetaillee();
  btn.disabled = false;
}

btn.addEventListener("click", () => (micro ? arreter() : demarrer()));

// ---------- Analyse après coup ----------
const MARGE_AVANT_MS = 800;   // l'événement de position arrive après le début réel du mot
const MAX_SEGMENT_MS = 25000; // le modèle HisnLabs accepte 30 s au plus

async function analyseDetaillee() {
  const p = passage();
  const signal = recoller(morceaux);
  const finSession = (signal.length / 16000) * 1000;
  const cartes = $("cartes");
  cartes.replaceChildren();
  rapport.hidden = false;
  etat.textContent = "Analyse détaillée en cours…";
  let nbRemarques = 0;

  // instants des versets récités
  const debutVerset = (a: number) => {
    const ts = [...premierInstant.entries()].filter(([k]) => k.startsWith(`${p.surah}:${a}:`)).map(([, t]) => t);
    return ts.length ? Math.min(...ts) : null;
  };

  for (let a = p.fromAyah; a <= p.toAyah; a++) {
    const t0 = debutVerset(a);
    if (t0 === null) continue;
    let t1 = finSession;
    for (let b = a + 1; b <= p.toAyah; b++) { const t = debutVerset(b); if (t !== null) { t1 = t - MARGE_AVANT_MS / 2; break; } }
    const ay = versets.get(`${p.surah}:${a}`)!;
    // découpe en morceaux de moins de 25 s, aux frontières de mots
    const decoupes: [number, number, number, number][] = []; // [debutMs, finMs, motDebut, motFin]
    let dMs = Math.max(0, t0 - MARGE_AVANT_MS), dMot = 1;
    for (let w = 2; w <= ay.w.length; w++) {
      const t = premierInstant.get(cle(p.surah, a, w));
      if (t !== undefined && t - dMs > MAX_SEGMENT_MS) {
        decoupes.push([dMs, t - MARGE_AVANT_MS / 2, dMot, w - 1]);
        dMs = t - MARGE_AVANT_MS; dMot = w;
      }
    }
    decoupes.push([dMs, t1, dMot, ay.w.length]);

    const carte = document.createElement("article");
    carte.className = "carte";
    carte.innerHTML = `<h3>${p.surah}:${a}</h3>`;
    const morceauxVerset: Float32Array[] = [];
    const resultats: MotAnalyse[] = [];
    for (const [d, f, m0, m1] of decoupes) {
      const pcm = extraire(signal, d, f);
      morceauxVerset.push(pcm);
      try {
        resultats.push(...(await analyserSegment(wav(pcm), p.surah, a, m0, m1, "hafs", selNiveau.value as Niveau)));
      } catch (err) {
        carte.insertAdjacentHTML("beforeend", `<p class="note-faute">Service d'analyse indisponible : ${(err as Error).message}</p>`);
      }
    }
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.src = URL.createObjectURL(wav(concat(morceauxVerset)));
    const texte = document.createElement("p");
    texte.className = "ar";
    texte.textContent = ay.w.join(" ");
    const ul = document.createElement("ul");
    for (const m of resultats) {
      for (const r of m.remarques) {
        ul.insertAdjacentHTML("beforeend", `<li class="note-tajwid"><span class="ar">${m.texte}</span> : ${r}</li>`);
        nbRemarques++;
      }
      for (const r of m.conseils ?? []) {
        ul.insertAdjacentHTML("beforeend", `<li class="conseil"><span class="ar">${m.texte}</span> : ${r}</li>`);
      }
      if (m.madd.length) ul.insertAdjacentHTML("beforeend",
        `<li class="madd"><span class="ar">${m.texte}</span> : ${m.madd.map((x) => `${x.nom} ${x.entendu}`).join(", ")}</li>`);
    }
    for (const f of fautes.values()) {
      if (f.location.surah === p.surah && f.location.ayah === a) {
        ul.insertAdjacentHTML("afterbegin",
          `<li class="note-faute">${LIBELLES[f.errorClass] ?? f.errorClass} : <span class="ar">${ay.w[f.location.word - 1] ?? ""}</span></li>`);
      }
    }
    carte.append(texte, audio, ul);
    cartes.append(carte);
  }

  // waqf et ibtida
  try {
    const indexGlobal = (s: number, a: number, w: number) => {
      let n = 0;
      for (let b = p.fromAyah; b < a; b++) n += versets.get(`${s}:${b}`)!.w.length;
      return n + w - 1;
    };
    const recite = ordreRecite.map((x) => [indexGlobal(x.s, x.a, x.w), x.t / 1000] as [number, number]);
    const rw: RemarqueWaqf[] = await analyserWaqf(p.surah, p.fromAyah, p.toAyah, recite);
    if (rw.length) {
      const carte = document.createElement("article");
      carte.className = "carte";
      carte.innerHTML = `<h3>Arrêts et reprises</h3><ul>${rw.map((r) => `<li class="note-tajwid">${r.message}${r.certitude === "doute" ? " (à vérifier)" : ""}</li>`).join("")}</ul>`;
      cartes.append(carte);
      nbRemarques += rw.length;
    }
  } catch { /* service absent : déjà signalé sur les cartes */ }

  $("resume").textContent = `${fautes.size} faute(s) en direct, ${nbRemarques} remarque(s) de tajwid après analyse.`;
  etat.textContent = "Analyse terminée.";
}

function concat(parts: Float32Array[]) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// ---------- Démarrage ----------
async function surveillerService() {
  const ok = await sante();
  serviceOk = ok;
  const el = $("service");
  el.textContent = ok ? "analyse détaillée : prête" : "analyse détaillée : service arrêté";
  el.classList.toggle("ok", ok);
}
surveillerService();
setInterval(surveillerService, 15000);
chargerTexte();
