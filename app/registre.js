// Registre documentaire : liste, fiche en forme de chemise cartonnée, indices, import et export.
import { $, message } from "./base.js";
import { ecrireCSV, lireCSV, telecharger } from "./csv.js";
import { ajouter, etat, indexer, modifier, supprimer } from "./donnees.js";
import { lienFictif } from "./demo.js";
import { fil } from "./fil.js";
import { confirmerSuppression, ouvrirFormulaire } from "./formulaire.js";
import { aReviser, STATUTS_DOCUMENT, TYPES_DOCUMENT, versionActuelle } from "./regles.js";
import { aujourdhui, dateCourte, html, lienSur } from "./texte.js";
import { creerVue, menu } from "./vue.js";

const COULEURS = { "Procédure": "#a9cdeb", "Politique": "#f3b6c0", "Plan": "#b5dccb", "Manuel": "#ffd84a" };
const AUTRE = "#e6c79c";
const couleur = (d) => COULEURS[d?.type] ?? AUTRE;
const INDICES = ["0", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const APPLICABLES = ["Publié", "Validé", "Modèle disponible"];
const parCode = (code) => etat.documents.find((d) => d.codification === code);

export const puce = (code, actif) => html`<button class="code" style="--c:${couleur(parCode(code))}" data-document="${code}" aria-pressed="${!!actif}">${code}</button>`;

// Surligne l'extrait cité par l'assistant, déjà vérifié par le serveur.
function surligner(texte, extrait) {
  const i = extrait ? texte.indexOf(extrait) : -1;
  return i < 0 ? texte : html`${texte.slice(0, i)}<mark>${extrait}</mark>${texte.slice(i + extrait.length)}`;
}

export function ficheDocument(d, { extrait, reduite } = {}) {
  const v = versionActuelle(d), alerte = aReviser(d, aujourdhui()), lien = lienSur(d.lien);
  const constats = etat.constats.filter((c) => c.documentId === d.id);
  return html`<div class="chemise" style="--c:${couleur(d)}"><span class="onglet">${d.codification}</span><article>
    <header><h2>${d.nom}</h2><span class="tampon ${APPLICABLES.includes(d.statut) ? "" : "attente"}">${d.statut}</span></header>
    ${alerte ? html`<p class="alerte">À réviser. ${alerte}.</p>` : ""}
    <dl>${[["Type", d.type], ["Indice", v.indice], ["Mis à jour", dateCourte(v.dateMaj)], ["Responsable", d.responsable], ["Diffusion", d.confidentialite], ["Rangé dans", d.localisation]]
      .map(([t, x]) => html`<div><dt>${t}</dt><dd>${x || "Non renseigné"}</dd></div>`)}</dl>
    <p class="resume">${d.resume ? surligner(d.resume, extrait) : html`<span class="doux">Pas de résumé : l'assistant ne connaît pas ce document.</span>`}</p>
    <div class="actions">${lienFictif(d.lien) ? html`<button class="second" data-action="lire-document" data-id="${d.id}">Ouvrir le document</button>`
      : lien ? html`<a class="second" href="${lien}" target="_blank" rel="noopener">Ouvrir le document</a>` : ""}
      ${reduite ? html`<a class="lien" href="#registre/${d.codification}">Voir dans le registre</a>` : html`<button class="second auth-only" data-action="modifier-document" data-id="${d.id}">Modifier</button>
      <button class="lien danger auth-only" data-action="supprimer-document" data-id="${d.id}">Supprimer</button>`}</div>
    ${reduite ? "" : html`
    ${constats.length ? html`<section class="bloc"><h3>Constats liés</h3><ul>${constats.map((c) => html`<li><a href="#actions/${c.numero}">${c.numero}</a> ${c.constat}</li>`)}</ul></section>` : ""}
    <section class="bloc"><h3>Historique</h3><ul>${[...(d.versions ?? [])].reverse().map((x) => html`<li><b>Indice ${x.indice}</b> <span class="doux">${dateCourte(x.dateMaj)}</span><p>${x.description}</p></li>`)}</ul></section>
    ${fil("document", d.id)}`}
  </article></div>`;
}

// Page de lecture d'un document de démonstration, qui n'a pas de fichier à ouvrir.
function lireDocument(d) {
  const v = versionActuelle(d), boite = $("dialogue");
  boite.innerHTML = html`<article class="lecture" aria-labelledby="lecture-titre">
    <p class="doux">${d.codification}, indice ${v.indice}</p><h2 id="lecture-titre">${d.nom}</h2>
    <dl>${[["Type", d.type], ["Responsable", d.responsable], ["Diffusion", d.confidentialite], ["Statut", d.statut], ["Publié le", dateCourte(d.datePublication)], ["Mis à jour", dateCourte(v.dateMaj)]]
      .map(([t, x]) => html`<div><dt>${t}</dt><dd>${x || "Non renseigné"}</dd></div>`)}</dl>
    <h3>Objet</h3><p class="resume">${d.resume || "Non renseigné."}</p>
    <h3>Révisions</h3><ul>${[...(d.versions ?? [])].reverse().map((x) => html`<li><b>Indice ${x.indice}</b>, ${dateCourte(x.dateMaj)} : ${x.description}</li>`)}</ul>
    <p class="note">Document fictif, créé pour la démonstration : il se limite à cette page. L'assistant répond à partir du texte « Objet ».</p>
    <form method="dialog" class="actions"><button class="go">Fermer</button></form></article>`;
  boite.showModal();
  boite.scrollTop = 0;
}

const champs = (modif) => [
  { n: "codification", l: "Codification", requis: true }, { n: "nom", l: "Nom du document", requis: true },
  { n: "type", l: "Type", t: "select", o: TYPES_DOCUMENT, requis: true }, { n: "statut", l: "Statut", t: "select", o: STATUTS_DOCUMENT, requis: true },
  { n: "confidentialite", l: "Diffusion", t: "select", o: ["Public", "Interne", "Restreint", "Non classé"], requis: true },
  { n: "localisation", l: "Rangé dans", t: "select", o: ["Référentiel Qualité", "Référentiel Métier"], requis: true },
  { n: "responsable", l: "Responsable", requis: true }, { n: "datePublication", l: "Date de publication", t: "date" },
  { n: "lien", l: "Lien vers le document", t: "url", large: true },
  { n: "resume", l: "Résumé", t: "textarea", max: 2000, aide: "C'est ce texte que l'assistant lit pour répondre." },
  { n: "indice", l: modif ? "Nouvel indice" : "Indice", t: "select", o: INDICES, requis: true },
  ...(modif ? [{ n: "dateMaj", l: "Date de mise à jour", t: "date", requis: true }, { n: "description", l: "Ce qui a changé", t: "textarea", requis: true }] : []),
];

// Le document est enregistré même si l'indexation échoue : on dit alors quoi faire.
async function signaler(d, texte) {
  try {
    await indexer([d]);
    message(texte);
  } catch (e) {
    console.error(e);
    message(`${texte} L'assistant ne le connaît pas encore : relance « Mettre à jour l'assistant ».`);
  }
}

function formulaireDocument(d) {
  const v = d && versionActuelle(d);
  ouvrirFormulaire({
    titre: d ? `Modifier ${d.codification}` : "Ajouter un document", bouton: d ? "Enregistrer le nouvel indice" : "Ajouter le document",
    aide: d ? "Chaque modification crée un indice dans l'historique." : "", champs: champs(d),
    valeurs: d ? { ...d, indice: INDICES[Math.min(INDICES.indexOf(v.indice) + 1, INDICES.length - 1)], dateMaj: aujourdhui() }
      : { statut: "À rédiger", confidentialite: "Interne", datePublication: aujourdhui() },
    async action({ indice, dateMaj, description, ...valeurs }) {
      if (etat.documents.some((x) => x.codification === valeurs.codification && x.id !== d?.id)) throw new Error("Cette codification existe déjà dans le registre.");
      const version = { indice, dateMaj: dateMaj || aujourdhui(), description: description || "Création du document" };
      const ligne = d
        ? await modifier("documents", d.id, { ...valeurs, versions: [...d.versions, version] })
        : (await ajouter("documents", { id: crypto.randomUUID(), ...valeurs, versions: [version] }))[0];
      vue.ouvrir(ligne.codification);
      if (d && valeurs.resume === (d.resume ?? "")) message("Document modifié."); else signaler(ligne, d ? "Document modifié." : "Document ajouté.");
    },
  });
}

async function importer(fichier) {
  const lignes = lireCSV(await fichier.text()), connus = new Set(etat.documents.map((d) => d.codification));
  if (!lignes.length || !("codification" in lignes[0]) || !("nom du document" in lignes[0])) throw new Error("Fichier non reconnu : il faut au moins les colonnes « Codification » et « Nom du document ».");
  const nouveaux = lignes.filter((l) => l.codification && l["nom du document"] && !connus.has(l.codification) && connus.add(l.codification)).map((l) => ({
    id: crypto.randomUUID(), codification: l.codification, nom: l["nom du document"], type: l.type || "Formulaire",
    confidentialite: l.confidentialite || "Non classé", statut: l.statut || "À rédiger", localisation: l.localisation || "Référentiel Métier",
    datePublication: l["date de publication"] || aujourdhui(), responsable: l.responsable || "", lien: l.lien || "", resume: l.resume || null,
    versions: [{ indice: l["indice maj"] || "0", dateMaj: l["date derniere maj"] || aujourdhui(), description: "Importé depuis un fichier CSV" }],
  }));
  if (!nouveaux.length) throw new Error("Aucun nouveau document dans ce fichier.");
  await ajouter("documents", nouveaux);
  message(`${nouveaux.length} documents ajoutés, ${lignes.length - nouveaux.length} lignes ignorées (incomplètes ou déjà au registre).`);
  await indexer(nouveaux);
}

function exporter(documents) {
  telecharger(`registre_${aujourdhui()}.csv`, ecrireCSV(
    ["Codification", "Nom du document", "Type", "Confidentialite", "Statut", "Localisation", "Date de publication", "Responsable", "Lien", "Indice MAJ", "Date derniere MAJ", "Description derniere MAJ", "Resume"],
    documents.map((d) => { const v = versionActuelle(d); return [d.codification, d.nom, d.type, d.confidentialite, d.statut, d.localisation, d.datePublication, d.responsable, d.lien, v.indice, v.dateMaj, v.description, d.resume]; })));
}

export const actions = {
  "lire-document": (id) => lireDocument(etat.documents.find((d) => d.id === id)),
  "ajouter-document": () => formulaireDocument(),
  "modifier-document": (id) => formulaireDocument(etat.documents.find((d) => d.id === id)),
  "supprimer-document"(id) {
    const d = etat.documents.find((x) => x.id === id);
    const messages = etat.commentaires.filter((m) => m.cibleId === id).length, constats = etat.constats.filter((c) => c.documentId === id).length;
    confirmerSuppression({
      code: d.codification, nom: `la fiche ${d.codification}`,
      pertes: [`« ${d.nom} » et son historique vont disparaître du registre.`, messages && `Messages supprimés avec elle : ${messages}.`, constats && `Constats qui perdront leur lien : ${constats}.`],
      conseil: "Pour garder une trace, choisis plutôt Modifier, puis le statut « Archivé ».",
      async action() { await supprimer("documents", id); message(`${d.codification} supprimé.`); },
    });
  },
  "exporter-registre-vue": () => exporter(vue.affichees()),
  "exporter-registre": () => exporter(etat.documents),
  "exporter-historique": () => telecharger(`historique_${aujourdhui()}.csv`, ecrireCSV(["Codification", "Nom du document", "Indice", "Date MAJ", "Description"],
    etat.documents.flatMap((d) => (d.versions ?? []).map((v) => [d.codification, d.nom, v.indice, v.dateMaj, v.description])))),
  "importer-registre": () => $("fichier").click(),
  async "indexer-registre"() {
    message("Mise à jour de l'assistant en cours…");
    message(`L'assistant connaît maintenant ${await indexer(etat.documents)} documents.`);
  },
};

