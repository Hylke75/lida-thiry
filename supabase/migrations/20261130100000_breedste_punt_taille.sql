-- Lida (30-11-2026): bij de Appel (O) zit het breedste punt op taillehoogte.
-- De vraag "breedste punt in de spiegel" krijgt daarom het antwoord 'taille'.
alter table public.testresultaten drop constraint if exists testresultaten_breedste_punt_check;
alter table public.testresultaten
  add constraint testresultaten_breedste_punt_check
  check (breedste_punt in ('schouders', 'gelijk', 'heupen', 'taille'));
comment on column public.testresultaten.breedste_punt is
  'Breedste punt in de spiegel: schouders, gelijk, heupen of taille (Lida''s methode).';
