// Fil de discussion attaché à une fiche (document, audit ou constat), mis à jour en temps réel.
import { ajouter, etat, supprimer } from "./donnees.js";
import { dateCourte, html } from "./texte.js";

const AUTEUR = "auteur-discussion";
const auteur = () => { try { return localStorage.getItem(AUTEUR) ?? ""; } catch { return ""; } };

export function fil(type, id) {
  const messages = etat.commentaires.filter((m) => m.type === type && m.cibleId === id).sort((a, b) => a.date.localeCompare(b.date));
  return html`<section class="bloc fil"><h3>Discussion</h3>
    ${messages.length ? html`<ul>${messages.map((m) => html`<li><b>${m.auteur}</b> <span class="doux">${dateCourte(m.date)}</span>
      <button class="lien petit auth-only" data-action="supprimer-message" data-id="${m.id}">Supprimer</button><p>${m.texte}</p></li>`)}</ul>` : html`<p class="doux">Aucun message.</p>`}
    <form class="auth-only" data-fil="${type}" data-cible="${id}">
      <input name="auteur" value="${auteur()}" placeholder="Ton nom" aria-label="Ton nom" required>
      <textarea name="texte" rows="2" placeholder="Écris un message" aria-label="Message" required></textarea><button class="second">Publier</button></form></section>`;
}

export async function publier(form) {
  const nom = form.auteur.value.trim(), texte = form.texte.value.trim();
  if (!nom || !texte) return;
  form.texte.value = "";
  try {
    localStorage.setItem(AUTEUR, nom);
  } catch { /* stockage indisponible : on publie quand même */ }
  try {
    await ajouter("commentaires", { id: crypto.randomUUID(), type: form.dataset.fil, cibleId: form.dataset.cible, auteur: nom, texte, date: new Date().toISOString() });
  } catch (e) {
    const zone = document.querySelector(`[data-cible="${form.dataset.cible}"] textarea`);
    if (zone) zone.value = texte; // le message n'est pas perdu
    throw e;
  }
}
export const supprimerMessage = (id) => supprimer("commentaires", id);
