-- Eenmalige, kortlevende sleutels voor onderhoudstaken die de ontwikkelaar
-- buiten de nachtelijke cron om start (bijvoorbeeld alle te kleine beelden in
-- één keer vergroten). Alleen de SHA-256 van de sleutel staat hier; de sleutel
-- zelf wordt nergens bewaard. Alleen de service-rol kan erbij (RLS zonder policies).
create table public.onderhoud_tokens (
  hash text primary key,
  doel text not null,
  geldig_tot timestamptz not null,
  aangemaakt_op timestamptz not null default now()
);

alter table public.onderhoud_tokens enable row level security;
revoke all on public.onderhoud_tokens from anon, authenticated;
