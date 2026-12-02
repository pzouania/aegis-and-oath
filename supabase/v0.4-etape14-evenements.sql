-- Aegis and Oath — v0.4, étape 14 : événements et inscriptions (façon Raid-Helper)
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- =========================================================
-- 1. Événements
-- =========================================================
create table public.evenements (
  id uuid primary key default gen_random_uuid(),
  guilde_id uuid not null references public.guildes(id) on delete cascade,
  type text not null check (type in ('Siège', 'Guerre de guilde', 'Boss', 'Donjon', 'Autre')),
  titre text not null check (char_length(titre) between 2 and 80),
  description text check (char_length(description) <= 500),
  debut timestamptz not null,
  cp_min integer check (cp_min between 0 and 100000),
  limite_tank integer check (limite_tank between 0 and 100),
  limite_heal integer check (limite_heal between 0 and 100),
  limite_dps integer check (limite_dps between 0 and 100),
  ferme boolean not null default false,
  annule boolean not null default false,
  createur_id uuid references public.profiles(id) on delete set null,
  discord_channel_id text,
  discord_message_id text,
  created_at timestamptz not null default now()
);

create index evenements_guilde_debut_idx on public.evenements (guilde_id, debut);

-- =========================================================
-- 2. Inscriptions (une par joueur et par événement)
-- =========================================================
create table public.inscriptions (
  evenement_id uuid not null references public.evenements(id) on delete cascade,
  profil_id uuid not null references public.profiles(id) on delete cascade,
  statut text not null check (statut in ('present', 'retard', 'peut_etre', 'banc', 'absent')),
  role text check (role in ('Tank', 'DPS', 'Heal')),
  inscrit_le timestamptz not null default now(),
  primary key (evenement_id, profil_id)
);

-- =========================================================
-- 3. Sécurité : visible uniquement par les membres de la guilde
--    (les inscriptions depuis le site arriveront à l'étape 15)
-- =========================================================
alter table public.evenements enable row level security;
alter table public.inscriptions enable row level security;

create policy "Voir les événements de sa guilde"
  on public.evenements for select to authenticated
  using (guilde_id = (select public.ma_guilde_id()));

create policy "Voir les inscriptions de sa guilde"
  on public.inscriptions for select to authenticated
  using (
    evenement_id in (
      select id from public.evenements where guilde_id = (select public.ma_guilde_id())
    )
  );

grant select on public.evenements, public.inscriptions to authenticated;
grant all on public.evenements, public.inscriptions to service_role;
