// Tests sans reseau : Voyage et Supabase sont simules, Claude est remplace par une fonction.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import assistant, { config as configAssistant, creerAssistant } from "../netlify/functions/assistant.js";
import embed, { config as configEmbed } from "../netlify/functions/embed.js";
import { classer, MODELE } from "../netlify/lib/recherche.js";
import { SUPABASE_KEY, SUPABASE_URL } from "../netlify/lib/registre.js";
import { CAS } from "../evals/cas.mjs";
import { resume } from "../evals/metriques.mjs";
import { DATE_EXEMPLES, EXEMPLES } from "../app/exemples.js";
import { lireSortie, sansCle } from "../outils/claude.mjs";
import { creerServeur, memeSite } from "../outils/local.mjs";

const doc = (codification, nom, resume, vecteur, modele = MODELE) => ({ codification, nom, resume, embedding: vecteur && { modele, vecteur } });
const REGISTRE = [doc("A-1", "Loin", "Texte A", [0, 1]), doc("B-2", "Proche", "Texte B", [1, 0]), doc("C-3", "Moyen", "Texte C", [1, 1]), doc("D-4", "Oppose", "Texte D", [-1, 0])];
const REPONSE = { couverture: "complete", reponse: "Voir B-2.", citations: [{ code: "B-2", extrait: "Texte B" }] };
const fetchReel = globalThis.fetch;
const erreurReelle = console.error;
let appels, services, recu;
let reponseClaude;
const local = creerAssistant(async (consigne, message) => { recu = { consigne, message }; return reponseClaude; });

