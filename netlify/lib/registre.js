// Acces au registre de demonstration (Supabase). La cle est publique : ce sont les
// regles d'acces par ligne qui protegent la base (lecture pour tous, ecriture connectee).
export const SUPABASE_URL = "https://glimlqyclhfzpdvsnulb.supabase.co";
export const SUPABASE_KEY = "sb_publishable_eZgQD9gNy1TrZ9mILrQD0g_KpqD-Xy6";

export async function lireDocuments() {
  const rep = await fetch(
    `${SUPABASE_URL}/rest/v1/documents?select=codification,nom,resume,embedding&resume=not.is.null`,
    { headers: { apikey: SUPABASE_KEY } },
  );
  if (!rep.ok) throw new Error(`Lecture du registre : ${rep.status}`);
  return (await rep.json()).map((d) => ({
    ...d, embedding: typeof d.embedding === "string" ? JSON.parse(d.embedding) : d.embedding,
  }));
}

// Vrai si la requete porte une session valide du cockpit.
export async function estConnecte(req) {
  const autorisation = req.headers.get("authorization");
  if (!autorisation?.startsWith("Bearer ")) return false;
  const rep = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, authorization: autorisation },
  });
  return rep.ok;
}
