import Link from "next/link";
import { knopKlein, tekstZacht } from "@/components/admin/stijl";

/** Rijen en kolommen van de 12 categorieën: categorie = rij × 4 + kolom + 1. */
const LENGTES = ["Korte lengte", "Gemiddelde lengte", "Lange lengte"] as const;
const POSTUREN = ["Tenger", "Gemiddelde maat", "Volle maat", "Plus size"] as const;

/** Rij (lengte) en kolom (postuur) van een categorie 1–12. */
export function plekVanCategorie(categorie: number): { rij: number; kolom: number } {
  return { rij: Math.floor((categorie - 1) / 4), kolom: (categorie - 1) % 4 };
}

export interface HandoutStatus {
  sleutel: string;
  categorie: number;
  /** Velden met tekst of een beeld. */
  ingevuld: number;
  /** Alle vaste velden van de hand-out. */
  velden: number;
  beelden: number;
  /** De vaste velden die nog leeg zijn, in de volgorde van de editor. */
  leeg: { sleutel: string; kop: string }[];
}

/** Kleur van de balk: rood als er nog weinig staat, oranje halverwege, groen als alles is ingevuld. */
export function voortgangKleur(procent: number): "rood" | "oranje" | "accent" | "groen" {
  if (procent >= 100) return "groen";
  if (procent >= 75) return "accent";
  if (procent >= 40) return "oranje";
  return "rood";
}

const BALK = { rood: "bg-red-500", oranje: "bg-amber-500", accent: "bg-accent", groen: "bg-emerald-600" } as const;

/** Korte opsomming van de lege stukken voor het uitlegwolkje (hooguit `max` namen). */
export function legeStukken(leeg: readonly { kop: string }[], max = 6): string {
  if (leeg.length === 0) return "Alles is ingevuld.";
  const namen = leeg.slice(0, max).map((v) => v.kop);
  const rest = leeg.length - namen.length;
  return `Nog leeg: ${namen.join(", ")}${rest > 0 ? ` en nog ${rest}` : ""}.`;
}

function Voortgang({ deel, totaal }: { deel: number; totaal: number }) {
  const pct = totaal ? Math.floor((deel / totaal) * 100) : 0;
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/15" aria-hidden="true">
        <span className={`block h-full rounded-full ${BALK[voortgangKleur(pct)]}`} style={{ width: `${pct}%` }} />
      </span>
      <span className={`text-xs tabular-nums ${tekstZacht}`}>{pct}%</span>
    </span>
  );
}

function Cel({ h }: { h: HandoutStatus | undefined }) {
  if (!h) return <div className="rounded-xl border border-dashed border-black/15 p-3 text-xs text-foreground/60 dark:border-white/20">Ontbreekt</div>;
  const href = `/admin/types/${encodeURIComponent(h.sleutel)}`;
  return (
    <div className="flex h-full flex-col gap-2 rounded-xl border border-black/10 bg-kaart p-3 dark:border-white/15">
      <Link href={href} className="font-serif text-xl leading-none text-accent hover:underline">
        {h.sleutel}
      </Link>
      <Voortgang deel={h.ingevuld} totaal={h.velden} />
      <span
        className={`text-xs ${tekstZacht}`}
        data-uitleg={`Hoeveel stukken van deze hand-out al zijn ingevuld. Lege stukken ziet de klant niet. ${legeStukken(h.leeg)}`}
      >
        {h.ingevuld} van {h.velden} onderdelen · {h.beelden} {h.beelden === 1 ? "beeld" : "beelden"}
      </span>
      {h.leeg.length > 0 && (
        <Link
          href={`${href}#veld-${h.leeg[0].sleutel}`}
          className="text-xs text-accent underline underline-offset-2"
          data-uitleg={`Opent de hand-out bij het eerste lege stuk: ${h.leeg[0].kop}. ${legeStukken(h.leeg)}`}
        >
          Nog {h.leeg.length} leeg: vul aan →
        </Link>
      )}
      <span className="mt-auto flex flex-wrap gap-1.5">
        <Link
          href={href}
          className={knopKlein}
          aria-label={`Hand-out ${h.sleutel} bewerken`}
          data-uitleg="Pas de teksten en foto's van deze hand-out aan."
        >
          Bewerken
        </Link>
        <a
          href={`${href}/voorbeeld`}
          target="_blank"
          rel="noopener"
          className={knopKlein}
          aria-label={`Voorbeeld-PDF van ${h.sleutel} bekijken (nieuw venster)`}
          data-uitleg="Laat zien hoe de klant deze hand-out krijgt. Er wordt niets verstuurd."
        >
          PDF ↗
        </a>
      </span>
    </div>
  );
}

/** De 12 hand-outs van één lichaamstype als tabel: lengte (rijen) × postuur (kolommen). */
export function HandoutTabel({ handouts }: { handouts: HandoutStatus[] }) {
  const op = (rij: number, kolom: number) =>
    handouts.find((h) => {
      const p = plekVanCategorie(h.categorie);
      return p.rij === rij && p.kolom === kolom;
    });
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-separate border-spacing-2 text-left">
        <thead>
          <tr>
            <td />
            {POSTUREN.map((p) => (
              <th key={p} scope="col" className={`px-1 text-xs font-semibold uppercase tracking-wide ${tekstZacht}`}>
                {p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LENGTES.map((l, rij) => (
            <tr key={l}>
              <th scope="row" className={`w-24 px-1 align-middle text-xs font-semibold uppercase tracking-wide ${tekstZacht}`}>
                {l}
              </th>
              {POSTUREN.map((p, kolom) => (
                <td key={p} className="h-full align-top">
                  <Cel h={op(rij, kolom)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
