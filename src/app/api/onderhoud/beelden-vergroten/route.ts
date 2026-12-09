import { NextResponse } from "next/server";
import { isGeldigeCron } from "@/lib/cron-auth";
import { isGeldigOnderhoudToken } from "@/lib/onderhoud-token";
import { vergrootTeKleineBeelden } from "@/lib/beeldbank";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Stop met nieuwe rondes na deze tijd, zodat de laatste ronde nog binnen maxDuration past. */
const STOP_NA_MS = 200_000;

/**
 * Vergroot alle te kleine beelden in de beeldbank, in rondes van 25, tot ze op
 * zijn of de tijd bijna om is. Hetzelfde als steeds op "Te kleine beelden
 * vergroten" klikken in het beheer. Beveiligd met CRON_SECRET of een eenmalige
 * onderhoudssleutel (zie onderhoud_tokens). Antwoordt met wat er nog open staat.
 */
export async function POST(request: Request) {
  if (!isGeldigeCron(request) && !(await isGeldigOnderhoudToken(request, "beelden-vergroten"))) {
    return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  }
  const start = Date.now();
  let vergroot = 0;
  const mislukt = new Set<string>();
  let open = 0;
  let rondes = 0;
  do {
    const r = await vergrootTeKleineBeelden(25);
    rondes++;
    vergroot += r.vergroot;
    r.mislukt.forEach((c) => mislukt.add(c));
    open = r.open;
    // Niets meer gelukt in deze ronde: de rest mislukt steeds, dus stoppen.
    if (r.vergroot === 0) break;
  } while (open > 0 && Date.now() - start < STOP_NA_MS);
  return NextResponse.json({ vergroot, open, mislukt: [...mislukt], rondes });
}
