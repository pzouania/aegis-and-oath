-- Aegis and Oath — v0.3, étape 12 : classes Tank / DPS / Heal
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.

alter table public.personnages add column classe text;

-- Personnages existants : Tank s'ils ont Épée et bouclier, sinon DPS (modifiable ensuite sur le site)
update public.personnages
set classe = case
  when 'Épée et bouclier' in (coalesce(arme_1, ''), coalesce(arme_2, '')) then 'Tank'
  else 'DPS'
end;

alter table public.personnages alter column classe set not null;

-- Seulement les 3 classes autorisées
alter table public.personnages
  add constraint personnages_classe_check
  check (classe in ('Tank', 'DPS', 'Heal'));

-- Épée et bouclier = Tank obligatoire (seul cas de classe forcée)
alter table public.personnages
  add constraint personnages_epee_bouclier_tank
  check (
    classe = 'Tank'
    or 'Épée et bouclier' not in (coalesce(arme_1, ''), coalesce(arme_2, ''))
  );
