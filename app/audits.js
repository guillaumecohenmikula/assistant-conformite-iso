// Audits, constats et plans d'action.
import { message } from "./base.js";
import { ecrireCSV, telecharger } from "./csv.js";
import { lienFictif } from "./demo.js";
import { ajouter, etat, modifier, supprimer } from "./donnees.js";
import { fil } from "./fil.js";
import { confirmerSuppression, ouvrirFormulaire } from "./formulaire.js";
import { enRetard, etatAudit, tauxCloture, TYPES_CONSTAT } from "./regles.js";
import { aujourdhui, dateCourte, dateLongue, html, joursEntre, lienSur } from "./texte.js";
import { creerVue, menu } from "./vue.js";

const NORMES = ["ISO 20000-1", "ISO 27001"];
const COULEURS = { NC: "#f3b6c0", PS: "#ffd84a", PP: "#a9cdeb", PF: "#b5dccb", CONF: "#b5dccb", info: "#e6c79c" };
const retard = (c) => enRetard(c, aujourdhui());
const parId = (table, id) => etat[table].find((x) => x.id === id);
const nomAudit = (a) => (a ? `${a.details || a.normes.join(", ")}, ${dateCourte(a.datePlanifiee)}` : "Audit supprimé");
const cases = (liste) => html`<dl>${liste.map(([t, x]) => html`<div><dt>${t}</dt><dd>${x || "Non renseigné"}</dd></div>`)}</dl>`;
const barre = (c) => html`<span class="barre" title="${+c.avancement || 0} % fait"><i style="width:${Math.min(100, +c.avancement || 0)}%"></i></span>`;
const texte = (titre, contenu) => (contenu ? html`<section class="bloc"><h3>${titre}</h3><p>${contenu}</p></section>` : "");

function echeance(c) {
  if (!c.echeance) return html`<span class="doux">Sans échéance</span>`;
  if (!retard(c)) return dateCourte(c.echeance);
  const j = joursEntre(c.echeance, aujourdhui());
  return html`<b class="rouge">${j} jour${j > 1 ? "s" : ""} de retard</b>`;
}

function ficheConstat(c) {
  const a = parId("audits", c.auditId), d = parId("documents", c.documentId), preuve = lienSur(c.preuve);
  return html`<div class="chemise" style="--c:${COULEURS[c.type]}"><span class="onglet">${c.numero}</span><article>
    <header><h2>${c.action || c.constat}</h2><span class="tampon ${retard(c) ? "attente" : ""}">${retard(c) ? "En retard" : c.statut}</span></header>
    ${cases([["Type", TYPES_CONSTAT[c.type]], ["Pilote", c.pilote], ["Échéance", dateCourte(c.echeance)], ["Avancement", `${+c.avancement || 0} %`], ["Norme", c.norme], ["Processus", c.processus]])}
    <div class="actions"><button class="second auth-only" data-action="modifier-constat" data-id="${c.id}">Modifier</button>
      ${lienFictif(c.preuve) ? html`<span class="doux">Preuve déposée (fictive, sans fichier à ouvrir)</span>` : preuve ? html`<a class="second" href="${preuve}" target="_blank" rel="noopener">Ouvrir la preuve</a>` : ""}
      <button class="lien danger auth-only" data-action="supprimer-constat" data-id="${c.id}">Supprimer</button></div>
    ${c.action ? texte("Ce qui a été constaté", c.constat) : ""}${texte("Risque", c.risque)}${texte("Causes", c.causes)}${texte("Commentaire", c.commentaire)}
    <section class="bloc"><h3>Origine</h3><ul><li>${a ? html`<a href="#audits/${a.id}">${nomAudit(a)}</a>` : nomAudit()}</li>
      ${d ? html`<li><a href="#registre/${d.codification}">${d.codification}</a> ${d.nom}</li>` : ""}</ul></section>
    ${fil("constat", c.id)}</article></div>`;
}

