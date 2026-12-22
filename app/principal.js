// Démarrage, navigation et connexion.
import { demander, dessinerAssistant, initAssistant, nouvelleQuestion } from "./assistant.js";
import { actions as actionsAudits, initActions, initAudits, nombreRetards } from "./audits.js";
import { $, db, message, tenter } from "./base.js";
import { charger, etat, surChangement } from "./donnees.js";
import { publier, supprimerMessage } from "./fil.js";
import { ouvrirFormulaire } from "./formulaire.js";
import { actions as actionsRegistre, initRegistre } from "./registre.js";
import { html } from "./texte.js";

const VUES = { demander: "Demander", registre: "Registre", actions: "Actions", audits: "Audits" };
const ACTIONS = {
  ...actionsRegistre, ...actionsAudits,
  "supprimer-message": async (id) => { if (confirm("Supprimer ce message ? C'est définitif.")) await supprimerMessage(id); },
};
const listes = {};
const lireAdresse = () => {
  const [vue, ...reste] = location.hash.slice(1).split("/");
  let id = reste.join("/");
  try { id = decodeURIComponent(id); } catch { /* adresse mal formée : on garde le texte brut */ }
  return VUES[vue] ? { vue, id } : { vue: "demander" };
};

function naviguer() {
  const { vue, id } = lireAdresse();
  for (const v of Object.keys(VUES)) $(`vue-${v}`).hidden = v !== vue;
  if (id) listes[vue]?.ouvrir(id);
  dessinerMenu();
}
function dessinerMenu() {
  const { vue } = lireAdresse(), n = nombreRetards();
  const compteurs = { registre: etat.documents.length, actions: n ? html`<span class="retards">${n} en retard</span>` : etat.constats.length, audits: etat.audits.length };
  $("nav").innerHTML = html`${Object.entries(VUES).map(([v, nom]) => html`<a href="#${v}" ${v === vue ? html`aria-current="page"` : ""}>${nom} <span>${compteurs[v]}</span></a>`)}`;
}
function dessiner() {
  document.body.classList.toggle("connecte", !!etat.utilisateur);
  $("compte").textContent = etat.utilisateur?.email ?? "";
  Object.values(listes).forEach((l) => l.dessiner());
  dessinerAssistant();
  dessinerMenu();
}

function connexion() {
  ouvrirFormulaire({
    titre: "Se connecter", aide: "Réservé au propriétaire du registre.", bouton: "Se connecter",
    champs: [{ n: "email", l: "E-mail", t: "email", requis: true, large: true }, { n: "password", l: "Mot de passe", t: "password", requis: true, large: true }],
    async action(v) {
      const { error } = await db.auth.signInWithPassword(v);
      if (error) throw new Error(error.status === 400 ? "E-mail ou mot de passe incorrect." : `Connexion impossible : ${error.message}`);
      message("Tu es connecté : tu vois les vraies dates et tu peux modifier.");
    },
  });
}

function ecouter() {
  addEventListener("hashchange", naviguer);
  $("question").addEventListener("submit", (e) => { e.preventDefault(); demander($("q").value); });
  $("connexion").addEventListener("click", connexion);
  $("deconnexion").addEventListener("click", () => tenter(() => db.auth.signOut()));
  document.addEventListener("click", (e) => {
    document.querySelectorAll("details.menu-actions[open]").forEach((d) => { if (!d.contains(e.target) || e.target.closest("button")) d.open = false; });
    const b = e.target.closest("[data-action]");
    if (b) tenter(() => ACTIONS[b.dataset.action](b.dataset.id));
    const m = e.target.closest("[data-montrer]")?.dataset.montrer;
    if (m === "retard") listes.actions.montrer({ segment: "retard" });
    if (m === "reviser") listes.registre.montrer({ coche: true });
    if (e.target.closest('#nav a[href="#demander"]') && lireAdresse().vue === "demander") nouvelleQuestion();
  });
  document.addEventListener("submit", (e) => {
    if (e.target.dataset.fil) { e.preventDefault(); tenter(() => publier(e.target)); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.target.closest("input, textarea, select, dialog")) { e.preventDefault(); $("q").select(); $("q").focus(); }
  });
}

try {
  await charger();
  $("vues").innerHTML = html`${Object.keys(VUES).map((v) => html`<section id="vue-${v}" class="vue" hidden></section>`)}`;
  initAssistant($("vue-demander"));
  listes.registre = initRegistre($("vue-registre"), tenter);
  listes.actions = initActions($("vue-actions"));
  listes.audits = initAudits($("vue-audits"));
  dessiner();
  surChangement(dessiner);
  ecouter();
  naviguer();
} catch (e) {
  console.error(e);
  $("vues").innerHTML = html`<p class="attente">Le registre ne s'ouvre pas. Vérifie ta connexion, puis recharge la page.</p>`;
}
