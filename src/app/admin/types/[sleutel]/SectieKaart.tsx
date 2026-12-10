import type { LetterKeuze } from "@/lib/adviestypes-beheer";
import { ActieFormulier } from "../ActieFormulier";
import { TekstMetVoorbeeld } from "./TekstMetVoorbeeld";
import { BeeldKiezer } from "../BeeldKiezer";
import { KopieerSectie, type TypeKeuze } from "../KopieerSectie";
import { slaSectieOp, verwijderSectie, vulVeld } from "../acties";
import { invoerBreed, kaartVlak, knop, knopKlein } from "@/components/admin/stijl";
import { BeeldTegel } from "./BeeldTegel";
import { Verborgen } from "./onderdelen";
import { isLeeg, veldSoort, type Sectie, type Veld } from "./regels";
import { KOP_IN_PDF } from "@/lib/pdf/plekken";
import { PdfPlek } from "./PdfPlek";
import Link from "next/link";
import { andereHandouts } from "@/lib/handout-vergelijk";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { EerdereVersies } from "./EerdereVersies";
import type { VeldInhoud } from "@/lib/pdf/ruimte";

/**
 * Bij welke andere hand-outs precies deze tekst staat, met een link naar
 * "Teksten per onderdeel" om hem overal tegelijk te bewerken.
 */
function ZelfdeTekst({ sleutel, veld, types }: { sleutel: string; veld: string; types: string[] }) {
  const vergelijk = `/admin/types/velden?veld=${encodeURIComponent(veld)}`;
  if (types.length === 0)
    return (
      <p className="rounded-lg border border-black/10 px-3 py-2 text-xs text-foreground/70 dark:border-white/15">
        Deze tekst staat <strong>alleen in {sleutel}</strong>.{" "}
        <Link
          href={vergelijk}
          className="text-accent underline underline-offset-2"
          data-uitleg="Bekijk welke teksten de andere hand-outs hier hebben."
        >
          Vergelijk met de andere hand-outs
        </Link>
      </p>
    );
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
      <p>
        Precies dezelfde tekst staat ook in <strong>{andereHandouts(types.length)}</strong>. Sla je hem hier op, dan
        verandert hij <strong>alleen in {sleutel}</strong>.{" "}
        <Link
          href={vergelijk}
          className="font-medium underline underline-offset-2"
          data-uitleg="Pas deze tekst in één keer aan in alle hand-outs die hem ook hebben."
        >
          Overal tegelijk aanpassen
        </Link>
      </p>
      <span className="flex flex-wrap gap-1">
        {types.map((t) => (
          <Link
            key={t}
            href={`/admin/types/${encodeURIComponent(t)}#veld-${veld}`}
            data-uitleg={`Open hand-out ${t} op deze plek.`}
            className="rounded-full bg-white/70 px-2 py-0.5 font-mono hover:underline dark:bg-black/30"
          >
            {t}
          </Link>
        ))}
      </span>
    </div>
  );
}

/** Een vast veld dat nog leeg is: komt niet in de PDF, met een knop om het te vullen. */
export function LeegVeld({ veld, sleutel }: { veld: Veld; sleutel: string }) {
  return (
    <section
      id={`veld-${veld.sleutel}`}
      className="flex scroll-mt-6 flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-black/20 p-4 dark:border-white/25"
    >
      <div>
        <h3 className="font-serif text-lg text-foreground/70">
          {veld.kop}
          <UitlegIcoon tekst="Dit stuk is nog leeg. De klant ziet het dus niet in haar advies." />
        </h3>
        <p className="text-xs text-foreground/70">
          Nog leeg; komt niet in de PDF. {veld.hulptekst}
        </p>
        <div className="mt-2">
          <PdfPlek veld={veld.sleutel} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
      <EerdereVersies sleutel={sleutel} veld={veld.sleutel} kop={veld.kop} />
      <ActieFormulier actie={vulVeld}>
        <Verborgen waarden={{ sleutel, veld: veld.sleutel }} />
        <button
          className={knopKlein}
          data-uitleg="Maakt een leeg vak waar je iets in kunt zetten. De klant ziet het pas als er iets in staat."
        >
          {veldSoort(veld.sleutel) === "beeld" ? "+ Fotovak toevoegen" : "+ Tekst toevoegen"}
        </button>
      </ActieFormulier>
      </div>
    </section>
  );
}