function ficheAudit(a) {
  const constats = etat.constats.filter((c) => c.auditId === a.id), e = etatAudit(a, aujourdhui());
  return html`<div class="chemise" style="--c:#e6c79c"><span class="onglet">${a.normes.join(" et ") || "Audit"}</span><article>
    <header><h2>${a.details || "Audit sans objet"}</h2><span class="tampon ${e === "Date passée" ? "attente" : ""}">${e}</span></header>
    ${cases([["Prévu le", dateLongue(a.datePlanifiee)], ["Réalisé le", a.dateRealisee ? dateLongue(a.dateRealisee) : "Pas encore"], ["Auditeur", a.auditeur], ["Durée", a.duree && `${String(a.duree).replace(".", ",")} jour${+a.duree >= 2 ? "s" : ""}`], ["Salle", a.salle], ["Commandé", a.commande]])}
    <div class="actions auth-only"><button class="second" data-action="modifier-audit" data-id="${a.id}">Modifier</button><button class="second" data-action="ajouter-constat" data-id="${a.id}">Ajouter un constat</button>
      <button class="lien danger" data-action="supprimer-audit" data-id="${a.id}">Supprimer</button></div>
    <section class="bloc"><h3>Constats</h3>${constats.length ? html`<ul>${constats.map((c) => html`<li><a href="#actions/${c.numero}">${c.numero}</a> <span class="${retard(c) ? "rouge" : "doux"}">${retard(c) ? "En retard" : c.statut}</span><p>${c.constat}</p></li>`)}</ul>` : html`<p class="doux">Aucun constat pour cet audit.</p>`}</section>
    ${fil("audit", a.id)}</article></div>`;
}

function formulaireAudit(a) {
  ouvrirFormulaire({
    titre: a ? "Modifier l'audit" : "Planifier un audit", bouton: a ? "Enregistrer" : "Planifier l'audit", valeurs: a ?? { normes: [] },
    champs: [
      { n: "details", l: "Objet de l'audit", requis: true, large: true }, { n: "normes", l: "Normes", t: "cases", o: NORMES, large: true },
      { n: "datePlanifiee", l: "Date prévue", t: "date", requis: true }, { n: "auditeur", l: "Auditeur ou organisme" },
      { n: "duree", l: "Durée en jours", t: "number" }, { n: "salle", l: "Salle" }, { n: "commande", l: "Commandé", t: "select", o: ["Non", "Oui"], requis: true },
      { n: "realise", l: "Réalisé", t: "select", o: ["Non", "Oui"], requis: true }, { n: "dateRealisee", l: "Date de réalisation", t: "date", requis: true, si: (v) => v.realise === "Oui" },
    ],
    async action(v) {
      if (v.realise !== "Oui") v.dateRealisee = "";
      const ligne = a ? await modifier("audits", a.id, v) : (await ajouter("audits", { id: crypto.randomUUID(), ...v }))[0];
      vueAudits.ouvrir(ligne.id);
      message(a ? "Audit modifié." : "Audit planifié.");
    },
  });
}

function formulaireConstat(c, auditId) {
  if (!etat.audits.length) return message("Planifie d'abord un audit : un constat y est toujours rattaché.");
  ouvrirFormulaire({
    titre: c ? `Modifier ${c.numero}` : "Ajouter un constat", bouton: c ? "Enregistrer" : "Ajouter le constat", valeurs: c ?? { auditId },
    champs: [
      { n: "numero", l: "Numéro", requis: true }, { n: "type", l: "Type", t: "select", o: Object.entries(TYPES_CONSTAT), requis: true },
      { n: "auditId", l: "Audit", t: "select", o: etat.audits.map((a) => [a.id, nomAudit(a)]), requis: true, large: true },
      { n: "documentId", l: "Document lié", t: "select", o: [["", "Aucun"], ...etat.documents.map((d) => [d.id, `${d.codification}, ${d.nom}`])], large: true },
      { n: "norme", l: "Norme", t: "select", o: NORMES, requis: true }, { n: "processus", l: "Processus ou service" },
      { n: "constat", l: "Ce qui a été constaté", t: "textarea", requis: true },
      { n: "risque", l: "Risque", t: "textarea", requis: true, si: (v) => ["NC", "PS"].includes(v.type) },
      { n: "causes", l: "Causes", t: "textarea", requis: true, si: (v) => v.type === "NC" },
      { n: "action", l: "Action à mener", t: "textarea" }, { n: "pilote", l: "Pilote" },
      { n: "statut", l: "Statut", t: "select", o: ["Ouvert", "En cours", "Soldé"], requis: true },
      { n: "echeance", l: "Échéance", t: "date" }, { n: "avancement", l: "Avancement en %", t: "number" },
      { n: "dateRealisation", l: "Date de réalisation", t: "date" }, { n: "preuve", l: "Lien vers la preuve", t: "url" }, { n: "commentaire", l: "Commentaire", t: "textarea" },
    ],
    async action(v) {
      if (etat.constats.some((x) => x.numero === v.numero && x.id !== c?.id)) throw new Error("Ce numéro de constat existe déjà.");
      const ligne = c ? await modifier("constats", c.id, v) : (await ajouter("constats", { id: crypto.randomUUID(), ...v }))[0];
      vueActions.ouvrir(ligne.numero);
      if (!c) location.hash = `actions/${encodeURIComponent(ligne.numero)}`;
      message(c ? "Constat modifié." : "Constat ajouté.");
    },
  });
}

