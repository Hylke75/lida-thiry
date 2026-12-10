import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { likeLetterlijk } from "@/lib/zoeken/regels";
import type { KlantAfspraak, KlantCadeaubon, KlantCreditnota, KlantReview } from "@/lib/relaties/klant-tijdlijn";

// Extra gegevens voor de tijdlijn van één relatie: afspraken, reviews, cadeaubonnen en creditnota's.
// Gekoppeld op relatie-id (afspraken) en/of e-mailadres, en via de bestellingen van deze persoon.
// Onderdelen waar de beheerder geen recht op heeft, worden niet eens opgehaald.

export interface KlantExtra {
  afspraken: KlantAfspraak[];
  reviews: KlantReview[];
  cadeaubonnen: KlantCadeaubon[];
  creditnotas: KlantCreditnota[];
}

type Rij = Record<string, unknown>;
const REVIEW_VELDEN = "id, status, sterren, uitgenodigd_op, ingevuld_op";
const BON_VELDEN =
  "id, koper_naam, koper_email, ontvanger_naam, ontvanger_email, bedrag_cent, valuta, status, aangemaakt_op, betaald_op, verzonden_op";
const AFSPRAAK_VELDEN =
  "id, start_op, status, aangemaakt_op, aanbetaling_cent, betaald_op, terugbetaald_cent, soort:afspraak_soorten(naam)";
const niets: Promise<Rij[]> = Promise.resolve([]);

/** Rijen van een query, of [] bij een fout (de pagina moet blijven werken). */
async function rijen(p: PromiseLike<{ data: unknown; error: { message: string } | null }>, wat: string): Promise<Rij[]> {
  const { data, error } = await p;
  if (error) {
    console.error(`Tijdlijn: ${wat} lezen mislukt`, error.message);
    return [];
  }
  return (data ?? []) as Rij[];
}

function uniek<T extends { id: string }>(lijst: T[]): T[] {
  return [...new Map(lijst.map((x) => [x.id, x])).values()];
}

export async function klantExtra(opts: {
  relatieId: string;
  email: string | null;
  orderIds: readonly string[];
  mag: { afspraken: boolean; reviews: boolean; cadeaubonnen: boolean; bestellingen: boolean };
}): Promise<KlantExtra> {
  const supabase = adminClient();
  const email = opts.email?.trim().toLowerCase() || null;
  const ids = opts.orderIds.slice(0, 100);
  // Tussen dubbele aanhalingstekens in een or()-filter, zodat komma's en punten het filter niet breken.
  const geciteerd = `"${(email ?? "").replace(/["\\]/g, "")}"`;

  const [afsprakenOpId, afsprakenOpEmail, reviewsOpEmail, reviewsOpOrder, bonnen] = await Promise.all([
    opts.mag.afspraken
      ? rijen(
          supabase
            .from("afspraken")
            .select(AFSPRAAK_VELDEN)
            .eq("relatie_id", opts.relatieId)
            .limit(100),
          "afspraken",
        )
      : niets,
    opts.mag.afspraken && email
      ? rijen(
          supabase
            .from("afspraken")
            .select(AFSPRAAK_VELDEN)
            .eq("email", email)
            .limit(100),
          "afspraken",
        )
      : niets,
    opts.mag.reviews && email
      ? rijen(
          supabase.from("beoordelingen").select(REVIEW_VELDEN).ilike("email", likeLetterlijk(email)).limit(50),
          "reviews",
        )
      : niets,
    opts.mag.reviews && ids.length
      ? rijen(supabase.from("beoordelingen").select(REVIEW_VELDEN).in("order_id", ids).limit(50), "reviews")
      : niets,
    opts.mag.cadeaubonnen && email
      ? rijen(
          supabase
            .from("cadeaubon_bestellingen")
            .select(BON_VELDEN)
            .or(`koper_email.eq.${geciteerd},ontvanger_email.eq.${geciteerd}`)
            .limit(100),
          "cadeaubonnen",
        )
      : niets,
  ]);

  const cadeaubonnen: KlantCadeaubon[] = bonnen.map((b) => {
    const gekocht = b.koper_email === email;
    return {
      id: String(b.id),
      gekocht,
      andereNaam: ((gekocht ? b.ontvanger_naam : b.koper_naam) as string | null) ?? null,
      bedrag_cent: Number(b.bedrag_cent ?? 0),
      valuta: (b.valuta as string | null) ?? null,
      status: String(b.status ?? ""),
      aangemaakt_op: String(b.aangemaakt_op ?? ""),
      betaald_op: (b.betaald_op as string | null) ?? null,
      verzonden_op: (b.verzonden_op as string | null) ?? null,
    };
  });
  // Alleen gekochte bonnen kunnen terugbetaald zijn aan deze persoon.
  const bonIds = cadeaubonnen.filter((b) => b.gekocht).map((b) => b.id);

  const creditVelden = "id, soort, order_id, cadeaubon_id, nummer, bedrag_cent, valuta, aangemaakt_op";
  const [creditOrders, creditBonnen] = await Promise.all([
    opts.mag.bestellingen && ids.length
      ? rijen(supabase.from("creditnotas").select(creditVelden).in("order_id", ids).limit(100), "creditnota's")
      : niets,
    opts.mag.cadeaubonnen && bonIds.length
      ? rijen(supabase.from("creditnotas").select(creditVelden).in("cadeaubon_id", bonIds).limit(100), "creditnota's")
      : niets,
  ]);

  return {
    afspraken: uniek([...afsprakenOpId, ...afsprakenOpEmail] as unknown as KlantAfspraak[]),
    reviews: uniek([...reviewsOpEmail, ...reviewsOpOrder] as unknown as KlantReview[]),
    cadeaubonnen,
    creditnotas: uniek([...creditOrders, ...creditBonnen] as unknown as KlantCreditnota[]),
  };
}
