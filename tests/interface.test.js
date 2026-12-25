import { test } from "node:test";
import assert from "node:assert/strict";
import { html, lienSur, joursEntre, decaler, normaliser } from "../app/texte.js";
import { decalage, lienFictif, recaler } from "../app/demo.js";
import { ecrireCSV, lireCSV } from "../app/csv.js";
import { aReviser, enRetard, etatAudit, tauxCloture } from "../app/regles.js";

test("html echappe les valeurs, sauf ce qu'il a deja produit", () => {
  assert.equal(String(html`<b>${"<script>\"'"}</b>`), "<b>&lt;script&gt;&quot;&#39;</b>");
  assert.equal(String(html`<ul>${["a", "<"].map((x) => html`<li>${x}</li>`)}</ul>`), "<ul><li>a</li><li>&lt;</li></ul>");
  assert.equal(String(html`${null}${false}${undefined}${0}`), "0");
});

test("seuls les liens web sont cliquables", () => {
  assert.equal(lienSur("https://exemple.fr"), "https://exemple.fr");
  for (const v of ["javascript:alert(1)", " javascript:x", "data:text/html,x", "", null]) assert.equal(lienSur(v), "");
});

test("seules les adresses inventees de la demo sont fictives", () => {
  for (const v of ["https://exemple/pro-inc-008", "https://exemple"]) assert.equal(lienFictif(v), true);
  for (const v of ["https://exemple.fr/doc", "https://intranet/exemple/doc", "", null]) assert.equal(lienFictif(v), false);
});

test("les dates traversent les changements d'heure et d'annee", () => {
  assert.equal(joursEntre("2026-03-28", "2026-03-30"), 2);
  assert.equal(decaler("2026-12-31", 1), "2027-01-01");
  assert.equal(decaler("2026-07-02T09:15:00", 7), "2026-07-09T09:15:00");
  assert.equal(normaliser("Équipé"), "equipe");
});

test("la demo est recalee par semaines entieres, sans toucher aux donnees recentes", () => {
  assert.equal(decalage("2026-08-01"), 0);
  assert.equal(decalage("2026-12-22"), 112);
  assert.equal(decalage("2026-12-28"), 112);
  const ancien = { created_at: "2026-07-16T19:42:01", echeance: "2026-08-30", pilote: "Guil", versions: [{ dateMaj: "2026-01-01" }] };
  const recent = { created_at: "2026-12-01T00:00:00", echeance: "2026-12-30", pilote: "Guil" };
  const [a, r] = recaler([ancien, recent], "2026-12-22");
  assert.deepEqual([a.echeance, a.pilote, a.versions[0].dateMaj], ["2026-12-20", "C. Morel", "2026-04-23"]);
  assert.equal(r, recent);
  assert.equal(ancien.echeance, "2026-08-30", "l'original ne bouge pas");
});

test("un export CSV relu donne les memes valeurs", () => {
  const texte = ecrireCSV(["Nom", "Note"], [["a;b", 'dit "oui"\nligne 2'], ["é", ""]]);
  assert.deepEqual(lireCSV(texte), [{ nom: "a;b", note: 'dit "oui"\nligne 2' }, { nom: "é", note: "" }]);
});

test("regles : revision, retard, etat d'audit, cloture", () => {
  const J = "2026-12-22", doc = (statut, dateMaj) => ({ statut, versions: [{ dateMaj }] });
  assert.match(aReviser(doc("À signer", "2026-12-01"), J), /signer/);
  assert.match(aReviser(doc("Publié", "2023-10-30"), J), /3 ans/);
  assert.equal(aReviser(doc("Publié", "2024-10-30"), J), "");
  assert.equal(aReviser(doc("Archivé", "2010-01-01"), J), "");
  assert.equal(enRetard({ statut: "Ouvert", echeance: J }, J), false, "le jour meme n'est pas en retard");
  assert.equal(enRetard({ statut: "Ouvert", echeance: "2026-12-21" }, J), true);
  assert.equal(enRetard({ statut: "Soldé", echeance: "2026-01-01" }, J), false);
  assert.equal(etatAudit({ realise: "Non", datePlanifiee: "2026-12-01" }, J), "Date passée");
  assert.equal(tauxCloture([{ type: "NC", statut: "Soldé" }, { type: "PS", statut: "Ouvert" }, { type: "PF", statut: "Soldé" }]), 50);
  assert.equal(tauxCloture([]), 0);
});
