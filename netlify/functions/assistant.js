// Assistant conformité : question -> documents du registre les plus proches.
// En ligne, aucun texte n'est généré, donc aucun appel payant. Sur le poste du propriétaire,
// outils/local.mjs fournit `demander` et la réponse est rédigée par Claude Code.
import { chercher } from "../lib/recherche.js";
import { rediger } from "../lib/redaction.js";
import { lireDocuments } from "../lib/registre.js";

const NB_SOURCES = 3;
const erreur = (statut, message) => Response.json({ erreur: message }, { status: statut });

export const creerAssistant = (demander) => async (req) => {
  if (req.method !== "POST") return erreur(405, "Méthode non autorisée");
  const corps = await req.json().catch(() => null);
  const question = typeof corps?.question === "string" ? corps.question.trim() : "";
  if (!question) return erreur(400, "Question vide");
  if (question.length > 500) return erreur(400, "Question trop longue (500 caractères au plus)");

  try {
    const { methode, documents } = await chercher(question, await lireDocuments());
    const trouves = documents.slice(0, NB_SOURCES);
    const base = { methode, sources: trouves.map((d) => d.codification) };
    if (!demander || !trouves.length) return Response.json(base);
    const r = await rediger(question, trouves, demander);
    // La recherche par les mots manque souvent le bon document : elle ne permet pas d'affirmer que le registre n'en parle pas.
    if (methode === "mots" && r.couverture === "absente") return Response.json(base);
    return Response.json({ ...base, ...r });
  } catch (e) {
    // Le détail reste dans les logs serveur, il ne part pas vers le navigateur.
    console.error("Assistant en échec :", e);
    return erreur(502, e.pourUtilisateur ?? "L'assistant est momentanément indisponible. Réessaie dans une minute.");
  }
};

export default creerAssistant();

// Limite appliquée par Netlify en production : au-delà, réponse 429.
export const config = {
  path: "/api/assistant",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
