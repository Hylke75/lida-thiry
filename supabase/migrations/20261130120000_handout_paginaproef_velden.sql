-- Hand-out volgens de schematische paginaproef (30-11-2026): elke hand-out krijgt
-- dezelfde vaste velden, per pagina gegroepeerd. Velden met "_beeld" zijn
-- fotovakken (de tekst is het bijschrift). Bestaande beelden verhuizen naar het
-- fotovak waar ze in de proef staan; voor elk type komt elk veld (leeg) klaar te staan.

-- 1. Velden: bestaande bijwerken, nieuwe toevoegen (volgorde = volgorde in de PDF).
--    Eerst de volgorde van de secties tijdelijk verschuiven (uniek per type).
update public.adviessecties set volgorde = volgorde + 1000;
update public.advies_velden set volgorde = volgorde + 1000;

insert into public.advies_velden (sleutel, kop, volgorde, groep, hulptekst) values
  ('profiel', 'Profiel', 1, 'Voorpagina', 'Onder de titel op de voorpagina, bijv. "Appel, lang en vol postuur".'),
  ('voorpagina_beeld', 'Foto voorpagina', 2, 'Voorpagina', 'Fotovak: een compleet kledingvoorbeeld (één beeld). De tekst is niet nodig.'),
  ('figuur_subtitel', 'Subtitel bij het figuurtype', 3, 'Je figuur', 'Onder de titel (de bijnaam van het figuur, bijv. De Appel). Eén korte zin.'),
  ('kenmerken', 'Je hebt', 5, 'Je figuur', 'Kenmerken van de klant, links onder de figuurillustratie; als opsomming (regels beginnend met "- ").'),
  ('silhouet', 'Persoonlijke introductie', 4, 'Je figuur', 'De introductie naast de figuurillustratie. Het beeld bij dit veld is de figuurillustratie.'),
  ('kledingplan', 'Je kledingplan', 6, 'Je figuur', 'Inleiding op het kledingplan.'),
  ('schouders', 'Je schouders', 7, 'Je figuur', null),
  ('bovenlichaam', 'Je bovenlichaam', 8, 'Je figuur', null),
  ('taille', 'Je taille en middenrif', 9, 'Je figuur', null),
  ('onderlichaam', 'Je onderlichaam', 10, 'Je figuur', null),
  ('kleuren', 'Je kleuren en dessins', 11, 'Kleuren en accessoires', null),
  ('sjaals', 'Je sjaals en sieraden', 12, 'Kleuren en accessoires', null),
  ('sieraden', 'Je sieraden', 13, 'Kleuren en accessoires', 'Optioneel: alleen als je sieraden apart wilt behandelen; komt na de sjaals.'),
  ('riemen', 'Je riemen en ceintuurs', 14, 'Kleuren en accessoires', null),
  ('schoenen_tassen_beeld', 'Foto schoenen en tassen', 15, 'Schoenen en tassen', 'Fotovak: voorbeelden van schoenen en tassen, boven de twee teksten. De tekst is het bijschrift (mag leeg).'),
  ('schoenen', 'Je schoenen', 16, 'Schoenen en tassen', 'Schoenenadvies (linkerkolom).'),
  ('tassen', 'Je tassen', 17, 'Schoenen en tassen', 'Tassenadvies (rechterkolom).'),
  ('broeken_subtitel', 'Subtitel broeken', 18, 'Broeken', 'Eén korte zin onder de titel, bijv. over de aanbevolen pasvorm.'),
  ('broeken', 'Je broeken', 19, 'Broeken', 'Broekadvies, het liefst in korte punten.'),
  ('broeken_beeld1', 'Foto broekmodellen', 20, 'Broeken', 'Fotovak links. De tekst is het bijschrift.'),
  ('broeken_beeld2', 'Foto complete kledingcombinaties', 21, 'Broeken', 'Fotovak rechts. De tekst is het bijschrift.'),
  ('rokken_subtitel', 'Subtitel rokken', 22, 'Rokken', 'Eén korte zin onder de titel, bijv. over rechte modellen en A-lijnen.'),
  ('rokken', 'Je rokken', 23, 'Rokken', 'Advies over rokmodellen, lengte en pasvorm.'),
  ('rokken_doen', 'Tip: doen', 24, 'Rokken', 'Tipvak links; als opsomming.'),
  ('rokken_vermijden', 'Tip: liever vermijden', 25, 'Rokken', 'Tipvak rechts; als opsomming.'),
  ('rokken_beeld1', 'Foto complete kledingcombinaties', 26, 'Rokken', 'Pagina "Rokken in beeld", bovenste fotovak. De tekst is het bijschrift.'),
  ('rokken_beeld2', 'Foto rokmodellen', 27, 'Rokken', 'Pagina "Rokken in beeld", onderste fotovak. De tekst is het bijschrift.'),
  ('tops_subtitel', 'Subtitel tops', 28, 'Tops', 'Eén korte zin onder de titel, bijv. over halslijnen, verticale details en stoffen.'),
  ('tops', 'Je tops', 29, 'Tops', 'Advies over de pasvorm, stoffen en modellen.'),
  ('tops_tip', 'Tip tops', 30, 'Tops', 'Tipvak onder de tekst, bijv. over de mouwlengte.'),
  ('tops_beeld1', 'Foto halslijnen en modellen', 31, 'Tops', 'Pagina "Tops in beeld", bovenste fotovak. De tekst is het bijschrift.'),
  ('tops_beeld2', 'Foto complete kledingcombinaties', 32, 'Tops', 'Pagina "Tops in beeld", onderste fotovak. De tekst is het bijschrift.'),
  ('jasjes_subtitel', 'Subtitel jasjes en mantels', 33, 'Jasjes en mantels', 'Eén korte zin onder de titel, bijv. over schouderlijn en stof.'),
  ('jasjes', 'Je jasjes en mantels', 34, 'Jasjes en mantels', 'Advies over pasvorm, stoffen en modellen.'),
  ('jasjes_tip', 'Tip jasjes en mantels', 35, 'Jasjes en mantels', 'Tipvak onder de tekst, bijv. over pasvorm en kleur.'),
  ('jasjes_beeld1', 'Foto open gedragen jasjes', 36, 'Jasjes en mantels', 'Pagina "Jasjes en mantels in beeld", fotovak links. De tekst is het bijschrift.'),
  ('jasjes_beeld2', 'Foto jasmodellen', 37, 'Jasjes en mantels', 'Pagina "Jasjes en mantels in beeld", fotovak rechts. De tekst is het bijschrift.'),
  ('jurken_subtitel', 'Subtitel jurken', 38, 'Jurken', 'Eén korte zin onder de titel, bijv. over de drie modellen.'),
  ('jurken', 'Je jurken', 39, 'Jurken', 'Algemeen jurkenadvies.'),
  ('jurken_model1', 'Jurkmodel 1', 40, 'Jurken', 'Bijv. "**Rechtvallende jurken** - …": begin met de modelnaam in vet.'),
  ('jurken_model2', 'Jurkmodel 2', 41, 'Jurken', 'Bijv. "**Wikkeljurken met een verhoogde taille** - …".'),
  ('jurken_model3', 'Jurkmodel 3', 42, 'Jurken', 'Bijv. "**Jurken met een O-lijn** - …".'),
  ('jurken_beeld', 'Foto jurkvoorbeelden', 43, 'Jurken', 'Pagina "Jurken in beeld": bijv. vier jurkvoorbeelden naast elkaar. De tekst is het bijschrift.')
