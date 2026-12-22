// Assistant conformite : question -> recherche dans le registre -> reponse sourcee.
// Tout se passe cote serveur : le navigateur n'envoie qu'une question, il ne choisit
// ni les documents ni les consignes donnees au modele.
import { classer, vectoriser } from "../lib/recherche.js";
import { lireDocuments } from "../lib/registre.js";

const NB_SOURCES = 3;
const CONSIGNE =
  "Tu es un assistant conformite integre a un cockpit qualite. Reponds UNIQUEMENT a partir des documents " +
  "du registre fournis dans le message. Cite la codification des documents que tu utilises (ex: PRO-INC-008). " +
  "Si la reponse ne figure pas dans les documents fournis, dis clairement que tu ne trouves pas l'information " +
  "dans le registre, sans inventer. Les documents sont des resumes : s'ils traitent du sujet sans donner le detail " +
  "demande, dis ce qu'ils couvrent et renvoie vers le document complet. N'ajoute aucun conseil, aucune etape et aucun " +
  "interlocuteur qui ne soit pas ecrit dans les documents. Reponds en francais, en texte brut sans Markdown, " +
  "de facon concise et professionnelle.";

const erreur = (statut, message) => Response.json({ erreur: message }, { status: statut });

async function demanderAClaude(question, documents) {
  const contexte = documents
    .map((d, i) => `Document ${i + 1} — ${d.codification} (${d.nom}) :\n${d.resume}`)
    .join("\n\n");
  const rep = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5",
      max_tokens: 1024,
      system: CONSIGNE,
      messages: [{ role: "user", content: `Documents du registre :\n\n${contexte}\n\n---\n\nQuestion : ${question}` }],
    }),
  });
  if (!rep.ok) throw new Error(`API Claude ${rep.status} : ${await rep.text()}`);
  const { content, usage } = await rep.json();
  return { reponse: content.map((b) => b.text || "").join(""), usage };
}

export default async (req) => {
  if (req.method !== "POST") return erreur(405, "Methode non autorisee");
  const corps = await req.json().catch(() => null);
  const question = typeof corps?.question === "string" ? corps.question.trim() : "";
  if (!question) return erreur(400, "Question vide");
  if (question.length > 500) return erreur(400, "Question trop longue (max 500 caracteres)");

  try {
    const [[vecteur], documents] = await Promise.all([vectoriser([question], "query"), lireDocuments()]);
    const sources = classer(vecteur, documents.filter((d) => d.embedding)).slice(0, NB_SOURCES);
    if (!sources.length) return erreur(503, "Aucun document indexe");
    const { reponse, usage } = await demanderAClaude(question, sources);
    return Response.json({ reponse, usage, sources: sources.map((d) => d.codification) });
  } catch (e) {
    // Le detail reste dans les logs serveur, il ne part pas vers le navigateur.
    console.error("Assistant en echec :", e);
    return erreur(502, "Assistant momentanement indisponible, reessaie dans une minute");
  }
};

// Limite appliquee par Netlify en production : au-dela, reponse 429.
export const config = {
  path: "/api/assistant",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
