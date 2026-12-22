// Evalue l'etape de recherche du RAG : le bon document remonte-t-il ?
// Lit les vecteurs deja indexes (lecture publique) et vectorise les questions avec Voyage AI.
import { readFile } from "node:fs/promises";
import { CAS } from "./cas.mjs";
import { rang, resume } from "./metriques.mjs";
import embed from "../netlify/functions/embed.js";

const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const lire = (nom) => page.match(new RegExp(`const ${nom} = "([^"]+)"`))[1];
const rep = await fetch(`${lire("SUPABASE_URL")}/rest/v1/documents?select=codification,embedding&embedding=not.is.null`, {
  headers: { apikey: lire("SUPABASE_KEY") },
});
if (!rep.ok) throw new Error(`Lecture des documents impossible (${rep.status})`);
const documents = (await rep.json()).map((d) => ({
  ...d, embedding: typeof d.embedding === "string" ? JSON.parse(d.embedding) : d.embedding,
}));

const { statusCode, body } = await embed.handler({
  httpMethod: "POST", body: JSON.stringify({ textes: CAS.map((c) => c.question) }),
});
if (statusCode !== 200) throw new Error(`Embeddings impossibles : ${body}`);
const { vecteurs } = JSON.parse(body);

const resultats = CAS.map((c, i) => ({ ...c, rang: rang(vecteurs[i], documents, c.attendu) }));
console.table(resultats.map(({ niveau, question, attendu, rang }) => ({ niveau, attendu, rang, question })));
for (const niveau of ["facile", "difficile"]) {
  const r = resume(resultats.filter((x) => x.niveau === niveau).map((x) => x.rang));
  console.log(`${niveau.padEnd(9)} rappel@1 ${(r.rappel1 * 100).toFixed(0)} %  rappel@3 ${(r.rappel3 * 100).toFixed(0)} %  MRR ${r.mrr.toFixed(2)}`);
}
