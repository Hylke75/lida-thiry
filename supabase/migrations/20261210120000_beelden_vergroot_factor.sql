-- Hoeveel een beeld automatisch is vergroot (vergrootBeeld in src/lib/beeldbank.ts): doelformaat gedeeld
-- door het formaat van de bron op het 2:3-kader (2 = twee keer zo groot gemaakt). Hiermee toont de beeldbank
-- welke beelden "sterk vergroot" zijn en dus misschien wat wazig ogen.
-- Leeg bij beelden die nooit zijn vergroot en bij beelden die vóór deze migratie zijn vergroot (die tonen
-- alleen "vergroot", zonder factor). De waarde hoort bij de laatste vergroting en telt alleen zolang het
-- huidige bestand (pad) die vergroting is (eindigt op -vergroot.jpg).
alter table public.beelden
  add column if not exists vergroot_factor numeric
    check (vergroot_factor is null or vergroot_factor > 0);
