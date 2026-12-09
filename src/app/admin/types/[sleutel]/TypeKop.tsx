import Link from "next/link";
import { letterNaam, type LetterKeuze } from "@/lib/adviestypes-beheer";
import { toonDatumTijd } from "@/lib/datum";
import { AdminKop } from "@/components/admin/AdminKop";
import { knop, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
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
            data-uitleg="Ga naar de vorige hand-out in de lijst."
          >
            ← {vorige.sleutel}
          </Link>
        )}
        {volgende && (
          <Link
            href={`/admin/types/${volgende.sleutel}`}
            className="underline-offset-4 hover:underline"
            data-uitleg="Ga naar de volgende hand-out in de lijst."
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
          <a
            href={`/admin/types/${type.sleutel}/voorbeeld`}
            target="_blank"
            rel="noopener"
            className={knop}
            data-uitleg="Laat zien hoe de klant deze hand-out krijgt. Er wordt niets verstuurd."
          >
            Voorbeeld-PDF bekijken ↗
          </a>
        }
      >
        <p className={`text-xs ${tekstZacht}`}>
          {ingevuld} van {aantalVelden} velden ingevuld · {aantalBeelden} beelden · laatst bewerkt{" "}
          {toonDatumTijd(type.bijgewerkt_op)}
          <UitlegIcoon tekst="Lege stukken ziet de klant niet. Een lege bladzijde valt helemaal weg." />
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
          <strong>Alleen voor {type.sleutel}:</strong> de titel, de teksten en de keuze van de beelden op deze pagina.
          Bij elke tekst zie je of precies dezelfde tekst ook in andere hand-outs staat; via{" "}
          <Link href="/admin/types/velden" className="underline underline-offset-2">
            Teksten per onderdeel
          </Link>{" "}
          pas je zo&rsquo;n tekst in één keer overal aan. Bij elk beeld zie je in welke andere hand-outs het ook staat.
        </p>
        <p className="mt-1">
          <strong>Voor alle hand-outs met figuur {type.letter}:</strong> de naam en bijnaam van het figuur bij{" "}
          <Link href={`/admin/lichaamstypes/${encodeURIComponent(type.letter)}`} className="underline underline-offset-2">
            Lichaamstypes → {letterNaam(type.letter, letters)}
          </Link>
          .
        </p>
        <p className="mt-1">
          <strong>Voor alle hand-outs:</strong> wat in elke hand-out hetzelfde is (titel op de voorpagina, aanhef, paginatitels, titels van de tipvakken,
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