const exporterConstats = (liste) => telecharger(`constats_${aujourdhui()}.csv`, ecrireCSV(
  ["Numero", "Type", "Audit", "Norme", "Processus", "Document lie", "Constat", "Risque", "Causes", "Action", "Pilote", "Statut", "En retard", "Echeance", "Date de realisation", "Avancement", "Commentaire", "Preuve"],
  liste.map((c) => [c.numero, TYPES_CONSTAT[c.type], nomAudit(parId("audits", c.auditId)), c.norme, c.processus, parId("documents", c.documentId)?.codification, c.constat, c.risque, c.causes, c.action, c.pilote, c.statut, retard(c) ? "Oui" : "Non", c.echeance, c.dateRealisation, c.avancement, c.commentaire, c.preuve])));
const exporterAudits = (liste) => telecharger(`audits_${aujourdhui()}.csv`, ecrireCSV(
  ["Normes", "Objet", "Date planifiee", "Date realisee", "Auditeur", "Duree (jours)", "Salle", "Commande", "Etat"],
  liste.map((a) => [a.normes.join(" + "), a.details, a.datePlanifiee, a.dateRealisee, a.auditeur, a.duree, a.salle, a.commande, etatAudit(a, aujourdhui())])));

export const actions = {
  "ajouter-audit": () => formulaireAudit(),
  "modifier-audit": (id) => formulaireAudit(parId("audits", id)),
  "supprimer-audit"(id) {
    const a = parId("audits", id), n = etat.constats.filter((c) => c.auditId === id).length;
    confirmerSuppression({
      code: a.datePlanifiee ? dateCourte(a.datePlanifiee) : "audit", nom: "cet audit",
      pertes: [`« ${a.details || "Audit sans objet"} » et ses messages vont disparaître.`, n && `Constats qui resteront sans audit : ${n}.`],
      async action() { await supprimer("audits", id); message("Audit supprimé."); },
    });
  },
  "ajouter-constat": (id) => formulaireConstat(null, id),
  "modifier-constat": (id) => formulaireConstat(parId("constats", id)),
  "supprimer-constat"(id) {
    const c = parId("constats", id);
    confirmerSuppression({
      code: c.numero, nom: `le constat ${c.numero}`, pertes: ["Le constat et ses messages vont disparaître."],
      async action() { await supprimer("constats", id); message("Constat supprimé."); },
    });
  },
  "exporter-constats-vue": () => exporterConstats(vueActions.affichees()),
  "exporter-constats": () => exporterConstats(etat.constats),
  "exporter-audits-vue": () => exporterAudits(vueAudits.affichees()),
  "exporter-audits": () => exporterAudits(etat.audits),
};

