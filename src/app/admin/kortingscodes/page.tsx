import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { vereisBeheerder } from "@/lib/admin-auth";
import { logActie } from "@/lib/beheer-log";
import { heeftRecht } from "@/lib/rollen";
import { AdminNav } from "../AdminNav";
import { adminClient } from "@/lib/supabase/admin";
import { datumInNederland, eindeVanDagNl } from "@/lib/cadeaubon/regels";
import { cadeauboncode, formatteerBedrag, normaliseerCode, type KortingSoort } from "@/lib/prijs";
import { datum } from "@/lib/datum";
import { badge, invoer, kaart, knop, knopGevaarKlein, knopKlein, tekstUitleg, toon, type Toon } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { ActieFormulier } from "../types/ActieFormulier";
import type { Uitkomst } from "../types/uitkomst";
import { controleerCodeWijziging } from "@/lib/verkoop/regels";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { InvoerBewaarder } from "@/components/admin/InvoerBewaarder";
import { Melding } from "../Melding";
import { databaseFoutTekst } from "@/components/admin/databaseFoutTekst";

export const dynamic = "force-dynamic";

const PAD = "/admin/kortingscodes";

interface CodeRij {
  id: string;
  code: string;
  omschrijving: string | null;
  soort: KortingSoort;
  waarde: number;
  geldig_tot: string | null;
  max_gebruik: number | null;
  aantal_gebruikt: number;
  actief: boolean;
  aangemaakt_op: string;
}

function terug(melding: string, soort: "ok" | "fout" = "ok"): never {
  redirect(`${PAD}?${soort}=${encodeURIComponent(melding)}`);
}

/** Datumveld (yyyy-mm-dd) -> einde van die dag in NL-tijd (ISO), of null. */
function geldigTotIso(waarde: FormDataEntryValue | null): string | null {
  const tekst = String(waarde ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tekst)) return null;
  // 23:59:59 Nederlandse tijd, rekening houdend met zomer-/wintertijd.
  return eindeVanDagNl(tekst);
}

async function maakCode(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("kortingscodes_beheren");
  const code = normaliseerCode(String(formData.get("code") ?? ""));
  const omschrijving = String(formData.get("omschrijving") ?? "").trim() || null;
  const soort = formData.get("soort") === "bedrag" ? "bedrag" : "percentage";
  const ruweWaarde = Number(String(formData.get("waarde") ?? "").replace(",", "."));
  const maxTekst = String(formData.get("max_gebruik") ?? "").trim();
  const maxGebruik = maxTekst ? Math.round(Number(maxTekst)) : null;

  if (!/^[A-Z0-9-]{3,40}$/.test(code)) {
    terug("Gebruik 3 tot 40 letters, cijfers of streepjes voor de code.", "fout");
  }
  if (!Number.isFinite(ruweWaarde) || ruweWaarde <= 0) terug("Vul een geldige waarde in.", "fout");
  const waarde = soort === "percentage" ? Math.round(ruweWaarde) : Math.round(ruweWaarde * 100);
  if (soort === "percentage" && (waarde < 1 || waarde > 100)) {
    terug("Een percentage ligt tussen 1 en 100.", "fout");
  }
  if (maxGebruik !== null && (!Number.isFinite(maxGebruik) || maxGebruik < 1)) {
    terug("Maximaal gebruik moet leeg zijn of minstens 1.", "fout");
  }

  const { error } = await adminClient().from("kortingscodes").insert({
    code,
    omschrijving,
    soort,
    waarde,
    geldig_tot: geldigTotIso(formData.get("geldig_tot")),
    max_gebruik: maxGebruik,
  });
  if (error) {
    terug(
      error.code === "23505" ? `De code ${code} bestaat al.` : databaseFoutTekst("Opslaan", error),
      "fout",
    );
  }
  await logActie({
    actie: "kortingscode.maken",
    onderwerpSoort: "kortingscode",
    onderwerpId: code,
    omschrijving: `Kortingscode ${code} aangemaakt (${soort === "percentage" ? `${waarde}%` : formatteerBedrag(waarde)})`,
    details: { code, soort, waarde, max_gebruik: maxGebruik, omschrijving },
    gebruiker: ik,
  });
  revalidatePath(PAD);
  terug(`Kortingscode ${code} aangemaakt.`);
}

