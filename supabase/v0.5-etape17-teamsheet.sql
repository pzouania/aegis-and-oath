-- Aegis and Oath — v0.5, étape 17 : teamsheet (groupes de 6 maximum)
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- 1. Place de chaque inscrit dans la teamsheet (groupe + emplacement 1 à 6)
alter table public.inscriptions
  add column groupe smallint check (groupe between 1 and 20),
  add column place smallint check (place between 1 and 6),
  add constraint inscriptions_groupe_et_place check ((groupe is null) = (place is null));

-- Un seul joueur par emplacement : c'est ce qui garantit 6 joueurs maximum par groupe
create unique index inscriptions_emplacement_unique
  on public.inscriptions (evenement_id, groupe, place)
  where groupe is not null;

-- 2. Nombre de groupes et message Discord de la teamsheet
alter table public.evenements
  add column nb_groupes smallint not null default 4 check (nb_groupes between 1 and 20),
  add column teamsheet_message_id text;

-- 3. Enregistre toute la teamsheet en une seule fois (appelée uniquement par le Worker)
create function public.enregistrer_teamsheet(p_evenement uuid, p_nb_groupes smallint, p_placements jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.inscriptions
  set groupe = null, place = null
  where evenement_id = p_evenement;

  update public.inscriptions i
  set groupe = (x ->> 'groupe')::smallint,
      place = (x ->> 'place')::smallint
  from jsonb_array_elements(p_placements) as x
  where i.evenement_id = p_evenement
    and i.profil_id = (x ->> 'profil_id')::uuid;

  update public.evenements set nb_groupes = p_nb_groupes where id = p_evenement;
end;
$$;

revoke execute on function public.enregistrer_teamsheet(uuid, smallint, jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_teamsheet(uuid, smallint, jsonb) to service_role;
