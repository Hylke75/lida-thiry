import { notFound } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { haalLichaamstypes } from "@/lib/lichaamstypes";
import { AdminNav } from "../../AdminNav";
import { laad } from "./laad";
import { GroepKop } from "./onderdelen";
import { BeeldenKaart, GegevensKaart, InhoudKaart, OpbouwKaart } from "./Overzicht";
import { aantalBeelden, buren, verdeelSecties, veldGroepen } from "./regels";
import { LeegVeld, SectieKaart } from "./SectieKaart";
import { TypeKop, TypeNavigatie } from "./TypeKop";
import { PdfVoorbeeld } from "./PdfVoorbeeld";
import { volledigheid } from "@/lib/handout-volledigheid";

export const dynamic = "force-dynamic";

export default async function TypeEditor({
  params,
}: {
  params: Promise<{ sleutel: string }>;
}) {
  await vereisBeheerder("advies");
  const { sleutel: ruw } = await params;
  const sleutel = decodeURIComponent(ruw);
  const geladen = await laad(sleutel);
  if (!geladen) notFound();
  const { type, secties, alle, velden, zelfdeTekst, beeldTypes } = geladen;
  const { perVeld, overige } = verdeelSecties(secties);
  const groepen = veldGroepen(velden);
  // Dezelfde velden en volgorde als hieronder in de editor (per groep).
  const veldVolgorde = groepen.flatMap((g) => velden.filter((v) => v.groep === g).map((v) => v.sleutel));
  const volledig = volledigheid(
    veldVolgorde.map((sleutel) => ({ sleutel })),
    secties.map((s) => ({ veld_sleutel: s.veld_sleutel, tekst: s.tekst, beelden: s.beelden.length })),
  );
  const letters = (await haalLichaamstypes()).map((t) => ({ letter: t.code, naam: t.naam }));

  const { vorige, volgende } = buren(alle, sleutel);
  // Per bezoek een andere voorbeeld-URL (de pagina is dynamisch, dus dit verschilt per keer).
  const bezoek = crypto.randomUUID().slice(0, 8);
  const andereTypes = alle.filter((t) => t.sleutel !== sleutel);
  // Opgeslagen inhoud per veld, voor de schatting "nog ~40 tekens ruimte op deze pagina".
  const paginaInhoud = Object.fromEntries(
    secties
      .filter((s) => s.veld_sleutel)
      .map((s) => [s.veld_sleutel!, { kop: s.kop, tekst: s.tekst, beelden: s.beelden.length }]),
  );
  const sectieProps = {
    sleutel,
    letter: type.letter,
    categorie: type.categorie,
    andereTypes,
    letters,
    beeldTypes,
    paginaInhoud,
  };

  return (
    <main className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/types" />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(440px,44%)] 2xl:grid-cols-[minmax(0,1fr)_minmax(560px,48%)]">
      <div className="flex min-w-0 flex-col gap-6">

      <TypeNavigatie vorige={vorige} volgende={volgende} />

      {/* Op kleinere schermen staat het voorbeeld niet ernaast: open het groot. */}
      <div className="xl:hidden">
        <PdfVoorbeeld sleutel={sleutel} bezoek={bezoek} compact />
      </div>

      <TypeKop
        type={type}
        letters={letters}
        volledig={volledig}
        veldVolgorde={veldVolgorde}
        aantalBeelden={aantalBeelden(secties)}
      />

      {/* Algemene gegevens */}
      <GegevensKaart type={type} />

      {/* Opbouw van de PDF en inhoud */}
      <OpbouwKaart velden={velden} perVeld={perVeld} />
      <InhoudKaart velden={velden} perVeld={perVeld} sleutel={sleutel} zelfdeTekst={zelfdeTekst} />
      <BeeldenKaart secties={secties} velden={velden} sleutel={sleutel} beeldTypes={beeldTypes} />

      {groepen.map((groep) => (
        <div key={groep} className="flex flex-col gap-4">
          <GroepKop>{groep}</GroepKop>
          {velden
            .filter((v) => v.groep === groep)
            .map((v) => {
              const s = perVeld.get(v.sleutel);
              if (!s) return <LeegVeld key={v.sleutel} veld={v} sleutel={sleutel} />;
              return (
                <div
                  key={v.sleutel}
                  id={`veld-${v.sleutel}`}
                  className="scroll-mt-6"
                >
                  <SectieKaart
                    sectie={s}
                    hulp={v.hulptekst}
                    zelfdeTekst={zelfdeTekst.get(v.sleutel)}
                    {...sectieProps}
                  />
                </div>
              );
            })}
        </div>
      ))}

      {overige.length > 0 && (
        <div className="flex flex-col gap-4">
          <GroepKop>Overige secties (horen bij geen vast veld)</GroepKop>
          {overige.map((s) => (
            <SectieKaart key={s.id} sectie={s} hulp={null} {...sectieProps} />
          ))}
        </div>
      )}
      </div>
      <aside className="hidden xl:block">
        <div className="sticky top-4 h-[calc(100vh-2rem)]">
          <PdfVoorbeeld sleutel={sleutel} bezoek={bezoek} />
        </div>
      </aside>
      </div>
    </main>
  );
}
