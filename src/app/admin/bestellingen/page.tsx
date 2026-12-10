import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { vereisBeheerder } from "@/lib/admin-auth";
import { logActie } from "@/lib/beheer-log";
import { heeftRecht } from "@/lib/rollen";
import { adminClient } from "@/lib/supabase/admin";
import { leesInstelling } from "@/lib/instellingen";
import { maakTesttoken, tokenVerlooptOp } from "@/lib/tokens";
import { AdminNav } from "../AdminNav";
import { STATUS_LABEL } from "@/lib/admin/status";
import { gratisTestAan } from "@/lib/order-status";
import { ORDER_RIJ_KOLOMMEN, OrderRij, type OrderRijGegevens } from "./OrderRij";
import { veiligeZoekterm } from "@/lib/zoeken/regels";
import { ADVIEZEN_PDF } from "@/lib/opslag";
import { invoer, knop, knopGevaar } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { ExportFormulier } from "./ExportFormulier";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { Melding } from "../Melding";
import { Bladeren } from "@/components/admin/Bladeren";
import { aantalBladen, bladBereik, bladHref, leesBladNummer, splitsBlad } from "@/components/admin/bladeren";

export const dynamic = "force-dynamic";

const PAD = "/admin/bestellingen";

// Alleen actief in testmodus (env-gated). Maakt een verse betaalde testbestelling
// met unieke gegevens en opent direct de test.
async function nieuweTest() {
  "use server";
  await vereisBeheerder("bestellingen");
  if (!gratisTestAan()) return;
  const supabase = adminClient();
  const dagen = Number((await leesInstelling("token_geldigheid_dagen")) || "30");
  const token = maakTesttoken();
  const stempel = new Date().toLocaleString("nl-NL", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  await supabase.from("orders").insert({
    klantnaam: `Test ${stempel}`,
    email: `test+${Date.now()}@voorbeeld.nl`,
    voorwaarden_akkoord: true,
    directe_levering_akkoord: true,
    bedrag_cent: 0,
    valuta: "EUR",
    status: "betaald",
    betaald_op: new Date().toISOString(),
    nabetaling_klaar_op: new Date().toISOString(),
    testtoken: token,
    token_verloopt_op: tokenVerlooptOp(dagen),
  });
  redirect(`/test/${token}`);
}

// Verwijdert alle bestellingen + hun PDF's (alleen in testmodus).
async function verwijderAlle() {
  "use server";
  const ik = await vereisBeheerder("bestellingen_verwijderen");
  if (!gratisTestAan()) return;
  const supabase = adminClient();
  const { data } = await supabase.from("orders").select("pdf_pad");
  const paden = (data ?? []).map((o) => o.pdf_pad).filter(Boolean) as string[];
  if (paden.length) await supabase.storage.from(ADVIEZEN_PDF).remove(paden);
  await supabase.from("orders").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await logActie({
    actie: "order.alle_verwijderen",
    onderwerpSoort: "order",
    omschrijving: `Alle ${data?.length ?? 0} bestellingen verwijderd (testmodus)`,
    gebruiker: ik,
  });
  revalidatePath(PAD);
  revalidatePath("/admin");
  redirect(`${PAD}?ok=${encodeURIComponent(`Alle ${data?.length ?? 0} testbestellingen zijn verwijderd.`)}`);
}

type Zoek = { q?: string; status?: string; pagina?: string; ok?: string };

/** Bouwt een link naar deze pagina met de huidige filters, met enkele waarden aangepast (pagina 1 tenzij gekozen). */
function lijstLink(huidig: Zoek, wijziging: Partial<Zoek>, pagina = 1): string {
  return bladHref(PAD, { q: huidig.q, status: huidig.status, ...wijziging }, pagina);
}

/** Bestellingen met zoekterm en status, nieuwste eerst (id als vaste volgorde bij gelijke tijd). */
function lijstQuery(veilig: string, status: string | undefined, tellen: "rijen" | "alleen") {
  let query = adminClient()
    .from("orders")
    .select(tellen === "alleen" ? "id" : ORDER_RIJ_KOLOMMEN, { count: "exact", head: tellen === "alleen" })
    .order("aangemaakt_op", { ascending: false })
    .order("id");
  if (veilig) {
    query = query.or(`klantnaam.ilike.*${veilig}*,email.ilike.*${veilig}*,toegekend_type.ilike.*${veilig}*`);
  }
  if (status) query = query.eq("status", status);
  return query;
}

export default async function BestellingenPagina({ searchParams }: { searchParams: Promise<Zoek> }) {
  const ik = await vereisBeheerder("bestellingen");
  const zoek = await searchParams;
  const q = (zoek.q ?? "").trim();
  const status = zoek.status && zoek.status in STATUS_LABEL ? zoek.status : undefined;
  const huidig: Zoek = { q: q || undefined, status };
  const ok = typeof zoek.ok === "string" ? zoek.ok : null;

  const pagina = leesBladNummer(zoek.pagina);

  // Tekens die de filtersyntax van Supabase verstoren weghalen.
  const veilig = veiligeZoekterm(q);
  const { van, tot } = bladBereik(pagina);
  const { data: orders, count } = await lijstQuery(veilig, status, "rijen").range(van, tot);
  const lijst = splitsBlad((orders ?? []) as unknown as OrderRijGegevens[], pagina).rijen;
  // Pagina bestaat niet (meer)? Dan naar de laatste pagina die wel bestaat.
  if (pagina > 1 && lijst.length === 0) {
    const telling = await lijstQuery(veilig, status, "alleen");
    if (!telling.error) redirect(lijstLink(huidig, {}, aantalBladen(telling.count)));
  }
  const totaal = count ?? lijst.length;
  const paginas = aantalBladen(totaal);

  const testmodus = gratisTestAan();
  const gefilterd = Boolean(veilig || status);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/bestellingen" />
      <AdminKop
        titel="Bestellingen"
        acties={
          heeftRecht(ik.rol, "bestellingen_aanmaken") ? (
            <Link
              href="/admin/bestellingen/nieuw"
              className={knop}
              data-uitleg="Maak zelf een bestelling, bijvoorbeeld als cadeau. De klant krijgt een mail met de link naar de test."
            >
              Nieuwe bestelling
            </Link>
          ) : undefined
        }
      />

      {ok && <Melding soort="ok">{ok}</Melding>}

      {testmodus && (
        <section className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-black/15 p-4 dark:border-white/20">
          <span className="text-sm font-medium" data-uitleg="De site staat in proefstand. Bestellingen zijn hier niet echt.">
            Testmodus
          </span>
          <form action={nieuweTest}>
            <WachtKnop
              className={knop}
              bezig="Even geduld…"
              data-uitleg="Maakt een nep-bestelling en opent de test. Zo kun je de test zelf proberen."
            >
              Nieuwe test starten
            </WachtKnop>
          </form>
          {heeftRecht(ik.rol, "bestellingen_verwijderen") && (
            <form action={verwijderAlle}>
              <WachtKnop
                className={knopGevaar}
                bezig="Verwijderen…"
                bevestiging="Echt ALLE bestellingen verwijderen, met hun adviezen? Dit kun je niet terugdraaien."
                data-uitleg="Let op: dit gooit álle bestellingen weg. Dit kun je niet terugdraaien."
              >
                Alle testbestellingen verwijderen
              </WachtKnop>
            </form>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <form action={PAD} method="get" className="flex flex-col gap-2 sm:flex-row">
          <input
            name="q"
            defaultValue={q}
            type="search"
            placeholder="Zoek op naam, e-mail of type (bijv. 8X)"
            aria-label="Zoeken"
            className={`${invoer} flex-1`}
          />
          <select
            name="status"
            data-uitleg="Kies een stand, bijvoorbeeld ‘Betaald’. Dan zie je alleen die bestellingen."
            defaultValue={status ?? ""}
            aria-label="Status"
            className={invoer}
          >
            <option value="">Alle statussen</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button className={knop} data-uitleg="Laat alleen bestellingen zien die passen bij wat je typte of koos. Er verandert niets.">
            Zoeken
          </button>
        </form>
        {gefilterd && (
          <p className="text-sm text-foreground/70">
            {totaal.toLocaleString("nl-NL")} gevonden ·{" "}
            <Link href={lijstLink(huidig, { q: undefined, status: undefined })} className="underline underline-offset-4">
              filter wissen
            </Link>
          </p>
        )}
        {lijst.length === 0 ? (
          <p className="text-sm text-foreground/70">
            {gefilterd ? (
              <>
                Geen bestellingen gevonden. Probeer een ander woord, of{" "}
                <Link href={lijstLink(huidig, { q: undefined, status: undefined })} className="underline underline-offset-4">
                  wis het filter
                </Link>
                .
              </>
            ) : (
              "Nog geen bestellingen. Zodra iemand de test koopt, zie je de bestelling hier."
            )}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {lijst.map((o) => (
              <OrderRij key={o.id} o={o} />
            ))}
          </div>
        )}
        {lijst.length > 0 && (
          <Bladeren
            totaal={totaal}
            pagina={pagina}
            paginas={paginas}
            href={(p) => lijstLink(huidig, {}, p)}
            enkel="bestelling"
            meer="bestellingen"
          />
        )}
      </section>

      <ExportFormulier soorten={["bestellingen", "creditnotas", "cadeaubonnen"]} />
    </main>
  );
}
