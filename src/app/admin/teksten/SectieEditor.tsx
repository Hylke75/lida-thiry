"use client";

import { useEffect, useState, useTransition } from "react";
import { Opmaak } from "@/components/Opmaak";
import { MediaKiezer } from "@/components/admin/MediaKiezer";
import { bevatPlaceholder, nieuweId, type EnkelVeld, type LijstVeld, type Sectie } from "@/lib/inhoud/schema";
import { Geschiedenis } from "../versies/Geschiedenis";
import { zetTekstVersieTerug } from "../versies/acties";
import { slaSectieOp, zetSectieTerug } from "./acties";
import { invoerBreed, kaartVlak, knop, knopKlein, toon } from "@/components/admin/stijl";
import { MetUitleg, UitlegIcoon } from "@/components/admin/Uitleg";
import { ConceptMelding } from "@/components/admin/editor/ConceptMelding";
import { useConceptBewaren } from "@/components/admin/editor/useConceptBewaren";

type Item = Record<string, string>;
type Waarden = Record<string, string | Item[]>;

function EnkelInvoer({
  id,
  veld,
  waarde,
  onChange,
}: {
  id: string;
  veld: EnkelVeld;
  waarde: string;
  onChange: (w: string) => void;
}) {
  const [voorbeeld, setVoorbeeld] = useState(false);
  if (veld.soort === "tekst") {
    return <input id={id} value={waarde} onChange={(e) => onChange(e.target.value)} className={invoerBreed} />;
  }
  if (veld.soort === "afbeelding") {
    // Adres uit de mediabibliotheek (kiezen of uploaden) of een eigen https-adres.
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          id={id}
          type="url"
          inputMode="url"
          value={waarde}
          placeholder="https://…"
          onChange={(e) => onChange(e.target.value)}
          className={invoerBreed}
        />
        <MetUitleg tekst="Kies een foto die je al hebt. Of zet een nieuwe foto van je computer erbij.">
          <MediaKiezer
            onKies={({ url }) => onChange(url)}
            accept="foto"
            knopTekst="Kies of upload"
            knopKlasse={`${knopKlein} shrink-0 self-start sm:self-auto`}
          />
        </MetUitleg>
        {waarde && (
          <button
            type="button"
            onClick={() => onChange("")}
            className={`${knopKlein} shrink-0 self-start sm:self-auto`}
            data-uitleg="Maakt dit veld leeg. Na Opslaan staat er geen foto meer."
          >
            Weghalen
          </button>
        )}
      </div>
    );
  }
  const vak = (
    <textarea
      id={id}
      value={waarde}
      onChange={(e) => onChange(e.target.value)}
      rows={veld.regels ?? (veld.soort === "opmaak" ? 8 : 3)}
      className={`${invoerBreed} leading-relaxed ${veld.soort === "opmaak" ? "font-mono text-[13px]" : ""}`}
    />
  );
  if (veld.soort === "tekstvak") return vak;
  return (
    <div className="flex flex-col gap-1.5">
      {voorbeeld ? (
        <div className="flex flex-col gap-3 rounded-lg border border-dashed border-black/15 p-4 text-sm leading-relaxed dark:border-white/20 [&_a]:text-accent [&_a]:underline [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
          <Opmaak tekst={waarde} />
        </div>
      ) : (
        vak
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/70">
        <span>
          Opmaak: <code>## Kop</code> · <code>- opsomming</code> · <code>**vet**</code> ·{" "}
          <code>[tekst](https://…)</code> · lege regel = nieuwe alinea
        </span>
        <button
          type="button"
          onClick={() => setVoorbeeld((v) => !v)}
          className={knopKlein}
          data-uitleg={voorbeeld ? "Terug naar het typen." : "Kijk hoe de tekst eruit gaat zien, met koppen en dikke letters."}
        >
          {voorbeeld ? "Bewerken" : "Voorbeeld"}
        </button>
      </div>
    </div>
  );
}

function LijstInvoer({
  id,
  veld,
  items,
  onChange,
}: {
  id: string;
  veld: LijstVeld;
  items: Item[];
  onChange: (items: Item[]) => void;
}) {
  const max = veld.max ?? 50;
  const naam = veld.itemNaam.charAt(0).toUpperCase() + veld.itemNaam.slice(1);
  const wijzig = (i: number, sleutel: string, w: string) =>
    onChange(items.map((item, j) => (j === i ? { ...item, [sleutel]: w } : item)));
  const verplaats = (i: number, richting: -1 | 1) => {
    const nieuw = [...items];
    [nieuw[i], nieuw[i + richting]] = [nieuw[i + richting], nieuw[i]];
    onChange(nieuw);
  };
  const voegToe = () => {
    const leeg: Item = { _id: nieuweId() };
    for (const k of Object.keys(veld.velden)) leeg[k] = "";
    onChange([...items, leeg]);
  };

  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 && (
        <p className="rounded-lg border border-dashed border-black/15 px-4 py-3 text-sm text-foreground/70 dark:border-white/20">
          Nog geen {veld.itemNaam}. Zolang de lijst leeg is, wordt dit onderdeel niet getoond.
        </p>
      )}
      {items.map((item, i) => (
        <fieldset
          key={item._id}
          className="flex flex-col gap-3 rounded-xl border border-black/10 p-4 dark:border-white/15"
        >
          <div className="flex items-center justify-between gap-2">
            <legend className="text-xs font-medium uppercase tracking-wide text-foreground/70">
              {naam} {i + 1}
            </legend>
            <div className="flex gap-1">
              <button type="button" onClick={() => verplaats(i, -1)} disabled={i === 0}
                className={knopKlein}
                aria-label={`${naam} ${i + 1} omhoog`}
                data-uitleg="Zet dit stuk eerder in de lijst. Klik daarna op Opslaan."
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => verplaats(i, 1)}
                disabled={i === items.length - 1}
                className={knopKlein}
                aria-label={`${naam} ${i + 1} omlaag`}
                data-uitleg="Zet dit stuk later in de lijst. Klik daarna op Opslaan."
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                disabled={items.length <= (veld.min ?? 0)}
                className={`${knopKlein} text-red-700 dark:text-red-300`}
                data-uitleg="Haalt dit stuk uit de lijst. Pas na Opslaan is het echt weg."
              >
                Verwijderen
              </button>
            </div>
          </div>
          {Object.entries(veld.velden).map(([sleutel, def]) => {
            const veldId = `${id}-${item._id}-${sleutel}`;
            return (
              <div key={sleutel} className="flex flex-col gap-1">
                <label htmlFor={veldId} className="text-xs font-medium text-black/70 dark:text-white/70">
                  {def.label}
                </label>
                <EnkelInvoer id={veldId} veld={def} waarde={item[sleutel] ?? ""} onChange={(w) => wijzig(i, sleutel, w)} />
                {def.uitleg && <p className="text-xs text-foreground/70">{def.uitleg}</p>}
              </div>
            );
          })}
        </fieldset>
      ))}
      {items.length < max && (
        <div>
          <button
            type="button"
            onClick={voegToe}
            className="rounded-full border border-accent/40 px-4 py-1.5 text-sm text-accent hover:bg-accent-zacht"
            data-uitleg="Maakt een nieuw, leeg stuk onderaan de lijst. Vul het in en klik op Opslaan."
          >
            + {naam} toevoegen
          </button>
        </div>
      )}
    </div>
  );
}

