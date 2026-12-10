import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { vereisBeheerder } from "@/lib/admin-auth";
import { logActie } from "@/lib/beheer-log";
import { adminClient } from "@/lib/supabase/admin";
import { formatteerBedrag } from "@/lib/prijs";
import { CADEAUBON_KOLOMMEN, verstuurBon, type CadeaubonRij } from "@/lib/cadeaubon/verwerken";
import { UUID_PATROON } from "@/lib/nieuwsbrief/links";
import { BETAALDE_STATUSSEN } from "@/lib/order-status";
import { AdminNav } from "../AdminNav";
import { Melding } from "../Melding";
import { datum, vandaagAmsterdam } from "@/lib/datum";
import { FACTUREN } from "@/lib/opslag";
import { badge, knopKlein, tekstZacht, toon } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { heeftRecht } from "@/lib/rollen";
import { ExportFormulier } from "../bestellingen/ExportFormulier";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { databaseFoutTekst, leesbareFoutTekst } from "@/components/admin/databaseFoutTekst";

export const dynamic = "force-dynamic";

const PAD = "/admin/cadeaubonnen";

const STATUS: Record<CadeaubonRij["status"], { label: string; klasse: string }> = {
  aangemaakt: { label: "Wacht op betaling", klasse: toon.grijs },
  betaald: { label: "Betaald, nog niet verstuurd", klasse: toon.amber },
  verzonden: { label: "Verstuurd", klasse: toon.accent },
  mislukt: { label: "Betaling mislukt", klasse: toon.grijs },
  verlopen: { label: "Betaling verlopen", klasse: toon.grijs },
};

function terug(melding: string, soort: "ok" | "fout" = "ok"): never {
  redirect(`${PAD}?${soort}=${encodeURIComponent(melding)}`);
}

async function verstuurOpnieuw(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("cadeaubonnen");
  const id = String(formData.get("id") ?? "");
  const kopie = formData.get("kopie") === "1";
  if (!UUID_PATROON.test(id)) terug("Onbekende cadeaubon.", "fout");
  let aan: string;
  try {
    aan = await verstuurBon(id, { kopieNaarKoper: kopie });
  } catch (e) {
    terug(leesbareFoutTekst(e, "De mail kon niet worden verstuurd. Probeer het over een paar minuten nog een keer."), "fout");
  }
  await logActie({
    actie: "cadeaubon.opnieuw_versturen",
    onderwerpSoort: "cadeaubon",
    onderwerpId: id,
    omschrijving: `Cadeaubon opnieuw verstuurd naar ${aan}${kopie ? " (met kopie naar koper)" : ""}`,
    gebruiker: ik,
  });
  revalidatePath(PAD);
  terug(`Cadeaubon verstuurd naar ${aan}.`);
}

interface CodeInfo {
  id: string;
  code: string;
  geldig_tot: string | null;
  aantal_gebruikt: number;
  max_gebruik: number | null;
  actief: boolean;
}

