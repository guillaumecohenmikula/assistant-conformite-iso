// Fonction serverless "embed" (marche B1).
// Transforme un ou plusieurs textes en vecteurs (embeddings) via Voyage AI.
// La cle Voyage vit ici, cote serveur, jamais dans le navigateur (comme la cle Claude).
// Un embedding = une liste de nombres qui capture le SENS du texte ; deux textes
// proches par le sens ont des vecteurs proches (base du RAG).

const MODELE = "voyage-3.5-lite"; // modele d'embeddings (petit, economique). Modifiable ici.

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ erreur: "Methode non autorisee" }) };
  }

  const cle = process.env.VOYAGE_API_KEY;
  if (!cle) {
    return { statusCode: 500, body: JSON.stringify({ erreur: "Cle Voyage absente cote serveur" }) };
  }

  // On accepte une liste de textes (pour embedder plusieurs documents d'un coup).
  let textes;
  try {
    textes = JSON.parse(event.body).textes;
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Corps de requete invalide" }) };
  }
  if (!Array.isArray(textes) || textes.length === 0) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Aucun texte a embedder" }) };
  }
  // Garde-fous cote serveur (URL publique) : borne le volume envoye a Voyage.
  if (textes.length > 50) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Trop de textes (max 50)" }) };
  }
  if (textes.some(t => typeof t !== "string" || t.length > 2000)) {
    return { statusCode: 400, body: JSON.stringify({ erreur: "Texte invalide ou trop long (max 2000 caracteres)" }) };
  }

  try {
    const reponseApi = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "authorization": "Bearer " + cle
      },
      body: JSON.stringify({ model: MODELE, input: textes })
    });

    if (!reponseApi.ok) {
      console.error("API Voyage", reponseApi.status, await reponseApi.text());
      return { statusCode: 502, body: JSON.stringify({ erreur: "Erreur de l'API Voyage" }) };
    }

    const donnees = await reponseApi.json();
    // On renvoie un vecteur par texte, dans le meme ordre.
    const vecteurs = donnees.data.map(objet => objet.embedding);
    return { statusCode: 200, body: JSON.stringify({ vecteurs }) };
  } catch (e) {
    console.error("Echec de l'appel Voyage", e);
    return { statusCode: 500, body: JSON.stringify({ erreur: "Echec de l'appel" }) };
  }
};
