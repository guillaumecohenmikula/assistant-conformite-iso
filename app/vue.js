// Vue « liste et fiche » commune au registre, aux actions et aux audits :
// segments, filtres, recherche, tri par colonne, sélection à la souris ou aux flèches.
import { normaliser, html } from "./texte.js";

export function creerVue(racine, o) {
  const s = { segment: o.segmentDepart ?? o.segments[0].id, tri: o.tri, choix: null, liste: [] };
  racine.innerHTML = html`<div class="liste">
    <div class="tete"><div><h1>${o.titre}</h1><p class="doux" data-resume></p></div><div class="outils">${o.outils}</div></div>
    <div class="segments" role="group" aria-label="${o.titreSegments}"></div>
    <div class="filtres"><input type="search" placeholder="Filtrer la liste" aria-label="Filtrer la liste">
      ${o.filtres.map((f, i) => html`<select data-filtre="${i}" aria-label="${f.libelle}"></select>`)}
      ${o.bascule ? html`<label class="bascule"><input type="checkbox" data-bascule> <span></span></label>` : ""}</div>
    <div class="defile"><table><thead><tr>${o.colonnes.map((c, i) => html`<th class="${c.classe}" scope="col"><button data-tri="${i}">${c.titre}</button></th>`)}</tr></thead><tbody></tbody></table>
      <p class="vide" hidden>Rien ne correspond. <button class="lien" data-effacer>Effacer les filtres</button></p></div>
  </div><aside class="fiche" aria-label="Fiche"></aside>`;
  const q = (sel) => racine.querySelector(sel);
  const recherche = q('input[type="search"]'), corps = q("tbody"), fiche = q(".fiche"), bascule = q("[data-bascule]");
  const selects = [...racine.querySelectorAll("[data-filtre]")];

  function filtrer() {
    const mots = normaliser(recherche.value).split(/\s+/).filter(Boolean);
    const segment = o.segments.find((x) => x.id === s.segment);
    const { cle } = o.colonnes[s.tri.colonne];
    return o.donnees()
      .filter((x) => (!segment.test || segment.test(x))
        && (!bascule?.checked || o.bascule.test(x))
        && selects.every((el, i) => !el.value || [].concat(o.filtres[i].lire(x)).includes(el.value))
        && (!mots.length || mots.every((m) => normaliser(o.texte(x)).includes(m))))
      .sort((a, b) => {
        const [va, vb] = [cle(a), cle(b)];
        // Les valeurs vides restent en bas, quel que soit le sens du tri.
        if (!va !== !vb && typeof va === "string") return va ? -1 : 1;
        return s.tri.sens * (typeof va === "number" ? va - vb : String(va).localeCompare(String(vb), "fr", { numeric: true }));
      });
  }

  function dessinerFiche() {
    const x = o.donnees().find((y) => o.id(y) === s.choix);
    const brouillon = fiche.dataset.id === s.choix && fiche.querySelector("textarea");
    const saisie = brouillon && { texte: brouillon.value, actif: document.activeElement === brouillon };
    fiche.innerHTML = x ? o.fiche(x) : html`<p class="vide">Choisis une ligne pour ouvrir sa fiche.</p>`;
    if (fiche.dataset.id !== s.choix) fiche.scrollTop = 0;
    fiche.dataset.id = s.choix ?? "";
    const zone = fiche.querySelector("textarea");
    if (zone && saisie) { zone.value = saisie.texte; if (saisie.actif) zone.focus(); }
  }

  function dessiner() {
    const donnees = o.donnees();
    q("[data-resume]").textContent = o.resume();
    q(".segments").innerHTML = o.segments.map((x) => html`<button data-segment="${x.id}" aria-pressed="${x.id === s.segment}" ${x.couleur ? html`style="--c:${x.couleur}"` : ""}>${x.libelle} <span>${donnees.filter(x.test ?? (() => true)).length}</span></button>`).join("");
    if (bascule) q(".bascule span").textContent = `${o.bascule.libelle} (${donnees.filter(o.bascule.test).length})`;
    selects.forEach((el, i) => {
      const valeurs = [...new Set(donnees.flatMap(o.filtres[i].lire))].filter(Boolean).sort((a, b) => a.localeCompare(b, "fr"));
      const nom = o.filtres[i].nom ?? ((v) => v), garde = el.value;
      el.innerHTML = html`<option value="">${o.filtres[i].libelle}</option>${valeurs.map((v) => html`<option value="${v}">${nom(v)}</option>`)}`;
      el.value = valeurs.includes(garde) ? garde : "";
    });
    s.liste = filtrer();
    if (!s.choix || !donnees.some((x) => o.id(x) === s.choix)) {
      s.choix = s.liste[0] ? o.id(s.liste[0]) : null;
      q(".defile").scrollTop = 0;
    }
    racine.querySelectorAll("th").forEach((th, i) =>
      th.setAttribute("aria-sort", i !== s.tri.colonne ? "none" : s.tri.sens > 0 ? "ascending" : "descending"));
    const focus = document.activeElement?.closest("tr")?.dataset.id;
    corps.innerHTML = s.liste.map((x) => html`<tr data-id="${o.id(x)}" class="${o.id(x) === s.choix ? "choisie" : ""}">${o.colonnes.map((c, i) => html`<td class="${c.classe}">${i ? c.cellule(x) : html`<button class="ligne">${c.cellule(x)}</button>`}</td>`)}</tr>`).join("");
    if (focus) corps.querySelector(`tr[data-id="${CSS.escape(focus)}"] button`)?.focus({ preventScroll: true });
    q(".vide").hidden = s.liste.length > 0;
    dessinerFiche();
  }

  function choisir(id, { clavier } = {}) {
    s.choix = id;
    corps.querySelectorAll("tr").forEach((tr) => tr.classList.toggle("choisie", tr.dataset.id === id));
    const ligne = corps.querySelector(".choisie");
    if (clavier) ligne?.querySelector("button").focus({ preventScroll: true });
    ligne?.scrollIntoView({ block: "nearest" });
    dessinerFiche();
    history.replaceState(null, "", `#${o.nom}/${encodeURIComponent(id)}`);
  }

  function effacer() {
    recherche.value = "";
    selects.forEach((el) => (el.value = ""));
    if (bascule) bascule.checked = false;
    s.segment = "tous";
  }

  racine.addEventListener("click", (e) => {
    const b = e.target.closest("button"), tr = e.target.closest("tbody tr");
    if (b?.dataset.segment) { s.segment = b.dataset.segment; dessiner(); }
    else if (b?.dataset.tri) {
      const colonne = +b.dataset.tri;
      s.tri = { colonne, sens: s.tri.colonne === colonne ? -s.tri.sens : 1 };
      dessiner();
    } else if (b && "effacer" in b.dataset) { effacer(); dessiner(); }
    else if (tr) {
      choisir(tr.dataset.id);
      if (matchMedia("(max-width: 900px)").matches) fiche.scrollIntoView();
    }
  });
  corps.addEventListener("keydown", (e) => {
    const pas = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!pas) return;
    e.preventDefault();
    const suivante = s.liste[s.liste.findIndex((x) => o.id(x) === s.choix) + pas];
    if (suivante) choisir(o.id(suivante), { clavier: true });
  });
  recherche.addEventListener("input", dessiner);
  [...selects, bascule].forEach((el) => el?.addEventListener("change", dessiner));

  return {
    dessiner,
    choix: () => s.choix,
    affichees: () => s.liste,
    // Ouvre une fiche précise ; si les filtres la cachent, on les retire.
    ouvrir(id) {
      if (!o.donnees().some((x) => o.id(x) === id)) return;
      s.choix = id;
      if (!filtrer().some((x) => o.id(x) === id)) effacer();
      dessiner();
      corps.querySelector(".choisie")?.scrollIntoView({ block: "nearest" });
    },
    montrer({ segment, coche } = {}) {
      effacer();
      if (segment) s.segment = segment;
      if (coche && bascule) bascule.checked = true;
      s.choix = null;
      dessiner();
    },
  };
}

// Menu déroulant natif : <details> refermé au clic suivant (voir principal.js).
export const menu = (libelle, choix, classe = "") => html`<details class="menu-actions ${classe}"><summary>${libelle}</summary><div>${choix.map(([action, texte]) => html`<button data-action="${action}">${texte}</button>`)}</div></details>`;
