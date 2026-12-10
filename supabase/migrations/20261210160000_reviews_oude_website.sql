-- Reviews van de oude website (lidathiry.nl/reviews/) en onderwerpen voor het
-- reviewsblok op pagina's.
--   bron        : 'website' (via het reviewformulier) of 'oude-website' (overgenomen).
--   onderwerpen : kleur / stijl / kleding / afstand (leeg = bepalen uit de tekst).
--   tekst_hash  : sha256 van de tekst, om dubbele overgenomen reviews te herkennen.
-- order_id, email en sterren waren al nullable; overgenomen reviews hebben ze niet
-- (op de oude site stonden geen sterren, en we verzinnen er geen bij).
alter table public.beoordelingen
  add column if not exists bron text not null default 'website',
  add column if not exists onderwerpen text[] not null default '{}',
  add column if not exists tekst_hash text;

alter table public.beoordelingen
  drop constraint if exists beoordelingen_bron_check;
alter table public.beoordelingen
  add constraint beoordelingen_bron_check check (bron in ('website', 'oude-website'));

alter table public.beoordelingen
  drop constraint if exists beoordelingen_onderwerpen_check;
alter table public.beoordelingen
  add constraint beoordelingen_onderwerpen_check
  check (onderwerpen <@ array['kleur', 'stijl', 'kleding', 'afstand']::text[]);

-- Eén keer per bron, naam en tekst (NULL-hashes van gewone reviews tellen niet mee).
create unique index if not exists beoordelingen_bron_naam_hash
  on public.beoordelingen (bron, naam, tekst_hash);
