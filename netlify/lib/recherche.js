// Recherche par le sens : vectorisation (Voyage AI) puis similarite cosinus.
const MODELE = "voyage-3.5-lite";

// usage : "query" pour une question, "document" pour un texte du registre, absent = neutre.
export async function vectoriser(textes, usage) {
  const rep = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.VOYAGE_API_KEY}` },
    body: JSON.stringify({ model: MODELE, input: textes, ...(usage && { input_type: usage }) }),
  });
  if (!rep.ok) throw new Error(`API Voyage ${rep.status} : ${await rep.text()}`);
  return (await rep.json()).data.map((d) => d.embedding);
}

export function cosinus(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Documents du plus proche au plus eloigne du vecteur.
export function classer(vecteur, documents) {
  return documents
    .map((d) => ({ ...d, score: cosinus(vecteur, d.embedding) }))
    .sort((a, b) => b.score - a.score);
}
