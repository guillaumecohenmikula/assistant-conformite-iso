// Connexion à la base et petits outils de page.
// La clé est publique : ce sont les règles d'accès par ligne qui protègent la base.
export const SUPABASE_URL = "https://glimlqyclhfzpdvsnulb.supabase.co";
export const SUPABASE_KEY = "sb_publishable_eZgQD9gNy1TrZ9mILrQD0g_KpqD-Xy6";
export const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

export const $ = (id) => document.getElementById(id);

let minuteur;
export function message(texte) {
  const m = $("message");
  m.textContent = texte;
  m.hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => (m.hidden = true), 5000);
}

// Lance une action et affiche son échec, sans jamais rester muet.
export async function tenter(action) {
  try { return await action(); } catch (e) { console.error(e); message(e.message); }
}
