// Kopieert bestanden uit de opslag van het ene Supabase-project naar het andere,
// bijv. de hand-outbeelden van productie naar het testproject.
//
//   BRON_SUPABASE_URL=https://<productie-ref>.supabase.co \
//   BRON_SUPABASE_SERVICE_ROLE_KEY=<service-role-sleutel-productie> \
//   DOEL_SUPABASE_URL=https://<test-ref>.supabase.co \
//   DOEL_SUPABASE_SERVICE_ROLE_KEY=<service-role-sleutel-test> \
//   node scripts/beelden-kopieren.mjs
//
// Opties:
//   --buckets a,b   welke mappen (standaard: advies-beelden,meetinstructies)
//   --droog         alleen tellen wat er gekopieerd zou worden
//
// De bron wordt alleen gelezen. Bestanden die in het doel al bestaan worden
// overgeslagen, dus het script kan veilig opnieuw draaien na een onderbreking.
// Weigert als het doel gelijk is aan de bron of aan PRODUCTIE_SUPABASE_REF /
// PRODUCTIE_SUPABASE_URL. Klant-PDF's (adviezen-pdf) en facturen worden
// standaard niet gekopieerd: dat zijn persoonsgegevens.

import { createClient } from "@supabase/supabase-js";
import { pathToFileURL } from "node:url";
import { doelControle, refVan } from "./backup-terugzetten.mjs";

const STANDAARD_BUCKETS = ["advies-beelden", "meetinstructies"];
const TEGELIJK = 6;

/** Alle bestandspaden in een bucket, ook in submappen. */
export async function allePaden(supabase, bucket, map = "") {
  const paden = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(bucket).list(map, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`${bucket}/${map}: ${error.message}`);
    for (const item of data) {
      const pad = map ? `${map}/${item.name}` : item.name;
      // Mappen hebben geen id; het lege placeholder-bestand slaan we over.
      if (item.id === null) paden.push(...(await allePaden(supabase, bucket, pad)));
      else if (item.name !== ".emptyFolderPlaceholder") paden.push(pad);
    }
    if (data.length < 1000) break;
  }
  return paden;
}

/** Of naar dit doel geschreven mag worden. */
export function magKopieren(bronUrl, doelUrl, env) {
  if (refVan(bronUrl) === refVan(doelUrl)) return "Het doel is hetzelfde project als de bron.";
  if (doelControle(doelUrl, env) === "productie") return "Het doel is de productiedatabase.";
  return null;
}

async function hoofd() {
  const args = process.argv.slice(2);
  const droog = args.includes("--droog");
  const i = args.indexOf("--buckets");
  const buckets = i >= 0 ? String(args[i + 1] ?? "").split(",").filter(Boolean) : STANDAARD_BUCKETS;

  const { BRON_SUPABASE_URL: bronUrl, BRON_SUPABASE_SERVICE_ROLE_KEY: bronSleutel } = process.env;
  const { DOEL_SUPABASE_URL: doelUrl, DOEL_SUPABASE_SERVICE_ROLE_KEY: doelSleutel } = process.env;
  if (!bronUrl || !bronSleutel || !doelUrl || !doelSleutel) {
    console.error("Zet BRON_SUPABASE_URL, BRON_SUPABASE_SERVICE_ROLE_KEY, DOEL_SUPABASE_URL en DOEL_SUPABASE_SERVICE_ROLE_KEY (zie bovenaan dit script).");
    process.exit(1);
  }
  const weigering = magKopieren(bronUrl, doelUrl, process.env);
  if (weigering) {
    console.error(`GEWEIGERD: ${weigering}`);
    process.exit(2);
  }

  const opties = { auth: { persistSession: false } };
  const bron = createClient(bronUrl, bronSleutel, opties);
  const doel = createClient(doelUrl, doelSleutel, opties);

  let fouten = 0;
  for (const bucket of buckets) {
    const [bronPaden, doelPaden] = await Promise.all([allePaden(bron, bucket), allePaden(doel, bucket)]);
    const al = new Set(doelPaden);
    const te = bronPaden.filter((p) => !al.has(p));
    console.log(`${bucket}: ${bronPaden.length} bestanden, ${al.size} al aanwezig, ${te.length} te kopiëren${droog ? " (droog)" : ""}.`);
    if (droog) continue;

    let klaar = 0;
    const wachtrij = [...te];
    await Promise.all(
      Array.from({ length: TEGELIJK }, async () => {
        for (let pad = wachtrij.shift(); pad; pad = wachtrij.shift()) {
          const { data, error } = await bron.storage.from(bucket).download(pad);
          const up = error ? { error } : await doel.storage.from(bucket).upload(pad, data, { contentType: data.type || undefined, upsert: false });
          if (up.error) {
            fouten++;
            console.error(`  ${bucket}/${pad}: ${up.error.message}`);
          }
          if (++klaar % 100 === 0 || klaar === te.length) console.log(`  ${klaar}/${te.length}`);
        }
      }),
    );
  }
  console.log(fouten ? `Klaar met ${fouten} fout(en); draai het script opnieuw om de rest te proberen.` : "Klaar.");
  process.exit(fouten ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  hoofd().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
