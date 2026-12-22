// État de l'application : lecture, écriture et temps réel. Les vues lisent `etat` et s'abonnent.
import { db } from "./base.js";
import { recaler } from "./demo.js";
import { aujourdhui } from "./texte.js";

const COLONNES = {
  documents: "id,codification,nom,type,confidentialite,statut,localisation,datePublication,responsable,lien,versions,resume,created_at",
  audits: "*", constats: "*", commentaires: "*",
};
const TABLES = Object.keys(COLONNES);
const brutes = Object.fromEntries(TABLES.map((t) => [t, []]));

export const etat = { ...structuredClone(brutes), utilisateur: null };
const abonnes = [];
export const surChangement = (f) => abonnes.push(f);

function presenter() {
  for (const t of TABLES) etat[t] = etat.utilisateur ? brutes[t] : recaler(brutes[t], aujourdhui());
  abonnes.forEach((f) => f());
}

export async function charger() {
  const { data: { session } } = await db.auth.getSession();
  etat.utilisateur = session?.user ?? null;
  await Promise.all(TABLES.map(async (t) => {
    const { data, error } = await db.from(t).select(COLONNES[t]);
    if (error) throw new Error(`Lecture impossible (${t}) : ${error.message}`);
    brutes[t] = data;
  }));
  db.auth.onAuthStateChange((_, s) => {
    if (s?.user?.id === etat.utilisateur?.id) return;
    etat.utilisateur = s?.user ?? null;
    presenter();
  });
  db.channel("commentaires")
    .on("postgres_changes", { event: "*", schema: "public", table: "commentaires" }, ({ eventType, new: ajout, old }) => {
      brutes.commentaires = brutes.commentaires.filter((m) => m.id !== (ajout?.id ?? old.id));
      if (eventType !== "DELETE") brutes.commentaires.push(ajout);
      presenter();
    })
    .subscribe();
  presenter();
}

// Supabase ne signale pas une écriture refusée par les règles d'accès : il renvoie zéro ligne.
async function ecrire(requete) {
  const { data, error } = await requete;
  if (error) throw new Error(`Enregistrement impossible : ${error.message}`);
  if (!data.length) throw new Error("Enregistrement refusé : ta session a peut-être expiré, reconnecte-toi.");
  return data;
}

export async function ajouter(table, lignes) {
  const creees = await ecrire(db.from(table).insert(lignes).select(COLONNES[table]));
  const ids = creees.map((l) => l.id);
  brutes[table] = [...brutes[table].filter((l) => !ids.includes(l.id)), ...creees];
  presenter();
  return creees;
}
export async function modifier(table, id, changements) {
  const [ligne] = await ecrire(db.from(table).update(changements).eq("id", id).select(COLONNES[table]));
  brutes[table] = brutes[table].map((l) => (l.id === id ? ligne : l));
  presenter();
  return ligne;
}
export async function supprimer(table, id) {
  await ecrire(db.from(table).delete().eq("id", id).select("id"));
  brutes[table] = brutes[table].filter((l) => l.id !== id);
  presenter();
}

// Rend des documents trouvables par l'assistant : un vecteur par résumé.
export async function indexer(documents) {
  const { data: { session } } = await db.auth.getSession();
  const aFaire = documents.filter((d) => d.resume?.trim());
  for (let i = 0; i < aFaire.length; i += 50) {
    const lot = aFaire.slice(i, i + 50);
    const rep = await fetch("/api/embed", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ textes: lot.map((d) => d.resume), usage: "document" }),
    });
    const { vecteurs, erreur } = await rep.json().catch(() => ({}));
    if (!vecteurs) throw new Error(`Indexation impossible : ${erreur ?? `erreur ${rep.status}`}`);
    await Promise.all(lot.map((d, j) => ecrire(db.from("documents").update({ embedding: vecteurs[j] }).eq("id", d.id).select("id"))));
  }
  return aFaire.length;
}
