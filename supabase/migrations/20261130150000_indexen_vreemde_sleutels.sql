-- Indexen op vreemde sleutels zonder index (Supabase-advies "unindexed foreign keys").
-- Versnelt joins en het verwijderen van de rij waarnaar verwezen wordt.
create index if not exists adviessecties_veld_sleutel_idx on public.adviessecties (veld_sleutel);
create index if not exists adviestypes_letter_idx on public.adviestypes (letter);
create index if not exists afspraken_relatie_id_idx on public.afspraken (relatie_id);
create index if not exists afspraken_soort_id_idx on public.afspraken (soort_id);
create index if not exists beelden_figuur_idx on public.beelden (figuur);
create index if not exists blog_ai_gebruik_bericht_id_idx on public.blog_ai_gebruik (bericht_id);
create index if not exists cadeaubon_bestellingen_kortingscode_id_idx on public.cadeaubon_bestellingen (kortingscode_id);
create index if not exists contact_berichten_relatie_id_idx on public.contact_berichten (relatie_id);
create index if not exists ffit_toewijzing_code_idx on public.ffit_toewijzing (code);
create index if not exists lichaamstypes_beeld_id_idx on public.lichaamstypes (beeld_id);
create index if not exists nb_verzendingen_contact_id_idx on public.nb_verzendingen (contact_id);
create index if not exists push_abonnementen_gebruiker_id_idx on public.push_abonnementen (gebruiker_id);
