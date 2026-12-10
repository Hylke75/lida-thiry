"use client";

import { BLOK_SOORTEN, MAX_BLOKKEN, nieuwBlok, type Blok, type BlokSoort } from "@/lib/nieuwsbrief/blokken";
import { MediaKiezer } from "@/components/admin/MediaKiezer";
import { AfbeeldingUpload } from "./AfbeeldingUpload";
import { invoerBreed, knopKlein, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";

const SOORT_LABEL = Object.fromEntries(BLOK_SOORTEN.map((s) => [s.soort, s.label])) as Record<BlokSoort, string>;

const SOORT_UITLEG: Partial<Record<BlokSoort, string>> = {
  scheiding: "Een dunne lijn om onderdelen van elkaar te scheiden.",
  ruimte: "Wat extra witruimte tussen twee onderdelen.",
};

function Veld({
  id,
  label,
  children,
  uitleg,
  hulp,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
  uitleg?: React.ReactNode;
  /** Tekst voor het vraagteken achter de veldnaam. */
  hulp?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-black/70 dark:text-white/70">
        {label}
        {hulp && <UitlegIcoon tekst={hulp} />}
      </label>
      {children}
      {uitleg && <p className={`text-xs ${tekstZacht}`}>{uitleg}</p>}
    </div>
  );
}

function BlokVelden({ blok, onChange }: { blok: Blok; onChange: (b: Blok) => void }) {
  const id = `blok-${blok.id}`;
  switch (blok.soort) {
    case "kop":
      return (
        <Veld id={id} label="Koptekst" hulp="Een grote titel in de mail.">
          <input id={id} value={blok.tekst} maxLength={200} onChange={(e) => onChange({ ...blok, tekst: e.target.value })} className={invoerBreed} />
        </Veld>
      );
    case "tekst":
      return (
        <Veld
          id={id}
          label="Tekst"
          hulp="Een stuk gewone tekst in de mail. Met de tekentjes hieronder maak je iets vet of een link."
          uitleg={
            <>
              Opmaak: <code>## Tussenkop</code> · <code>- opsomming</code> · <code>**vet**</code> ·{" "}
              <code>[linktekst](https://…)</code> · <code>{"{voornaam}"}</code> · lege regel = nieuwe alinea
            </>
          }
        >
          <textarea
            id={id}
            value={blok.tekst}
            rows={Math.min(14, Math.max(4, blok.tekst.split("\n").length + 1))}
            onChange={(e) => onChange({ ...blok, tekst: e.target.value })}
            className={`${invoerBreed} font-mono text-[13px] leading-relaxed`}
          />
        </Veld>
      );
    case "afbeelding":
      return (
        <div className="flex flex-col gap-3">
          {blok.url && /^https:\/\//i.test(blok.url) && (
            // eslint-disable-next-line @next/next/no-img-element -- willekeurige externe URL, alleen als voorbeeld
            <img src={blok.url} alt={blok.alt} className="max-h-40 w-auto max-w-full self-start rounded-lg border border-black/10 object-contain dark:border-white/15" />
          )}
          <div className="flex flex-wrap items-start gap-2">
            <AfbeeldingUpload heeftAfbeelding={Boolean(blok.url)} onUrl={(url) => onChange({ ...blok, url })} />
            <MediaKiezer
              accept="foto"
              map="nieuwsbrief"
              titel="Afbeelding voor de nieuwsbrief"
              onKies={(m) => onChange({ ...blok, url: m.url, alt: blok.alt.trim() ? blok.alt : m.alt })}
            />
          </div>
          <Veld id={`${id}-url`} label="Of plak het adres van een afbeelding" uitleg="Moet beginnen met https://">
            <input
              id={`${id}-url`}
              type="url"
              inputMode="url"
              value={blok.url}
              placeholder="https://…"
              onChange={(e) => onChange({ ...blok, url: e.target.value })}
              className={invoerBreed}
            />
          </Veld>
          <Veld id={`${id}-alt`} label="Korte omschrijving (verplicht)" uitleg="Voor wie afbeeldingen niet ziet of een schermlezer gebruikt.">
            <input id={`${id}-alt`} value={blok.alt} maxLength={300} onChange={(e) => onChange({ ...blok, alt: e.target.value })} className={invoerBreed} />
          </Veld>
          <Veld
            id={`${id}-link`}
            label="Link bij klikken (optioneel)"
            hulp="Klikt iemand op de afbeelding, dan opent deze webpagina."
          >
            <input
              id={`${id}-link`}
              type="url"
              inputMode="url"
              value={blok.link}
              placeholder="https://…"
              onChange={(e) => onChange({ ...blok, link: e.target.value })}
              className={invoerBreed}
            />
          </Veld>
        </div>
      );
    case "knop":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Veld id={`${id}-tekst`} label="Tekst op de knop" hulp="Het woord op de knop, bijvoorbeeld ‘Bekijk de test’.">
            <input id={`${id}-tekst`} value={blok.tekst} maxLength={80} onChange={(e) => onChange({ ...blok, tekst: e.target.value })} className={invoerBreed} />
          </Veld>
          <Veld id={`${id}-url`} label="Link" hulp="De webpagina die opent als iemand op de knop klikt.">
            <input
              id={`${id}-url`}
              type="url"
              inputMode="url"
              value={blok.url}
              placeholder="https://…"
              onChange={(e) => onChange({ ...blok, url: e.target.value })}
              className={invoerBreed}
            />
          </Veld>
        </div>
      );
    case "html":
      return (
        <Veld
          id={id}
          label="Eigen HTML"
          hulp="Plak hier HTML, bijvoorbeeld uit Mailchimp of een ander mailprogramma. Scripts, formulieren en iframes worden bij het opslaan verwijderd."
          uitleg={
            <>
              Gebruik inline-stijlen (style=&quot;…&quot;). Variabelen: <code>{"{voornaam}"}</code>, <code>{"{achternaam}"}</code>,{" "}
              <code>{"{email}"}</code>; ook Mailchimp-codes als <code>*|FNAME|*</code>, <code>*|UNSUB|*</code> en <code>*|ARCHIVE|*</code> werken.
            </>
          }
        >
          <textarea
            id={id}
            value={blok.html}
            rows={10}
            maxLength={50_000}
            spellCheck={false}
            onChange={(e) => onChange({ ...blok, html: e.target.value })}
            className={`${invoerBreed} font-mono text-xs`}
          />
        </Veld>
      );
    default:
      return <p className={`text-xs ${tekstZacht}`}>{SOORT_UITLEG[blok.soort]}</p>;
  }
}

