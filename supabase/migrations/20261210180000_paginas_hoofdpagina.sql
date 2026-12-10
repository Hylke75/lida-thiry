-- Hoofdpagina (ouder) van een beheerbare pagina, voor de kennisbank-indeling:
-- kruimelpad (Home › Hoofdpagina › Pagina), het blok {onderliggende_paginas} en
-- "Meer over …" onderaan een onderliggende pagina. Het webadres blijft één
-- segment (/<slug>); de hoofdpagina bepaalt alleen de plek in de structuur.
--   hoofdpagina_id : de hoofdpagina, of null (een pagina op het hoogste niveau).
-- Wordt de hoofdpagina verwijderd, dan komen de onderliggende pagina's op het
-- hoogste niveau te staan. Kringlopen (A onder B onder A) controleert de server
-- bij het opslaan (lib/paginas/boom.ts); hier alleen: niet onder zichzelf.
alter table public.paginas
  add column if not exists hoofdpagina_id uuid null references public.paginas(id) on delete set null;

alter table public.paginas
  drop constraint if exists paginas_hoofdpagina_niet_zelf;
alter table public.paginas
  add constraint paginas_hoofdpagina_niet_zelf check (hoofdpagina_id is null or hoofdpagina_id <> id);

create index if not exists paginas_hoofdpagina on public.paginas (hoofdpagina_id);
