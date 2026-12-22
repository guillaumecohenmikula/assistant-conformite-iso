// Vue « Demander » : la réponse à gauche, le document cité à droite.
import { $ } from "./base.js";
import { nombreRetards, prochainAudit } from "./audits.js";
import { etat } from "./donnees.js";
import { aReviser } from "./regles.js";
import { ficheDocument, puce } from "./registre.js";
import { aujourdhui, dateLongue, html } from "./texte.js";

const EXEMPLES = ["J'ai reçu un mail louche et j'ai cliqué dessus, que faire ?", "Mon patron peut-il m'appeler à 22h ?",
  "Le bâtiment a brûlé, où est-ce qu'on travaille demain ?", "Combien de jours de congés payés ai-je ?"];
const TITRES = { complete: "Réponse", partielle: "Le registre en parle, sans donner le détail", absente: "Le registre ne répond pas à cette question" };
const PRIX = { entree: 1 / 1e6, sortie: 5 / 1e6 }; // Haiku 4.5, en dollars par token
const CLE = "questions-recentes", CODE = /([A-Z]{2,5}(?:-[A-Z0-9]+)*-\d{3})/;

let recentes = [], courante = null, choisi = null, racine;
try { recentes = JSON.parse(sessionStorage.getItem(CLE)) ?? []; } catch { /* stockage indisponible */ }
const connu = (code) => etat.documents.some((d) => d.codification === code);

function accueil() {
  const p = prochainAudit(), n = etat.documents.filter((d) => aReviser(d, aujourdhui())).length;
  return html`<div class="reponse"><h1>Que cherches-tu ?</h1>
    <p>L'assistant lit les ${etat.documents.length} documents du registre, répond en citant ses sources, et te dit quand il ne trouve pas.</p>
    <ul class="exemples">${EXEMPLES.map((q) => html`<li><button data-exemple="${q}">${q}</button></li>`)}</ul></div>
    <aside class="fiche"><div class="surveiller"><h2>À surveiller aujourd'hui</h2>
      <a href="#actions" data-montrer="retard"><b>${nombreRetards()}</b> actions en retard</a>
      <a href="#registre" data-montrer="reviser"><b>${n}</b> documents à réviser</a>
      ${p ? html`<a href="#audits/${p.id}"><b>${dateLongue(p.datePlanifiee).replace(/ \d{4}$/, "")}</b> prochain audit : ${p.details}</a>` : ""}</div></aside>`;
}

function resultat({ question, etape, erreur, r }) {
  if (etape) return html`<div class="reponse"><h1>${question}</h1><p class="attente" role="status">Recherche dans le registre…</p></div><aside class="fiche"></aside>`;
  if (erreur) return html`<div class="reponse"><h1>${question}</h1><p class="alerte" role="alert">${erreur}</p><button class="second" data-exemple="${question}">Réessayer</button></div><aside class="fiche"></aside>`;
  const doc = etat.documents.find((d) => d.codification === choisi);
  const cites = r.citations.map((c) => c.code), u = r.usage;
  const cout = u.input_tokens * PRIX.entree + u.output_tokens * PRIX.sortie;
  const paragraphe = (p) => html`<p>${p.split(CODE).map((m, i) => (i % 2 && connu(m) ? puce(m, m === choisi) : m))}</p>`;
  return html`<div class="reponse"><h1>${question}</h1><p class="couverture ${r.couverture}">${TITRES[r.couverture]}</p>
    ${r.reponse.split(/\n\s*\n/).map(paragraphe)}
    <section class="bloc"><h3>Documents consultés</h3><ul class="sources">${r.sources.filter(connu).map((c) => html`<li>${puce(c, c === choisi)}<span>${etat.documents.find((d) => d.codification === c).nom}</span><span class="doux">${cites.includes(c) ? "Cité" : "Non retenu"}</span></li>`)}</ul>
    <p class="doux petit">Coût : ${cout.toLocaleString("fr-FR", { maximumFractionDigits: 4 })} $, pour ${u.input_tokens} tokens lus et ${u.output_tokens} écrits.</p></section></div>
    <aside class="fiche">${doc ? ficheDocument(doc, { reduite: true, extrait: r.citations.find((c) => c.code === choisi)?.extrait }) : ""}</aside>`;
}

export function dessinerAssistant() {
  racine.innerHTML = courante ? resultat(courante) : accueil();
  $("recentes").innerHTML = recentes.length ? html`<h2>Questions récentes</h2>${recentes.map((x, i) => html`<button data-recente="${i}" aria-current="${x === courante}">${x.question}</button>`)}` : "";
}

function montrer(x) {
  courante = x;
  choisi = x.r ? x.r.citations[0]?.code ?? x.r.sources[0] : null;
  $("q").value = x.question;
  dessinerAssistant();
}

export async function demander(question) {
  question = question.trim();
  if (!question || courante?.etape) return;
  if (location.hash !== "#demander") location.hash = "demander";
  const x = { question, etape: true };
  montrer(x);
  try {
    const rep = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question }) });
    if (rep.status === 429) throw new Error("Trop de questions en peu de temps. Réessaie dans une minute.");
    const r = await rep.json().catch(() => ({}));
    if (!r.reponse) throw new Error(r.erreur ?? "L'assistant ne répond pas. Réessaie dans une minute.");
    x.r = r;
    recentes = [x, ...recentes.filter((y) => y.question !== question)].slice(0, 6);
  } catch (e) {
    x.erreur = e instanceof TypeError ? "Pas de connexion. Vérifie ton réseau, puis réessaie." : e.message;
  }
  delete x.etape;
  try { sessionStorage.setItem(CLE, JSON.stringify(recentes)); } catch { /* tant pis pour l'historique */ }
  if (courante === x) montrer(x); else dessinerAssistant();
}

export function initAssistant(el) {
  racine = el;
  racine.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b?.dataset.exemple) demander(b.dataset.exemple);
    else if (b?.dataset.document) { choisi = b.dataset.document; dessinerAssistant(); }
  });
  $("recentes").addEventListener("click", (e) => {
    const i = e.target.closest("button")?.dataset.recente;
    if (i === undefined) return;
    montrer(recentes[i]);
    location.hash = "demander";
  });
}
export function nouvelleQuestion() { courante = null; $("q").value = ""; dessinerAssistant(); }
