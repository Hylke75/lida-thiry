import "server-only";
import { gunzipSync } from "node:zlib";
import type { adminClient } from "@/lib/supabase/admin";
import { backupStream, telTabellen } from "./maken";
import { controleerBackup, isGzip } from "./formaat";
import { downloadWaarschuwing, vergelijkMetLive } from "./vergelijk";

type SupabaseClient = ReturnType<typeof adminClient>;

/** Een zojuist gemaakte back-up hoort binnen het uur te zijn (ruim voor maxDuration). */
const MAX_LEEFTIJD_MS = 60 * 60 * 1000;
/** Na zoveel dagen zonder eigen download volgt een melding (de handleiding raadt wekelijks aan). */
export const MAX_DAGEN_ZONDER_DOWNLOAD = 14;

export interface BackupVerificatie {
  ok: boolean;
  fouten: string[];
  waarschuwingen: string[];
  /** Melding als de laatste eigen download te oud is (los van ok). */
  download: string | null;
  laatsteDownload: string | null;
  bytes: number;
  rijen: number;
  tabellen: number;
  duurMs: number;
}

/** Tijdstip van de laatste eigen download (logboek "backup.downloaden"), of null. */
async function laatsteDownload(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase
    .from("beheer_log")
    .select("op")
    .eq("actie", "backup.downloaden")
    .order("op", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Logboek lezen: ${error.message}`);
  return (data?.op as string | undefined) ?? null;
}

/**
 * Maakt een volledige back-up zoals de download in het beheer doet (zelfde code,
 * gzip-JSON), maar alleen in het geheugen: niets wordt opgeslagen en niets wordt
 * teruggezet. Daarna: uitpakken, JSON lezen, de structuur controleren
 * (controleerBackup) en per tabel vergelijken met de live aantallen.
 */
export async function verifieerBackup(supabase: SupabaseClient, nu: () => Date = () => new Date()): Promise<BackupVerificatie> {
  const start = Date.now();
  const leeg = { waarschuwingen: [], bytes: 0, rijen: 0, tabellen: 0 };
  const [download, laatste] = await laatsteDownload(supabase).then(
    (d) => [downloadWaarschuwing(d, nu(), MAX_DAGEN_ZONDER_DOWNLOAD), d] as const,
    (e: unknown) => [`Laatste download onbekend: ${e instanceof Error ? e.message : String(e)}`, null] as const,
  );

  let maakFout: unknown = null;
  let bytes: Uint8Array;
  try {
    const stream = backupStream(supabase, (e) => {
      maakFout = e;
    });
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (e) {
    const tekst = e instanceof Error ? e.message : String(maakFout ?? e);
    return { ok: false, fouten: [`Back-up maken mislukt: ${tekst}`], download, laatsteDownload: laatste, duurMs: Date.now() - start, ...leeg };
  }

  let data: unknown;
  try {
    if (!isGzip(bytes)) throw new Error("het bestand is geen gzip");
    data = JSON.parse(gunzipSync(bytes).toString("utf8"));
  } catch (e) {
    const tekst = e instanceof Error ? e.message : String(e);
    return {
      ok: false,
      fouten: [`Back-up niet leesbaar: ${tekst}`],
      download,
      laatsteDownload: laatste,
      duurMs: Date.now() - start,
      ...leeg,
      bytes: bytes.length,
    };
  }

  const controle = controleerBackup(data);
  const live = await telTabellen(supabase);
  const { fouten, waarschuwingen } = vergelijkMetLive(controle, live, { nu: nu(), maxLeeftijdMs: MAX_LEEFTIJD_MS });
  const tabellen = controle.ok ? controle.tabellen : [];
  return {
    ok: fouten.length === 0,
    fouten,
    waarschuwingen,
    download,
    laatsteDownload: laatste,
    bytes: bytes.length,
    rijen: tabellen.reduce((n, t) => n + t.inBestand, 0),
    tabellen: tabellen.length,
    duurMs: Date.now() - start,
  };
}
