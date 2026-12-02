-- Aegis and Oath — v0.5, étape 17 bis : noms des groupes de la teamsheet
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor (après l'étape 17).

alter table public.evenements
  add column noms_groupes text[] not null default '{}';

-- La fonction d'enregistrement reçoit maintenant aussi les noms des groupes
drop function public.enregistrer_teamsheet(uuid, smallint, jsonb);

create function public.enregistrer_teamsheet(p_evenement uuid, p_nb_groupes smallint, p_noms text[], p_placements jsonb)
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

  update public.evenements
  set nb_groupes = p_nb_groupes, noms_groupes = p_noms
  where id = p_evenement;
end;
$$;

revoke execute on function public.enregistrer_teamsheet(uuid, smallint, text[], jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_teamsheet(uuid, smallint, text[], jsonb) to service_role;