async function maakCadeaubon(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("kortingscodes_beheren");
  const omschrijving = String(formData.get("omschrijving") ?? "").trim() || "Cadeaubon";
  const supabase = adminClient();
  // Bij een (zeer onwaarschijnlijke) botsing opnieuw proberen.
  for (let poging = 0; poging < 3; poging++) {
    const code = cadeauboncode(randomBytes(8));
    const { error } = await supabase.from("kortingscodes").insert({
      code,
      omschrijving,
      soort: "percentage",
      waarde: 100,
      max_gebruik: 1,
      geldig_tot: geldigTotIso(formData.get("geldig_tot")),
    });
    if (!error) {
      // De code zelf is een tegoed: in het logboek alleen de laatste tekens.
      await logActie({
        actie: "kortingscode.cadeaubon_maken",
        onderwerpSoort: "kortingscode",
        omschrijving: `Cadeaubon …${code.slice(-4)} aangemaakt (100% korting, eenmalig): ${omschrijving}`,
        gebruiker: ik,
      });
      revalidatePath(PAD);
      terug(`Cadeaubon ${code} aangemaakt (eenmalig, 100% korting).`);
    }
    if (error.code !== "23505") terug(databaseFoutTekst("Opslaan", error), "fout");
  }
  terug("Kon geen unieke cadeauboncode maken. Probeer het opnieuw.", "fout");
}

async function zetActief(formData: FormData) {
  "use server";
  const ik = await vereisBeheerder("kortingscodes_beheren");
  const id = String(formData.get("id") ?? "");
  const actief = formData.get("actief") === "1";
  const { data: rij, error } = await adminClient()
    .from("kortingscodes")
    .update({ actief })
    .eq("id", id)
    .select("code, waarde, max_gebruik, soort")
    .maybeSingle();
  if (error) terug(databaseFoutTekst("Bijwerken", error), "fout");
  const naam = rij ? (rij.soort === "percentage" && rij.waarde === 100 && rij.max_gebruik === 1 ? `…${String(rij.code).slice(-4)}` : rij.code) : id;
  await logActie({
    actie: actief ? "kortingscode.activeren" : "kortingscode.deactiveren",
    onderwerpSoort: "kortingscode",
    onderwerpId: id,
    omschrijving: `Kortingscode ${naam} ${actief ? "geactiveerd" : "gedeactiveerd"}`,
    gebruiker: ik,
  });
  revalidatePath(PAD);
  const welke = rij ? `Code ${rij.code}` : "De code";
  terug(actief ? `${welke} staat weer aan.` : `${welke} staat nu uit. Klanten kunnen hem niet meer gebruiken.`);
}

const uitkomst = (ok: boolean, melding: string): Uitkomst => ({ ok, melding, tijd: Date.now() });

/** Hoort de code bij een gekochte cadeaubon? (Dan blijft de waarde vast.) */
async function hoortBijCadeaubon(id: string): Promise<boolean> {
  const { count } = await adminClient()
    .from("cadeaubon_bestellingen")
    .select("id", { count: "exact", head: true })
    .eq("kortingscode_id", id);
  return (count ?? 0) > 0;
}

