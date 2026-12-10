import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { toonDatumTijd } from "@/lib/datum";
import { lijstPrullenbak, type PrullenbakItem } from "@/lib/versies/beheer";
import { AdminNav, Melding } from "../../AdminNav";
import { PrullenbakKnoppen } from "./Knoppen";
import { AdminKop } from "@/components/admin/AdminKop";
import { kaartVlak } from "@/components/admin/stijl";
import { laadFoutTekst } from "@/components/admin/editor/foutmelding";

export const dynamic = "force-dynamic";

const FOUTEN: Record<string, string> = {
  onbekend: "Onbekend onderdeel.",
  herstellen: "Herstellen is niet gelukt. Misschien is het al hersteld; kijk bij de pagina's of het blog.",
  wissen: "Wissen is niet gelukt. Probeer het opnieuw.",
};

export default async function Prullenbak({ searchParams }: { searchParams: Promise<{ fout?: string; gewist?: string }> }) {
  await vereisBeheerder("prullenbak");
  const sp = await searchParams;
  let items: PrullenbakItem[] = [];
  let laadFout: string | null = null;
  try {
    items = await lijstPrullenbak();
  } catch (e) {
    laadFout = laadFoutTekst("De pagina's en berichten in de prullenbak", e);
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <AdminNav actief="/admin/versies/prullenbak" />
      <AdminKop
        titel="Prullenbak"
        beschrijving={
          <>
            Verwijderde <Link href="/admin/paginas" className="underline underline-offset-4">pagina&apos;s</Link> en{" "}
            <Link href="/admin/blog" className="underline underline-offset-4">blogberichten</Link>. Met &quot;Herstellen&quot; komt de laatste versie terug als
            concept; is het webadres inmiddels in gebruik, dan krijgt het een nummer erachter (bijv. -2).
          </>
        }
      />

      {sp.fout && <Melding soort="fout">{FOUTEN[sp.fout] ?? "Er ging iets mis. Probeer het nog een keer."}</Melding>}
      {sp.gewist && <Melding soort="ok">De geschiedenis is definitief gewist.</Melding>}
      {laadFout && <Melding soort="fout">{laadFout}</Melding>}

      {!laadFout && items.length === 0 && (
        <p className="rounded-2xl border border-dashed border-black/15 px-5 py-8 text-center text-sm text-foreground/70 dark:border-white/20">
          De prullenbak is leeg. Gooi je een pagina of blogbericht weg, dan komt het hier. Je kunt het dan terugzetten.
        </p>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {items.map((i) => (
            <li
              key={`${i.soort}:${i.ref}`}
              className={`${kaartVlak} flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="break-words font-medium">
                  <span
                    className="mr-2 rounded-full bg-black/5 px-2 py-0.5 text-xs font-normal dark:bg-white/10"
                    data-uitleg={i.soort === "pagina" ? "Dit was een pagina van je website." : "Dit was een blogbericht."}
                  >{i.soort === "pagina" ? "Pagina" : "Blog"}</span>
                  {i.titel}
                </p>
                <p className="break-all text-xs text-foreground/70">
                  {i.soort === "pagina" ? `/${i.slug}` : `/blog/${i.slug}`} · laatste versie {toonDatumTijd(i.op)}
                  {i.door ? ` door ${i.door}` : ""} · {i.aantalVersies} versie{i.aantalVersies === 1 ? "" : "s"}
                </p>
              </div>
              <PrullenbakKnoppen versieId={i.versieId} soort={i.soort} refId={i.ref} titel={i.titel} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
