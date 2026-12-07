-- Aegis and Oath — v2.0, étape 26 : réglages shotcaller et état du relais vocal
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- 1. Réglages de la guilde
alter table public.guildes
  add column role_shotcaller_id text,
  add column salon_qg_id text,
  add column salon_reserve_id text,
  add column salons_groupes text[] not null default '{}'; -- salons vocaux des groupes 1 à 8

-- 2. État du relais vocal (un par guilde), écrit par le Worker et par le programme vocal
create table public.relais (
  guilde_id uuid primary key references public.guildes(id) on delete cascade,
  actif boolean not null default false,
  etat text not null default 'arrete',          -- arrete, demande, en_cours, erreur
  demarre_par text,                              -- identifiant Discord, ou 'auto'
  evenement_id uuid references public.evenements(id) on delete set null,
  demarre_le timestamptz,
  arret_prevu timestamptz,
  programme_vu_le timestamptz,                   -- dernier signe de vie du programme vocal
  message text,
  maj_le timestamptz not null default now()
);

alter table public.relais enable row level security;

create policy "Voir le relais de sa guilde"
  on public.relais for select to authenticated
  using (guilde_id = (select public.ma_guilde_id()));

grant select on public.relais to authenticated;
grant all on public.relais to service_role;
