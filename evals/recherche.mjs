// Évalue l'étape de recherche : le bon document remonte-t-il ? Rien n'est écrit en base.
import { CAS } from "./cas.mjs";
import { resume } from "./metriques.mjs";
import { classer, classerParMots, indexer, MODELE, vectoriser } from "../netlify/lib/recherche.js";
import { lireDocuments } from "../netlify/lib/registre.js";

const documents = await lireDocuments();
const index = await indexer(documents);
const vecteurs = await vectoriser(CAS.map((c) => c.question), "query");
const methodes = {
  [`par le sens (${MODELE})`]: (c, i) => classer(vecteurs[i], index),
  "par les mots (secours)": (c) => classerParMots(c.question, documents),
};

const pourcent = (x) => `${Math.round(x * 100)} %`;
for (const [nom, chercher] of Object.entries(methodes)) {
  const resultats = CAS.map((c, i) => ({ ...c, rang: chercher(c, i).findIndex((d) => d.codification === c.attendu) + 1 }));
  console.log(`\n${nom}`);
  for (const niveau of ["facile", "difficile", "controle"]) {
    const r = resume(resultats.filter((x) => x.niveau === niveau).map((x) => x.rang));
    console.log(`  ${niveau.padEnd(10)} rappel@1 ${pourcent(r.rappel1).padStart(5)}   rappel@3 ${pourcent(r.rappel3).padStart(5)}   MRR ${r.mrr.toFixed(2)}`);
  }
  for (const r of resultats.filter((x) => x.rang !== 1)) console.log(`    ${r.rang ? `rang ${r.rang}` : "absent"}  ${r.attendu}  ${r.question}`);
}
