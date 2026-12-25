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
  N[Navigateur] -- question --> F[Fonction serveur]
  F -- vectorisation --> V[Voyage AI, quota gratuit]
  F -- lecture --> B[(Registre Supabase)]
  F -- 3 documents les plus proches --> N
  F -. en local seulement .-> C[Claude Code, abonnement]
  C -. réponse et extraits, vérifiés .-> F
```

- **Registre documentaire** : versions, alertes de révision, import et export CSV.
- **Audits et constats** : planning, plans d'actions, retards, taux de clôture.
- **Assistant** : réponse complète, partielle, absente ou à vérifier, passage cité surligné.
- **Poste de travail** : liste et fiche côte à côte, touche `/` pour poser une question, flèches pour
  parcourir une liste, une adresse par fiche (`#registre/PRO-INC-008`).
- **Accès** : lecture publique, écriture réservée aux éditeurs, fil de discussion en temps réel.

## Un assistant sans crédit d'API

| | En ligne, pour tout visiteur | En local, pour le propriétaire |
|---|---|---|
| Questions d'exemple | Réponses rédigées par Claude, enregistrées et datées | Les mêmes |
| Autres questions | Les 3 documents les plus proches, et un bouton pour copier le tout vers son propre Claude | Réponse rédigée par Claude Code, avec l'abonnement du poste |

Un abonnement Claude ne peut pas servir les visiteurs d'un site : les [conditions
d'Anthropic](https://code.claude.com/docs/en/legal-and-compliance) l'interdisent. La fonction en ligne n'appelle
donc aucune IA rédactrice, et la version locale refuse toute demande venue d'un autre site.

## Mesurer la recherche

Un RAG ne vaut que ce que vaut sa recherche : si le bon document ne remonte pas, le modèle ne peut pas
répondre. `npm run eval` pose 24 questions et regarde à quel rang arrive le document attendu.

| Bon document en 1re place (dans les 3 premiers) | Facile | Difficile | Contrôle |
|---|---|---|---|
| Par les mots, sans IA | 100 % (100 %) | 0 % (0 %) | 25 % (50 %) |
| voyage-3.5-lite, première version | 100 % (100 %) | 63 % (88 %) | 100 % (100 %) |
| voyage-3.5-lite, question et documents signalés comme tels | 100 % (100 %) | 75 % (100 %) | 100 % (100 %) |
| **voyage-4-lite, version actuelle** | 100 % (100 %) | 88 % (100 %) | 100 % (100 %) |

*Décembre 2026, 8 questions par niveau. Facile : reprend les mots du document. Difficile : formulée comme un
utilisateur. Contrôle : écrite avant de tester les améliorations. `npm run eval` recalcule la première et la
dernière ligne.*

Un écart de 12 points représente une seule question : ces mesures départagent bien les mots et le sens,
beaucoup moins deux modèles proches.

## Choix techniques

| Choix | Pourquoi |
|---|---|
| Recherche côté serveur | Le navigateur n'envoie qu'une question : il ne peut imposer ni documents ni consignes |
| Citations contrôlées | Un extrait n'est affiché que s'il figure mot pour mot dans un document fourni au modèle. S'il n'en reste aucun, la réponse est marquée « à vérifier » |
| Claude Code sans outil ni réglage personnel | Il ne voit que la question et les documents. Toute clé API est retirée de son environnement, sinon elle serait facturée |
| Recherche par les mots en secours | Le quota gratuit de Voyage est limité à 3 appels par minute : au-delà, l'assistant répond moins bien et le signale, au lieu de tomber en panne |
| Nom du modèle enregistré avec chaque vecteur | Deux modèles ne se comparent pas : un index périmé est ignoré, puis recalculé en mémoire |
| Similarité calculée en mémoire | 18 documents : une base vectorielle n'apporterait rien. Au-delà de quelques centaines, passer à pgvector |
| Suppression à confirmer en recopiant le code | Une fiche a été supprimée par erreur pendant les essais. Ses messages partent maintenant avec elle |
| Dates de démonstration recalées à l'affichage | Sans cela, tous les audits fictifs finiraient en retard. La base n'est pas modifiée |
| Clé Supabase visible dans la page | C'est la clé publique ; la protection vient des [règles d'accès](supabase/schema.sql) |

## Lancer le projet

Il faut Node 22.9 ou plus récent. Pour les réponses rédigées, il faut aussi [Claude Code](https://code.claude.com),
connecté à un abonnement.

```bash
npm run local                # http://localhost:8801
npm test                     # 23 tests, services simulés
npm run eval                 # évaluation réelle, demande une clé Voyage
```

Une clé Voyage dans `.env` (modèle : `.env.example`) active la recherche par le sens. L'application lit la
base de démonstration en lecture seule ; `supabase/schema.sql` permet de créer la tienne.

## Limites connues

- L'évaluation porte sur la recherche. Les extraits cités sont contrôlés, mais la fidélité du
  reste de la réponse n'est vérifiée qu'à la main.
- En secours, la recherche par les mots échoue sur presque toutes les questions formulées librement.
- L'interface n'a pas de tests automatisés : seuls les règles métier, les dates et le CSV en ont.
- La limite de 10 requêtes par minute et par visiteur est appliquée par Netlify : elle n'agit pas en local.

## Stack

Claude Code (Haiku), Voyage AI, Supabase (Postgres, authentification, temps réel), Netlify Functions,
JavaScript sans framework.
