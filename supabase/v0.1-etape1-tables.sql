-- Aegis and Oath — v0.1 : profils et personnages (déjà exécuté au début du projet)

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_id text unique,
  pseudo_discord text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.personnages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  pseudo_jeu text not null check (char_length(pseudo_jeu) between 2 and 32),
  arme_1 text,
  arme_2 text,
  cp integer not null default 0 check (cp between 0 and 100000),
  updated_at timestamptz not null default now(),
  check (arme_1 is distinct from arme_2)
);

alter table public.profiles enable row level security;
alter table public.personnages enable row level security;

create policy "Lire son profil"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Gérer son personnage"
  on public.personnages for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.personnages to authenticated;
grant all on public.profiles, public.personnages to service_role;

create function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger personnages_updated_at
  before update on public.personnages
  for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, discord_id, pseudo_discord, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'provider_id',
    coalesce(
      new.raw_user_meta_data -> 'custom_claims' ->> 'global_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
