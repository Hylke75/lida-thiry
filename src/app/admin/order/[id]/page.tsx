import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { vereisBeheerder } from "@/lib/admin-auth";
import { logActie } from "@/lib/beheer-log";
import { heeftRecht } from "@/lib/rollen";
import { adminClient } from "@/lib/supabase/admin";
import { leverAdvies } from "@/lib/advies-leveren";
import { TYPE_SLEUTEL_PATROON } from "@/lib/lichaamstype-regels";
import { signedFactuurUrl } from "@/lib/factuur";
import { leesInstelling } from "@/lib/instellingen";
import { stuurTestlinkMail } from "@/lib/resend";
import { tokenVerlooptOp } from "@/lib/tokens";
import { leesSectieVers } from "@/lib/inhoud/lees";
import { TEST_VRAGEN } from "@/lib/inhoud/groepen/test";
import { AdminNav, Melding } from "../../AdminNav";
import { BETAALDE_STATUSSEN } from "@/lib/admin/status";
import { isOpen, OPEN_STATUSSEN } from "@/lib/order-status";
import { geefKortingsclaimVrij } from "@/lib/bestelling-betaald";
import { ADVIEZEN_PDF } from "@/lib/opslag";
import { invoer, invoerBreed, knop, knopGevaar, knopSecundair, tekstUitleg } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { FACTUREN } from "@/lib/opslag";
import { formatteerBedrag } from "@/lib/prijs";
import { datum, vandaagAmsterdam } from "@/lib/datum";
import { TERUGBETAALD_STATUS } from "@/lib/order-status";
import { betaalwijzeLabel } from "@/lib/verkoop/export";
import { ActieFormulier } from "../../types/ActieFormulier";
import { betaalTerug, herstelToegang, wijzigOrder } from "./acties";
import { OrderStatusLabel } from "../../bestellingen/OrderRij";

export const dynamic = "force-dynamic";

/** Geldige typesleutel: categorie 1–12 gevolgd door X, A, V, H of 8. */
const TYPE_PATROON = TYPE_SLEUTEL_PATROON;

const MELDINGEN: Record<string, { soort: "ok" | "fout"; tekst: string }> = {
  type_ok: { soort: "ok", tekst: "Het type is aangepast en het advies is opnieuw verstuurd." },
  type_ok_levering_mislukt: {
    soort: "fout",
    tekst: "Het type is aangepast, maar het advies kon niet verstuurd worden. Probeer ‘Advies-PDF opnieuw versturen’.",
  },
  type_ongeldig: {
    soort: "fout",
    tekst: "Dat is geen geldig type. Gebruik een getal van 1 tot en met 12 gevolgd door X, A, V, H of 8 (bijvoorbeeld 8X of 12A).",
  },
  type_onbekend: {
    soort: "fout",
    tekst: "Dit type bestaat (nog) niet in de adviezen. Controleer of de adviesteksten voor dit type zijn geïmporteerd.",
  },
  aangemaakt: {
    soort: "ok",
    tekst: "De bestelling is aangemaakt. De klant krijgt de bevestigingsmail met de testlink (en de factuur, als er betaald is).",
  },
  advies_ok: { soort: "ok", tekst: "Het advies is opnieuw verstuurd." },
  advies_mislukt: { soort: "fout", tekst: "Het advies kon niet verstuurd worden. Probeer het later opnieuw." },
  testlink_ok: { soort: "ok", tekst: "De testlink is opnieuw naar de klant gestuurd." },
  testlink_niet_betaald: { soort: "fout", tekst: "Deze bestelling is niet betaald; er is geen testlink verstuurd." },
  testlink_mislukt: { soort: "fout", tekst: "De testlink kon niet verstuurd worden. Probeer het later opnieuw." },
  type_niet_betaald: { soort: "fout", tekst: "Deze bestelling is niet betaald; er is geen type toegekend." },
  verwijderen_geweigerd: {
    soort: "fout",
    tekst: "Een betaalde bestelling of een bestelling met een factuurnummer kan niet worden verwijderd (de administratie moet bewaard blijven).",
  },
  verwijderen_mislukt: { soort: "fout", tekst: "Verwijderen mislukte. Probeer het later opnieuw." },
};

function terug(id: string, melding: string): never {
  revalidatePath(`/admin/order/${id}`);
  redirect(`/admin/order/${id}?melding=${melding}`);
}

