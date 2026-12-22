# Assistant conformité ISO

[![Tests](https://github.com/guillaumecohenmikula/assistant-conformite-iso/actions/workflows/tests.yml/badge.svg)](https://github.com/guillaumecohenmikula/assistant-conformite-iso/actions/workflows/tests.yml)

**Problème.** Suivre une certification ISO, c'est jongler entre des documents, des audits, des constats
et des actions à relancer, souvent dans des fichiers séparés.

**Solution.** Un registre unique et un assistant IA qui répond en surlignant le passage exact du document
qu'il cite, ou qui dit que le registre ne contient pas la réponse.

**Mon rôle.** Cadrage, conception et tests ; développement avec Claude Code.

**[Voir la démo](https://leapp-ia.netlify.app)** (version antérieure à ce dépôt, données et nomenclature fictives)

![Une question, la réponse de l'assistant et le document cité, passage surligné](docs/apercu.png)

---

# Pour aller plus loin

## Fonctionnement

```mermaid
flowchart LR
  N[Navigateur] -- question --> F[Fonction serverless]
  F -- vectorisation --> V[Voyage AI]
  F -- lecture --> B[(Registre Supabase)]
  F -- 3 documents les plus proches --> C[Claude]
  C -- réponse et extraits --> F
  F -- extraits vérifiés, coût --> N
```

- **Registre documentaire** : versions, alertes de révision, import et export CSV.
- **Audits et constats** : planning, plans d'actions, retards, taux de clôture.
- **Assistant** : réponse complète, partielle ou absente, passage cité surligné, coût réel affiché.
- **Poste de travail** : liste et fiche côte à côte, touche `/` pour poser une question, flèches pour
  parcourir une liste, une adresse par fiche (`#registre/PRO-INC-008`).
- **Accès** : lecture publique, écriture réservée au compte connecté, fil de discussion en temps réel.

## Mesurer la recherche

Un RAG ne vaut que ce que vaut sa recherche : si le bon document ne remonte pas, le modèle ne peut pas
répondre. `npm run eval` pose 24 questions et regarde à quel rang arrive le document attendu.

| Niveau (8 questions chacun) | En 1re place, avant → après | Dans les 3 premiers, avant → après |
|---|---|---|
| Facile : reprend les mots du document | 100 % → 100 % | 100 % → 100 % |
| Difficile : formulée comme un utilisateur | 63 % → 75 % | 88 % → 100 % |
| Contrôle : écrite avant de tester les améliorations | 100 % → 100 % | 100 % → 100 % |

*Décembre 2026. « Après » : question et documents signalés comme tels au modèle de vectorisation, registre
réindexé. Trois variantes comparées ; ajouter le titre du document au texte n'a pas aidé.*

Le gain porte sur une seule question dans les trois premiers, et les questions de contrôle ne le
confirment ni ne l'infirment : elles étaient déjà toutes réussies.

## Choix techniques

| Choix | Pourquoi |
|---|---|
| Recherche et rédaction côté serveur | Le navigateur n'envoie qu'une question : il ne peut imposer ni documents ni consignes |
| Citations contrôlées par le serveur | Un extrait n'est affiché que s'il figure mot pour mot dans un document fourni au modèle |
| Similarité calculée en mémoire | 18 documents : une base vectorielle n'apporterait rien. Au-delà de quelques centaines, passer à pgvector |
| Clés API dans des fonctions serverless | Rien de secret dans le navigateur |
| 10 requêtes par minute et par visiteur, question limitée à 500 caractères | L'adresse des fonctions est publique et chaque appel est facturé |
| Vectorisation réservée au compte connecté | Seule l'indexation en a besoin |
| Consigne : aucun conseil absent des documents | Un essai réel a montré que le modèle complétait la procédure de lui-même |
| Dates de démonstration recalées à l'affichage | Sans cela, tous les audits fictifs finiraient en retard. La base n'est pas modifiée |
| Clé Supabase visible dans la page | C'est la clé publique ; la protection vient des règles d'accès par ligne |

## Lancer le projet

```bash
cp .env.example .env         # ANTHROPIC_API_KEY et VOYAGE_API_KEY
npx netlify-cli dev --offline
npm test                     # 17 tests, API simulées
npm run eval                 # évaluation réelle, consomme quelques tokens Voyage
```

L'application lit la base de démonstration en lecture seule.

## Limites connues

- La recherche reste sensible à la formulation : la même question sans ses apostrophes a fait sortir le bon
  document des trois premiers.
- L'évaluation porte sur la recherche. Les extraits cités sont contrôlés, mais la fidélité du
  reste de la réponse n'est vérifiée qu'à la main.
- L'interface n'a pas de tests automatisés : seuls les règles métier, les dates et le CSV en ont.
- La limite de requêtes est appliquée par Netlify : elle n'agit pas en local.

## Stack

API Claude (Haiku 4.5), Voyage AI, Supabase (Postgres, authentification, temps réel), Netlify
Functions, JavaScript sans framework.
