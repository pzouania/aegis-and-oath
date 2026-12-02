-- Aegis and Oath — v0.5, étape 20 : salon par défaut des événements créés depuis le site
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

alter table public.guildes add column salon_evenements_id text;
