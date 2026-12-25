// Recherche dans le registre : par le sens (Voyage AI), ou par les mots si Voyage ne répond pas.
// voyage-4-lite dispose d'un quota gratuit. Un index calculé par un autre modèle est ignoré :
// deux modèles différents ne se comparent pas.
export const MODELE = "voyage-4-lite";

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

// Vecteurs des documents : celui de la base s'il vient du bon modèle, sinon calculé et gardé en mémoire.
const memoire = new Map();
export async function indexer(documents) {
  const connu = (d) => (d.embedding?.modele === MODELE ? d.embedding.vecteur : memoire.get(d.resume));
  const manquants = documents.filter((d) => !connu(d));
  if (manquants.length) {
    const vecteurs = await vectoriser(manquants.map((d) => d.resume), "document");
    manquants.forEach((d, i) => memoire.set(d.resume, vecteurs[i]));
  }
  return documents.map((d) => ({ ...d, embedding: connu(d) }));
}

export function cosinus(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

const parScore = (documents, score) =>
  documents.map((d) => ({ ...d, score: score(d) })).sort((a, b) => b.score - a.score);

// Documents du plus proche au plus éloigné du vecteur.
export const classer = (vecteur, documents) => parScore(documents, (d) => cosinus(vecteur, d.embedding));

// Secours sans IA : mots en commun, un mot rare comptant plus qu'un mot courant.
// Les mots sont réduits à leurs 5 premières lettres pour rapprocher « sauvegarde » et « sauvegardées ».
const racines = (texte) => new Set(texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .split(/[^a-z0-9]+/).filter((m) => m.length > 3).map((m) => m.slice(0, 5)));
export function classerParMots(question, documents) {
  const textes = new Map(documents.map((d) => [d, racines(`${d.codification} ${d.nom} ${d.resume}`)]));
  const mots = [...racines(question)];
  const poids = (m) => Math.log(1 + documents.length / (1 + [...textes.values()].filter((t) => t.has(m)).length));
  return parScore(documents, (d) => mots.reduce((s, m) => s + (textes.get(d).has(m) ? poids(m) : 0), 0))
    .filter((d) => d.score > 0);
}

export async function chercher(question, documents) {
  try {
    const index = await indexer(documents);
    const [vecteur] = await vectoriser([question], "query");
    return { methode: "sens", documents: classer(vecteur, index) };
  } catch (e) {
    console.error("Recherche par le sens indisponible, recherche par mots :", e.message);
    return { methode: "mots", documents: classerParMots(question, documents) };
  }
}
