-- Aegis and Oath — v1.0, étape 22 : historique du Combat Power
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- 1. Une ligne à chaque changement de CP
create table public.historique_cp (
  id bigint generated always as identity primary key,
  profil_id uuid not null references public.profiles(id) on delete cascade,
  cp integer not null,
  enregistre_le timestamptz not null default now()
);

create index historique_cp_profil_date_idx on public.historique_cp (profil_id, enregistre_le);

-- 2. Point de départ : le CP actuel de chaque personnage
insert into public.historique_cp (profil_id, cp, enregistre_le)
select user_id, cp, updated_at from public.personnages;

-- 3. Enregistrement automatique (site, /cp, /perso, /inscription : tout passe par la table personnages)
create function public.noter_cp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.cp is distinct from old.cp then
    insert into public.historique_cp (profil_id, cp) values (new.user_id, new.cp);
  end if;
  return new;
end;
$$;

create trigger personnages_historique_cp
  after insert or update of cp on public.personnages
  for each row execute function public.noter_cp();

-- 4. Visible par le joueur et les membres de sa guilde
alter table public.historique_cp enable row level security;

create policy "Voir l'historique CP de sa guilde"
  on public.historique_cp for select to authenticated
  using (
    profil_id = (select public.mon_profil_id())
    or profil_id in (select profil_id from public.membres where guilde_id = (select public.ma_guilde_id()))
  );

grant select on public.historique_cp to authenticated;
grant all on public.historique_cp to service_role;
