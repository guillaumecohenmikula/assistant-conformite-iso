// Evalue l'etape de recherche du RAG : le bon document remonte-t-il ?
// Compare l'index actuellement en ligne a des variantes recalculees ici, sans rien ecrire en base.
import { CAS } from "./cas.mjs";
import { resume } from "./metriques.mjs";
import { classer, vectoriser as appelerVoyage } from "../netlify/lib/recherche.js";
import { lireDocuments } from "../netlify/lib/registre.js";

// Un compte Voyage sans moyen de paiement est limite a 3 appels par minute.
const PAUSE = Number(process.env.PAUSE_MS ?? 21000);
let premier = true;
async function vectoriser(...args) {
  if (!premier) await new Promise((r) => setTimeout(r, PAUSE));
  premier = false;
  return appelerVoyage(...args);
}

const documents = await lireDocuments();
const questions = CAS.map((c) => c.question);
const avecVecteurs = async (texte, usage) => {
  const v = await vectoriser(documents.map(texte), usage);
  return documents.map((d, i) => ({ ...d, embedding: v[i] }));
};
const resumeSeul = (d) => d.resume;
const nomEtResume = (d) => `${d.nom}\n${d.resume}`;

const neutres = await vectoriser(questions);
const requetes = await vectoriser(questions, "query");
const variantes = {
  "index en ligne": [neutres, documents.filter((d) => d.embedding)],
  "index en ligne, question typee": [requetes, documents.filter((d) => d.embedding)],
  "nom + resume": [neutres, await avecVecteurs(nomEtResume)],
  "types query/document": [requetes, await avecVecteurs(resumeSeul, "document")],
  "nom + resume + types": [requetes, await avecVecteurs(nomEtResume, "document")],
};

const pourcent = (x) => `${Math.round(x * 100)} %`;
for (const [nom, [vecteurs, docs]] of Object.entries(variantes)) {
  const resultats = CAS.map((c, i) => ({
    ...c, rang: classer(vecteurs[i], docs).findIndex((d) => d.codification === c.attendu) + 1,
  }));
  console.log(`\n${nom}`);
  for (const niveau of ["facile", "difficile", "controle"]) {
    const r = resume(resultats.filter((x) => x.niveau === niveau).map((x) => x.rang));
    console.log(`  ${niveau.padEnd(10)} rappel@1 ${pourcent(r.rappel1).padStart(5)}   rappel@3 ${pourcent(r.rappel3).padStart(5)}   MRR ${r.mrr.toFixed(2)}`);
  }
  for (const r of resultats.filter((x) => x.rang !== 1)) console.log(`    rang ${r.rang}  ${r.attendu}  ${r.question}`);
}
