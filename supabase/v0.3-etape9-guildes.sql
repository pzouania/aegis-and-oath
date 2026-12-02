-- Aegis and Oath — v0.3, étape 9
-- Profils indépendants du site (inscription possible depuis Discord), guildes et membres.
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- =========================================================
-- 1. Profils : identifiés par Discord, liés au compte du site s'il existe
-- =========================================================
drop policy if exists "Lire son profil" on public.profiles;

alter table public.profiles drop constraint profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles
  add column auth_id uuid unique references auth.users(id) on delete set null;

-- Les profils déjà créés via le site gardent leur lien
update public.profiles set auth_id = id;

alter table public.profiles alter column discord_id set not null;

-- Connexion au site : crée le profil, ou le relie s'il a été créé par le bot
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (auth_id, discord_id, pseudo_discord, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'provider_id',
    coalesce(
      new.raw_user_meta_data -> 'custom_claims' ->> 'global_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (discord_id) do update
    set auth_id = excluded.auth_id,
        pseudo_discord = coalesce(excluded.pseudo_discord, public.profiles.pseudo_discord),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

-- =========================================================
-- 2. Guildes et membres (un joueur = une seule guilde)
-- =========================================================
create table public.guildes (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(nom) between 2 and 40),
  discord_guild_id text not null unique,
  created_at timestamptz not null default now()
);

create table public.membres (
  profil_id uuid primary key references public.profiles(id) on delete cascade,
  guilde_id uuid not null references public.guildes(id) on delete cascade,
  role text not null default 'membre' check (role in ('membre', 'officier', 'chef')),
  joined_at timestamptz not null default now()
);

create index membres_guilde_id_idx on public.membres (guilde_id);

-- =========================================================
-- 3. Fonctions utilisées par les règles de sécurité
-- =========================================================
create function public.mon_profil_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.profiles where auth_id = (select auth.uid())
$$;

create function public.ma_guilde_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select m.guilde_id
  from public.membres m
  join public.profiles p on p.id = m.profil_id
  where p.auth_id = (select auth.uid())
$$;

revoke execute on function public.mon_profil_id() from public, anon;
revoke execute on function public.ma_guilde_id() from public, anon;
grant execute on function public.mon_profil_id() to authenticated;
grant execute on function public.ma_guilde_id() to authenticated;

-- =========================================================
-- 4. Règles de sécurité (RLS)
-- =========================================================
alter table public.guildes enable row level security;
alter table public.membres enable row level security;

-- Profils : le sien + ceux des membres de sa guilde
create policy "Voir les profils de sa guilde"
  on public.profiles for select to authenticated
  using (
    id = (select public.mon_profil_id())
    or id in (select profil_id from public.membres where guilde_id = (select public.ma_guilde_id()))
  );

-- Personnages : lecture pour toute la guilde, modification uniquement du sien
drop policy if exists "Gérer son personnage" on public.personnages;

create policy "Voir les personnages de sa guilde"
  on public.personnages for select to authenticated
  using (
    user_id = (select public.mon_profil_id())
    or user_id in (select profil_id from public.membres where guilde_id = (select public.ma_guilde_id()))
  );

create policy "Créer son personnage"
  on public.personnages for insert to authenticated
  with check (user_id = (select public.mon_profil_id()));

create policy "Modifier son personnage"
  on public.personnages for update to authenticated
  using (user_id = (select public.mon_profil_id()))
  with check (user_id = (select public.mon_profil_id()));

create policy "Supprimer son personnage"
  on public.personnages for delete to authenticated
  using (user_id = (select public.mon_profil_id()));

-- Guilde et membres : visibles uniquement par les membres de la guilde
create policy "Voir sa guilde"
  on public.guildes for select to authenticated
  using (id = (select public.ma_guilde_id()));

create policy "Voir les membres de sa guilde"
  on public.membres for select to authenticated
  using (guilde_id = (select public.ma_guilde_id()));

-- Accès par l'API (la RLS filtre ensuite ligne par ligne)
grant select on public.guildes, public.membres to authenticated;
grant all on public.guildes, public.membres to service_role;

-- =========================================================
-- 5. Armes renommées
-- =========================================================
update public.personnages set arme_1 = 'Baguette' where arme_1 = 'Baguette et tome';
update public.personnages set arme_2 = 'Baguette' where arme_2 = 'Baguette et tome';