export default async function CadeaubonnenPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fout?: string; alles?: string }>;
}) {
  const ik = await vereisBeheerder("cadeaubonnen");
  const { ok, fout, alles } = await searchParams;
  const supabase = adminClient();

  let query = supabase
    .from("cadeaubon_bestellingen")
    .select(CADEAUBON_KOLOMMEN)
    .order("aangemaakt_op", { ascending: false })
    .limit(300);
  if (!alles) query = query.in("status", ["betaald", "verzonden"]);
  const { data, error } = await query;
  const bonnen = (data ?? []) as CadeaubonRij[];

  const codeIds = bonnen.map((b) => b.kortingscode_id).filter((id): id is string => Boolean(id));
  const { data: codesData } = codeIds.length
    ? await supabase
        .from("kortingscodes")
        .select("id, code, geldig_tot, aantal_gebruikt, max_gebruik, actief")
        .in("id", codeIds)
    : { data: [] };
  const codes = new Map(((codesData ?? []) as CodeInfo[]).map((c) => [c.id, c]));

  // Welke bestelling heeft de code gebruikt?
  const codeTeksten = [...codes.values()].map((c) => c.code);
  const { data: gebruikData } = codeTeksten.length
    ? await supabase
        .from("orders")
        .select("id, kortingscode, klantnaam, status, aangemaakt_op")
        .in("kortingscode", codeTeksten)
        .in("status", [...BETAALDE_STATUSSEN])
    : { data: [] };
  const gebruik = new Map<string, { id: string; klantnaam: string }[]>();
  for (const o of (gebruikData ?? []) as { id: string; kortingscode: string; klantnaam: string }[]) {
    gebruik.set(o.kortingscode, [...(gebruik.get(o.kortingscode) ?? []), o]);
  }

  // Factuurlinks (tijdelijk geldig).
  const paden = bonnen.map((b) => b.factuur_pad).filter((p): p is string => Boolean(p));
  const factuurUrls = new Map<string, string>();
  if (paden.length) {
    const { data: urls } = await supabase.storage.from(FACTUREN).createSignedUrls(paden, 3600);
    for (const u of urls ?? []) if (u.path && u.signedUrl) factuurUrls.set(u.path, u.signedUrl);
  }

  const totaal = bonnen
    .filter((b) => b.status === "betaald" || b.status === "verzonden")
    .reduce((som, b) => som + b.bedrag_cent, 0);

  const vandaag = vandaagAmsterdam(new Date());

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 p-4 sm:p-8">
      <AdminNav actief="/admin/cadeaubonnen" />
      <AdminKop
        titel="Cadeaubonnen"
        beschrijving={
          <>
            Cadeaubonnen die via <Link href="/cadeaubon" className="underline underline-offset-2">/cadeaubon</Link> zijn
            gekocht. Na betaling krijgt elke bon een eigen eenmalige code (zie ook{" "}
            <Link href="/admin/kortingscodes" className="underline underline-offset-2">Kortingscodes</Link>). Geplande bonnen
            gaan op de gekozen dag mee met de nachtelijke controle.
          </>
        }
      >
        <p className="text-sm">
          {alles ? (
            <Link href={PAD} className="underline underline-offset-4" data-uitleg="Verbergt bonnen die nooit betaald zijn.">
              Alleen betaalde bonnen tonen
            </Link>
          ) : (
            <Link
              href={`${PAD}?alles=1`}
              className="underline underline-offset-4"
              data-uitleg="Laat ook bonnen zien waarbij iemand begon, maar niet betaalde."
            >
              Ook onbetaalde pogingen tonen
            </Link>
          )}
          <span className={`ml-3 ${tekstZacht}`}>Totaal betaald (in deze lijst): {formatteerBedrag(totaal)}</span>
        </p>
      </AdminKop>

      {ok && <Melding soort="ok">{ok}</Melding>}
      {(fout || error) && <Melding soort="fout">{fout ?? databaseFoutTekst("De cadeaubonnen laden", error)}</Melding>}

      {bonnen.length === 0 ? (
        <p className="text-sm text-foreground/70">
          {alles
            ? "Nog geen cadeaubonnen."
            : "Nog geen betaalde cadeaubonnen. Zodra iemand een cadeaubon koopt op de website, zie je hem hier."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {bonnen.map((b) => {
            const st = STATUS[b.status];
            const code = b.kortingscode_id ? codes.get(b.kortingscode_id) : undefined;
            const gebruikt = code ? (gebruik.get(code.code) ?? []) : [];
            const factuurUrl = b.factuur_pad ? factuurUrls.get(b.factuur_pad) : undefined;
            const betaald = b.status === "betaald" || b.status === "verzonden";
            return (
              <li
                key={b.id}
                className="flex flex-col gap-3 rounded-lg border border-black/10 bg-kaart px-4 py-3 text-sm dark:border-white/15"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col">
                    <Link href={`${PAD}/${b.id}`} className="font-medium underline-offset-4 hover:underline">
                      {formatteerBedrag(b.bedrag_cent, b.valuta || "EUR")} · {b.koper_naam}{" "}
                      <span className="font-normal text-foreground/70">({b.koper_email})</span>
                    </Link>
                    <span className="text-foreground/70">
                      {b.bezorging === "ontvanger"
                        ? `Naar ontvanger: ${b.ontvanger_naam ?? "–"} (${b.ontvanger_email ?? "–"})${b.verzend_op ? ` · gepland op ${datum(b.verzend_op)}` : ""}`
                        : `Naar de koper${b.ontvanger_naam ? ` · voor ${b.ontvanger_naam}` : ""}`}
                    </span>
                    <span className="text-foreground/70">
                      Besteld {datum(b.aangemaakt_op)}
                      {b.betaald_op ? ` · betaald ${datum(b.betaald_op)}` : ""}
                      {b.verzonden_op ? ` · verstuurd ${datum(b.verzonden_op)}` : ""}
                      {factuurUrl ? (
                        <>
                          {" · "}
                          <a href={factuurUrl} className="text-accent underline underline-offset-2">
                            factuur {b.factuur_pad?.replace(/\.pdf$/, "")}
                          </a>
                        </>
                      ) : null}
                    </span>
                  </div>
                  <span className={`${badge} ${st.klasse}`}>
                    <span className="sr-only">Status: </span>
                    {st.label}
                  </span>
                </div>

                {betaald && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-3 dark:border-white/10">
                    <span className="flex flex-col">
                      {code ? (
                        <>
                          <span className="font-mono font-medium">{code.code}</span>
                          <span className="text-foreground/70">
                            {code.aantal_gebruikt}
                            {code.max_gebruik !== null ? ` / ${code.max_gebruik}` : ""} gebruikt
                            {code.geldig_tot ? ` · geldig t/m ${datum(code.geldig_tot)}` : ""}
                            {!code.actief ? " · geblokkeerd" : ""}
                            {(b.terugbetaald_cent ?? 0) > 0
                              ? ` · ${formatteerBedrag(b.terugbetaald_cent ?? 0, b.valuta || "EUR")} terugbetaald`
                              : ""}
                            {gebruikt.map((o) => (
                              <span key={o.id}>
                                {" · "}
                                <Link href={`/admin/order/${o.id}`} className="underline underline-offset-2">
                                  bestelling van {o.klantnaam}
                                </Link>
                              </span>
                            ))}
                          </span>
                        </>
                      ) : (
                        <span className="text-foreground/70">Nog geen code (wordt aangemaakt bij versturen).</span>
                      )}
                    </span>
                    <span className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`${PAD}/${b.id}`}
                        className={knopKlein}
                        data-uitleg="Open deze bon: namen verbeteren, code aan- of uitzetten of geld teruggeven."
                      >
                        Beheren
                        <span className="sr-only"> (bon van {b.koper_naam})</span>
                      </Link>
                      <form action={verstuurOpnieuw}>
                        <input type="hidden" name="id" value={b.id} />
                        <WachtKnop
                          className={knopKlein}
                          bezig="Versturen…"
                          bevestiging={
                            b.status === "betaald" && b.verzend_op && b.verzend_op > vandaag
                              ? `Deze bon staat gepland voor ${datum(b.verzend_op)}. Wil je hem nu al versturen?`
                              : undefined
                          }
                          data-uitleg={
                            b.bezorging === "ontvanger" && b.ontvanger_email
                              ? "De ontvanger krijgt de cadeaubon nu meteen per mail."
                              : "De koper krijgt de cadeaubon nu meteen per mail."
                          }
                        >
                          {b.status === "verzonden" ? "Bon opnieuw versturen" : "Bon nu versturen"}
                          <span className="sr-only"> (bon van {b.koper_naam})</span>
                        </WachtKnop>
                      </form>
                      {b.bezorging === "ontvanger" && (
                        <form action={verstuurOpnieuw}>
                          <input type="hidden" name="id" value={b.id} />
                          <input type="hidden" name="kopie" value="1" />
                          <WachtKnop
                            className={knopKlein}
                            bezig="Versturen…"
                            data-uitleg="De koper krijgt zelf ook de cadeaubon per mail. De ontvanger krijgt niets."
                          >
                            Kopie naar koper
                            <span className="sr-only"> ({b.koper_naam})</span>
                          </WachtKnop>
                        </form>
                      )}
                    </span>
                  </div>
                )}
                {b.boodschap && (
                  <p className="border-t border-black/5 pt-3 whitespace-pre-line text-foreground/70 italic dark:border-white/10">
                    “{b.boodschap}”
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {heeftRecht(ik.rol, "bestellingen") && <ExportFormulier soorten={["cadeaubonnen", "creditnotas"]} />}
    </main>
  );
}
