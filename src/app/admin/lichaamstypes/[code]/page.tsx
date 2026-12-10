import Link from "next/link";
import { notFound } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { beeldUrls } from "@/lib/beeldbank";
import { haalFfitToewijzing, haalLichaamstypes } from "@/lib/lichaamstypes";
import { CATEGORIEEN, FFIT_TYPES, typeSleutel } from "@/lib/lichaamstype-regels";
import { AdminNav, Melding } from "../../AdminNav";
import { LichaamstypeFormulier } from "../LichaamstypeFormulier";
import { VerwijderFormulier } from "../Formulieren";
import { HandoutTabel, type HandoutStatus } from "../HandoutTabel";
import type { FotoKeuze } from "../acties";
import { kaart } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { volledigheidPerType } from "@/lib/handout-volledigheid";

export const dynamic = "force-dynamic";

export default async function LichaamstypeBewerken({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ nieuw?: string }>;
}) {
  await vereisBeheerder("advies");
  const code = decodeURIComponent((await params).code);
  const { nieuw } = await searchParams;
  const type = (await haalLichaamstypes()).find((t) => t.code === code);
  if (!type) notFound();

  const supabase = adminClient();
  let foto: FotoKeuze | null = null;
  if (type.beeld_id) {
    const { data: b } = await supabase
      .from("beelden")
      .select("id, code, naam, omschrijving, pad, thumb_pad")
      .eq("id", type.beeld_id)
      .maybeSingle();
    if (b) {
      const pad = (b.thumb_pad ?? b.pad) as string;
      foto = { id: b.id, code: b.code, naam: b.naam, omschrijving: b.omschrijving, url: (await beeldUrls([pad]))[pad] ?? null };
    }
  }

  const sleutels = CATEGORIEEN.map((c) => typeSleutel(c, code));
  const [{ data: adviestypes }, { count: orders }, toewijzing] = await Promise.all([
    supabase.from("adviestypes").select("sleutel, categorie, titel").eq("letter", code).order("categorie"),
    supabase.from("orders").select("id", { count: "exact", head: true }).in("toegekend_type", sleutels),
    haalFfitToewijzing(),
  ]);
  const uitkomsten = FFIT_TYPES.filter((f) => toewijzing[f] === code);

  // Hoe ver elke hand-out is: vaste velden met tekst of een beeld (zelfde telling als in de editor).
  const [{ data: secties }, { data: veldRijen }] = await Promise.all([
    supabase
      .from("adviessecties")
      .select("type_sleutel, veld_sleutel, tekst, sectie_beelden(count)")
      .in("type_sleutel", sleutels)
      .not("veld_sleutel", "is", null),
    supabase.from("advies_velden").select("sleutel, kop").order("volgorde"),
  ]);
  type Rij = { type_sleutel: string; veld_sleutel: string; tekst: string | null; sectie_beelden: { count: number }[] };
  const rijen = ((secties ?? []) as unknown as Rij[]).map((s) => ({
    type_sleutel: s.type_sleutel,
    veld_sleutel: s.veld_sleutel,
    tekst: s.tekst ?? "",
    beelden: s.sectie_beelden[0]?.count ?? 0,
  }));
  const velden = (veldRijen ?? []) as { sleutel: string; kop: string }[];
  const kopVan = new Map(velden.map((v) => [v.sleutel, v.kop]));
  const volledig = volledigheidPerType(
    (adviestypes ?? []).map((a) => a.sleutel),
    velden,
    rijen,
  );
  const handouts: HandoutStatus[] = (adviestypes ?? []).map((a) => {
    const v = volledig[a.sleutel];
    return {
      sleutel: a.sleutel,
      categorie: a.categorie,
      ingevuld: v.ingevuld,
      velden: v.totaal,
      beelden: rijen.filter((r) => r.type_sleutel === a.sleutel).reduce((som, r) => som + r.beelden, 0),
      leeg: v.leeg.map((sleutel) => ({ sleutel, kop: kopVan.get(sleutel) ?? sleutel })),
    };
  });
  const totaalIngevuld = handouts.reduce((som, h) => som + h.ingevuld, 0);
  const totaalVelden = handouts.reduce((som, h) => som + h.velden, 0);
  const kanVerwijderen = !orders && uitkomsten.length === 0;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/lichaamstypes" />
      <AdminKop
        terug={{ href: "/admin/lichaamstypes", label: "Alle lichaamstypes" }}
        titel={type.naam}
        beschrijving={`Lichaamstype ${type.code}`}
      />

      {nieuw && (
        <Melding soort="ok">
          Het lichaamstype is aangemaakt, met 12 hand-outs
          {nieuw.startsWith("overgenomen-") ? ` (${nieuw.split("-")[1]} velden overgenomen als startpunt)` : " (nog leeg)"}.
          Koppel het hieronder of op de overzichtspagina aan een uitkomst van de berekening.
        </Melding>
      )}

      <section aria-labelledby="waar-kop" className={`${kaart}`}>
        <h2 id="waar-kop" className="text-lg font-semibold">
          Wat pas je waar aan?
          <UitlegIcoon tekst="Een wegwijzer. Klik op een blokje om naar dat deel te gaan." />
        </h2>
        <ol className="grid gap-3 text-sm sm:grid-cols-3">
          <li className="flex flex-col gap-1 rounded-xl bg-accent-zacht/60 p-3">
            <a href="#handouts" className="font-medium text-accent underline-offset-4 hover:underline">
              1. De 12 hand-outs ↓
            </a>
            <span className="text-foreground/70">
              Het advies dat de klant als PDF krijgt: teksten en foto&rsquo;s per lengte en postuur.
            </span>
          </li>
          <li className="flex flex-col gap-1 rounded-xl bg-accent-zacht/60 p-3">
            <a href="#figuur" className="font-medium text-accent underline-offset-4 hover:underline">
              2. Het figuur {type.naam} ↓
            </a>
            <span className="text-foreground/70">
              Naam, omschrijving, kenmerken, tekening en foto. Komt in de uitslag van de test. De naam en bijnaam staan ook in
              alle 12 hand-outs.
            </span>
          </li>
          <li className="flex flex-col gap-1 rounded-xl bg-accent-zacht/60 p-3">
            <Link href="/admin/types/velden" className="font-medium text-accent underline-offset-4 hover:underline">
              3. Eén tekst in meerdere hand-outs →
            </Link>
            <span className="text-foreground/70">
              Staat dezelfde tekst in meerdere hand-outs, pas hem dan in één keer overal aan onder Teksten per onderdeel.
            </span>
          </li>
        </ol>
      </section>

      <section id="handouts" aria-labelledby="handouts-kop" className={`${kaart} scroll-mt-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="handouts-kop" className="text-lg font-semibold">
            1. De 12 hand-outs van {type.naam}
            <UitlegIcoon tekst="Elke klant met dit figuur krijgt één van deze 12 adviezen. Welke, hangt af van haar lengte en maat." />
          </h2>
          <span className="text-sm text-foreground/70">
            {totaalIngevuld} van {totaalVelden} onderdelen ingevuld
          </span>
        </div>
        <p className="text-sm text-foreground/70">
          Elke klant met dit figuur krijgt één van deze hand-outs, afhankelijk van haar lengte (rij) en postuur (kolom).
          Klik op <strong>Bewerken</strong> om de teksten en foto&rsquo;s aan te passen, of op <strong>PDF</strong> om te
          zien hoe de klant hem krijgt.
        </p>
        <HandoutTabel handouts={handouts} />
        <p className="text-sm text-foreground/70">
          De test wijst dit figuur toe bij de uitkomst{uitkomsten.length === 1 ? "" : "en"}:{" "}
          <strong>{uitkomsten.length ? uitkomsten.join(", ") : "nog geen"}</strong>.{" "}
          <Link
            href="/admin/lichaamstypes#koppeling"
            className="text-accent underline underline-offset-2"
            data-uitleg="Kies bij welke uitkomst van de test dit figuur hoort."
          >
            Koppeling aanpassen
          </Link>
        </p>
      </section>

      <div id="figuur" className="flex scroll-mt-6 flex-col gap-2 pt-2">
        <h2 className="text-xl">
          2. Het figuur {type.naam}
          <UitlegIcoon tekst="Wat je hieronder verandert, geldt voor het hele figuur. De klant ziet het bij de uitslag van de test." />
        </h2>
        <p className="text-sm text-foreground/70">
          Deze gegevens gelden voor het hele figuur. De klant ziet ze bij de uitslag van de test. Alleen de naam en de bijnaam
          staan ook in de 12 hand-outs hierboven.
        </p>
      </div>
      <LichaamstypeFormulier type={type} foto={foto} />

      <section className={`${kaart} border-red-200 dark:border-red-900`}>
        <h2 className="text-lg font-semibold">
          Archiveren of verwijderen
          <UitlegIcoon tekst="Wil je dit figuur niet meer? Haal dan liever het vinkje bij Actief weg." />
        </h2>
        <p className="text-sm text-foreground/70">
          Wil je dit type niet meer gebruiken, zet het dan hierboven op <strong>niet actief</strong>: het verdwijnt uit de
          test en van de website, maar bestaande uitslagen en PDF&rsquo;s blijven werken.
        </p>
        {kanVerwijderen ? (
          <>
            <p className="text-sm text-foreground/70">
              Verwijderen haalt het type en zijn 12 hand-outs (teksten en beeldkoppelingen) definitief weg. De beelden zelf
              blijven in de beeldbank.
            </p>
            <VerwijderFormulier code={type.code} naam={type.naam} />
          </>
        ) : (
          <p className="text-sm text-foreground/70">
            Verwijderen kan niet:{" "}
            {orders ? `er ${orders === 1 ? "hoort 1 bestelling" : `horen ${orders} bestellingen`} bij dit type` : ""}
            {orders && uitkomsten.length ? " en " : ""}
            {uitkomsten.length ? "de berekening gebruikt dit type nog als uitkomst" : ""}.
          </p>
        )}
      </section>
    </main>
  );
}