on conflict (sleutel) do update
  set kop = excluded.kop, volgorde = excluded.volgorde, groep = excluded.groep,
      hulptekst = coalesce(excluded.hulptekst, public.advies_velden.hulptekst), bijgewerkt_op = now();

-- 2. Elk type krijgt elk veld (leeg als het er nog niet is).
insert into public.adviessecties (type_sleutel, veld_sleutel, volgorde, kop, tekst)
select t.sleutel, v.sleutel, v.volgorde + 1000, v.kop, ''
from public.adviestypes t cross join public.advies_velden v
where not exists (select 1 from public.adviessecties s where s.type_sleutel = t.sleutel and s.veld_sleutel = v.sleutel);

-- Hulpfunctie (alleen voor deze migratie): beelden van veld a naar veld b verplaatsen.
create or replace function pg_temp.verhuis(a text, b text, alleen_breed boolean default null, vanaf integer default 0)
returns void language sql as $$
  with bron as (
    select sb.sectie_id, sb.beeld_id, sb.volgorde, s.type_sleutel
    from public.sectie_beelden sb
    join public.adviessecties s on s.id = sb.sectie_id and s.veld_sleutel = a
    join public.beelden be on be.id = sb.beeld_id
    where sb.volgorde >= vanaf
      and (alleen_breed is null
           or (alleen_breed and coalesce(be.breedte::numeric / nullif(be.hoogte, 0), 0) >= 0.85)
           or (not alleen_breed and coalesce(be.breedte::numeric / nullif(be.hoogte, 0), 0) < 0.85))
  ), doel as (
    select bron.*, d.id as doel_id,
           (select coalesce(max(x.volgorde), -1) from public.sectie_beelden x where x.sectie_id = d.id)
             + row_number() over (partition by d.id order by bron.volgorde) as nieuwe_volgorde
    from bron join public.adviessecties d on d.type_sleutel = bron.type_sleutel and d.veld_sleutel = b
  ), weg as (
    delete from public.sectie_beelden sb using doel
    where sb.sectie_id = doel.sectie_id and sb.beeld_id = doel.beeld_id and sb.volgorde = doel.volgorde
  )
  insert into public.sectie_beelden (sectie_id, volgorde, beeld_id)
  select doel_id, nieuwe_volgorde, beeld_id from doel;
