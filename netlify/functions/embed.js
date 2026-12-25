// Vectorise les documents du registre (bouton "Indexer") et les questions de l'evaluation.
// Reserve au compte connecte : l'adresse est publique et le quota est partage.
import { MODELE, vectoriser } from "../lib/recherche.js";
import { estConnecte } from "../lib/registre.js";

const erreur = (statut, message) => Response.json({ erreur: message }, { status: statut });

export default async (req) => {
  if (req.method !== "POST") return erreur(405, "Méthode non autorisée");
  try {
    if (!(await estConnecte(req))) return erreur(401, "Connexion requise");
    const { textes, usage } = (await req.json().catch(() => null)) ?? {};
    if (!Array.isArray(textes) || !textes.length) return erreur(400, "Aucun texte à vectoriser");
    if (textes.length > 50) return erreur(400, "Trop de textes (max 50)");
    if (textes.some((t) => typeof t !== "string" || t.length > 2000)) {
      return erreur(400, "Texte invalide ou trop long (2000 caractères au plus)");
    }
    if (!["query", "document"].includes(usage)) return erreur(400, "Usage attendu : query ou document");
    return Response.json({ modele: MODELE, vecteurs: await vectoriser(textes, usage) });
  } catch (e) {
    console.error("Vectorisation en echec :", e);
    return erreur(502, "Vectorisation momentanément indisponible");
  }
};

export const config = {
  path: "/api/embed",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
