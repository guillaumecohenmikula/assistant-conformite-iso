-- Structure de la base et règles d'accès, à exécuter dans une base Supabase vide.
-- Les dates sont des textes ISO (AAAA-MM-JJ) : l'application les compare et les affiche telles quelles.

create table documents (
  id uuid primary key default gen_random_uuid(),
  codification text, nom text, type text, confidentialite text, statut text, localisation text,
  "datePublication" text, responsable text, lien text,
  versions jsonb default '[]',      -- [{ indice, dateMaj, description }], du plus ancien au plus récent
  resume text,                      -- le texte que lit l'assistant
  embedding jsonb,                  -- { modele, vecteur }
  created_at timestamptz default now()
);

create table audits (
  id uuid primary key default gen_random_uuid(),
  normes jsonb default '[]', "datePlanifiee" text, "dateRealisee" text, auditeur text, details text,
  duree text, commande text, salle text, realise text,
  created_at timestamptz default now()
);

create table constats (
  id uuid primary key default gen_random_uuid(),
  "auditId" text, numero text, type text, norme text, processus text, "documentId" text,
  constat text, risque text, causes text, action text, pilote text, statut text, echeance text,
  "dateRealisation" text, avancement text, preuve text, commentaire text,
  created_at timestamptz default now()
);

create table commentaires (
  id uuid primary key default gen_random_uuid(),
  type text,                        -- document, audit ou constat
  "cibleId" text, auteur text, texte text, date text,
  created_at timestamptz default now()
);

-- Comptes autorisés à modifier le registre. Aucune règle d'accès : la table n'est lisible
-- et modifiable que depuis l'administration Supabase.
create table editeurs (compte uuid primary key references auth.users on delete cascade);
alter table editeurs enable row level security;

create function est_editeur() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.editeurs where compte = (select auth.uid())) $$;

-- Lecture pour tous, écriture pour les seuls éditeurs.
do $$
declare t text;
begin
  foreach t in array array['documents', 'audits', 'constats', 'commentaires'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "lecture publique" on %I for select using (true)', t);
    execute format('create policy "ajout editeurs" on %I for insert to authenticated with check (est_editeur())', t);
    execute format('create policy "modif editeurs" on %I for update to authenticated using (est_editeur()) with check (est_editeur())', t);
    execute format('create policy "suppression editeurs" on %I for delete to authenticated using (est_editeur())', t);
  end loop;
end $$;

-- Fil de discussion en temps réel.
alter publication supabase_realtime add table commentaires;
