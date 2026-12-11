-- Nieuwsbrief: automatische mail zodra een contact een bepaalde tag krijgt (zoals
-- de tag-trigger in Mailchimp). Het moment waarop een tag voor het eerst bij een
-- contact komt, wordt bijgehouden in nb_tag_momenten.

alter table public.nb_campagnes drop constraint if exists nb_campagnes_trigger_check;
alter table public.nb_campagnes
  add constraint nb_campagnes_trigger_check check (trigger in ('aanmelding', 'advies', 'tag'));
alter table public.nb_campagnes add column if not exists trigger_tag text;
alter table public.nb_campagnes drop constraint if exists nb_campagnes_trigger_tag_check;
alter table public.nb_campagnes
  add constraint nb_campagnes_trigger_tag_check check (trigger is distinct from 'tag' or coalesce(trim(trigger_tag), '') <> '');

create table if not exists public.nb_tag_momenten (
  contact_id uuid not null references public.nb_contacten(id) on delete cascade,
  tag text not null,
  op timestamptz not null default now(),
  primary key (contact_id, tag)
);
alter table public.nb_tag_momenten enable row level security;
create index if not exists nb_tag_momenten_tag_op on public.nb_tag_momenten (tag, op);

create or replace function public.nb_tags_bijhouden() returns trigger language plpgsql as $$
begin
  insert into public.nb_tag_momenten (contact_id, tag)
  select new.id, t
    from unnest(coalesce(new.tags, '{}')) as t
   where tg_op = 'INSERT' or not (t = any (coalesce(old.tags, '{}')))
  on conflict (contact_id, tag) do nothing;
  return new;
end;
$$;
drop trigger if exists trg_nb_tags_bijhouden on public.nb_contacten;
create trigger trg_nb_tags_bijhouden
  after insert or update of tags on public.nb_contacten
  for each row execute function public.nb_tags_bijhouden();

-- Kandidaten voor een automatische mail, nu ook voor de tag-trigger.
create or replace function public.nb_automatisering_kandidaten(
  p_campagne uuid,
  p_vanaf timestamptz,
  p_grens timestamptz,
  p_max integer
)
returns table (id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select k.id, k.email
    from public.nb_campagnes a
    join public.nb_contacten k on k.status = 'aangemeld'
   where a.id = p_campagne
     and a.soort = 'automatisch'
     and (
       -- Welkomstmail: na de aanmelding; niet voor geïmporteerde contacten.
       (a.trigger = 'aanmelding'
         and k.bron <> 'import'
         and k.bevestigd_op >= p_vanaf
         and k.bevestigd_op <= p_grens)
       or
       -- Na het advies: contacten met een afgerond advies in het venster.
       (a.trigger = 'advies'
         and exists (
           select 1
             from public.orders o
            where lower(trim(o.email)) = k.email
              and o.status = 'advies_verzonden'
              and o.afgerond_op >= p_vanaf
              and o.afgerond_op <= p_grens))
       or
       -- Na het krijgen van een tag (en die tag nog hebben).
       (a.trigger = 'tag'
         and a.trigger_tag = any (k.tags)
         and exists (
           select 1
             from public.nb_tag_momenten m
            where m.contact_id = k.id
              and m.tag = a.trigger_tag
              and m.op >= p_vanaf
              and m.op <= p_grens))
     )
     and not exists (
       select 1 from public.nb_verzendingen v where v.campagne_id = a.id and v.contact_id = k.id)
   order by k.bevestigd_op nulls last, k.id
   limit greatest(p_max, 0);
$$;
revoke execute on function public.nb_automatisering_kandidaten(uuid, timestamptz, timestamptz, integer) from public, anon, authenticated;