/** Omschrijving, waarde, maximaal gebruik en geldigheid van een code wijzigen. */
async function wijzigCode(_vorige: Uitkomst | null, formData: FormData): Promise<Uitkomst> {
  "use server";
  const ik = await vereisBeheerder("kortingscodes_beheren");
  const id = String(formData.get("id") ?? "");
  const supabase = adminClient();
  const { data: oud, error } = await supabase
    .from("kortingscodes")
    .select("code, omschrijving, soort, waarde, max_gebruik, geldig_tot, aantal_gebruikt")
    .eq("id", id)
    .maybeSingle();
  if (error || !oud) return uitkomst(false, "Code niet gevonden.");
  const v = controleerCodeWijziging(
    {
      omschrijving: formData.get("omschrijving"),
      waarde: formData.get("waarde"),
      max_gebruik: formData.get("max_gebruik"),
      geldig_tot: formData.get("geldig_tot"),
    },
    { soort: oud.soort, aantalGebruikt: oud.aantal_gebruikt },
  );
  if (!v.ok) return uitkomst(false, v.fout);
  const cadeaubon = await hoortBijCadeaubon(id);
  if (cadeaubon && v.waarde.waarde !== oud.waarde) {
    return uitkomst(false, "Dit is de code van een gekochte cadeaubon: de waarde ligt vast (die is betaald).");
  }
  const nieuw = {
    omschrijving: v.waarde.omschrijving,
    waarde: v.waarde.waarde,
    max_gebruik: v.waarde.maxGebruik,
    geldig_tot: v.waarde.geldigTot ? eindeVanDagNl(v.waarde.geldigTot) : null,
  };
  const velden = (Object.keys(nieuw) as (keyof typeof nieuw)[]).filter((k) =>
    k === "geldig_tot"
      ? (oud.geldig_tot ? datumInNederland(new Date(oud.geldig_tot)) : null) !== v.waarde.geldigTot
      : (oud[k] ?? null) !== nieuw[k],
  );
  if (!velden.length) return uitkomst(true, "Er was niets gewijzigd.");
  const { error: e2 } = await supabase
    .from("kortingscodes")
    .update(Object.fromEntries(velden.map((k) => [k, nieuw[k]])))
    .eq("id", id);
  if (e2) return uitkomst(false, databaseFoutTekst("Opslaan", e2));
  await logActie({
    actie: "kortingscode.wijzigen",
    onderwerpSoort: "kortingscode",
    onderwerpId: id,
    omschrijving: `Kortingscode ${cadeaubon ? `…${String(oud.code).slice(-4)}` : oud.code} gewijzigd: ${velden.join(", ")}`,
    details: Object.fromEntries(velden.map((k) => [k, { van: oud[k] ?? null, naar: nieuw[k] }])),
    gebruiker: ik,
  });
  revalidatePath(PAD);
  return uitkomst(true, "Opgeslagen.");
}

/**
 * Verwijdert een code die nooit is gebruikt (ook niet door een openstaande
 * bestelling) en niet bij een gekochte cadeaubon hoort. Anders: deactiveren.
 */
async function verwijderCode(_vorige: Uitkomst | null, formData: FormData): Promise<Uitkomst> {
  "use server";
  const ik = await vereisBeheerder("kortingscodes_beheren");
  const id = String(formData.get("id") ?? "");
  const supabase = adminClient();
  const { data: rij } = await supabase.from("kortingscodes").select("code, aantal_gebruikt, actief").eq("id", id).maybeSingle();
  if (!rij) return uitkomst(false, "Code niet gevonden.");
  const { count: inBestellingen } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("kortingscode", rij.code);
  const gebruikt = rij.aantal_gebruikt > 0 || (inBestellingen ?? 0) > 0 || (await hoortBijCadeaubon(id));
  if (gebruikt) {
    if (rij.actief) {
      const { error } = await supabase.from("kortingscodes").update({ actief: false }).eq("id", id);
      if (error) return uitkomst(false, databaseFoutTekst("Uitzetten", error));
      await logActie({
        actie: "kortingscode.deactiveren",
        onderwerpSoort: "kortingscode",
        onderwerpId: id,
        omschrijving: `Kortingscode ${rij.code} gedeactiveerd (verwijderen kon niet: al gebruikt)`,
        gebruiker: ik,
      });
      revalidatePath(PAD);
    }
    return uitkomst(
      false,
      "Deze code is al gebruikt (of hoort bij een cadeaubon) en blijft daarom bewaard voor de administratie. Hij is nu uitgezet, zodat niemand hem meer kan gebruiken.",
    );
  }
  const { data: weg, error } = await supabase
    .from("kortingscodes")
    .delete()
    .eq("id", id)
    .eq("aantal_gebruikt", 0)
    .select("id");
  if (error || !weg?.length) return uitkomst(false, error ? databaseFoutTekst("Verwijderen", error) : "Verwijderen is niet gelukt. Ververs de pagina en kijk of de code er nog staat.");
  await logActie({
    actie: "kortingscode.verwijderen",
    onderwerpSoort: "kortingscode",
    onderwerpId: id,
    omschrijving: `Kortingscode ${rij.code} verwijderd (nooit gebruikt)`,
    gebruiker: ik,
  });
  revalidatePath(PAD);
  return uitkomst(true, `Kortingscode ${rij.code} verwijderd.`);
}

