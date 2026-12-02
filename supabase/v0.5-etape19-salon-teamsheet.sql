-- Aegis and Oath — v0.5, étape 19 : salon dédié aux teamsheets
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

-- Salon Discord où la guilde publie ses teamsheets (vide = sous l'annonce de l'événement)
alter table public.guildes add column salon_teamsheet_id text;

-- Salon où se trouve la teamsheet déjà publiée d'un événement (pour la mettre à jour)
alter table public.evenements add column teamsheet_channel_id text;
