-- Aegis and Oath — v2.0, étape 30 : démarrage automatique du relais vocal
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- relais_auto  : l'événement démarre le relais 15 min avant (coché par défaut pour Siège et Guerre de guilde)
-- relais_lance : le démarrage automatique a déjà eu lieu (pas de second démarrage après un /relais arreter)
alter table public.evenements
  add column relais_auto boolean not null default false,
  add column relais_lance boolean not null default false;

-- Les sièges et guerres de guilde déjà prévus passent en relais automatique
update public.evenements
   set relais_auto = true
 where type in ('Siège', 'Guerre de guilde')
   and annule = false
   and debut > now();

create index evenements_relais_auto_idx on public.evenements (debut) where relais_auto and not relais_lance;
