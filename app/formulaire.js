// Un seul dialogue pour tous les formulaires, décrits par une liste de champs :
// { n: nom, l: libellé, t: type, o: options, requis, large, si: (valeurs) => affiché ? }
import { $ } from "./base.js";
import { html } from "./texte.js";

function champ({ n, l, t = "text", o, requis, large, aide, max }, valeur = "") {
  const attributs = html`name="${n}" id="f-${n}" ${requis ? html`required` : ""} ${max ? html`maxlength="${max}"` : ""}`;
  const options = (o ?? []).map((x) => (Array.isArray(x) ? x : [x, x]));
  const saisie =
    t === "select" ? html`<select ${attributs}>${options.map(([v, nom]) => html`<option value="${v}" ${v === valeur ? html`selected` : ""}>${nom}</option>`)}</select>`
    : t === "textarea" ? html`<textarea ${attributs} rows="3">${valeur}</textarea>`
    : t === "cases" ? html`<span class="cases">${options.map(([v, nom]) => html`<label><input type="checkbox" name="${n}" value="${v}" ${valeur.includes(v) ? html`checked` : ""}> ${nom}</label>`)}</span>`
    : html`<input type="${t}" ${attributs} value="${valeur}" ${t === "number" ? html`min="0" step="any"` : ""}>`;
  return html`<div class="champ ${large || t === "textarea" ? "large" : ""}" data-champ="${n}">
    <label ${t === "cases" ? "" : html`for="f-${n}"`}>${l}${requis ? "" : html` <span class="doux">(facultatif)</span>`}</label>${saisie}
    ${aide ? html`<small class="doux">${aide}</small>` : ""}</div>`;
}

// Suppression d'une fiche : il faut recopier son code, un clic de trop ne suffit pas.
export function confirmerSuppression({ code, nom, pertes, conseil, action }) {
  ouvrirFormulaire({
    titre: `Supprimer ${nom}`, bouton: "Supprimer définitivement", danger: true,
    aide: `${pertes.filter(Boolean).join(" ")} C'est définitif. ${conseil ?? ""}`,
    champs: [{ n: "code", l: `Recopie « ${code} » pour confirmer`, requis: true, large: true }],
    async action(v) {
      if (v.code.toLowerCase() !== code.toLowerCase()) throw new Error(`Ce n'est pas « ${code} » : rien n'a été supprimé.`);
      await action();
    },
  });
}

export function ouvrirFormulaire({ titre, aide, champs, valeurs = {}, bouton, danger, action }) {
  const boite = $("dialogue");
  boite.innerHTML = html`<form novalidate><h2>${titre}</h2>${aide ? html`<p class="doux">${aide}</p>` : ""}
    <div class="champs">${champs.map((c) => champ(c, valeurs[c.n] ?? undefined))}</div>
    <p class="erreur" role="alert"></p>
    <div class="actions"><button type="button" class="lien" data-fermer>Annuler</button><button class="go ${danger ? "danger" : ""}">${bouton}</button></div></form>`;
  const form = boite.querySelector("form");
  const lire = () => {
    const f = new FormData(form);
    return Object.fromEntries(champs.map((c) => [c.n, c.t === "cases" ? f.getAll(c.n) : String(f.get(c.n) ?? "").trim()]));
  };
  const visibilite = () => {
    const v = lire();
    for (const c of champs) if (c.si) {
      const visible = c.si(v);
      form.querySelector(`[data-champ="${c.n}"]`).hidden = !visible;
      form.elements[c.n].required = visible && !!c.requis;
    }
  };
  visibilite();
  form.addEventListener("change", visibilite);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const erreur = form.querySelector(".erreur"), go = form.querySelector(".go");
    const manquant = [...form.elements].find((x) => !x.validity.valid);
    if (manquant) {
      const { l } = champs.find((c) => c.n === manquant.name);
      erreur.textContent = manquant.validity.valueMissing ? `Remplis le champ « ${l} ».` : `Vérifie le champ « ${l} ».`;
      return manquant.focus();
    }
    go.disabled = true;
    erreur.textContent = "";
    try {
      await action(lire());
      boite.close();
    } catch (err) {
      console.error(err);
      erreur.textContent = err.message;
    } finally { go.disabled = false; }
  });
  form.querySelector("[data-fermer]").addEventListener("click", () => boite.close());
  boite.showModal();
}