beforeEach(() => {
  appels = [];
  recu = null;
  reponseClaude = REPONSE;
  process.env.VOYAGE_API_KEY = "test";
  console.error = () => {};
  services = {
    "/rest/v1/documents": () => Response.json(REGISTRE),
    "/auth/v1/user": () => new Response("{}", { status: 401 }),
    "/v1/embeddings": (c) => Response.json({ data: c.input.map(() => ({ embedding: [1, 0] })) }),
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

test("en ligne, l'assistant rend les 3 documents les plus proches et n'appelle aucune IA redactrice", async () => {
  const r = await poster(assistant, { question: "Ma question" });
  assert.deepEqual(r.corps, { methode: "sens", sources: ["B-2", "C-3", "A-1"] });
  assert.equal(vers("/v1/embeddings")[0].corps.input_type, "query");
  assert.deepEqual([...new Set(appels.map((a) => a.chemin))].sort(), ["/rest/v1/documents", "/v1/embeddings"]);
});

test("en local, Claude recoit les 3 documents et sa reponse est rendue avec ses citations", async () => {
  const r = await poster(local, { question: "Ma question", documents: [{ codification: "PIRATE", nom: "x", resume: "x" }] });
  assert.deepEqual(r.corps, { methode: "sens", sources: ["B-2", "C-3", "A-1"], ...REPONSE });
  assert.match(recu.message, /B-2 \(Proche\)/);
  assert.doesNotMatch(recu.message, /D-4|PIRATE/);
  assert.match(recu.consigne, /uniquement à partir des documents/);
});

test("les citations inventees sont retirees, et une reponse sans aucun appui est signalee", async () => {
  const fausses = [{ code: "B-2", extrait: "phrase absente du document" }, { code: "D-4", extrait: "Texte D" }, { code: "B-2", extrait: " " }];
  reponseClaude = { ...REPONSE, citations: [...REPONSE.citations, ...fausses] };
  let { corps } = await poster(local, { question: "Q" });
  assert.deepEqual([corps.couverture, corps.citations], ["complete", REPONSE.citations]);
  reponseClaude = { ...REPONSE, citations: fausses };
  ({ corps } = await poster(local, { question: "Q" }));
  assert.deepEqual([corps.couverture, corps.citations], ["nonverifiee", []]);
  reponseClaude = { ...REPONSE, couverture: "absente", citations: [] };
  assert.equal((await poster(local, { question: "Q" })).corps.couverture, "absente");
});

test("si Voyage refuse, la recherche se fait par les mots", async () => {
  services["/v1/embeddings"] = () => new Response("SECRET", { status: 429 });
  services["/rest/v1/documents"] = () => Response.json([doc("X-1", "Procédure achats", "Sélection des fournisseurs"), doc("X-2", "Sauvegarde", "Données sauvegardées chaque nuit")]);
  const r = await poster(assistant, { question: "Quelle sauvegarde des données ?" });
  assert.deepEqual(r.corps, { methode: "mots", sources: ["X-2"] });
  assert.deepEqual((await poster(local, { question: "zzzz" })).corps, { methode: "mots", sources: [] });
  assert.equal(recu, null, "sans document, Claude n'est pas sollicite");
  reponseClaude = { ...REPONSE, couverture: "absente", citations: [] };
  assert.deepEqual((await poster(local, { question: "Quelle sauvegarde ?" })).corps, { methode: "mots", sources: ["X-2"] },
    "une recherche degradee ne permet pas de dire que le registre n'en parle pas");
});

test("un document sans index, ou indexe par un autre modele, est indexe une seule fois en memoire", async () => {
  services["/rest/v1/documents"] = () => Response.json([doc("N-1", "Neuf", "Texte neuf"), doc("N-2", "Ancien", "Texte ancien", [9, 9, 9], "autre-modele")]);
  await poster(assistant, { question: "Q" });
  await poster(assistant, { question: "Q" });
  const documents = vers("/v1/embeddings").filter((a) => a.corps.input_type === "document");
  assert.deepEqual(documents.map((a) => a.corps.input), [["Texte neuf", "Texte ancien"]]);
});

test("une cle API n'est jamais transmise a Claude Code : elle serait facturee", () => {
  const env = sansCle({ PATH: "x", ANTHROPIC_API_KEY: "a", anthropic_api_key: "a", ANTHROPIC_AUTH_TOKEN: "b", CLAUDE_CODE_USE_BEDROCK: "1", ANTHROPIC_BASE_URL: "d", VOYAGE_API_KEY: "c", CLAUDE_CONFIG_DIR: "e" });
  assert.deepEqual(env, { PATH: "x", CLAUDE_CONFIG_DIR: "e" });
});

test("les pannes de Claude Code donnent un message utile", () => {
  assert.deepEqual(lireSortie(JSON.stringify({ subtype: "success", structured_output: REPONSE })), REPONSE);
  const pour = (o) => { try { lireSortie(typeof o === "string" ? o : JSON.stringify(o)); } catch (e) { return e.pourUtilisateur ?? "general"; } };
  assert.match(pour({ is_error: true, result: "Not logged in · Please run /login" }), /auth login/);
  assert.match(pour({ is_error: true, result: "Usage limit reached" }), /limite/);
  assert.equal(pour({ subtype: "error_max_turns" }), "general");
  assert.equal(pour("panne"), "general");
});

test("la version locale refuse les autres sites et ne sert ni secret ni code serveur", async () => {
  assert.equal(memeSite({ host: "localhost:8801", origin: "http://localhost:8801" }), true);
  for (const h of [{ host: "localhost:8801" }, { host: "localhost:8801", origin: "https://pirate.fr" }, { host: "pirate.fr", origin: "http://pirate.fr" }]) assert.equal(memeSite(h), false);
  const serveur = creerServeur({ "/api/assistant": () => Response.json({ ok: true }) });
  await new Promise((r) => serveur.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${serveur.address().port}`;
  const code = async (chemin, options) => (await fetchReel(base + chemin, options)).status;
  assert.equal(await code("/"), 200);
  assert.equal(await code("/app/texte.js"), 200);
  for (const c of ["/.env.example", "/netlify/lib/registre.js", "/app/..%2fpackage.json", "/app/..%2foutils%2fclaude.mjs"]) assert.equal(await code(c), 404, c);
  assert.equal(await code("/api/assistant", { method: "POST", headers: { origin: "https://pirate.fr" } }), 403);
  assert.equal(await code("/api/assistant", { method: "POST", headers: { origin: base } }), 200);
  serveur.close();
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
  assert.deepEqual((await poster(embed, { textes: ["a"], usage: "document" }, connecte)).corps, { modele: MODELE, vecteurs: [[1, 0]] });
  assert.equal(vers("/v1/embeddings")[0].corps.input_type, "document");
  assert.equal((await poster(embed, { textes: ["a"] }, connecte)).code, 400);
  for (const textes of [[], "texte", Array(51).fill("a"), ["x".repeat(2001)], [3]]) {
    assert.equal((await poster(embed, { textes, usage: "document" }, connecte)).code, 400);
  }
  assert.equal(vers("/v1/embeddings").length, 1);
});

test("le detail des pannes ne sort pas du serveur", async () => {
  const bavard = creerAssistant(async () => { throw new Error("SECRET"); });
  const r1 = await poster(bavard, { question: "Q" });
  services["/rest/v1/documents"] = () => new Response("SECRET", { status: 429 });
  const r2 = await poster(assistant, { question: "Q" });
  for (const r of [r1, r2]) { assert.equal(r.code, 502); assert.doesNotMatch(r.brut, /SECRET/); }
});

test("les deux fonctions declarent une limite de requetes par visiteur", () => {
  for (const { path, rateLimit } of [configAssistant, configEmbed]) {
    assert.match(path, /^\/api\//);
    assert.ok(rateLimit.windowLimit <= 10 && rateLimit.windowSize <= 180);
    assert.ok(rateLimit.aggregateBy.includes("ip"));
  }
});

test("classement et metriques", () => {
  const docs = REGISTRE.slice(2, 4).map((d) => ({ ...d, embedding: d.embedding.vecteur }));
  assert.deepEqual(classer([1, 0], docs).map((d) => d.codification), ["C-3", "D-4"]);
  assert.deepEqual(resume([1, 2, 0, 4]), { rappel1: 0.25, rappel3: 0.5, mrr: (1 + 0.5 + 0.25) / 4 });
});

test("la page et le serveur visent la meme base, et les cas d'evaluation existent", async () => {
  const lire = (f) => readFile(new URL(`../${f}`, import.meta.url), "utf8");
  const page = await lire("app/base.js");
  assert.ok(page.includes(SUPABASE_URL) && page.includes(SUPABASE_KEY));
  const { documents, constats } = JSON.parse(await lire("donnees/demo.json"));
  const codes = documents.map((d) => d.codification);
  for (const c of constats) assert.ok(!c.documentId || documents.some((d) => d.id === c.documentId), `${c.numero} cite un document disparu`);
  for (const c of CAS) assert.ok(codes.includes(c.attendu), `${c.attendu} absent du corpus`);
});

test("les exemples enregistres ne citent que des passages reels du registre", async () => {
  const { documents } = JSON.parse(await readFile(new URL("../donnees/demo.json", import.meta.url), "utf8"));
  const resumeDe = (code) => documents.find((d) => d.codification === code)?.resume;
  assert.match(DATE_EXEMPLES, /^\d{4}-\d\d-\d\d$/);
  assert.equal(EXEMPLES.length, 4);
  for (const e of EXEMPLES) {
    assert.ok(e.reponse, `exemple sans réponse : ${e.question}`);
    assert.ok(e.sources.every(resumeDe));
    assert.ok(e.couverture === "absente" || e.citations.length, e.question);
    for (const c of e.citations) assert.ok(resumeDe(c.code).includes(c.extrait), c.extrait);
  }
});
