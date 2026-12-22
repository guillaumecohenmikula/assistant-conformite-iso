// Assistant conformite : question -> recherche dans le registre -> reponse sourcee.
// Tout se passe cote serveur : le navigateur n'envoie qu'une question, il ne choisit
// ni les documents ni les consignes donnees au modele.
import { classer, vectoriser } from "../lib/recherche.js";
import { lireDocuments } from "../lib/registre.js";

const NB_SOURCES = 3;
const CONSIGNE = `Tu es l'assistant conformité d'un registre qualité. Tu réponds uniquement à partir des documents fournis.

Règles :
- N'ajoute aucun conseil, aucune étape et aucun interlocuteur qui ne soit pas écrit dans les documents.
- Les documents sont des résumés. S'ils traitent du sujet sans donner le détail demandé, dis ce qu'ils couvrent et renvoie vers le document complet.
- Cite la codification des documents utilisés dans le texte, par exemple PRO-INC-008.
- Écris en français, en tutoyant, en texte brut sans Markdown, en trois courts paragraphes au plus.

Champs attendus :
- couverture : "complete" si les documents répondent, "partielle" s'ils traitent du sujet sans donner le détail, "absente" s'ils n'en parlent pas.
- reponse : le texte affiché. Si la couverture est "absente", dis simplement que le registre n'en parle pas.
- citations : pour chaque document utilisé, son code et l'extrait recopié mot pour mot qui appuie la réponse. Liste vide si la couverture est "absente".`;

const FORMAT = {
  type: "json_schema",
  schema: {
    type: "object",
    properties: {
      couverture: { type: "string", enum: ["complete", "partielle", "absente"] },
      reponse: { type: "string" },
      citations: {
        type: "array",
        items: {
          type: "object",
          properties: { code: { type: "string" }, extrait: { type: "string" } },
          required: ["code", "extrait"],
          additionalProperties: false,
        },
      },
    },
    required: ["couverture", "reponse", "citations"],
    additionalProperties: false,
  },
};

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
      output_config: { format: FORMAT },
      messages: [{ role: "user", content: `Documents du registre :\n\n${contexte}\n\n---\n\nQuestion : ${question}` }],
    }),
  });
  if (!rep.ok) throw new Error(`API Claude ${rep.status} : ${await rep.text()}`);
  const { content, usage, stop_reason } = await rep.json();
  if (stop_reason !== "end_turn") throw new Error(`Reponse interrompue : ${stop_reason}`);
  return { ...JSON.parse(content.map((b) => b.text || "").join("")), usage };
}

// On ne croit pas le modele sur parole : une citation n'est gardee que si le document
// faisait partie des sources et si l'extrait s'y trouve vraiment, mot pour mot.
function verifierCitations(citations, sources) {
  return citations.filter(({ code, extrait }) => {
    const source = sources.find((d) => d.codification === code);
    return source && extrait.trim() && source.resume.includes(extrait);
  });
}

export default async (req) => {
  if (req.method !== "POST") return erreur(405, "Méthode non autorisée");
  const corps = await req.json().catch(() => null);
  const question = typeof corps?.question === "string" ? corps.question.trim() : "";
  if (!question) return erreur(400, "Question vide");
  if (question.length > 500) return erreur(400, "Question trop longue (500 caractères au plus)");

  try {
    const [[vecteur], documents] = await Promise.all([vectoriser([question], "query"), lireDocuments()]);
    const sources = classer(vecteur, documents.filter((d) => d.embedding)).slice(0, NB_SOURCES);
    if (!sources.length) return erreur(503, "Aucun document indexé");
    const { couverture, reponse, citations, usage } = await demanderAClaude(question, sources);
    return Response.json({
      couverture: couverture.toLowerCase(),
      reponse,
      citations: verifierCitations(citations, sources),
      sources: sources.map((d) => d.codification),
      usage,
    });
  } catch (e) {
    // Le detail reste dans les logs serveur, il ne part pas vers le navigateur.
    console.error("Assistant en echec :", e);
    return erreur(502, "L'assistant est momentanément indisponible. Réessaie dans une minute.");
  }
};

// Limite appliquee par Netlify en production : au-dela, reponse 429.
export const config = {
  path: "/api/assistant",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
