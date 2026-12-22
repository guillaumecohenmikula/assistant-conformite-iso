// Tests sans reseau : Claude, Voyage et Supabase sont simules.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import assistant, { config as configAssistant } from "../netlify/functions/assistant.js";
import embed, { config as configEmbed } from "../netlify/functions/embed.js";
import { classer } from "../netlify/lib/recherche.js";
import { SUPABASE_KEY, SUPABASE_URL } from "../netlify/lib/registre.js";
import { CAS } from "../evals/cas.mjs";
import { resume } from "../evals/metriques.mjs";

const REGISTRE = [
  { codification: "A-1", nom: "Loin", resume: "Texte A", embedding: [0, 1] },
  { codification: "B-2", nom: "Proche", resume: "Texte B", embedding: "[1,0]" }, // pgvector renvoie du texte
  { codification: "C-3", nom: "Moyen", resume: "Texte C", embedding: [1, 1] },
  { codification: "D-4", nom: "Oppose", resume: "Texte D", embedding: [-1, 0] },
  { codification: "E-5", nom: "Non indexe", resume: "Texte E", embedding: null },
];
const usage = { input_tokens: 100, output_tokens: 20 };
const jsonClaude = (o, stop_reason = "end_turn") =>
  Response.json({ content: [{ type: "text", text: JSON.stringify(o) }], usage, stop_reason });
const REPONSE = { couverture: "complete", reponse: "Voir B-2.", citations: [{ code: "B-2", extrait: "Texte B" }] };
const fetchReel = globalThis.fetch;
const erreurReelle = console.error;
let appels, services;

beforeEach(() => {
  appels = [];
  process.env.ANTHROPIC_API_KEY = process.env.VOYAGE_API_KEY = "test";
  console.error = () => {};
  services = {
    "/rest/v1/documents": () => Response.json(REGISTRE),
    "/auth/v1/user": () => new Response("{}", { status: 401 }),
    "/v1/embeddings": (c) => Response.json({ data: c.input.map(() => ({ embedding: [1, 0] })) }),
    "/v1/messages": () => jsonClaude(REPONSE),
  };
  globalThis.fetch = async (url, options = {}) => {
    const chemin = new URL(url).pathname;
    const corps = options.body ? JSON.parse(options.body) : undefined;
    appels.push({ chemin, corps });
    return services[chemin](corps);
  };
});
afterEach(() => { globalThis.fetch = fetchReel; console.error = erreurReelle; });

const poster = async (fn, corps, entetes = {}) => {
  const rep = await fn(new Request("http://local/", { method: "POST", headers: entetes, body: JSON.stringify(corps) }));
  const brut = await rep.text();
  return { code: rep.status, corps: JSON.parse(brut), brut };
};
const vers = (chemin) => appels.filter((a) => a.chemin === chemin);
const connecte = { authorization: "Bearer jeton" };

test("l'assistant choisit les 3 documents les plus proches et cite ses sources", async () => {
  const r = await poster(assistant, { question: "Ma question" });
  assert.deepEqual(r.corps, { ...REPONSE, usage, sources: ["B-2", "C-3", "A-1"] });
  assert.equal(vers("/v1/embeddings")[0].corps.input_type, "query");
  const { corps } = vers("/v1/messages")[0];
  assert.match(corps.messages[0].content, /B-2 \(Proche\)/);
  assert.doesNotMatch(corps.messages[0].content, /D-4|E-5/);
  assert.match(corps.system, /uniquement à partir des documents/);
});

test("le navigateur ne peut pas imposer ses propres documents", async () => {
  await poster(assistant, { question: "Q", documents: [{ codification: "PIRATE", nom: "x", resume: "x" }] });
  assert.doesNotMatch(vers("/v1/messages")[0].corps.messages[0].content, /PIRATE/);
});

test("les citations inventees par le modele sont retirees", async () => {
  services["/v1/messages"] = () => jsonClaude({ ...REPONSE, citations: [
    { code: "B-2", extrait: "Texte B" },
    { code: "B-2", extrait: "phrase absente du document" },
    { code: "D-4", extrait: "Texte D" }, // document reel, mais pas parmi les sources
    { code: "B-2", extrait: " " },
  ] });
  assert.deepEqual((await poster(assistant, { question: "Q" })).corps.citations, [{ code: "B-2", extrait: "Texte B" }]);
});

test("une reponse coupee en route n'est jamais affichee", async () => {
  services["/v1/messages"] = () => jsonClaude(REPONSE, "max_tokens");
  assert.equal((await poster(assistant, { question: "Q" })).code, 502);
});

test("l'assistant refuse les questions invalides sans aucun appel facture", async () => {
  for (const corps of [null, {}, { question: "  " }, { question: 12 }, { question: "x".repeat(501) }]) {
    assert.equal((await poster(assistant, corps)).code, 400);
  }
  assert.equal(appels.length, 0);
});

test("la vectorisation est refusee sans session valide", async () => {
  assert.equal((await poster(embed, { textes: ["a"] })).code, 401);
  assert.equal((await poster(embed, { textes: ["a"] }, connecte)).code, 401);
  assert.equal(vers("/v1/embeddings").length, 0);
});

test("la vectorisation fonctionne une fois connecte, dans les limites prevues", async () => {
  services["/auth/v1/user"] = () => Response.json({ id: "u1" });
  assert.deepEqual((await poster(embed, { textes: ["a"], usage: "document" }, connecte)).corps, { vecteurs: [[1, 0]] });
  assert.equal(vers("/v1/embeddings")[0].corps.input_type, "document");
  assert.equal((await poster(embed, { textes: ["a"] }, connecte)).code, 400);
  for (const textes of [[], "texte", Array(51).fill("a"), ["x".repeat(2001)], [3]]) {
    assert.equal((await poster(embed, { textes, usage: "document" }, connecte)).code, 400);
  }
  assert.equal(vers("/v1/embeddings").length, 1);
});

test("le detail des pannes ne sort pas du serveur", async () => {
  for (const service of ["/v1/messages", "/v1/embeddings", "/rest/v1/documents"]) {
    const normal = services[service];
    services[service] = () => new Response("SECRET", { status: 429 });
    const r = await poster(assistant, { question: "Q" });
    assert.equal(r.code, 502);
    assert.doesNotMatch(r.brut, /SECRET/);
    services[service] = normal;
  }
});

test("les deux fonctions declarent une limite de requetes par visiteur", () => {
  for (const { path, rateLimit } of [configAssistant, configEmbed]) {
    assert.match(path, /^\/api\//);
    assert.ok(rateLimit.windowLimit <= 10 && rateLimit.windowSize <= 180);
    assert.ok(rateLimit.aggregateBy.includes("ip"));
  }
});

test("classement et metriques", () => {
  const docs = REGISTRE.slice(2, 4);
  assert.deepEqual(classer([1, 0], docs).map((d) => d.codification), ["C-3", "D-4"]);
  assert.deepEqual(resume([1, 2, 0, 4]), { rappel1: 0.25, rappel3: 0.5, mrr: (1 + 0.5 + 0.25) / 4 });
});

test("la page et le serveur visent la meme base, et les cas d'evaluation existent", async () => {
  const lire = (f) => readFile(new URL(`../${f}`, import.meta.url), "utf8");
  const page = await lire("app/base.js");
  assert.ok(page.includes(SUPABASE_URL) && page.includes(SUPABASE_KEY));
  const codes = JSON.parse(await lire("donnees/demo.json")).documents.map((d) => d.codification);
  for (const c of CAS) assert.ok(codes.includes(c.attendu), `${c.attendu} absent du corpus`);
});
