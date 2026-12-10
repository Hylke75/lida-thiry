-- Blog: meerdere categorieën per bericht, net als op de oude WordPress-site.
--
-- blog_berichten.categorie blijft de hoofdcategorie (getoond op kaarten en in het
-- kruimelpad); blog_berichten.categorieen bevat álle categorieën van het bericht
-- (de hoofdcategorie altijd erbij). Filteren op /blog?categorie=X gebeurt op
-- categorieen; een hoofdcategorie toont ook de berichten van haar subcategorieën.
--
-- blog_categorieen: de lijst met categorieën, met hun plek in de boom (ouder),
-- de volgorde in het overzicht en de slug op de oude site (voor de oude adressen
-- /categorie/<slug>/ en /categorie/<ouder>/<kind>/).

alter table public.blog_berichten add column categorieen text[] not null default '{}';

update public.blog_berichten
   set categorieen = array[categorie]
 where categorie is not null and btrim(categorie) <> '';

create index blog_berichten_categorieen on public.blog_berichten using gin (categorieen);

-- De hoofdcategorie staat altijd ook in categorieen (ook als een oudere code-route
-- of een teruggezette back-up alleen categorie invult).
create function public.blog_hoofdcategorie_in_lijst() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.categorie is not null and btrim(new.categorie) <> '' and not (new.categorie = any(new.categorieen)) then
    new.categorieen := array_prepend(new.categorie, new.categorieen);
  end if;
  return new;
end;
$$;
revoke execute on function public.blog_hoofdcategorie_in_lijst() from public, anon, authenticated;

create trigger trg_blog_hoofdcategorie_in_lijst
  before insert or update of categorie, categorieen on public.blog_berichten
  for each row execute function public.blog_hoofdcategorie_in_lijst();

create table public.blog_categorieen (
  naam text primary key check (length(btrim(naam)) between 1 and 60),
  -- Slug op de oude site (lidathiry.nl/categorie/<wp_slug>/); leeg voor nieuwe categorieën.
  wp_slug text unique check (wp_slug is null or wp_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ouder text references public.blog_categorieen(naam) on update cascade on delete set null,
  volgorde integer not null default 0,
  aangemaakt_op timestamptz not null default now(),
  check (ouder is null or ouder <> naam)
);
alter table public.blog_categorieen enable row level security;

-- De categorieën van de oude site (stand december 2026); de synchronisatie met de
-- oude site werkt ze bij. Eerst de hoofdcategorieën (de subcategorieën verwijzen ernaar).
insert into public.blog_categorieen (naam, wp_slug, ouder) values
  ('Accessoires', 'accessoires', null),
  ('Boodschap van Lida', 'boodschap-lida', null),
  ('Figuurproblemen', 'probleemgebieden', null),
  ('Garderobemanagement', 'garderobemanagement', null),
  ('Gezicht en Beauty', 'beauty-en-gezichtsvormen', null),
  ('Imago', 'imago', null),
  ('Kledingcodes', 'kledingcodes', null),
  ('Kleuradvies online', 'kleuradvies-online', null),
  ('Kleuren dragen', 'kleuren-dragen', null),
  ('Lezersvragen', 'lezersvragen', null),
  ('Modetrends', 'modetrends', null),
  ('Ontdek zelf je kleurtype', 'analyseer-zelf-je-kleurtype', null),
  ('Persoonlijke stijl', 'persoonlijke-stijl', null),
  ('Stijladvies', 'stijladvies', null),
  ('Stijlmiddelen', 'stijlmiddelen', null),
  ('Winkelen', 'winkelen', null),
  ('Zeven bodytypes', 'bodytypes-en-kledingmodellen', null),
  ('Gezichtsvormen', 'gezichtsvormen', 'Gezicht en Beauty'),
  ('Kennis van stoffen', 'kennis-van-stoffen', 'Winkelen'),
  ('Make-up', 'make-up', 'Gezicht en Beauty')
on conflict (naam) do nothing;

-- Categorieën die al op de nieuwe site gebruikt worden maar (nog) niet in de lijst staan.
insert into public.blog_categorieen (naam)
select distinct btrim(categorie) from public.blog_berichten
 where categorie is not null and length(btrim(categorie)) between 1 and 60
on conflict (naam) do nothing;
