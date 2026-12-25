// Version locale : sert l'application et fait rédiger les réponses par Claude Code.
// npm run local, puis http://localhost:8801
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { config as configAssistant, creerAssistant } from "../netlify/functions/assistant.js";
import embed, { config as configEmbed } from "../netlify/functions/embed.js";
import { demander } from "./claude.mjs";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

// Un site ouvert dans un autre onglet ne doit pas pouvoir utiliser l'abonnement :
// seule la page servie ici peut interroger les fonctions.
export function memeSite({ host = "", origin }) {
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && origin === `http://${host}`;
}

export function creerServeur(routes) {
  return http.createServer(async (req, res) => {
    const chemin = new URL(req.url, "http://local").pathname;
    try {
      if (routes[chemin]) {
        if (!memeSite(req.headers)) { res.writeHead(403); return res.end("Refusé"); }
        const morceaux = [];
        for await (const m of req) morceaux.push(m);
        const rep = await routes[chemin](new Request(`http://${req.headers.host}${req.url}`, {
          method: req.method, headers: req.headers, body: morceaux.length ? Buffer.concat(morceaux) : undefined,
        }));
        res.writeHead(rep.status, Object.fromEntries(rep.headers));
        return res.end(await rep.text());
      }
      // Seuls la page et le dossier app/ sont servis : jamais un .env ni le code serveur.
      const fichier = resolve(RACINE, chemin === "/" ? "index.html" : `.${decodeURIComponent(chemin)}`);
      const type = chemin === "/" ? "text/html; charset=utf-8" : fichier.startsWith(resolve(RACINE, "app") + sep) && TYPES[extname(fichier)];
      if (!type) throw new Error("interdit");
      const contenu = await readFile(fichier);
      res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
      res.end(contenu);
    } catch { if (!res.headersSent) res.writeHead(404); res.end("Introuvable"); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 8801);
  creerServeur({ [configAssistant.path]: creerAssistant(demander), [configEmbed.path]: embed })
    .listen(port, "127.0.0.1", () => console.log(`Assistant conformité : http://localhost:${port}`));
}
