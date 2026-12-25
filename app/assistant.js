// Vue « Demander » : la réponse à gauche, le document cité à droite.
import { $, message } from "./base.js";
import { nombreRetards, prochainAudit } from "./audits.js";
import { etat } from "./donnees.js";
import { DATE_EXEMPLES, EXEMPLES } from "./exemples.js";
import { aReviser } from "./regles.js";
import { ficheDocument, puce } from "./registre.js";
import { aujourdhui, dateLongue, html } from "./texte.js";

const TITRES = { complete: "Réponse", partielle: "Le registre en parle, sans donner le détail", absente: "Le registre ne répond pas à cette question",
  nonverifiee: "À vérifier : aucun passage du registre ne confirme cette réponse" };
const CLE = "questions-recentes", CODE = /([A-Z]{2,5}(?:-[A-Z0-9]+)*-\d{3})/;

let recentes = [], courante = null, choisi = null, racine;
try { recentes = JSON.parse(sessionStorage.getItem(CLE)) ?? []; } catch { /* stockage indisponible */ }
const fiche = (code) => etat.documents.find((d) => d.codification === code);
const connu = (code) => !!fiche(code);

// Réponse rédigée à l'avance pour une question d'exemple. Elle est écartée si un document cité a changé depuis.
function enregistree(question) {
  const { question: _, ...r } = EXEMPLES.find((e) => e.question === question) ?? {};
  const valable = r.reponse && r.sources.every(connu) && r.citations.every((c) => fiche(c.code)?.resume?.includes(c.extrait));
  return valable ? { ...r, enregistree: true } : null;
}

function accueil() {
  const p = prochainAudit(), n = etat.documents.filter((d) => aReviser(d, aujourdhui())).length;
  return html`<div class="reponse"><h1>Que cherches-tu ?</h1>
    <p>L'assistant lit les ${etat.documents.length} documents du registre, et retrouve ceux qui parlent de ta question. Ces quatre exemples montrent une réponse complète, avec ses sources.</p>
    <ul class="exemples">${EXEMPLES.map(({ question: q }) => html`<li><button data-exemple="${q}">${q}</button></li>`)}</ul></div>
    <aside class="fiche"><div class="surveiller"><h2>À surveiller aujourd'hui</h2>
      <a href="#actions" data-montrer="retard"><b>${nombreRetards()}</b> actions en retard</a>
      <a href="#registre" data-montrer="reviser"><b>${n}</b> documents à réviser</a>
      ${p ? html`<a href="#audits/${p.id}"><b>${dateLongue(p.datePlanifiee).replace(/ \d{4}$/, "")}</b> prochain audit : ${p.details}</a>` : ""}</div></aside>`;
}

function sansReponse(methode, n) {
  if (methode === "mots") return `La recherche par le sens est saturée pour l'instant, et la recherche par les mots ${n ? "n'a trouvé que ces documents, peut-être hors sujet" : "n'a rien trouvé"}. Repose ta question dans une minute.`;
  return n ? "Voici les documents les plus proches de ta question. La démonstration en ligne ne rédige pas de réponse." : "Aucun document du registre ne ressemble à ta question. Essaie avec d'autres mots.";
}

function resultat({ question, etape, erreur, r }) {
  if (etape) return html`<div class="reponse"><h1>${question}</h1><p class="attente" role="status">Recherche dans le registre…</p></div><aside class="fiche"></aside>`;
  if (erreur) return html`<div class="reponse"><h1>${question}</h1><p class="alerte" role="alert">${erreur}</p><button class="second" data-exemple="${question}">Réessayer</button></div><aside class="fiche"></aside>`;
  const doc = fiche(choisi), sources = r.sources.filter(connu);
  const cites = (r.citations ?? []).map((c) => c.code);
  const paragraphe = (p) => html`<p>${p.replace(/ (?=[:;?!»])/g, "\u00a0").split(CODE).map((m, i) => (i % 2 && connu(m) ? puce(m, m === choisi) : m))}</p>`;
  return html`<div class="reponse"><h1>${question}</h1>
    ${r.reponse ? html`<p class="couverture ${r.couverture}">${TITRES[r.couverture]}</p>${r.reponse.split(/\n\s*\n/).map(paragraphe)}`
      : html`<p>${sansReponse(r.methode, sources.length)}</p>`}
    ${sources.length ? html`<section class="bloc"><h3>${r.reponse ? "Documents consultés" : "Documents trouvés"}</h3><ul class="sources">${sources.map((c) => html`<li>${puce(c, c === choisi)}<span>${fiche(c).nom}</span>${r.reponse ? html`<span class="doux">${cites.includes(c) ? "Cité" : "Non retenu"}</span>` : ""}</li>`)}</ul>
    <p class="doux petit">${r.enregistree ? `Exemple rédigé par Claude le ${dateLongue(DATE_EXEMPLES)}, puis enregistré.` : r.reponse ? "Rédigé à l'instant par Claude, avec l'abonnement de ce poste." : ""}
      ${r.reponse && r.methode === "mots" ? "La recherche par le sens n'a pas répondu : ces documents ont été trouvés par leurs mots." : ""}</p></section>` : ""}
    ${r.reponse || !sources.length ? "" : html`<button class="second" data-copier>Copier la question et les documents pour Claude</button>`}</div>
    <aside class="fiche">${doc ? ficheDocument(doc, { reduite: true, extrait: r.citations?.find((c) => c.code === choisi)?.extrait }) : ""}</aside>`;
}

export function dessinerAssistant() {
  racine.innerHTML = courante ? resultat(courante) : accueil();
  $("recentes").innerHTML = recentes.length ? html`<h2>Questions récentes</h2>${recentes.map((x, i) => html`<button data-recente="${i}" aria-current="${x === courante}">${x.question}</button>`)}` : "";
}

function montrer(x) {
  courante = x;
  choisi = x.r ? x.r.citations?.[0]?.code ?? x.r.sources[0] : null;
  $("q").value = x.question;
  dessinerAssistant();
}

async function interroger(question) {
  const rep = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question }) });
  if (rep.status === 429) throw new Error("Trop de questions en peu de temps. Réessaie dans une minute.");
  const r = await rep.json().catch(() => ({}));
  if (!r.sources) throw new Error(r.erreur ?? "L'assistant ne répond pas. Réessaie dans une minute.");
  return r;
}

// Permet à chacun de poser la question à son propre Claude, sans que ce site n'appelle d'IA payante.
async function copier({ question, r }) {
  const textes = r.sources.map(fiche).filter(Boolean).map((d) => `${d.codification} (${d.nom}) :\n${d.resume}`);
  await navigator.clipboard.writeText(`Réponds à la question uniquement à partir de ces documents, en citant leur code. S'ils n'en parlent pas, dis-le.\n\n${textes.join("\n\n")}\n\nQuestion : ${question}`);
  message("Copié. Colle le texte dans Claude pour obtenir une réponse.");
}

export async function demander(question) {
  question = question.trim();
  if (!question || courante?.etape) return;
  if (location.hash !== "#demander") location.hash = "demander";
  const x = { question, etape: true };
  montrer(x);
  try {
    x.r = enregistree(question) ?? await interroger(question);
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
    else if (b && "copier" in b.dataset) copier(courante).catch(() => message("Copie refusée par le navigateur."));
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
