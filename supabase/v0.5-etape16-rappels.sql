-- Aegis and Oath — v0.5, étape 16 : rappels automatiques
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

alter table public.evenements
  add column rappel_60_envoye boolean not null default false,
  add column rappel_15_envoye boolean not null default false;
