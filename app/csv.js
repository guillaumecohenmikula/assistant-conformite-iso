// CSV à la française : point-virgule, et BOM pour que les accents passent dans Excel.
const cellule = (v) => {
  const t = String(v ?? "");
  return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
};
export const ecrireCSV = (colonnes, lignes) =>
  "\ufeff" + [colonnes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n");

// Renvoie une liste d'objets { nom de colonne en minuscules : valeur }.
export function lireCSV(texte) {
  const lignes = [[]];
  let champ = "", cite = false;
  const finChamp = () => { lignes.at(-1).push(champ); champ = ""; };
  const t = texte.replace(/^\ufeff/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (cite) {
      if (c !== '"') champ += c;
      else if (t[i + 1] === '"') { champ += '"'; i++; } else cite = false;
    } else if (c === '"') cite = true;
    else if (c === ";") finChamp();
    else if (c === "\n") { finChamp(); lignes.push([]); } else if (c !== "\r") champ += c;
  }
  finChamp();
  const [entete, ...reste] = lignes;
  const cles = entete.map((h) => h.trim().toLowerCase());
  return reste
    .filter((l) => l.some((v) => v.trim()))
    .map((l) => Object.fromEntries(cles.map((cle, i) => [cle, (l[i] ?? "").trim()])));
}

export function telecharger(nom, texte) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texte], { type: "text/csv;charset=utf-8" }));
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
