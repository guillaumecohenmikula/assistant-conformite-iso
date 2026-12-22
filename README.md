# Cockpit conformité : un assistant RAG qui cite ses sources

[![Tests](https://github.com/guillaumecohenmikula/cockpit-conformite-rag/actions/workflows/tests.yml/badge.svg)](https://github.com/guillaumecohenmikula/cockpit-conformite-rag/actions/workflows/tests.yml)

**Problème.** Suivre une certification ISO, c'est jongler entre des documents, des audits, des constats
et des actions à relancer, souvent dans des fichiers séparés.

**Solution.** Un registre unique, des tableaux de bord, et un assistant IA qui répond à partir des
documents du registre en citant ses sources, ou qui dit qu'il ne trouve pas.

**Mon rôle.** Cadrage, conception et tests ; développement avec Claude Code.

**[Voir la démo](https://leapp-ia.netlify.app)** (données et nomenclature fictives)

![Tableau de bord du cockpit](docs/apercu.png)

---

# Pour aller plus loin

## Fonctionnement

```mermaid
flowchart LR
  Q[Question] --> E[Vectorisation<br>Voyage AI]
  E --> S[Similarité cosinus<br>sur 18 documents]
  S -- 3 meilleurs --> C[Claude]
  C --> R[Réponse, sources et coût]
```

- **Registre documentaire** : versions, alertes de révision, import et export CSV.
- **Audits et constats** : planning, plans d'actions, retards, tableaux de bord cliquables.
- **Assistant** : réponse sourcée, avec le coût réel de chaque appel affiché.
- **Accès** : lecture publique, écriture réservée au compte connecté, fil de discussion en temps réel.

## Mesurer la recherche

Un RAG ne vaut que ce que vaut sa recherche : si le bon document ne remonte pas, le modèle ne peut pas
répondre. `npm run eval` mesure le rappel@1, le rappel@3 et le MRR sur 16 questions, en séparant :

- 8 questions faciles, qui reprennent les mots du document ;
- 8 questions difficiles, posées comme un utilisateur les poserait (« mon patron peut-il m'appeler à
  22h ? » doit trouver la directive télétravail).

Mesure de juillet 2026 : le bon document est dans les trois premiers pour les 8 questions faciles.
Les questions difficiles viennent d'être ajoutées et ne sont pas encore mesurées.

## Choix techniques

| Choix | Pourquoi |
|---|---|
| Similarité calculée dans le navigateur | 18 documents : une base vectorielle n'apporterait rien. Au-delà de quelques centaines, passer à pgvector |
| Clés API dans des fonctions serverless | Rien de secret dans le navigateur |
| Bornes côté serveur sur la question, les documents et les textes | L'adresse des fonctions est publique |
| Clé Supabase visible dans la page | C'est la clé publique ; la protection vient des règles d'accès par ligne |

## Lancer le projet

```bash
cp .env.example .env         # ANTHROPIC_API_KEY et VOYAGE_API_KEY
npx netlify-cli dev --offline
npm test                     # 6 tests, API simulées
npm run eval                 # évaluation réelle, consomme quelques tokens Voyage
```

L'application lit la base de démonstration en lecture seule.

## Limites connues

- Pas de limitation du nombre de requêtes par visiteur.
- Le navigateur transmet les documents à l'assistant : un usage réel ferait la recherche côté serveur.
- L'évaluation porte sur la recherche, pas encore sur la qualité des réponses rédigées.

## Stack

API Claude (Haiku 4.5), Voyage AI, Supabase (Postgres, authentification, temps réel), Netlify
Functions, JavaScript sans framework.
