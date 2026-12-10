import Link from "next/link";
import { letterNaam, type LetterKeuze } from "@/lib/adviestypes-beheer";
import { toonDatumTijd } from "@/lib/datum";
import { AdminKop } from "@/components/admin/AdminKop";
import { knop, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import type { Volledigheid } from "@/lib/handout-volledigheid";
import { Voortgang } from "../Voortgang";
import type { Type } from "./regels";
import { VolgendLeegVeld } from "./VolgendLeegVeld";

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

/** Paginakop met titel, kerngegevens, hoe compleet de hand-out is en de knop "Bekijk als klant", plus de uitleg eronder. */
export function TypeKop({
  type,
  letters,
  volledig,
  veldVolgorde,
  aantalBeelden,
}: {
  type: Type;
  letters: LetterKeuze[];
  volledig: Volledigheid;
  /** Sleutels van de vaste velden in de volgorde van de editor. */
  veldVolgorde: string[];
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
            href={`/admin/types/${encodeURIComponent(type.sleutel)}/voorbeeld?klant=1`}
            target="_blank"
            rel="noopener"
            className={knop}
            data-uitleg="Opent de hand-out in een nieuw tabblad, precies zoals een klant hem krijgt, met een verzonnen naam. Er wordt niets verstuurd."
          >
            Bekijk als klant ↗
          </a>
        }
      >
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <Voortgang v={volledig} className="w-56" />
          <VolgendLeegVeld volgorde={veldVolgorde} leeg={volledig.leeg} />
        </div>
        <p className={`text-xs ${tekstZacht}`}>
          {aantalBeelden} beelden · laatst bewerkt {toonDatumTijd(type.bijgewerkt_op)}
          <UitlegIcoon tekst="Lege stukken ziet de klant niet. Een lege bladzijde valt helemaal weg." />
        </p>
      </AdminKop>

      <div className="rounded-xl bg-accent-zacht px-4 py-3 text-sm leading-relaxed">
        <p className="font-medium">Zo werkt het</p>
        <ol className="mt-1 list-decimal pl-5">
          <li>Verander een tekst of kies een plaatje.</li>
          <li>
            Klik op <em>Opslaan</em> bij dat stukje.
          </li>
          <li>Kijk rechts: daar zie je het advies zoals de klant het krijgt.</li>
        </ol>
        <p className="mt-2">
          Adviezen die al verstuurd zijn, veranderen niet. Alleen nieuwe adviezen krijgen je wijziging.
        </p>
        <p className="mt-2 font-medium">Wat verander je waar?</p>
        <ul className="mt-1 list-disc pl-5">
          <li>
            <strong>Alleen in dit advies ({type.sleutel}):</strong> alles op deze pagina.
          </li>
          <li>
            <strong>Dezelfde tekst in veel adviezen tegelijk:</strong>{" "}
            <Link href="/admin/types/velden" className="underline underline-offset-2">
              Teksten per onderdeel
            </Link>
            .
          </li>
          <li>
            <strong>De naam van het figuur ({letterNaam(type.letter, letters)}):</strong>{" "}
            <Link href={`/admin/lichaamstypes/${encodeURIComponent(type.letter)}`} className="underline underline-offset-2">
              Lichaamstypes → {letterNaam(type.letter, letters)}
            </Link>
            .
          </li>
          <li>
            <strong>Wat in elk advies hetzelfde is</strong> (zoals de voorkant, de aanhef en de regels onderaan):{" "}
            <Link href="/admin/teksten" className="underline underline-offset-2">
              Teksten → PDF-advies
            </Link>
            .
          </li>
        </ul>
      </div>
    </>
  );
}