let vue;
export function initRegistre(racine, tenter) {
  const reviser = (d) => !!aReviser(d, aujourdhui());
  vue = creerVue(racine, {
    nom: "registre", titre: "Registre", titreSegments: "Type de document",
    donnees: () => etat.documents, id: (d) => d.codification, fiche: ficheDocument,
    resume: () => `${etat.documents.length} documents, dont ${etat.documents.filter(reviser).length} à réviser`,
    texte: (d) => [d.codification, d.nom, d.responsable, d.resume].join(" "),
    segments: [{ id: "tous", libelle: "Tous" }, ...Object.entries(COULEURS).map(([t, c]) => ({ id: t, libelle: `${t}s`, couleur: c, test: (d) => d.type === t })),
      { id: "autres", libelle: "Autres", couleur: AUTRE, test: (d) => !COULEURS[d.type] }],
    filtres: [{ libelle: "Statut", lire: (d) => d.statut }, { libelle: "Responsable", lire: (d) => d.responsable }],
    bascule: { libelle: "À réviser", test: reviser }, tri: { colonne: 0, sens: 1 },
    colonnes: [
      { titre: "Code", cle: (d) => d.codification, cellule: (d) => html`<span class="code" style="--c:${couleur(d)}">${d.codification}</span>` },
      { titre: "Document", cle: (d) => d.nom, cellule: (d) => html`<b>${d.nom}</b>` },
      { titre: "Statut", cle: (d) => d.statut, cellule: (d) => html`<span class="${reviser(d) ? "rouge" : ""}">${d.statut}</span>` },
      { titre: "Responsable", cle: (d) => d.responsable, cellule: (d) => d.responsable, classe: "moyen" },
      { titre: "Mis à jour", cle: (d) => versionActuelle(d).dateMaj ?? "", cellule: (d) => dateCourte(versionActuelle(d).dateMaj), classe: "large nombre" },
    ],
    outils: html`${menu("Exporter", [["exporter-registre-vue", "La liste affichée"], ["exporter-registre", "Tout le registre"], ["exporter-historique", "L'historique des indices"]])}
      ${menu("Outils", [["importer-registre", "Importer un fichier CSV"], ["indexer-registre", "Mettre à jour l'assistant"]], "auth-only")}
      <button class="go auth-only" data-action="ajouter-document">Ajouter un document</button><input type="file" id="fichier" accept=".csv,text/csv" hidden>`,
  });
  $("fichier").addEventListener("change", (e) => {
    const [f] = e.target.files;
    e.target.value = "";
    if (f) tenter(() => importer(f));
  });
  return vue;
}