async function kenTypeToe(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("bestellingen");
  const id = String(formData.get("id"));
  const sleutel = String(formData.get("sleutel") || "").trim().toUpperCase();
  if (!TYPE_PATROON.test(sleutel)) terug(id, "type_ongeldig");
  const supabase = adminClient();
  const { data: type } = await supabase.from("adviestypes").select("sleutel").eq("sleutel", sleutel).maybeSingle();
  if (!type) terug(id, "type_onbekend");

  const { data: bijgewerkt, error } = await supabase
    .from("orders")
    .update({ toegekend_type: sleutel, status: "test_afgerond", afgerond_op: new Date().toISOString() })
    .eq("id", id)
    .in("status", BETAALDE_STATUSSEN)
    .select("id");
  if (error || !bijgewerkt?.length) terug(id, "type_niet_betaald");
  let gelukt = false;
  try {
    gelukt = await leverAdvies(id);
  } catch {
    gelukt = false;
  }
  await logActie({
    actie: "order.type_toekennen",
    onderwerpSoort: "order",
    onderwerpId: id,
    omschrijving: `Type ${sleutel} toegekend (status: test afgerond)${gelukt ? "" : "; advies versturen mislukt"}`,
    details: { type: sleutel, status: "test_afgerond", advies_verstuurd: gelukt },
    gebruiker: ik,
  });
  terug(id, gelukt ? "type_ok" : "type_ok_levering_mislukt");
}

async function verstuurOpnieuw(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("bestellingen");
  const id = String(formData.get("id"));
  let gelukt = false;
  try {
    gelukt = await leverAdvies(id);
  } catch {
    gelukt = false;
  }
  await logActie({
    actie: "order.advies_opnieuw",
    onderwerpSoort: "order",
    onderwerpId: id,
    omschrijving: gelukt ? "Advies opnieuw verstuurd" : "Advies opnieuw versturen mislukt",
    gebruiker: ik,
  });
  terug(id, gelukt ? "advies_ok" : "advies_mislukt");
}

async function stuurTestlinkOpnieuw(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("bestellingen");
  const id = String(formData.get("id"));
  const supabase = adminClient();
  const { data: order } = await supabase
    .from("orders")
    .select("klantnaam, email, status, testtoken, token_verloopt_op")
    .eq("id", id)
    .single();
  if (!order?.testtoken || !BETAALDE_STATUSSEN.includes(order.status)) terug(id, "testlink_niet_betaald");

  const geldigDagen = Number((await leesInstelling("token_geldigheid_dagen")) || "30");
  // Is de link verlopen, dan krijgt de klant weer de volledige geldigheidsduur.
  if (order.token_verloopt_op && new Date(order.token_verloopt_op) < new Date()) {
    await supabase.from("orders").update({ token_verloopt_op: tokenVerlooptOp(geldigDagen) }).eq("id", id);
  }
  let gelukt = true;
  try {
    await stuurTestlinkMail({ naam: order.klantnaam, email: order.email, token: order.testtoken, geldigDagen });
  } catch {
    gelukt = false;
  }
  await logActie({
    actie: "order.testlink_opnieuw",
    onderwerpSoort: "order",
    onderwerpId: id,
    omschrijving: gelukt ? `Testlink opnieuw gestuurd naar ${order.email}` : "Testlink opnieuw sturen mislukt",
    gebruiker: ik,
  });
  terug(id, gelukt ? "testlink_ok" : "testlink_mislukt");
}

async function verwijderBestelling(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("bestellingen_verwijderen");
  const id = String(formData.get("id"));
  const supabase = adminClient();
  const { data } = await supabase
    .from("orders")
    .select("pdf_pad, klantnaam, email, status, bedrag_cent, factuurnummer")
    .eq("id", id)
    .single();
  // Betaalde bestellingen en bestellingen met een factuur blijven bewaard.
  if (!data || data.factuurnummer || !isOpen(data.status)) terug(id, "verwijderen_geweigerd");
  // Een geclaimde kortingscode/cadeaubon eerst weer vrijgeven.
  try {
    await geefKortingsclaimVrij(id);
  } catch {
    terug(id, "verwijderen_mislukt");
  }
  const { data: weg, error } = await supabase
    .from("orders")
    .delete()
    .eq("id", id)
    .is("factuurnummer", null)
    .in("status", [...OPEN_STATUSSEN])
    .select("id");
  if (error || !weg?.length) terug(id, error ? "verwijderen_mislukt" : "verwijderen_geweigerd");
  if (data.pdf_pad) await supabase.storage.from(ADVIEZEN_PDF).remove([data.pdf_pad]);
  await logActie({
    actie: "order.verwijderen",
    onderwerpSoort: "order",
    onderwerpId: id,
    omschrijving: `Bestelling verwijderd (${data.klantnaam ?? ""} <${data.email ?? ""}>, ${data.status})`,
    details: { status: data.status, bedrag_cent: data.bedrag_cent },
    gebruiker: ik,
  });
  revalidatePath("/admin/bestellingen");
  redirect("/admin/bestellingen");
}

