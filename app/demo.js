// Les données de démonstration datent de l'été 2026. Pour que la démo reste vivante, un visiteur
// les voit recalées par rapport à aujourd'hui. Rien n'est modifié en base, et le compte connecté
// voit toujours les vraies dates.
import { decaler, joursEntre } from "./texte.js";

const REFERENCE = "2026-09-01"; // le « aujourd'hui » pour lequel le jeu de données a été pensé
const FIN_DU_JEU = "2026-07-21"; // tout ce qui a été créé ensuite garde ses vraies dates
const DATES = ["datePublication", "datePlanifiee", "dateRealisee", "echeance", "dateRealisation", "date"];
const NOMS = ["responsable", "pilote", "auditeur", "auteur"];

// Les fichiers du jeu de données n'existent pas : leurs adresses (https://exemple/...) ne mènent nulle part.
export const lienFictif = (v) => /^https?:\/\/exemple(\/|$)/i.test(v ?? "");

// Par semaines entières, pour qu'un audit prévu un lundi reste un lundi.
export const decalage = (jour) => Math.max(0, Math.floor(joursEntre(REFERENCE, jour) / 7) * 7);

export function recaler(lignes, jour) {
  const jours = decalage(jour);
  return lignes.map((ligne) => {
    if (!ligne.created_at || ligne.created_at >= FIN_DU_JEU) return ligne;
    const copie = { ...ligne };
    for (const c of DATES) if (copie[c]) copie[c] = decaler(copie[c], jours);
    for (const c of NOMS) if (copie[c] === "Guil") copie[c] = "C. Morel";
    if (copie.versions) copie.versions = copie.versions.map((v) => ({ ...v, dateMaj: decaler(v.dateMaj, jours) }));
    return copie;
  });
}
