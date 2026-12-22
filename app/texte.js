// Outils de texte et de dates, sans dépendance à la page.
const ENTITES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ENTITES[c]);

// html`...` échappe toutes les valeurs, sauf celles déjà produites par html`...`.
class Sur {
  constructor(texte) { this.texte = texte; }
  toString() { return this.texte; }
}
const rendu = (v) =>
  v instanceof Sur ? v.texte : Array.isArray(v) ? v.map(rendu).join("") : v == null || v === false ? "" : esc(v);
export const html = (morceaux, ...valeurs) =>
  new Sur(morceaux.reduce((texte, m, i) => texte + rendu(valeurs[i - 1]) + m));

// Seuls les liens web sont rendus cliquables (jamais javascript: ou data:).
export const lienSur = (v) => (/^https?:\/\//i.test(v ?? "") ? v : "");

export const normaliser = (v) => String(v ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const deux = (n) => String(n).padStart(2, "0");
export const aujourdhui = (d = new Date()) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
const utc = (iso) => Date.UTC(...iso.slice(0, 10).split("-").map((n, i) => (i === 1 ? n - 1 : +n)));
export const joursEntre = (debut, fin) => Math.round((utc(fin) - utc(debut)) / 864e5);
export const decaler = (iso, jours) =>
  iso ? new Date(utc(iso) + jours * 864e5).toISOString().slice(0, 10) + iso.slice(10) : iso;
export const dateCourte = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
export const dateLongue = (iso) =>
  iso ? new Date(utc(iso)).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) : "";