function Regel({ label, waarde }: { label: string; waarde: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-black/5 py-1.5 text-sm dark:border-white/10">
      <span className="text-foreground/70">{label}</span>
      <span className="text-right">{waarde}</span>
    </div>
  );
}

export default async function OrderDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ melding?: string }>;
}) {
  const ik = await vereisBeheerder("bestellingen");
  const { id } = await params;
  const { melding } = await searchParams;
  const supabase = adminClient();

  const { data: order } = await supabase.from("orders").select("*").eq("id", id).single();
  if (!order) {
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-6 p-6 sm:p-8">
        <AdminNav actief="/admin/bestellingen" />
        <p>Deze bestelling bestaat niet (meer). Misschien is hij verwijderd.</p>
        <Link href="/admin/bestellingen" className="text-sm underline underline-offset-4">
          ← Terug naar bestellingen
        </Link>
      </main>
    );
  }
  const factuurUrl = order.factuur_pad ? await signedFactuurUrl(order.factuur_pad) : null;
  const { data: r } = await supabase.from("testresultaten").select("*").eq("order_id", id).maybeSingle();
  const cm = (v: number | null | undefined) => (v == null ? "–" : `${v} cm`);
  const antwoorden = (r?.pasvormantwoorden ?? {}) as Record<string, unknown>;
  // Toon de huidige vraagtekst; is de vraag inmiddels verwijderd, dan de opgeslagen sleutel.
  const vraagTekst = new Map(
    (await leesSectieVers(TEST_VRAGEN)).vragen.map((q) => [q._id, q.vraag.trim()] as const),
  );
  const m = melding ? MELDINGEN[melding] : undefined;
  const betaald = BETAALDE_STATUSSEN.includes(order.status);
  const terugbetaaldStatus = order.status === TERUGBETAALD_STATUS;
  const magTerugbetalen = heeftRecht(ik.rol, "terugbetalen");
  const valuta: string = order.valuta || "EUR";
  const betaaldCent: number = order.bedrag_cent ?? 0;
  const alTerug: number = order.terugbetaald_cent ?? 0;
  const restCent = Math.max(0, betaaldCent - alTerug);

  // Creditnota's bij deze bestelling, met tijdelijke downloadlinks.
  const { data: cnData } = await supabase
    .from("creditnotas")
    .select("id, nummer, bedrag_cent, reden, pad, aangemaakt_op, gemaild_op, mollie_refund_id")
    .eq("order_id", id)
    .order("aangemaakt_op", { ascending: true });
  const creditnotas = (cnData ?? []) as {
    id: string;
    nummer: string;
    bedrag_cent: number;
    reden: string | null;
    pad: string | null;
    aangemaakt_op: string;
    gemaild_op: string | null;
    mollie_refund_id: string | null;
  }[];
  const cnPaden = creditnotas.map((c) => c.pad).filter((p): p is string => Boolean(p));
  const cnUrls = new Map<string, string>();
  if (cnPaden.length) {
    const { data: urls } = await supabase.storage.from(FACTUREN).createSignedUrls(cnPaden, 3600);
    for (const u of urls ?? []) if (u.path && u.signedUrl) cnUrls.set(u.path, u.signedUrl);
  }
  const fg = (order.factuurgegevens ?? {}) as Record<string, string | undefined>;
  const tokenDatum = order.token_verloopt_op ? vandaagAmsterdam(new Date(order.token_verloopt_op)) : "";

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/bestellingen" />
      <AdminKop
        terug={{ href: "/admin/bestellingen", label: "Terug naar bestellingen" }}
        titel={order.klantnaam}
      />

      {m && <Melding soort={m.soort}>{m.tekst}</Melding>}

      <section className="rounded-lg border border-black/10 bg-kaart p-4 dark:border-white/15">
        <Regel label="E-mail" waarde={order.email} />
        <Regel label="Status" waarde={<OrderStatusLabel status={order.status} />} />
        <Regel label="Toegekend type" waarde={order.toegekend_type ?? "–"} />
        <Regel label="Bedrag" waarde={order.bedrag_cent ? formatteerBedrag(order.bedrag_cent, valuta) : "–"} />
        {order.kortingscode && (
          <Regel label="Kortingscode" waarde={`${order.kortingscode} (− ${formatteerBedrag(order.korting_cent ?? 0, valuta)})`} />
        )}
        <Regel
          label="Factuur"
          waarde={
            factuurUrl ? (
              <a href={factuurUrl} className="text-accent underline underline-offset-2">
                {order.factuurnummer ?? "Download"}
              </a>
            ) : (
              order.factuurnummer ?? "–"
            )
          }
        />
        <Regel
          label="Testlink geldig tot"
          waarde={order.token_verloopt_op ? datum(order.token_verloopt_op) : "–"}
        />
        {(betaald || terugbetaaldStatus) && <Regel label="Betaalwijze" waarde={betaalwijzeLabel(order) || "–"} />}
        {alTerug > 0 && <Regel label="Terugbetaald" waarde={formatteerBedrag(alTerug, valuta)} />}
        {creditnotas.map((c) => (
          <Regel
            key={c.id}
            label={`Creditnota ${datum(c.aangemaakt_op)}`}
            waarde={
              <>
                {c.pad && cnUrls.get(c.pad) ? (
                  <a href={cnUrls.get(c.pad)} className="text-accent underline underline-offset-2">
                    {c.nummer}
                  </a>
                ) : (
                  c.nummer
                )}{" "}
                (− {formatteerBedrag(c.bedrag_cent, valuta)}){c.gemaild_op ? " · gemaild" : ""}
                {c.reden ? ` · ${c.reden}` : ""}
              </>
            }
          />
        ))}
        {order.beheer_notitie && <Regel label="Notitie" waarde={order.beheer_notitie} />}
      </section>

      <details className="rounded-lg border border-black/10 bg-kaart p-4 dark:border-white/15">
        <summary
          className="cursor-pointer text-sm font-semibold uppercase tracking-wide text-foreground/70"
          data-uitleg="Hier verander je naam, e-mail en adres. De klant krijgt geen mail."
        >
          Gegevens wijzigen
        </summary>
        <ActieFormulier actie={wijzigOrder} bewaakWijzigingen className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={order.id} />
          <label className="flex flex-col gap-1 text-sm">
            <span>
              Naam <UitlegIcoon tekst="De naam van de klant. Die staat in mails en op nieuwe facturen." />
            </span>
            <input name="klantnaam" required defaultValue={order.klantnaam} className={invoerBreed} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>
              E-mail{" "}
              <UitlegIcoon tekst="Nieuwe mails over deze bestelling gaan naar dit adres. Er gaat nu nog geen mail." />
            </span>
            <input name="email" type="email" required defaultValue={order.email} className={invoerBreed} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span>
              Adres (factuur) <UitlegIcoon tekst="Het adres voor op de factuur. Een factuur die al gemaakt is, verandert niet." />
            </span>
            <input name="adres" defaultValue={fg.adres ?? ""} className={invoerBreed} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>Postcode</span>
            <input name="postcode" defaultValue={fg.postcode ?? ""} className={invoerBreed} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>Plaats</span>
            <input name="plaats" defaultValue={fg.plaats ?? ""} className={invoerBreed} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>Land</span>
            <input name="land" defaultValue={fg.land ?? ""} className={invoerBreed} />
          </label>
          {order.testtoken && (
            <label className="flex flex-col gap-1 text-sm">
              <span>
                Testlink geldig tot en met{" "}
                <UitlegIcoon tekst="Tot deze dag kan de klant de test openen. Daarna werkt de link niet meer." />
              </span>
              <input name="token_geldig_tot" type="date" defaultValue={tokenDatum} className={invoerBreed} />
              <span className={tekstUitleg}>Verlengen kan altijd; de klant krijgt hier geen mail over.</span>
            </label>
          )}
          <p className={`${tekstUitleg} sm:col-span-2`}>
            Een al gemaakte factuur verandert niet mee; bij een fout op de factuur maak je een creditnota (terugbetalen) en
            een nieuwe bestelling.
          </p>
          <div className="sm:col-span-2">
            <button className={knop} data-uitleg="Bewaart de nieuwe gegevens. De klant krijgt geen mail.">
              Opslaan
            </button>
          </div>
        </ActieFormulier>
      </details>

      {magTerugbetalen && (betaald || terugbetaaldStatus) && restCent > 0 && (
        <details className="rounded-lg border border-black/10 bg-kaart p-4 dark:border-white/15">
          <summary
            className="cursor-pointer text-sm font-semibold uppercase tracking-wide text-foreground/70"
            data-uitleg="Hier geef je geld terug aan de klant. Dit kun je niet terugdraaien."
          >
            Terugbetalen
          </summary>
          <ActieFormulier
            actie={betaalTerug}
            bevestig="Weet je zeker dat je geld wilt terugbetalen aan de klant? Dit kan niet ongedaan worden gemaakt."
            className="mt-4 flex flex-col gap-3 text-sm"
          >
            <input type="hidden" name="id" value={order.id} />
            <p className={tekstUitleg}>
              Betaald {formatteerBedrag(betaaldCent, valuta)}
              {alTerug > 0 ? `, al terugbetaald ${formatteerBedrag(alTerug, valuta)}` : ""}; nog terug te betalen:{" "}
              {formatteerBedrag(restCent, valuta)}.{" "}
              {order.mollie_payment_id && order.betaalwijze !== "overboeking"
                ? "Het bedrag gaat via Mollie terug naar de klant."
                : "Er is niet via Mollie betaald: maak het bedrag zelf over; hier leg je het vast en maak je de creditnota."}
            </p>
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Hoeveel</legend>
              <label className="flex items-center gap-2">
                <input type="radio" name="omvang" value="volledig" defaultChecked />
                Alles ({formatteerBedrag(restCent, valuta)})
              </label>
              <label className="flex flex-wrap items-center gap-2">
                <input type="radio" name="omvang" value="deel" />
                Een deel: €
                <input name="bedrag" inputMode="decimal" placeholder="10,00" aria-label="Bedrag in euro" className={`${invoer} w-28`} />
                <UitlegIcoon tekst="Wil je niet alles teruggeven? Kies dit en vul het bedrag in." />
              </label>
            </fieldset>
            <label className="flex flex-col gap-1">
              <span>
                Reden (komt op de creditnota en bij Mollie){" "}
                <UitlegIcoon tekst="De klant ziet deze tekst op het bewijs van terugbetaling. Je mag het leeg laten." />
              </span>
              <input name="reden" maxLength={200} className={invoerBreed} />
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="toegang_behouden" value="1" className="mt-1" />
              <span>
                Toegang tot de test en het advies behouden
                <UitlegIcoon tekst="Met vinkje kan de klant de test en het advies blijven openen. Zonder vinkje niet meer." />
                <span className={`block ${tekstUitleg}`}>
                  Alleen van belang bij een volledige terugbetaling: zonder vinkje werkt de testlink daarna niet meer.
                </span>
              </span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="mailen" value="1" defaultChecked />
              Creditnota naar {order.email} mailen
              <UitlegIcoon tekst="Met vinkje krijgt de klant een mail met het bewijs van terugbetaling. Zonder vinkje niet." />
            </label>
            <div>
              <button
                className={knopGevaar}
                data-uitleg="Het geld gaat terug naar de klant. Dit kun je niet terugdraaien."
              >
                Terugbetalen
              </button>
            </div>
          </ActieFormulier>
        </details>
      )}

      {magTerugbetalen && terugbetaaldStatus && (
        <ActieFormulier actie={herstelToegang} className="flex flex-wrap items-center gap-3 text-sm">
          <input type="hidden" name="id" value={order.id} />
          <span className="text-foreground/70">De toegang tot de test is ingetrokken na de terugbetaling.</span>
          <button
            className={knopSecundair}
            data-uitleg="De klant kan de test en het advies weer openen. Ze krijgt geen mail."
          >
            Toegang herstellen
          </button>
        </ActieFormulier>
      )}

      {r ? (
        <section className="rounded-lg border border-black/10 bg-kaart p-4 dark:border-white/15">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-foreground/70">
            Testresultaat
            <UitlegIcoon tekst="Wat de klant in de test heeft ingevuld. Je kunt het alleen bekijken." />
          </h2>
          <Regel label="Lengte" waarde={cm(r.lengte_cm)} />
          <Regel label="Gewicht" waarde={r.gewicht_kg == null ? "–" : `${r.gewicht_kg} kg`} />
          <Regel label="Borst / taille" waarde={`${cm(r.borst)} / ${cm(r.taille)}`} />
          <Regel label="Hoge heup / heup" waarde={`${cm(r.hoge_heup)} / ${cm(r.heup)}`} />
          {r.behamaat_band != null && <Regel label="Bandmaat bh" waarde={String(r.behamaat_band)} />}
          {r.schouderbreedte != null && <Regel label="Schouderbreedte" waarde={cm(r.schouderbreedte)} />}
          {r.breedste_punt && <Regel label="Breedste punt (spiegel)" waarde={String(r.breedste_punt)} />}
          {r.bovenlichaam && <Regel label="Bovenlichaam (handentest)" waarde={String(r.bovenlichaam)} />}
          <Regel label="Categorie" waarde={String(r.categorie ?? "–")} />
          <Regel label="Rekenmethode" waarde={r.rekenmodel === "lida" ? "Lida" : "FFIT"} />
          <Regel label="FFIT-type" waarde={r.ffit_type ?? "–"} />
          <Regel label="Gekozen silhouet" waarde={r.gekozen_silhouet ?? "–"} />
          {Object.entries(antwoorden).map(([k, v]) => (
            <Regel key={k} label={vraagTekst.get(k) || k} waarde={String(v)} />
          ))}
        </section>
      ) : (
        <p className="text-sm text-foreground/70">Nog geen testresultaat.</p>
      )}

      <section className="flex flex-col gap-5 rounded-lg border border-black/10 bg-kaart p-4 dark:border-white/15">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground/70">
          Acties
          <UitlegIcoon tekst="Knoppen die iets doen met deze bestelling. Bij de meeste krijgt de klant een mail." />
        </h2>

        {betaald && order.testtoken && (
          <form action={stuurTestlinkOpnieuw} className="flex flex-col gap-1">
            <input type="hidden" name="id" value={order.id} />
            <WachtKnop
              className={`w-fit ${knopSecundair}`}
              bezig="Versturen…"
              data-uitleg="De klant krijgt nog een mail met de link naar de test. Er gaat niets verloren."
            >
              Testlink opnieuw sturen
            </WachtKnop>
            <span className="text-xs text-foreground/70">
              Stuurt de klant opnieuw de e-mail met de link naar de test. Is de link verlopen, dan wordt hij verlengd.
            </span>
          </form>
        )}

        {order.toegekend_type && (
          <form action={verstuurOpnieuw} className="flex flex-col gap-1">
            <input type="hidden" name="id" value={order.id} />
            <WachtKnop
              className={`w-fit ${knopSecundair}`}
              bezig="Versturen… (dit duurt even)"
              data-uitleg="De klant krijgt het advies nog een keer per mail. Met je nieuwste teksten."
            >
              Advies-PDF opnieuw versturen
            </WachtKnop>
            <span className="text-xs text-foreground/70">Maakt de PDF opnieuw en mailt die naar de klant.</span>
          </form>
        )}

        {betaald && (
          <form action={kenTypeToe} className="flex flex-col gap-2">
            <input type="hidden" name="id" value={order.id} />
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-black/70 dark:text-white/70">
                Type wijzigen (bijv. 8X of 12A)
                <UitlegIcoon tekst="Het figuurtype van de klant. Het advies hoort bij dit type." />
              </span>
              <span className="text-xs text-foreground/70">
                Alleen nodig als je het berekende type wilt overschrijven. De klant krijgt daarna het nieuwe advies per e-mail.
              </span>
              <span className="flex gap-2">
                <input
                  name="sleutel"
                  defaultValue={order.toegekend_type ?? ""}
                  maxLength={3}
                  autoCapitalize="characters"
                  autoComplete="off"
                  className={`${invoer} w-28 font-mono uppercase`}
                />
                <WachtKnop
                  className={knop}
                  bezig="Bezig…"
                  bevestiging="Het type wijzigen? De klant krijgt meteen een mail met het nieuwe advies."
                  data-uitleg="Zet dit type bij de klant. Ze krijgt meteen een mail met het nieuwe advies."
                >
                  Wijzigen en versturen
                </WachtKnop>
              </span>
            </label>
          </form>
        )}

        {heeftRecht(ik.rol, "bestellingen_verwijderen") && isOpen(order.status) && !order.factuurnummer && (
          <form action={verwijderBestelling} className="border-t border-black/5 pt-4 dark:border-white/10">
            <input type="hidden" name="id" value={order.id} />
            <WachtKnop
              className={knopGevaar}
              bezig="Verwijderen…"
              bevestiging={`De bestelling van ${order.klantnaam} voor altijd verwijderen? Dit kun je niet terugdraaien.`}
              data-uitleg="De bestelling is dan voor altijd weg. Kan alleen als er niet betaald is."
            >
              Bestelling verwijderen
            </WachtKnop>
          </form>
        )}
      </section>
    </main>
  );
}
