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
        </h3>
        <p className="text-xs text-foreground/70">
          Nog leeg; komt niet in de PDF. {veld.hulptekst}
        </p>
        <div className="mt-2">
          <PdfPlek veld={veld.sleutel} />
        </div>
      </div>
      <ActieFormulier actie={vulVeld}>
        <Verborgen waarden={{ sleutel, veld: veld.sleutel }} />
        <button className={knopKlein}>{veldSoort(veld.sleutel) === "beeld" ? "+ Fotovak toevoegen" : "+ Tekst toevoegen"}</button>
      </ActieFormulier>
    </section>
  );
}

/** Een ingevulde sectie: tekst bewerken, leegmaken, beelden beheren en naar andere types kopiëren. */
export function SectieKaart({
  sectie: s,
  hulp,
  sleutel,
  categorie,
  andereTypes,
  letters,
}: {
  sectie: Sectie;
  hulp: string | null;
  sleutel: string;
  categorie: number;
  andereTypes: TypeKeuze[];
  letters: LetterKeuze[];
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
          <ActieFormulier
            actie={verwijderSectie}
            stil
            bevestig={`'${s.kop}' leegmaken in ${sleutel}?\n\nDe tekst en de beeldkoppelingen van dit veld gaan verloren. De beelden blijven in de beeldbank staan.`}
          >
            <Verborgen waarden={{ sleutel, sectie_id: s.id }} />
            <button
              className={`${knopKlein} hover:!border-red-600 hover:!text-red-700`}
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
        {(!s.veld_sleutel || KOP_IN_PDF.has(s.veld_sleutel)) && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            Kop in de PDF
            <input name="kop" defaultValue={s.kop} maxLength={120} className={`${invoerBreed} font-normal`} />
          </label>
        )}
        {soort === "tekst" ? (
          <TekstMetVoorbeeld defaultValue={s.tekst} kop={s.kop} soort={s.veld_sleutel} beelden={s.beelden} />
        ) : (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {soort === "beeld" ? "Bijschrift (onder de foto's)" : "Tekst"}
            <input name="tekst" defaultValue={s.tekst} maxLength={300} className={`${invoerBreed} font-normal`} />
          </label>
        )}
        <div>
          <button className={knop}>Opslaan</button>
        </div>
      </ActieFormulier>

      {toonBeelden && (
      <div className="flex flex-col gap-2 border-t border-black/10 pt-4 dark:border-white/15">
        <h3 className="text-sm font-medium">
          {soort === "beeld" ? "Foto's in dit vak" : s.veld_sleutel === "silhouet" ? "Figuurillustratie" : "Beelden bij dit veld"} ({s.beelden.length})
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

      <KopieerSectie
        sleutel={sleutel}
        sectieId={s.id}
        kop={s.kop}
        categorie={categorie}
        types={andereTypes}
        letters={letters}
      />
    </section>
  );
}
