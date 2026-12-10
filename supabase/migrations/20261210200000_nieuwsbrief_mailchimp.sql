-- Nieuwsbrief: werkt zoals Mailchimp op een paar punten die nog ontbraken.
--
-- 1. Onderdrukkingslijst: wie zich afmeldde, onbestelbaar bleek of klaagde en
--    daarna verwijderd wordt (recht op vergetelheid), komt niet via een import of
--    het adresboek terug op de lijst. Alleen een hash van het adres blijft bewaard.
-- 2. Zachte bounces (volle mailbox e.d.) worden geteld; na 5 keer telt het adres
--    als onbestelbaar (Mailchimp doet hetzelfde).
-- 3. De wachtrij wordt elke 10 minuten verwerkt (pg_cron), niet alleen één keer
--    per dag door de Vercel-cron. De aanroep gebruikt een sleutel uit de vault
--    (nb_wachtrij_token en nb_site_url); zonder die geheimen doet de taak niets.

create table if not exists public.nb_onderdrukt (
  hash text primary key,
  reden text not null check (reden in ('afgemeld', 'gebounced', 'klacht')),
  sinds timestamptz not null default now()
);
alter table public.nb_onderdrukt enable row level security;
comment on table public.nb_onderdrukt is
  'SHA-256 van verwijderde e-mailadressen die zich afmeldden, onbestelbaar waren of klaagden; blokkeert her-import.';

create or replace function public.nb_contact_vergeten() returns trigger language plpgsql as $$
begin
  update public.nb_verzendingen set email = 'verwijderd' where contact_id = old.id;
  if old.status in ('afgemeld', 'gebounced', 'klacht') then
    insert into public.nb_onderdrukt (hash, reden)
    values (encode(sha256(convert_to(lower(trim(old.email)), 'UTF8')), 'hex'), old.status)
    on conflict (hash) do nothing;
  end if;
  return old;
end;
$$;

alter table public.nb_contacten add column if not exists zachte_bounces integer not null default 0;

-- Telt een zachte bounce voor de verzending met dit Resend-id. Geeft de nieuwe
-- status van het contact terug (null als de mail niet bij een contact hoort).
create or replace function public.nb_zachte_bounce(p_resend_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contact uuid;
  v_status text;
begin
  select contact_id into v_contact from public.nb_verzendingen where resend_id = p_resend_id limit 1;
  if v_contact is null then
    return null;
  end if;
  update public.nb_contacten
     set zachte_bounces = zachte_bounces + 1,
         status = case when zachte_bounces + 1 >= 5 and status in ('aangemeld', 'onbevestigd') then 'gebounced' else status end
   where id = v_contact
  returning status into v_status;
  return v_status;
end;
$$;
revoke execute on function public.nb_zachte_bounce(text) from public, anon, authenticated;

-- Wie een mail opent of erop klikt, is weer bereikbaar: de teller begint opnieuw.
create or replace function public.nb_registreer_open(p_verzending uuid) returns void language sql as $$
  update public.nb_verzendingen
     set aantal_geopend = aantal_geopend + 1,
         geopend_op = coalesce(geopend_op, now())
   where id = p_verzending;
  update public.nb_contacten c
     set zachte_bounces = 0
    from public.nb_verzendingen v
   where v.id = p_verzending and c.id = v.contact_id and c.zachte_bounces > 0;
$$;

-- Wachtrij elke 10 minuten -----------------------------------------------------------

create extension if not exists pg_cron;

create or replace function public.nb_wachtrij_aanroepen()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
  v_url text;
begin
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'nb_wachtrij_token' limit 1;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'nb_site_url' limit 1;
  if v_token is null or v_url is null then
    return;
  end if;
  -- Alleen als er iets te doen is: iets in de wachtrij, een ingeplande campagne
  -- of een lopende campagne/A-B-test (zo blijft het stil als er niets gebeurt).
  if not exists (select 1 from public.nb_verzendingen where status in ('wachtrij', 'verwerken'))
     and not exists (select 1 from public.nb_campagnes where status in ('ingepland', 'bezig'))
     and not exists (select 1 from public.nb_campagnes where soort = 'automatisch' and actief) then
    return;
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/api/nb/wachtrij',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-onderhoud-token', v_token),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;
revoke execute on function public.nb_wachtrij_aanroepen() from public, anon, authenticated;

select cron.schedule('nb-wachtrij', '*/10 * * * *', 'select public.nb_wachtrij_aanroepen()');