/** Bewerkt de teksten van één sectie; slaat op zonder de pagina te verlaten. */
export function SectieEditor({
  sectie,
  beginWaarden,
  beginAangepast,
}: {
  sectie: Sectie;
  beginWaarden: Waarden;
  beginAangepast: boolean;
}) {
  const [waarden, setWaarden] = useState<Waarden>(beginWaarden);
  const [aangepast, setAangepast] = useState(beginAangepast);
  const [gewijzigd, setGewijzigd] = useState(false);
  const [melding, setMelding] = useState<{ soort: "ok" | "fout"; tekst: string[] } | null>(null);
  const [bezig, start] = useTransition();
  const anker = sectie.sleutel.replace(/\./g, "-");

  useEffect(() => {
    if (!gewijzigd) return;
    const waarschuw = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", waarschuw);
    return () => window.removeEventListener("beforeunload", waarschuw);
  }, [gewijzigd]);

  const zet = (sleutel: string, w: string | Item[]) => {
    setWaarden((oud) => ({ ...oud, [sleutel]: w }));
    setGewijzigd(true);
    setMelding(null);
  };

  // Reservekopie in de browser van wat nog niet is opgeslagen (voor als de browser vastloopt).
  const concept = useConceptBewaren({
    soort: "tekst",
    id: sectie.sleutel,
    waarden,
    gewijzigd,
    opgeslagen: beginWaarden,
    opgeslagenOp: null,
    herstel: (w) => {
      setWaarden({ ...beginWaarden, ...w });
      setGewijzigd(true);
      setMelding(null);
    },
  });

  const verwerk = (r: Awaited<ReturnType<typeof slaSectieOp>>) => {
    if (r.ok) {
      setWaarden(r.waarden as Waarden);
      setAangepast(r.aangepast);
      setGewijzigd(false);
      concept.wis();
      setMelding({ soort: "ok", tekst: [r.bericht] });
    } else {
      setMelding({ soort: "fout", tekst: r.fouten });
    }
  };

  /** Voert een serveractie uit; valt de verbinding weg, dan een begrijpelijke melding (de tekst blijft staan). */
  const voerUit = (actie: () => ReturnType<typeof slaSectieOp>) =>
    start(async () => {
      try {
        verwerk(await actie());
      } catch {
        setMelding({
          soort: "fout",
          tekst: ["Dat is niet gelukt. Controleer je internetverbinding en probeer het opnieuw. Je tekst staat er nog."],
        });
      }
    });

  const opslaan = () => voerUit(() => slaSectieOp(sectie.sleutel, waarden));

  /** Zet een versie uit de geschiedenis terug; null = gelukt, anders de foutmeldingen. */
  async function versieTerugzetten(versieId: string): Promise<string[] | null> {
    const r = await zetTekstVersieTerug(versieId);
    if (!r.ok) return r.fouten;
    verwerk(r);
    return null;
  }
  const terugzetten = () => {
    if (!confirm("De standaardtekst terugzetten? Je eigen tekst staat daarna niet meer op de site. Je vindt hem nog wel bij Geschiedenis.")) return;
    voerUit(() => zetSectieTerug(sectie.sleutel));
  };

  return (
    <section id={anker} className={`${kaartVlak} scroll-mt-6`}>
      <form
        data-sneltoets-opslaan=""
        data-gewijzigd={gewijzigd ? "ja" : "nee"}
        onSubmit={(e) => {
          e.preventDefault();
          opslaan();
        }}
        className="flex flex-col gap-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">{sectie.titel}</h2>
            {sectie.uitleg && <p className="text-sm text-foreground/70">{sectie.uitleg}</p>}
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {bevatPlaceholder(waarden) && (
              <span
                className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
                data-uitleg="Er staat nog een plek in met [aan te vullen]. Vul die in met je eigen tekst."
              >
                Nog aan te vullen
              </span>
            )}
            <span
              data-uitleg={
                aangepast
                  ? "Je hebt hier zelf een tekst geschreven. Die staat nu op de site."
                  : "Hier staat nog de tekst die er vanaf het begin stond."
              }
              className={`rounded-full px-2.5 py-1 ${
                aangepast
                  ? "bg-accent-zacht text-accent"
                  : "bg-black/5 text-foreground/70 dark:bg-white/10"
              }`}
            >
              {aangepast ? "Eigen tekst" : "Standaardtekst"}
            </span>
          </div>
        </div>

        <ConceptMelding concept={concept} />

        {sectie.variabelen && (
          <div className="rounded-lg bg-black/[0.03] px-4 py-3 text-xs leading-relaxed text-foreground/70 dark:bg-white/5">
            <p className="font-medium">
              Invulwaarden die je in deze teksten kunt gebruiken:
              <UitlegIcoon tekst="Typ zo'n woord met de { } erbij. De site zet er dan vanzelf het juiste in, zoals een naam." />
            </p>
            <ul className="mt-1">
              {Object.entries(sectie.variabelen).map(([naam, uitleg]) => (
                <li key={naam}>
                  <code className="text-accent">{`{${naam}}`}</code> — {uitleg}
                </li>
              ))}
            </ul>
          </div>
        )}

        {Object.entries(sectie.velden).map(([sleutel, veld]) => {
          const id = `${anker}-${sleutel}`;
          return (
            <div key={sleutel} className="flex flex-col gap-1.5">
              <label htmlFor={veld.soort === "lijst" ? undefined : id} className="text-sm font-medium">
                {veld.label}
              </label>
              {veld.uitleg && <p className="text-xs text-foreground/70">{veld.uitleg}</p>}
              {veld.soort === "lijst" ? (
                <LijstInvoer
                  id={id}
                  veld={veld}
                  items={(waarden[sleutel] as Item[]) ?? []}
                  onChange={(items) => zet(sleutel, items)}
                />
              ) : (
                <EnkelInvoer
                  id={id}
                  veld={veld}
                  waarde={(waarden[sleutel] as string) ?? ""}
                  onChange={(w) => zet(sleutel, w)}
                />
              )}
            </div>
          );
        })}

        {melding && (
          <div
            role={melding.soort === "fout" ? "alert" : "status"}
            className={`rounded-lg px-4 py-3 text-sm ${
              melding.soort === "ok"
                ? toon.groen
                : toon.rood
            }`}
          >
            {melding.tekst.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={bezig || !gewijzigd}
            className={knop}
            data-uitleg={"Bewaart de teksten van dit blok. Bezoekers zien de nieuwe tekst meteen.\nSneltoets: Ctrl+S of ⌘S."}
          >
            {bezig ? "Bezig…" : "Opslaan"}
          </button>
          {gewijzigd && <span className="text-xs font-medium text-amber-700 dark:text-amber-300">● Niet opgeslagen</span>}
          <Geschiedenis
            soort="tekst"
            refId={sectie.sleutel}
            onTerugzetten={versieTerugzetten}
            gewijzigd={gewijzigd}
            knopKlasse="text-xs text-foreground/70 underline underline-offset-4 hover:text-black/80"
          />
          {aangepast && (
            <button
              type="button"
              onClick={terugzetten}
              disabled={bezig}
              className="ml-auto text-xs text-foreground/70 underline underline-offset-4 hover:text-black/80"
              data-uitleg="Zet de tekst terug zoals hij eerst was. Je eigen tekst vind je nog bij Geschiedenis."
            >
              Standaardtekst terugzetten
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
