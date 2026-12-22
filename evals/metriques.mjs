export function cosinus(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Rang (1 = premier) du document attendu, ou 0 s'il est absent du corpus.
export function rang(vecteur, documents, attendu) {
  return documents
    .map((d) => ({ codification: d.codification, score: cosinus(vecteur, d.embedding) }))
    .sort((a, b) => b.score - a.score)
    .findIndex((d) => d.codification === attendu) + 1;
}

// rappel@k : part des questions dont le bon document est dans les k premiers.
// MRR : moyenne de 1/rang, qui recompense le bon document place en tete.
export function resume(rangs) {
  const part = (test) => rangs.filter(test).length / rangs.length;
  return {
    rappel1: part((r) => r === 1),
    rappel3: part((r) => r >= 1 && r <= 3),
    mrr: rangs.reduce((s, r) => s + (r ? 1 / r : 0), 0) / rangs.length,
  };
}