/** Een ingevulde sectie: tekst bewerken, leegmaken, beelden beheren en naar andere types kopiëren. */
export function SectieKaart({
  sectie: s,
  hulp,
  sleutel,
  letter,
  categorie,
  andereTypes,
  letters,
  zelfdeTekst,
  beeldTypes,
  paginaInhoud,
}: {
  sectie: Sectie;
  hulp: string | null;
  sleutel: string;
  /** Figuurletter van deze hand-out (voor "zelfde figuur" bij kopiëren). */
  letter: string;
  categorie: number;
  andereTypes: TypeKeuze[];
  letters: LetterKeuze[];
  /** Andere hand-outs met precies dezelfde tekst in dit veld (undefined = leeg of geen vast veld). */
  zelfdeTekst?: string[];
  /** Per beeld-id alle hand-outs waarin het beeld staat. */
  beeldTypes: Map<string, string[]>;
  /** Opgeslagen inhoud van alle velden van deze hand-out (voor "nog ~40 tekens ruimte"). */
  paginaInhoud?: Record<string, VeldInhoud>;
}) {
  const soort = veldSoort(s.veld_sleutel);
  // Beelden horen bij de fotovakken en de figuurillustratie; bij een gewoon
  // tekstveld alleen tonen als er (uit het verleden) al beelden aan hangen.
  const toonBeelden = soort === "beeld" || s.veld_sleutel === "silhouet" || s.beelden.length > 0;
  return (
    <section
      id={`sectie-${s.id}`}
      className={`${kaartVlak} flex scroll-mt-6 flex-col gap-4`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-xl">
            {s.kop}
            <UitlegIcoon tekst="Een stuk van het advies van de klant. Het plaatje eronder laat zien waar het staat." />
            {isLeeg(s) && <span className="ml-2 align-middle text-xs font-normal text-foreground/60">· leeg, komt niet in de PDF</span>}
          </h3>
          {hulp && (
            <p className="mt-0.5 text-xs text-foreground/70">
              {hulp}
            </p>
          )}
          <div className="mt-2">
            <PdfPlek veld={s.veld_sleutel} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {s.veld_sleutel && <EerdereVersies sleutel={sleutel} veld={s.veld_sleutel} kop={s.kop} />}
          <ActieFormulier
            actie={verwijderSectie}
            stil
            bevestig={
              `'${s.kop}' leegmaken in ${sleutel}?\n\nDe tekst en de foto's van dit veld gaan eruit. De beelden blijven in de ` +
              "beeldbank staan." +
              (s.veld_sleutel ? " Per ongeluk? Via 'Eerdere versies' zet je het terug." : "")
            }
          >
            <Verborgen waarden={{ sleutel, sectie_id: s.id }} />
            <button
              className={`${knopKlein} hover:!border-red-600 hover:!text-red-700`}
              data-uitleg={
                s.veld_sleutel
                  ? `Haalt de tekst en foto's hier weg, alleen in ${sleutel}. Terugzetten kan via 'Eerdere versies'.`
                  : `Gooit de tekst en foto's hier weg, alleen in ${sleutel}. Dit kun je niet terugdraaien.`
              }
            >
              Veld leegmaken
            </button>
          </ActieFormulier>
        </div>
      </div>

      <ActieFormulier
        actie={slaSectieOp}
        bewaakWijzigingen
        className="flex flex-col gap-3"
      >
        <Verborgen waarden={{ sleutel, sectie_id: s.id }} />
        {s.veld_sleutel && zelfdeTekst && (
          <ZelfdeTekst sleutel={sleutel} veld={s.veld_sleutel} types={zelfdeTekst} />
        )}
        {(!s.veld_sleutel || KOP_IN_PDF.has(s.veld_sleutel)) && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            <span>
              Kop in de PDF
              <UitlegIcoon tekst="De dikgedrukte kop boven deze tekst in het advies van de klant." />
            </span>
            <input name="kop" defaultValue={s.kop} maxLength={120} className={`${invoerBreed} font-normal`} />
          </label>
        )}
        {soort === "tekst" ? (
          <TekstMetVoorbeeld
            defaultValue={s.tekst}
            kop={s.kop}
            soort={s.veld_sleutel}
            beelden={s.beelden}
            sectieId={s.id}
            paginaInhoud={paginaInhoud}
          />
        ) : (
          <label className="flex flex-col gap-1 text-sm font-medium">
            <span>
              {soort === "beeld" ? "Bijschrift (onder de foto's)" : "Tekst"}
              <UitlegIcoon
                tekst={
                  soort === "beeld"
                    ? "Een korte zin onder de foto's in het advies. Leeg laten mag ook."
                    : "De klant leest dit in haar advies, op de roze plek in het plaatje."
                }
              />
            </span>
            <input name="tekst" defaultValue={s.tekst} maxLength={300} className={`${invoerBreed} font-normal`} />
          </label>
        )}
        <div>
          <button
            className={knop}
            data-uitleg={`Bewaart deze tekst, alleen in ${sleutel}. Nieuwe klanten zien de nieuwe tekst.`}
          >
            Opslaan
          </button>
        </div>
      </ActieFormulier>

      {toonBeelden && (
      <div className="flex flex-col gap-2 border-t border-black/10 pt-4 dark:border-white/15">
        <h3 className="text-sm font-medium">
          {soort === "beeld" ? "Foto's in dit vak" : s.veld_sleutel === "silhouet" ? "Figuurillustratie" : "Beelden bij dit veld"} ({s.beelden.length})
          <UitlegIcoon tekst="De foto's staan in het advies in deze volgorde. Wat je hier doet, wordt meteen bewaard." />
        </h3>
        <p className="text-xs leading-relaxed text-foreground/70">
          Beelden staan in de centrale beeldbank. Bewerk of
          vervang je een beeld daar, dan verandert het in{" "}
          <strong>elke hand-out</strong> die dat beeld gebruikt.
          &lsquo;Uit sectie halen&rsquo; haalt het alleen hier
          weg.
        </p>
        <div className="flex flex-wrap items-stretch gap-3">
          {s.beelden.map((b, j) => (
            <BeeldTegel
              key={`${b.volgorde}-${b.beeld_id}`}
              beeld={b}
              sleutel={sleutel}
              sectieId={s.id}
              sectieKop={s.kop}
              ookIn={(beeldTypes.get(b.beeld_id) ?? []).filter((t) => t !== sleutel)}
              eerste={j === 0}
              laatste={j === s.beelden.length - 1}
            />
          ))}
          <BeeldKiezer
            sleutel={sleutel}
            sectieId={s.id}
            kop={s.kop}
            aanwezig={s.beelden.map((b) => b.beeld_id)}
          />
        </div>
      </div>
      )}

      {s.veld_sleutel && (
        <KopieerSectie
          sleutel={sleutel}
          sectieId={s.id}
          veld={s.veld_sleutel}
          kop={s.kop}
          letter={letter}
          categorie={categorie}
          aantalBeelden={s.beelden.length}
          types={andereTypes}
          letters={letters}
        />
      )}
    </section>
  );
}
