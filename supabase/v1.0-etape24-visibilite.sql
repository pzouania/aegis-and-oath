-- Aegis and Oath — v1.0, étape 24 : ce que voient les membres et le staff
-- Staff = chef + officiers. À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- =========================================================
-- 1. Rôle de l'utilisateur connecté
-- =========================================================
create function public.mon_role()
returns text language sql stable security definer set search_path = '' as $$
  select m.role
  from public.membres m
  join public.profiles p on p.id = m.profil_id
  where p.auth_id = (select auth.uid())
$$;

create function public.est_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.mon_role() in ('chef', 'officier'), false)
$$;

revoke execute on function public.mon_role() from public, anon;
revoke execute on function public.est_staff() from public, anon;
grant execute on function public.mon_role() to authenticated;
grant execute on function public.est_staff() to authenticated;

-- =========================================================
-- 2. Présences : chacun voit les siennes, le staff voit toute la guilde
-- =========================================================
drop policy "Voir les présences de sa guilde" on public.presences;

create policy "Voir ses présences, ou toutes pour le staff"
  on public.presences for select to authenticated
  using (
    profil_id = (select public.mon_profil_id())
    or (
      (select public.est_staff())
      and evenement_id in (select id from public.evenements where guilde_id = (select public.ma_guilde_id()))
    )
  );

-- =========================================================
-- 3. Historique CP : chacun voit le sien, le staff voit toute la guilde
-- =========================================================
drop policy "Voir l'historique CP de sa guilde" on public.historique_cp;

create policy "Voir son historique CP, ou tous pour le staff"
  on public.historique_cp for select to authenticated
  using (
    profil_id = (select public.mon_profil_id())
    or (
      (select public.est_staff())
      and profil_id in (select profil_id from public.membres where guilde_id = (select public.ma_guilde_id()))
    )
  );

-- =========================================================
-- 4. Teamsheet : les colonnes groupe/place ne sont plus lisibles directement.
--    Elles passent par une fonction qui ne les donne aux membres qu'une fois publiée.
-- =========================================================
revoke select on public.inscriptions from authenticated;
grant select (evenement_id, profil_id, statut, role, inscrit_le) on public.inscriptions to authenticated;

create function public.teamsheets(p_evenements uuid[])
returns table (evenement_id uuid, profil_id uuid, groupe smallint, place smallint)
language sql stable security definer set search_path = '' as $$
  select i.evenement_id, i.profil_id, i.groupe, i.place
  from public.inscriptions i
  join public.evenements e on e.id = i.evenement_id
  where i.evenement_id = any (p_evenements)
    and i.groupe is not null
    and e.guilde_id = public.ma_guilde_id()
    and (public.est_staff() or e.teamsheet_message_id is not null)
$$;

revoke execute on function public.teamsheets(uuid[]) from public, anon;
grant execute on function public.teamsheets(uuid[]) to authenticated;

-- =========================================================
-- 5. Statistiques de la guilde pour tous (uniquement des chiffres globaux + le podium)
-- =========================================================
create function public.statistiques_guilde(p_jours integer)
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
    'courbe_cp', coalesce((select jsonb_agg(jsonb_build_object('jour', jour, 'cp', cp) order by jour) from (
                    select d::date as jour, round(avg(h.cp)) as cp
                    from generate_series(
                           greatest(v_debut, (select min(h2.enregistre_le) from public.historique_cp h2
                                            join public.membres m2 on m2.profil_id = h2.profil_id where m2.guilde_id = v_g))::date,
                           current_date, interval '1 day') as d
                    cross join public.membres m
                    cross join lateral (
                      select h.cp from public.historique_cp h
                      where h.profil_id = m.profil_id and h.enregistre_le < d + interval '1 day'
                      order by h.enregistre_le desc limit 1
                    ) h
                    where m.guilde_id = v_g
                    group by d) t), '[]'::jsonb)
  ) into resultat;

  return resultat;
end;
$$;

revoke execute on function public.statistiques_guilde(integer) from public, anon;
grant execute on function public.statistiques_guilde(integer) to authenticated;
