-- Geschiedenis per veld van een hand-out. Vóór elke overschrijving van een veld (opslaan, dezelfde tekst
-- in meerdere hand-outs opslaan, kopiëren naar andere hand-outs, leegmaken en terugzetten) bewaart de
-- server hoe het veld eruitzag: kop, tekst en de beelden in volgorde. Zo kan de beheerder in de editor
-- via "Eerdere versies" een oudere versie terugzetten. Per veld blijven alleen de nieuwste versies
-- bewaard (de app ruimt oudere op, zie src/lib/handout-versies.ts).
--
-- Bewust gekoppeld aan type + veld en niet aan de sectie: bij "Veld leegmaken" verdwijnt de sectie,
-- maar de geschiedenis moet blijven om hem terug te kunnen zetten. De beelden staan als lijst id's
-- (geen verwijzing): een beeld dat later uit de beeldbank is verwijderd, wordt bij terugzetten
-- overgeslagen. Alleen de service-rol kan erbij (RLS zonder policies).
create table public.handout_sectie_versies (
  id uuid primary key default gen_random_uuid(),
  type_sleutel text not null references public.adviestypes(sleutel) on delete cascade,
  veld_sleutel text not null,
  kop text not null default '',
  tekst text not null default '',
  beeld_ids uuid[] not null default '{}',
  -- Waren de beelden onderdeel van de wijziging? Dan zet terugzetten ook de beelden terug.
  met_beelden boolean not null default false,
  oorzaak text not null default 'opslaan'
    check (oorzaak in ('opslaan', 'meerdere', 'kopie', 'leegmaken', 'terugzetten')),
  gemaakt_door text,
  op timestamptz not null default now()
);

create index handout_sectie_versies_veld on public.handout_sectie_versies (type_sleutel, veld_sleutel, op desc);

alter table public.handout_sectie_versies enable row level security;
revoke all on public.handout_sectie_versies from anon, authenticated;
