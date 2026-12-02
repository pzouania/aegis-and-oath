-- Aegis and Oath — v0.5, étape 18 : suivi des présences réelles
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- Une ligne par joueur pointé (inscrit ou non) : venu ou pas
create table public.presences (
  evenement_id uuid not null references public.evenements(id) on delete cascade,
  profil_id uuid not null references public.profiles(id) on delete cascade,
  venu boolean not null,
  pointe_par uuid references public.profiles(id) on delete set null,
  pointe_le timestamptz not null default now(),
  primary key (evenement_id, profil_id)
);

alter table public.evenements
  add column presences_pointees boolean not null default false;

-- Visible par les membres de la guilde ; écriture uniquement par le Worker
alter table public.presences enable row level security;

create policy "Voir les présences de sa guilde"
  on public.presences for select to authenticated
  using (
    evenement_id in (
      select id from public.evenements where guilde_id = (select public.ma_guilde_id())
    )
  );

grant select on public.presences to authenticated;
grant all on public.presences to service_role;

-- Enregistre tout le pointage d'un événement en une seule fois
create function public.enregistrer_presences(p_evenement uuid, p_pointeur uuid, p_presences jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.presences where evenement_id = p_evenement;

  insert into public.presences (evenement_id, profil_id, venu, pointe_par)
  select p_evenement, (x ->> 'profil_id')::uuid, (x ->> 'venu')::boolean, p_pointeur
  from jsonb_array_elements(p_presences) as x;

  update public.evenements set presences_pointees = true where id = p_evenement;
end;
$$;

revoke execute on function public.enregistrer_presences(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_presences(uuid, uuid, jsonb) to service_role;
