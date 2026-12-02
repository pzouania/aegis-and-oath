-- Aegis and Oath — v1.0, étape 25 : taux de présence moyen à la place du CP moyen
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor (après l'étape 24).

-- Taux de présence de chaque événement pointé : présents / membres déjà dans la guilde ce jour-là
create function public.taux_presence_evenements(p_guilde uuid, p_du timestamptz, p_au timestamptz)
returns table (debut timestamptz, taux numeric)
language sql stable security definer set search_path = '' as $$
  select e.debut, round(100.0 * s.venus / s.membres)
  from public.evenements e
  cross join lateral (
    select count(*) as membres,
           count(*) filter (where exists (
             select 1 from public.presences p
             where p.evenement_id = e.id and p.profil_id = m.profil_id and p.venu)) as venus
    from public.membres m
    where m.guilde_id = p_guilde and m.joined_at <= e.debut
  ) s
  where e.guilde_id = p_guilde and not e.annule and e.presences_pointees
    and e.debut >= p_du and e.debut < p_au and s.membres > 0
$$;

revoke execute on function public.taux_presence_evenements(uuid, timestamptz, timestamptz) from public, anon, authenticated;

create or replace function public.statistiques_guilde(p_jours integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_g uuid := public.ma_guilde_id();
  v_debut timestamptz := now() - make_interval(days => greatest(1, least(p_jours, 366)));
  resultat jsonb;
begin
  if v_g is null then return null; end if;

  select jsonb_build_object(
    'evenements', (select count(*) from public.evenements e
                   where e.guilde_id = v_g and not e.annule and e.debut between v_debut and now()),
    'pointes', (select count(*) from public.evenements e
                where e.guilde_id = v_g and not e.annule and e.presences_pointees and e.debut between v_debut and now()),
    'presents_moyens', (select round(avg(n)) from (
                          select count(*) filter (where p.venu) as n
                          from public.evenements e
                          left join public.presences p on p.evenement_id = e.id
                          where e.guilde_id = v_g and not e.annule and e.presences_pointees and e.debut between v_debut and now()
                          group by e.id) t),
    'par_type', coalesce((select jsonb_object_agg(type, n) from (
                   select e.type, count(*) as n from public.evenements e
                   where e.guilde_id = v_g and not e.annule and e.debut between v_debut and now()
                   group by e.type) t), '{}'::jsonb),
    'podium', coalesce((select jsonb_agg(x order by (x->>'taux')::int desc, (x->>'venus')::int desc) from (
                 select jsonb_build_object(
                          'pseudo', coalesce(pe.pseudo_jeu, pr.pseudo_discord, '?'),
                          'venus', s.venus, 'total', s.total,
                          'taux', round(100.0 * s.venus / s.total)) as x
                 from public.membres m
                 join public.profiles pr on pr.id = m.profil_id
                 left join public.personnages pe on pe.user_id = m.profil_id
                 cross join lateral (
                   select count(*) as total,
                          count(*) filter (where exists (
                            select 1 from public.presences p
                            where p.evenement_id = e.id and p.profil_id = m.profil_id and p.venu)) as venus
                   from public.evenements e
                   where e.guilde_id = v_g and not e.annule and e.presences_pointees
                     and e.debut between greatest(v_debut, m.joined_at) and now()
                 ) s
                 where m.guilde_id = v_g and s.total > 0 and s.venus > 0
                 order by round(100.0 * s.venus / s.total) desc, s.venus desc
                 limit 5) t), '[]'::jsonb),
    'courbe_presence', coalesce((select jsonb_agg(jsonb_build_object('date', t.debut, 'taux', t.taux) order by t.debut)
                                 from public.taux_presence_evenements(v_g, v_debut, now()) t), '[]'::jsonb),
    'taux_moyen', (select round(avg(t.taux)) from public.taux_presence_evenements(v_g, v_debut, now()) t),
    'taux_moyen_precedent', (select round(avg(t.taux))
                             from public.taux_presence_evenements(v_g, v_debut - (now() - v_debut), v_debut) t)
  ) into resultat;

  return resultat;
end;
$$;

grant execute on function public.statistiques_guilde(integer) to authenticated;
