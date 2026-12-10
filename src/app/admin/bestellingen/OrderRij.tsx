import Link from "next/link";
import { statusLabel } from "@/lib/admin/status";
import { datum } from "@/lib/datum";
import { toon, type Toon } from "@/components/admin/stijl";

/** Kleur per status: groen = klaar, amber = er moet nog iets gebeuren, rood = misgegaan of terugbetaald. */
const STATUS_TOON: Record<string, Toon> = {
  aangemaakt: "grijs",
  betaald: "amber",
  test_afgerond: "blauw",
  advies_verzonden: "groen",
  betaling_mislukt: "rood",
  verlopen: "grijs",
  handmatige_beoordeling: "grijs",
  terugbetaald: "rood",
};

export interface OrderRijGegevens {
  id: string;
  klantnaam: string;
  email: string;
  status: string;
  toegekend_type: string | null;
  aangemaakt_op: string;
}

export const ORDER_RIJ_KOLOMMEN = "id, klantnaam, email, status, toegekend_type, aangemaakt_op";

/** Eén bestelling in een lijst, met link naar de detailpagina. */
export function OrderRij({ o }: { o: OrderRijGegevens }) {
  return (
    <Link
      href={`/admin/order/${o.id}`}
      className="flex items-center justify-between gap-4 rounded-lg border border-black/10 bg-kaart px-4 py-3 text-sm hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
    >
      <span className="flex min-w-0 flex-col">
        <span className="font-medium">{o.klantnaam}</span>
        <span className="truncate text-foreground/70">{o.email}</span>
        <span className="text-xs text-foreground/70">
          {datum(o.aangemaakt_op)}
        </span>
      </span>
      <span className="flex max-w-[50%] shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
        {o.toegekend_type && (
          <span className="font-mono text-xs">
            <span className="sr-only">Type </span>
            {o.toegekend_type}
          </span>
        )}
        {/* Alleen voor schermlezers: zo klinkt de link als ‘… Status: Betaald’ en niet als losse woorden. */}
        <span className="sr-only">Status:</span>
        <OrderStatusLabel status={o.status} />
      </span>
    </Link>
  );
}

/** Status van een bestelling als gekleurd label. */
export function OrderStatusLabel({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-right text-xs ${toon[STATUS_TOON[status] ?? "grijs"]}`}>
      {statusLabel(status)}
    </span>
  );
}
