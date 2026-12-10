import { STATUS_LABELS, type BeeldStatus } from "@/lib/beeldbank-beheer";
import { toon } from "@/components/admin/stijl";

const STATUS_KLASSE: Record<BeeldStatus, string> = {
  origineel: toon.grijs,
  vervangen: toon.blauw,
  goedgekeurd: toon.groen,
};

export function StatusBadge({ status }: { status: string }) {
  const s = (status in STATUS_LABELS ? status : "origineel") as BeeldStatus;
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_KLASSE[s]}`}
      data-uitleg="Een briefje voor jezelf: is deze tekening al goed? De klant ziet dit niet."
    >
      {STATUS_LABELS[s]}
    </span>
  );
}

export function TeKleinBadge() {
  return (
    <span
      className="whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white"
      data-uitleg="Deze foto is te klein. In het advies kan hij wazig worden."
    >
      te klein
    </span>
  );
}

/** Automatisch vergroot (zie vergrootBeeld): kan iets zachter zijn dan een echt groot beeld. */
export function VergrootBadge() {
  return (
    <span
      data-uitleg="Deze foto is door de computer groter gemaakt. Ziet hij er wazig uit? Zet dan een grotere foto terug."
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${toon.amber}`}
    >
      vergroot
    </span>
  );
}

/**
 * Flink vergroot (zie isSterkVergroot): de bron was veel kleiner dan nodig, dus het beeld oogt in de PDF
 * waarschijnlijk wat wazig. Vervangt de gewone "vergroot"-badge.
 */
export function SterkVergrootBadge({ procent }: { procent: number | null }) {
  const hoeKlein = procent != null ? ` De oude foto was maar ${procent}% van de maat die nodig is.` : "";
  return (
    <span
      data-uitleg={`Deze foto is door de computer flink groter gemaakt.${hoeKlein} Daardoor kan hij wat wazig zijn. Vervang hem liefst door een scherpere, grotere foto.`}
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${toon.rood}`}
    >
      sterk vergroot — liefst vervangen
    </span>
  );
}