/** Lijst met blokken: toevoegen, aanpassen, verplaatsen, dupliceren en verwijderen. */
export function BlokEditor({ blokken, onChange }: { blokken: Blok[]; onChange: (b: Blok[]) => void }) {
  const wijzig = (i: number, b: Blok) => onChange(blokken.map((x, j) => (j === i ? b : x)));
  const verplaats = (i: number, r: -1 | 1) => {
    const nieuw = [...blokken];
    [nieuw[i], nieuw[i + r]] = [nieuw[i + r], nieuw[i]];
    onChange(nieuw);
  };
  const dupliceer = (i: number) => {
    const kopie = { ...blokken[i], id: nieuwBlok(blokken[i].soort).id } as Blok;
    onChange([...blokken.slice(0, i + 1), kopie, ...blokken.slice(i + 1)]);
  };
  const verwijder = (i: number) => {
    const b = blokken[i];
    const heeftInhoud = ("tekst" in b && b.tekst.trim()) || ("url" in b && b.url.trim());
    if (heeftInhoud && !confirm(`Dit blok (${SOORT_LABEL[b.soort].toLowerCase()}) verwijderen?`)) return;
    onChange(blokken.filter((_, j) => j !== i));
  };
  const vol = blokken.length >= MAX_BLOKKEN;

  return (
    <div className="flex flex-col gap-3">
      {blokken.length === 0 && (
        <p className={`rounded-lg border border-dashed border-black/15 px-4 py-3 text-sm dark:border-white/20 ${tekstZacht}`}>
          De mail is nog leeg. Begin bijvoorbeeld met een kop en een tekst.
        </p>
      )}
      {blokken.map((b, i) => (
        <fieldset key={b.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-black/10 p-3 sm:p-4 dark:border-white/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="text-xs font-medium uppercase tracking-wide text-foreground/70">
              {i + 1}. {SOORT_LABEL[b.soort]}
            </legend>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => verplaats(i, -1)}
                disabled={i === 0}
                className={knopKlein}
                aria-label={`Blok ${i + 1} omhoog`}
                data-uitleg="Zet dit blok een plek hoger in de mail."
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => verplaats(i, 1)}
                disabled={i === blokken.length - 1}
                className={knopKlein}
                aria-label={`Blok ${i + 1} omlaag`}
                data-uitleg="Zet dit blok een plek lager in de mail."
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => dupliceer(i)}
                disabled={vol}
                className={knopKlein}
                data-uitleg="Maakt een kopie van dit blok, er direct onder."
              >
                Dupliceren
              </button>
              <button
                type="button"
                onClick={() => verwijder(i)}
                className={`${knopKlein} text-red-700 dark:text-red-300`}
                data-uitleg="Haalt dit blok uit de mail. Pas na Opslaan is het echt weg."
              >
                Verwijderen
              </button>
            </div>
          </div>
          <BlokVelden blok={b} onChange={(nieuw) => wijzig(i, nieuw)} />
        </fieldset>
      ))}
      <div className="flex flex-col gap-2 rounded-xl bg-black/[0.03] p-3 dark:bg-white/5">
        <span className={`text-xs ${tekstZacht}`}>{vol ? `Je hebt het maximum van ${MAX_BLOKKEN} blokken bereikt.` : "Blok toevoegen:"}</span>
        <div className="flex flex-wrap gap-1.5">
          {BLOK_SOORTEN.map((s) => (
            <button
              key={s.soort}
              type="button"
              disabled={vol}
              onClick={() => onChange([...blokken, nieuwBlok(s.soort)])}
              data-uitleg="Zet onderaan de mail een nieuw blok van deze soort."
              className="rounded-full border border-accent/40 px-3 py-1.5 text-sm text-accent hover:bg-accent-zacht disabled:opacity-40"
            >
              + {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
