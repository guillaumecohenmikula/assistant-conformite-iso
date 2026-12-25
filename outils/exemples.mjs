// Réécrit app/exemples.js : les réponses affichées en ligne aux questions d'exemple.
// Rédigées ici par Claude Code, relues, puis enregistrées. À relancer quand un document cité change.
import { writeFile } from "node:fs/promises";
import { EXEMPLES } from "../app/exemples.js";
import { creerAssistant } from "../netlify/functions/assistant.js";
import { demander } from "./claude.mjs";

const PAUSE = Number(process.env.PAUSE_MS ?? 32000); // Voyage sans moyen de paiement : 3 appels par minute, et le premier tour en fait deux
const assistant = creerAssistant(demander);
const exemples = [];
for (const { question } of EXEMPLES) {
  if (exemples.length) await new Promise((r) => setTimeout(r, PAUSE));
  const rep = await assistant(new Request("http://local/", { method: "POST", body: JSON.stringify({ question }) }));
  const r = await rep.json();
  if (!rep.ok || r.methode !== "sens" || r.couverture === "nonverifiee") throw new Error(`« ${question} » : ${JSON.stringify(r)}`);
  exemples.push({ question, ...r });
}
const jour = new Date().toISOString().slice(0, 10);
await writeFile(new URL("../app/exemples.js", import.meta.url),
  `// Réponses écrites par « npm run exemples » : seules les questions se modifient à la main.\nexport const DATE_EXEMPLES = "${jour}";\nexport const EXEMPLES = ${JSON.stringify(exemples, null, 2)};\n`);
for (const e of exemples) console.log(`\n${e.question}\n  [${e.couverture}] ${e.reponse}\n  sources : ${e.sources.join(", ")} ; citées : ${e.citations.map((c) => c.code).join(", ")}`);
