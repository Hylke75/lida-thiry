import Link from "next/link";
import { letterNaam, type LetterKeuze } from "@/lib/adviestypes-beheer";
import { toonDatumTijd } from "@/lib/datum";
import { AdminKop } from "@/components/admin/AdminKop";
import { knop, tekstZacht } from "@/components/admin/stijl";
import type { Type } from "./regels";

/** Navigatie naar het vorige/volgende type. */
export function TypeNavigatie({ vorige, volgende }: { vorige: { sleutel: string } | null; volgende: { sleutel: string } | null }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <Link
        href="/admin/types"
        className="text-foreground/70 underline-offset-4 hover:underline"
      >
        ← Alle hand-outs
      </Link>
      <span className="flex gap-3 text-foreground/70">
        {vorige && (
          <Link
            href={`/admin/types/${vorige.sleutel}`}
            className="underline-offset-4 hover:underline"
          >
            ← {vorige.sleutel}
          </Link>
        )}
        {volgende && (
          <Link
            href={`/admin/types/${volgende.sleutel}`}
            className="underline-offset-4 hover:underline"
          >
            {volgende.sleutel} →
          </Link>
        )}
      </span>
    </div>
  );
}

/** Paginakop met titel, kerngegevens en de knop naar de voorbeeld-PDF, plus de uitleg eronder. */
export function TypeKop({
  type,
  letters,
  ingevuld,
  aantalVelden,
  aantalBeelden,
}: {
  type: Type;
  letters: LetterKeuze[];
  ingevuld: number;
  aantalVelden: number;
  aantalBeelden: number;
}) {
  return (
    <>
      <AdminKop
        titel={type.titel}
        beschrijving={
          <>
            Type {type.sleutel} · categorie {type.categorie} · {letterNaam(type.letter, letters)}
          </>
        }
        acties={
          <a href={`/admin/types/${type.sleutel}/voorbeeld`} target="_blank" rel="noopener" className={knop}>
            Voorbeeld-PDF bekijken ↗
          </a>
        }
      >
        <p className={`text-xs ${tekstZacht}`}>
          {ingevuld} van {aantalVelden} velden ingevuld · {aantalBeelden} beelden · laatst bewerkt{" "}
          {toonDatumTijd(type.bijgewerkt_op)}
        </p>
      </AdminKop>

      <div className="rounded-xl bg-accent-zacht px-4 py-3 text-sm leading-relaxed">
        <p>
          <strong>Goed om te weten:</strong> wijzigingen gelden voor PDF&rsquo;s
          die vanaf nu worden gemaakt. PDF&rsquo;s die al zijn verstuurd,
          veranderen niet.
        </p>
        <p className="mt-1">
          Elke hand-out heeft dezelfde vaste velden, per pagina van de PDF. Bij elk veld zie je in een kleine pagina
          waar het in de PDF staat; bovenaan staat de opbouw van de hele PDF. Teksten bewerk je in het tekstvak (met
          een voorbeeld eronder), foto&rsquo;s kies je uit de beeldbank. Sla elk veld op met <em>Opslaan</em>; op een
          breed scherm ververst de echte PDF ernaast dan vanzelf.
        </p>
        <p className="mt-1">
          Wat in elke hand-out hetzelfde is (titel op de voorpagina, aanhef, paginatitels, titels van de tipvakken,
          de regels onderaan) staat bij{" "}
          <Link href="/admin/teksten" className="underline underline-offset-2">
            Beheer → Teksten → PDF-advies
          </Link>
          .
        </p>
      </div>
    </>
  );
}
