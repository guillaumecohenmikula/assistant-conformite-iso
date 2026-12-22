// rappel@k : part des questions dont le bon document est dans les k premiers.
// MRR : moyenne de 1/rang, qui recompense le bon document place en tete.
// Un rang de 0 signifie que le document attendu est absent.
export function resume(rangs) {
  const part = (test) => rangs.filter(test).length / rangs.length;
  return {
    rappel1: part((r) => r === 1),
    rappel3: part((r) => r >= 1 && r <= 3),
    mrr: rangs.reduce((s, r) => s + (r ? 1 / r : 0), 0) / rangs.length,
  };
}
