// Fait rédiger la réponse par Claude Code, avec l'abonnement du compte connecté sur ce poste.
// Usage personnel et local uniquement : les conditions d'Anthropic interdisent de servir
// d'autres personnes avec un abonnement. La fonction mise en ligne n'importe jamais ce fichier.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const DELAI = 90_000;
// L'installateur officiel range Claude Code ici, sans toujours l'ajouter au PATH.
const INSTALLE = join(homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
const CLAUDE = process.env.CLAUDE_BIN || (existsSync(INSTALLE) ? INSTALLE : "claude");
const echec = (detail, pourUtilisateur) => Object.assign(new Error(detail), { pourUtilisateur });

// Une clé API présente dans l'environnement passerait avant l'abonnement et serait facturée : on la retire,
// avec tout autre réglage qui changerait le compte utilisé.
const GARDES = ["CLAUDE_CONFIG_DIR", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_GIT_BASH_PATH"];
export const sansCle = (env) => Object.fromEntries(Object.entries(env).filter(([nom]) =>
  GARDES.includes(nom) || !/^(ANTHROPIC|CLAUDE|VOYAGE)/i.test(nom)));

export function lireSortie(sortie) {
  let r;
  try { r = JSON.parse(sortie); } catch { throw echec(`Sortie illisible : ${sortie.slice(0, 300)}`); }
  if (/not logged in|\/login/i.test(r.result ?? "")) {
    throw echec(r.result, `Claude Code n'est pas connecté sur ce PC. Lance « ${CLAUDE} auth login » dans un terminal, puis réessaie.`);
  }
  if (r.is_error && /limit/i.test(r.result ?? "")) throw echec(r.result, "La limite d'usage de ton abonnement Claude est atteinte. Réessaie plus tard.");
  if (r.is_error || !r.structured_output) throw echec(`Claude Code : ${r.subtype} ${r.result ?? ""}`);
  return r.structured_output;
}

export const demander = (consigne, message, schema) => new Promise((ok, ko) => {
  // Aucun outil, aucun réglage ni connecteur personnel : Claude ne voit que la question et les documents.
  const enfant = spawn(CLAUDE, ["-p", "--model", "haiku", "--tools", "", "--strict-mcp-config",
    "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence",
    "--system-prompt", consigne, "--output-format", "json", "--json-schema", JSON.stringify(schema)],
  { cwd: tmpdir(), env: sansCle(process.env), timeout: DELAI, windowsHide: true });
  let sortie = "", erreurs = "";
  enfant.stdout.setEncoding("utf8").on("data", (t) => (sortie += t));
  enfant.stderr.setEncoding("utf8").on("data", (t) => (erreurs += t));
  enfant.on("error", (e) => ko(echec(e.message, "Claude Code est introuvable sur ce PC. Installe-le, puis réessaie.")));
  enfant.on("close", () => { try { ok(lireSortie(sortie || erreurs)); } catch (e) { ko(e); } });
  enfant.stdin.on("error", () => {}); // déjà signalé par « error » ou « close »
  enfant.stdin.end(message);
});
