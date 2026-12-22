// Tests sans reseau : les API Claude et Voyage sont simulees.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import assistant from "../netlify/functions/assistant.js";
import embed from "../netlify/functions/embed.js";
import { CAS } from "../evals/cas.mjs";
import { rang, resume } from "../evals/metriques.mjs";

const fetchReel = globalThis.fetch;
const erreurReelle = console.error;
let appels;
const simuler = (reponse) => { globalThis.fetch = async (_u, o) => { appels.push(JSON.parse(o.body)); return reponse(); }; };
const poster = async (fn, corps) => {
  const r = await fn.handler({ httpMethod: "POST", body: JSON.stringify(corps) });
  return { code: r.statusCode, corps: JSON.parse(r.body), brut: r.body };
};
const DOC = { codification: "PRO-SAU-009", nom: "Sauvegarde", resume: "Frequences et retentions." };

beforeEach(() => { appels = []; process.env.ANTHROPIC_API_KEY = process.env.VOYAGE_API_KEY = "test"; console.error = () => {}; });
afterEach(() => { globalThis.fetch = fetchReel; console.error = erreurReelle; });

test("l'assistant repond a partir des documents fournis et renvoie l'usage", async () => {
  const usage = { input_tokens: 100, output_tokens: 20 };
  simuler(() => Response.json({ content: [{ type: "text", text: "Voir PRO-SAU-009." }], usage }));
  const r = await poster(assistant, { question: "Et les sauvegardes ?", documents: [DOC] });
  assert.deepEqual(r.corps, { reponse: "Voir PRO-SAU-009.", usage });
  assert.match(appels[0].messages[0].content, /PRO-SAU-009 \(Sauvegarde\)/);
  assert.match(appels[0].system, /UNIQUEMENT a partir des documents/);
});

test("l'assistant refuse les entrees hors limites sans appeler l'API", async () => {
  simuler(() => Response.json({}));
  const invalides = [
    { question: "" }, { question: 12 }, { question: "x".repeat(501) },
    { question: "ok", documents: Array(6).fill(DOC) },
    { question: "ok", documents: [{ ...DOC, resume: "x".repeat(2001) }] },
    { question: "ok", documents: [null] },
  ];
  for (const corps of invalides) assert.equal((await poster(assistant, corps)).code, 400);
  assert.equal(appels.length, 0);
});

test("embed borne le nombre et la taille des textes", async () => {
  simuler(() => Response.json({ data: [{ embedding: [1, 0] }] }));
  for (const textes of [[], "texte", Array(51).fill("a"), ["x".repeat(2001)], [3]]) {
    assert.equal((await poster(embed, { textes })).code, 400);
  }
  assert.equal(appels.length, 0);
  assert.deepEqual((await poster(embed, { textes: ["a"] })).corps, { vecteurs: [[1, 0]] });
});

test("le detail des erreurs des fournisseurs ne sort pas du serveur", async () => {
  simuler(() => new Response("SECRET", { status: 401 }));
  for (const r of [await poster(assistant, { question: "ok" }), await poster(embed, { textes: ["a"] })]) {
    assert.equal(r.code, 502);
    assert.doesNotMatch(r.brut, /SECRET/);
  }
});

test("metriques de recherche", () => {
  const docs = [{ codification: "A", embedding: [1, 0] }, { codification: "B", embedding: [0, 1] }, { codification: "C", embedding: [1, 1] }];
  assert.equal(rang([1, 0.1], docs, "A"), 1);
  assert.equal(rang([1, 0.1], docs, "B"), 3);
  assert.equal(rang([1, 0], docs, "absent"), 0);
  assert.deepEqual(resume([1, 2, 0, 4]), { rappel1: 0.25, rappel3: 0.5, mrr: (1 + 0.5 + 0.25) / 4 });
});

test("chaque cas d'evaluation vise un document qui existe dans le corpus", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const c of CAS) assert.ok(page.includes(`doc("${c.attendu}"`), `${c.attendu} absent du corpus`);
});