let vueActions, vueAudits;
export function initActions(racine) {
  return (vueActions = creerVue(racine, {
    nom: "actions", titre: "Actions et constats", titreSegments: "Avancement", donnees: () => etat.constats, id: (c) => c.numero, fiche: ficheConstat,
    resume: () => `${etat.constats.filter(retard).length} actions en retard, ${tauxCloture(etat.constats)} % d'actions clôturées`,
    texte: (c) => [c.numero, c.constat, c.action, c.pilote, c.processus].join(" "),
    segments: [{ id: "retard", libelle: "En retard", couleur: "#f3b6c0", test: retard }, { id: "afaire", libelle: "À faire", couleur: "#ffd84a", test: (c) => c.statut !== "Soldé" && !retard(c) },
      { id: "solde", libelle: "Soldés", couleur: "#b5dccb", test: (c) => c.statut === "Soldé" }, { id: "tous", libelle: "Tous" }],
    filtres: [{ libelle: "Type", lire: (c) => c.type, nom: (t) => TYPES_CONSTAT[t] ?? t }, { libelle: "Pilote", lire: (c) => c.pilote }, { libelle: "Norme", lire: (c) => c.norme }],
    tri: { colonne: 1, sens: 1 },
    colonnes: [
      { titre: "Action", cle: (c) => c.action || c.constat, cellule: (c) => html`<b>${c.action || c.constat}</b>` },
      { titre: "Échéance", cle: (c) => c.echeance ?? "", cellule: echeance, classe: "nombre" },
      { titre: "Pilote", cle: (c) => c.pilote ?? "", cellule: (c) => c.pilote, classe: "moyen" },
      { titre: "Fait", cle: (c) => +c.avancement || 0, cellule: barre },
      { titre: "Type", cle: (c) => c.type, cellule: (c) => TYPES_CONSTAT[c.type], classe: "large" },
    ],
    outils: html`${menu("Exporter", [["exporter-constats-vue", "La liste affichée"], ["exporter-constats", "Tous les constats"]])}<button class="go auth-only" data-action="ajouter-constat">Ajouter un constat</button>`,
  }));
}
export function initAudits(racine) {
  const etatDe = (a) => etatAudit(a, aujourdhui());
  return (vueAudits = creerVue(racine, {
    nom: "audits", titre: "Audits", titreSegments: "État", donnees: () => etat.audits, id: (a) => a.id, fiche: ficheAudit,
    resume: () => { const p = prochainAudit(); return p ? `Prochain audit le ${dateLongue(p.datePlanifiee)}` : "Aucun audit à venir"; },
    texte: (a) => [a.details, a.auditeur, a.salle, ...a.normes].join(" "),
    segments: [{ id: "tous", libelle: "Tous" }, { id: "avenir", libelle: "À venir", couleur: "#ffd84a", test: (a) => etatDe(a) === "Planifié" },
      { id: "passe", libelle: "Date passée", couleur: "#f3b6c0", test: (a) => etatDe(a) === "Date passée" }, { id: "realise", libelle: "Réalisés", couleur: "#b5dccb", test: (a) => etatDe(a) === "Réalisé" }],
    filtres: [{ libelle: "Norme", lire: (a) => a.normes }, { libelle: "Auditeur", lire: (a) => a.auditeur }], tri: { colonne: 1, sens: 1 },
    colonnes: [
      { titre: "Objet", cle: (a) => a.details, cellule: (a) => html`<b>${a.details}</b>` },
      { titre: "Date", cle: (a) => a.datePlanifiee ?? "", cellule: (a) => dateCourte(a.datePlanifiee), classe: "nombre" },
      { titre: "État", cle: etatDe, cellule: (a) => html`<span class="${etatDe(a) === "Date passée" ? "rouge" : ""}">${etatDe(a)}</span>` },
      { titre: "Auditeur", cle: (a) => a.auditeur, cellule: (a) => a.auditeur, classe: "moyen" },
      { titre: "Constats", cle: (a) => etat.constats.filter((c) => c.auditId === a.id).length, cellule: (a) => etat.constats.filter((c) => c.auditId === a.id).length, classe: "large nombre" },
    ],
    outils: html`${menu("Exporter", [["exporter-audits-vue", "La liste affichée"], ["exporter-audits", "Tous les audits"]])}<button class="go auth-only" data-action="ajouter-audit">Planifier un audit</button>`,
  }));
}
export const prochainAudit = () => etat.audits.filter((a) => etatAudit(a, aujourdhui()) === "Planifié").sort((a, b) => a.datePlanifiee.localeCompare(b.datePlanifiee))[0];
export const nombreRetards = () => etat.constats.filter(retard).length;
