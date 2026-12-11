-- create or replace in 20261210200000/20261211090000 zette de functies opnieuw neer zonder vast
-- search_path (dat wist de instelling uit 20261005180000). Opnieuw vastzetten, zoals de linter vraagt.
alter function public.nb_contact_vergeten() set search_path = public;
alter function public.nb_registreer_open(uuid) set search_path = public;
alter function public.nb_tags_bijhouden() set search_path = public;

-- Index op de verwijzing naar de bovenliggende categorie (linter: unindexed foreign key).
create index if not exists blog_categorieen_ouder_idx on public.blog_categorieen (ouder);