$$;

-- 3. Beelden naar hun fotovak.
--    Silhouet: de eerste blijft (figuurillustratie), de tweede wordt de voorpagina.
select pg_temp.verhuis('silhouet', 'voorpagina_beeld', null, 1);
select pg_temp.verhuis('schoenen', 'schoenen_tassen_beeld');
select pg_temp.verhuis('tassen', 'schoenen_tassen_beeld');
select pg_temp.verhuis('jurken', 'jurken_beeld');
--    Heeft een onderdeel zowel stroken (breed) als staande beelden, dan gaan de
--    stroken naar de modellen en de staande naar de kledingcombinaties; anders
--    gaat alles naar de modellen.
do $$
declare
  r record;
  gemengd boolean;
begin
  for r in select * from (values
      ('broeken', 'broeken_beeld1', 'broeken_beeld2'),
      ('rokken', 'rokken_beeld2', 'rokken_beeld1'),
      ('tops', 'tops_beeld1', 'tops_beeld2'),
      ('jasjes', 'jasjes_beeld2', 'jasjes_beeld1')) as v(veld, modellen, combinaties)
  loop
    -- per type beslissen: alleen bij gemengde beelden splitsen
    create temp table if not exists gemengde_types (type_sleutel text);
    truncate gemengde_types;
    insert into gemengde_types
      select s.type_sleutel from public.adviessecties s
      join public.sectie_beelden sb on sb.sectie_id = s.id
      join public.beelden be on be.id = sb.beeld_id
      where s.veld_sleutel = r.veld
      group by s.type_sleutel
      having bool_or(be.breedte::numeric / nullif(be.hoogte, 0) >= 0.85)
         and bool_or(be.breedte::numeric / nullif(be.hoogte, 0) < 0.85);
    -- staande beelden van gemengde types naar de kledingcombinaties
    with bron as (
      select sb.sectie_id, sb.beeld_id, sb.volgorde, s.type_sleutel
      from public.sectie_beelden sb
      join public.adviessecties s on s.id = sb.sectie_id and s.veld_sleutel = r.veld
      join public.beelden be on be.id = sb.beeld_id
      where s.type_sleutel in (select type_sleutel from gemengde_types)
        and be.breedte::numeric / nullif(be.hoogte, 0) < 0.85
    ), doel as (
      select bron.*, d.id as doel_id, row_number() over (partition by d.id order by bron.volgorde) - 1 as nv
      from bron join public.adviessecties d on d.type_sleutel = bron.type_sleutel and d.veld_sleutel = r.combinaties
    ), weg as (
      delete from public.sectie_beelden sb using doel
      where sb.sectie_id = doel.sectie_id and sb.beeld_id = doel.beeld_id and sb.volgorde = doel.volgorde
    )
    insert into public.sectie_beelden (sectie_id, volgorde, beeld_id) select doel_id, nv, beeld_id from doel;
    -- de rest naar de modellen
    perform pg_temp.verhuis(r.veld, r.modellen);
  end loop;
end $$;

-- 4. Volgorde van de secties = volgorde van het veld (eigen secties zonder veld achteraan).
update public.adviessecties s set volgorde = v.volgorde
from public.advies_velden v where v.sleutel = s.veld_sleutel;
with eigen as (
  select id, row_number() over (partition by type_sleutel order by volgorde) as n
  from public.adviessecties where veld_sleutel is null
)
update public.adviessecties s set volgorde = 100 + eigen.n from eigen where eigen.id = s.id;

-- 5. Profiel op de voorpagina: "Bijnaam, lengte en maat postuur" (bijv. "Appel, lang en vol postuur").
update public.adviessecties s set tekst =
  (select upper(left(x, 1)) || substr(x, 2)
     from (select regexp_replace(coalesce(nullif(trim(l.alias), ''), l.naam), '^(de|het)\s+', '', 'i') as x) b)
  || ', '
  || (array['kort', 'gemiddeld', 'lang'])[((t.categorie - 1) / 4) + 1]
  || ' en '
  || (array['tenger', 'gemiddeld', 'vol', 'plus'])[((t.categorie - 1) % 4) + 1]
  || ' postuur'
from public.adviestypes t join public.lichaamstypes l on l.code = t.letter
where s.type_sleutel = t.sleutel and s.veld_sleutel = 'profiel' and s.tekst = '';
