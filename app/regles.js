// Règles métier : ce qui est à réviser, en retard, clôturé.
import { joursEntre } from "./texte.js";

export const TYPES_DOCUMENT = ["Procédure", "Politique", "Plan", "Manuel", "Directive", "Guide", "Formulaire",
  "Instruction", "Liste", "Cartographie", "Note", "Rapport"];
export const STATUTS_DOCUMENT = ["Publié", "Validé", "Modèle disponible", "À rédiger", "En cours de revue",
  "À signer", "À publier", "Archivé", "Supprimé"];
const EN_ATTENTE = ["À rédiger", "En cours de revue", "À signer", "À publier"];
export const TYPES_CONSTAT = {
  NC: "Non-conformité", PS: "Point sensible", PP: "Piste de progrès",
  PF: "Point fort", CONF: "Conformité", info: "Observation",
};
const AVEC_ACTION = ["NC", "PS", "PP"];

export const versionActuelle = (d) => d.versions?.at(-1) ?? {};

// Raison pour laquelle un document est à réviser, ou chaîne vide.
export function aReviser(d, jour) {
  if (EN_ATTENTE.includes(d.statut)) return `Statut en attente : ${d.statut.toLowerCase()}`;
  if (["Archivé", "Supprimé"].includes(d.statut)) return "";
  const { dateMaj } = versionActuelle(d);
  return dateMaj && joursEntre(dateMaj, jour) > 3 * 365.25 ? "Pas de mise à jour depuis plus de 3 ans" : "";
}

export const enRetard = (c, jour) => c.statut !== "Soldé" && !!c.echeance && c.echeance < jour;

export function etatAudit(a, jour) {
  if (a.realise === "Oui") return "Réalisé";
  return a.datePlanifiee && a.datePlanifiee < jour ? "Date passée" : "Planifié";
}

export function tauxCloture(constats) {
  const actions = constats.filter((c) => AVEC_ACTION.includes(c.type));
  return actions.length ? Math.round((actions.filter((c) => c.statut === "Soldé").length / actions.length) * 100) : 0;
}