function waardeLabel(c: CodeRij): string {
  return c.soort === "percentage" ? `${c.waarde}%` : formatteerBedrag(c.waarde);
}

function status(c: CodeRij): { label: string; bruikbaar: boolean; kleur: Toon } {
  if (!c.actief) return { label: "Uitgezet", bruikbaar: false, kleur: "grijs" };
  if (c.geldig_tot && new Date(c.geldig_tot) <= new Date()) return { label: "Verlopen", bruikbaar: false, kleur: "amber" };
  if (c.max_gebruik !== null && c.aantal_gebruikt >= c.max_gebruik) {
    return { label: "Opgebruikt", bruikbaar: false, kleur: "blauw" };
  }
  return { label: "Werkt", bruikbaar: true, kleur: "groen" };
}

/** Filter op de lijst: alles, alleen werkende codes, of alleen codes die niet (meer) werken. */
const FILTERS = [
  { waarde: "", label: "Alle codes" },
  { waarde: "werkt", label: "Alleen codes die werken" },
  { waarde: "werkt_niet", label: "Alleen codes die niet (meer) werken" },
] as const;

export default async function KortingscodesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fout?: string; q?: string; toon?: string }>;
}) {
  const ik = await vereisBeheerder("kortingscodes");
  const magBeheren = heeftRecht(ik.rol, "kortingscodes_beheren");
  const { ok, fout, q: qRuw, toon: toonRuw } = await searchParams;
  const q = (qRuw ?? "").trim().slice(0, 100);
  const filter = toonRuw === "werkt" || toonRuw === "werkt_niet" ? toonRuw : "";

  const { data, error } = await adminClient()
    .from("kortingscodes")
    .select("id, code, omschrijving, soort, waarde, geldig_tot, max_gebruik, aantal_gebruikt, actief, aangemaakt_op")
    .order("aangemaakt_op", { ascending: false })
    .limit(500);
  const alleCodes = (data ?? []) as CodeRij[];
  const zoekterm = q.toLowerCase();
  const codes = alleCodes.filter(
    (c) =>
      (!zoekterm || c.code.toLowerCase().includes(zoekterm) || (c.omschrijving ?? "").toLowerCase().includes(zoekterm)) &&
      (!filter || status(c).bruikbaar === (filter === "werkt")),
  );
  const gefilterd = Boolean(q || filter);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-4 sm:p-8">
      <AdminNav actief="/admin/kortingscodes" />
      <AdminKop
        titel={<>Kortingscodes &amp; cadeaubonnen</>}
        beschrijving={
          <>
            Klanten vullen de code in bij het bestellen. Het gebruik telt pas mee zodra de
            bestelling betaald is. Een code die de prijs volledig dekt, slaat de betaling over.
          </>
        }
      />

      {ok && <Melding soort="ok">{ok}</Melding>}
      {(fout || error) && <Melding soort="fout">{fout ?? databaseFoutTekst("De codes laden", error)}</Melding>}

      {!magBeheren && (
        <p className="text-sm text-foreground/70">
          Je kunt de codes bekijken. Codes maken, aan- of uitzetten kan alleen de eigenaar.
        </p>
      )}
      {magBeheren && (
        <>
      <section className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-kaart p-5">
        <h2 className="text-lg font-semibold">
          Cadeaubon maken
          <UitlegIcoon tekst="Maak een code waarmee iemand de test gratis doet. Er gaat geen mail: jij geeft de code zelf door." />
        </h2>
        <p className="text-sm text-foreground/70">
          Maakt een unieke code voor één gratis test (100% korting, eenmalig te gebruiken).
        </p>
        <form action={maakCadeaubon} className="flex flex-wrap items-end gap-3">
          <InvoerBewaarder sleutel="kortingscode-cadeaubon" herstel={Boolean(fout)} />
          <label className="flex flex-1 flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Omschrijving (bijv. voor wie) <UitlegIcoon tekst="Een briefje voor jezelf. De klant ziet dit niet." />
            </span>
            <input name="omschrijving" placeholder="Cadeaubon voor …" className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Geldig tot (optioneel) <UitlegIcoon tekst="Na deze dag werkt de code niet meer. Leeg laten: altijd geldig." />
            </span>
            <input name="geldig_tot" type="date" className={invoer} />
          </label>
          <WachtKnop
            className={knop}
            bezig="Maken…"
            data-uitleg="Maakt meteen een nieuwe code. Die zie je bovenaan; geef hem zelf door aan de klant."
          >
            Cadeaubon maken
          </WachtKnop>
        </form>
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Nieuwe kortingscode
          <UitlegIcoon tekst="Een code die klanten bij het bestellen intypen voor korting. Er gaat geen mail." />
        </h2>
        <form action={maakCode} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InvoerBewaarder sleutel="kortingscode-nieuw" herstel={Boolean(fout)} />
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Code * <UitlegIcoon tekst="Het woord dat de klant intypt, bijvoorbeeld ZOMER10. Later veranderen kan niet." />
            </span>
            <input
              name="code"
              required
              placeholder="WELKOM10"
              autoCapitalize="characters"
              autoComplete="off"
              className={`${invoer} uppercase`}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Omschrijving <UitlegIcoon tekst="Een briefje voor jezelf, bijvoorbeeld waarvoor de code is. De klant ziet dit niet." />
            </span>
            <input name="omschrijving" className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Soort * <UitlegIcoon tekst="Een deel van de prijs eraf (%), of een vast bedrag eraf (€). Later veranderen kan niet." />
            </span>
            <select name="soort" defaultValue="percentage" className={invoer}>
              <option value="percentage">Percentage (%)</option>
              <option value="bedrag">Vast bedrag (€)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Waarde * (procent of euro) <UitlegIcoon tekst="Hoeveel korting. Bij 10 en % is het tien procent eraf." />
            </span>
            <input name="waarde" required inputMode="decimal" placeholder="10" className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Geldig tot (optioneel) <UitlegIcoon tekst="Na deze dag werkt de code niet meer. Leeg laten: altijd geldig." />
            </span>
            <input name="geldig_tot" type="date" className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-black/70 dark:text-white/70">
              Maximaal aantal keer (leeg = onbeperkt){" "}
              <UitlegIcoon tekst="Hoe vaak de code in totaal gebruikt mag worden. Daarna werkt hij niet meer." />
            </span>
            <input name="max_gebruik" type="number" inputMode="numeric" min={1} className={invoer} />
          </label>
          <div className="sm:col-span-2">
            <WachtKnop className={knop} bezig="Aanmaken…" data-uitleg="De code werkt meteen voor klanten die hem intypen.">
              Kortingscode aanmaken
            </WachtKnop>
          </div>
        </form>
      </section>
        </>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground/70">
          Alle codes ({gefilterd ? `${codes.length} van ${alleCodes.length}` : alleCodes.length})
          <UitlegIcoon tekst="Alle kortingscodes en cadeaubonnen. Je ziet hoe vaak ze gebruikt zijn." />
        </h2>
        {alleCodes.length > 0 && (
          <form action={PAD} method="get" className="flex flex-col gap-2 sm:flex-row">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Zoek op code of omschrijving"
              aria-label="Zoek een code"
              className={`${invoer} flex-1`}
            />
            <select name="toon" defaultValue={filter} aria-label="Welke codes" className={invoer}>
              {FILTERS.map((f) => (
                <option key={f.waarde} value={f.waarde}>
                  {f.label}
                </option>
              ))}
            </select>
            <button className={knop} data-uitleg="Laat alleen de codes zien die passen bij wat je typte of koos. Er verandert niets.">
              Zoeken
            </button>
          </form>
        )}
        {codes.length === 0 ? (
          <p className="text-sm text-foreground/70">
            {gefilterd ? (
              <>
                Geen codes gevonden.{" "}
                <a href={PAD} className="underline underline-offset-4">
                  Wis het filter
                </a>{" "}
                om alles te zien.
              </>
            ) : magBeheren ? (
              "Nog geen kortingscodes. Maak hierboven je eerste code of cadeaubon."
            ) : (
              "Nog geen kortingscodes."
            )}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {codes.map((c) => {
              const st = status(c);
              return (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/10 bg-kaart px-4 py-3 text-sm dark:border-white/15"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono font-medium">{c.code}</span>
                    <span className="text-foreground/70">
                      {waardeLabel(c)} korting
                      {c.omschrijving ? ` · ${c.omschrijving}` : ""}
                      {c.geldig_tot ? ` · t/m ${datum(c.geldig_tot)}` : ""}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="text-foreground/70">
                      {c.aantal_gebruikt}
                      {c.max_gebruik !== null ? ` / ${c.max_gebruik}` : ""} gebruikt
                    </span>
                    <span className={`${badge} ${toon[st.kleur]}`}>
                      <span className="sr-only">Status: </span>
                      {st.label}
                    </span>
                    {magBeheren && (
                      <ActieFormulier
                        actie={verwijderCode}
                        bevestig={`Kortingscode ${c.code} verwijderen? Is hij al gebruikt, dan wordt hij alleen uitgezet.`}
                        stil
                      >
                        <input type="hidden" name="id" value={c.id} />
                        <button
                          className={knopGevaarKlein}
                          data-uitleg="Gooit de code weg. Is hij al gebruikt, dan wordt hij alleen uitgezet."
                        >
                          Verwijderen
                          <span className="sr-only"> (code {c.code})</span>
                        </button>
                      </ActieFormulier>
                    )}
                    {magBeheren && (
                      <form action={zetActief}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="actief" value={c.actief ? "0" : "1"} />
                        <WachtKnop
                          className={knopKlein}
                          data-uitleg={
                            c.actief
                              ? "Zet de code uit. Klanten kunnen hem dan niet meer gebruiken. Je kunt hem weer aanzetten."
                              : "Zet de code weer aan. Klanten kunnen hem dan weer gebruiken."
                          }
                        >
                          {c.actief ? "Uitzetten" : "Weer aanzetten"}
                          <span className="sr-only"> (code {c.code})</span>
                        </WachtKnop>
                      </form>
                    )}
                  </span>
                  {magBeheren && (
                    <details className="basis-full">
                      <summary className={`w-fit cursor-pointer ${knopKlein}`} data-uitleg="Klik om deze code aan te passen.">
                        Wijzigen
                        <span className="sr-only"> (code {c.code})</span>
                      </summary>
                      <ActieFormulier actie={wijzigCode} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input type="hidden" name="id" value={c.id} />
                        <label className="flex flex-col gap-1 text-sm">
                          <span className="text-black/70 dark:text-white/70">
                            Omschrijving <UitlegIcoon tekst="Een briefje voor jezelf. De klant ziet dit niet." />
                          </span>
                          <input name="omschrijving" defaultValue={c.omschrijving ?? ""} maxLength={200} className={invoer} />
                        </label>
                        <label className="flex flex-col gap-1 text-sm">
                          <span className="text-black/70 dark:text-white/70">
                            Waarde ({c.soort === "percentage" ? "procent" : "euro"})
                            <UitlegIcoon tekst="Hoeveel korting. Geldt alleen voor nieuwe bestellingen." />
                          </span>
                          <input
                            name="waarde"
                            inputMode="decimal"
                            required
                            defaultValue={c.soort === "percentage" ? String(c.waarde) : (c.waarde / 100).toFixed(2).replace(".", ",")}
                            className={invoer}
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-sm">
                          <span className="text-black/70 dark:text-white/70">
                            Maximaal aantal keer (leeg = onbeperkt){" "}
                            <UitlegIcoon tekst="Hoe vaak de code in totaal gebruikt mag worden." />
                          </span>
                          <input
                            name="max_gebruik"
                            type="number"
                            min={Math.max(1, c.aantal_gebruikt)}
                            defaultValue={c.max_gebruik ?? ""}
                            className={invoer}
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-sm">
                          <span className="text-black/70 dark:text-white/70">
                            Geldig tot en met (leeg = altijd){" "}
                            <UitlegIcoon tekst="Na deze dag werkt de code niet meer." />
                          </span>
                          <input
                            name="geldig_tot"
                            type="date"
                            defaultValue={c.geldig_tot ? datumInNederland(new Date(c.geldig_tot)) : ""}
                            className={invoer}
                          />
                        </label>
                        <p className={`${tekstUitleg} sm:col-span-2`}>
                          De soort (procent of bedrag) en de code zelf liggen vast. Al gedane bestellingen veranderen niet mee.
                        </p>
                        <div className="sm:col-span-2">
                          <button className={knop} data-uitleg="Bewaart de wijziging. Geldt meteen voor nieuwe bestellingen.">
                            Opslaan
                          </button>
                        </div>
                      </ActieFormulier>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
