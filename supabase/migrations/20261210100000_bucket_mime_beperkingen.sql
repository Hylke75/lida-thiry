-- Toegestane bestandstypen en maximale grootte per opslag-bucket, afgestemd op wat
-- de site er werkelijk in zet. Supabase Storage dwingt dit af bij elke upload (ook
-- met de service-rolsleutel en via ondertekende upload-links).
--
-- Openbare buckets: de oudere migraties zetten dit al bij het aanmaken, maar met
-- "on conflict do nothing"; hier nog eens expliciet, zodat elk project gelijk is.
--   blog, nieuwsbrief: foto's uit de editors (JPG/PNG/GIF/WebP, max 5 MB) en de
--     gemaakte web-/miniversies (WebP/JPG/PNG, zie src/lib/media/verkleinen.ts).
--   media: de mediabibliotheek (max 10 MB), inclusief SVG (alleen de eigenaar mag
--     die uploaden, zie src/lib/media/beheer.ts) en ICO voor de favicon.
--   meetinstructies: foto's JPG/PNG/WebP, max 5 MB.
-- Privébuckets (stonden nog open voor elk type):
--   adviezen-pdf, facturen: alleen PDF's die de server maakt.
--   advies-beelden: beeldbank; uploads JPG/PNG/WebP tot 15 MB (MAX_UPLOAD_BYTES), de
--     gemaakte versies zijn JPG. TIFF blijft toegestaan voor de oude bronbeelden,
--     zodat scripts/beelden-kopieren.mjs ze nog naar het testproject kan kopiëren.
-- Bestaande bestanden blijven staan; dit geldt alleen voor nieuwe uploads.

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/gif', 'image/webp']
where id in ('blog', 'nieuwsbrief');

update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'
    ]
where id = 'media';

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'meetinstructies';

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['application/pdf']
where id = 'adviezen-pdf';

update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['application/pdf']
where id = 'facturen';

update storage.buckets
set file_size_limit = 15728640,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/tiff']
where id = 'advies-beelden';
