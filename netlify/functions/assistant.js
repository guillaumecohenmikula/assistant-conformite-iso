// Fonction serverless "assistant" (marche A2).
// Elle tourne cote SERVEUR chez Netlify : la cle API Claude vit ici, dans une
// variable d'environnement, et n'apparait JAMAIS dans le navigateur.
// Le front envoie une question ; la fonction appelle Claude et renvoie la reponse.

exports.handler = async function (event) {
  // On n'accepte que les requetes POST (le front envoie la question dans le corps).
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ erreur: "Methode non autorisee" }) };
  }

  // La cle est lue dans l'environnement, jamais ecrite dans le code.
  const cle = process.env.ANTHROPIC_API_KEY;
  if (!cle) {
    return { statusCode: 500, body: JSON.stringify({ erreur: "Cle API absente cote serveur" }) };
  }

  // On recupere la question ET les documents trouves par la recherche (RAG).
  let question, documents;
  try {
    const corps = JSON.parse(event.body);
    question = corps.question;
    documents = corps.documents || [];
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Corps de requete invalide" }) };
  }
  if (typeof question !== "string" || !question.trim()) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Question vide" }) };
  }
  // Garde-fous cote serveur (la vraie barriere : cette URL est publique).
  if (question.length > 500) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Question trop longue (max 500 caracteres)" }) };
  }
  if (!Array.isArray(documents)) documents = [];
  if (documents.length > 5) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Trop de documents fournis (max 5)" }) };
  }

  // Le contenu vient du navigateur : sans borne, n'importe qui pourrait envoyer
  // de tres longs textes et faire grimper la facture.
  const champValide = (v, max) => typeof v === "string" && v.length <= max;
  if (!documents.every(d => d && champValide(d.codification, 50) && champValide(d.nom, 200) && champValide(d.resume, 2000))) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Document invalide ou trop long" }) };
  }

  // On assemble les documents fournis en un bloc de contexte pour Claude.
  const contexte = documents
    .map((d, i) => `Document ${i + 1} — ${d.codification} (${d.nom}) :\n${d.resume}`)
    .join("\n\n");

  try {
    // Appel a l'API Claude, en mode RAG : il repond A PARTIR des documents fournis.
    const reponseApi = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": cle,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5",
        max_tokens: 1024,
        system: "Tu es un assistant conformite integre a un cockpit qualite. Reponds UNIQUEMENT a partir des documents du registre fournis dans le message. Cite la codification des documents que tu utilises (ex: PRO-INC-008). Si la reponse ne figure pas dans les documents fournis, dis clairement que tu ne trouves pas l'information dans le registre, sans inventer. Reponds en francais, de facon concise et professionnelle.",
        messages: [{ role: "user", content: `Documents du registre :\n\n${contexte}\n\n---\n\nQuestion : ${question}` }]
      })
    });

    if (!reponseApi.ok) {
      // Le detail reste dans les logs serveur, il ne part pas vers le navigateur.
      console.error("API Claude", reponseApi.status, await reponseApi.text());
      return { statusCode: 502, body: JSON.stringify({ erreur: "Erreur de l'API Claude" }) };
    }

    const donnees = await reponseApi.json();
    // La reponse texte de Claude est concatenee depuis les blocs de contenu.
    const texte = donnees.content.map(bloc => bloc.text || "").join("");
    // On renvoie aussi le decompte exact de tokens facture (usage) pour calculer le cout.
    return { statusCode: 200, body: JSON.stringify({ reponse: texte, usage: donnees.usage }) };
  } catch (e) {
    console.error("Echec de l'appel Claude", e);
    return { statusCode: 500, body: JSON.stringify({ erreur: "Echec de l'appel" }) };
  }
};
