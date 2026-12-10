"use client";

import { useState, useTransition } from "react";
import type { LetterKeuze } from "@/lib/adviestypes-beheer";
import { splitsDoelen } from "@/lib/handout-volledigheid";
import { handoutsMetInhoud, kopieerSectie } from "./acties";
import type { Uitkomst } from "./uitkomst";
import { knop, knopKlein, tekstFout, tekstSucces, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";

export interface TypeKeuze {
  sleutel: string;
  titel: string;
  letter: string;
  categorie: number;
}

const handouts = (n: number) => `${n} ${n === 1 ? "hand-out" : "hand-outs"}`;

/**
 * "Kopieer naar andere hand-outs…": zet de tekst (en eventueel de foto's) van dit veld in
 * hetzelfde veld van de gekozen andere hand-outs. Laat vooraf zien hoeveel daarvan al iets in
 * dit veld hebben (dat wordt vervangen) en hoeveel nog leeg zijn.
 */
export function KopieerSectie({
  sleutel,
  sectieId,
  veld,
  kop,
  letter,
  categorie,
  aantalBeelden,
  types,
  letters,
}: {
  sleutel: string;
  sectieId: string;
  /** Het vaste veld (bijv. "broeken"). */
  veld: string;
  kop: string;
  letter: string;
  categorie: number;
  /** Aantal beelden in dit veld; zonder beelden valt er geen foto mee te kopiëren. */
  aantalBeelden: number;
  /** Alle types behalve het huidige. */
  types: TypeKeuze[];
  /** De lichaamstypes (code + naam). */
  letters: LetterKeuze[];
}) {
  const [gekozen, setGekozen] = useState<Set<string>>(new Set());
  const [metBeelden, setMetBeelden] = useState(true);
  const [uitkomst, setUitkomst] = useState<Uitkomst | null>(null);
  // Hand-outs waar in dit veld al iets staat; null = nog niet opgehaald.
  const [gevuld, setGevuld] = useState<Set<string> | null>(null);
  const [laadFout, setLaadFout] = useState<string | null>(null);
  const [laden, startLaden] = useTransition();

  function haalGevuld() {
    startLaden(async () => {
      const r = await handoutsMetInhoud(sleutel, veld);
      if (r.fout !== undefined) setLaadFout(r.fout);
      else {
        setLaadFout(null);
        setGevuld(new Set(r.gevuld));
      }
    });
  }

  function wissel(sleutels: string[]) {
    setGekozen((oud) => {
      const nieuw = new Set(oud);
      const allemaal = sleutels.every((s) => oud.has(s));
      for (const s of sleutels) {
        if (allemaal) nieuw.delete(s);
        else nieuw.add(s);
      }
      return nieuw;
    });
  }

  const doelen = types.filter((t) => gekozen.has(t.sleutel)).map((t) => t.sleutel);
  const fotosMee = aantalBeelden > 0 && metBeelden;
  const wat = fotosMee ? "de tekst en de foto's" : "de tekst";
  const verdeling = gevuld ? splitsDoelen(doelen, gevuld) : null;
  const lijst = doelen.length <= 12 ? `\n(${doelen.join(", ")})` : "";
  const bevestiging =
    `'${kop}' kopiëren naar ${handouts(doelen.length)}?${lijst}\n\n` +
    (verdeling
      ? `${handouts(verdeling.overschrijven.length)} ${verdeling.overschrijven.length === 1 ? "heeft" : "hebben"} hier al iets: ` +
        `dat wordt vervangen en is dan weg. ${handouts(verdeling.leeg.length)} ${verdeling.leeg.length === 1 ? "is" : "zijn"} nog leeg.`
      : `Wat daar nu in '${kop}' staat, wordt vervangen.`) +
    "\n\nDoorgaan?";

  async function kopieer() {
    if (doelen.length === 0) return;
    const u = await kopieerSectie(sleutel, sectieId, doelen, fotosMee);
    setUitkomst(u);
    if (u.ok) {
      setGekozen(new Set());
      setGevuld((oud) => (oud ? new Set([...oud, ...doelen]) : oud));
    }
  }

  return (
    <details
      className="group rounded-xl border border-black/10 dark:border-white/15"
      onToggle={(e) => {
        if (e.currentTarget.open && !gevuld && !laden) haalGevuld();
      }}
    >
      <summary
        className="cursor-pointer select-none px-4 py-2.5 text-sm text-black/70 dark:text-white/70"
        data-uitleg="Zet deze tekst ook in andere hand-outs die je kiest. Handig als veel hand-outs hetzelfde moeten zeggen."
      >
        Kopieer naar andere hand-outs…
      </summary>
      <div className="flex flex-col gap-3 border-t border-black/10 p-4 dark:border-white/15">
        <p className="text-sm text-foreground/70">
          Vink de hand-outs aan die bij &lsquo;{kop}&rsquo; dezelfde tekst moeten krijgen. Wat daar nu staat,{" "}
          <strong>wordt vervangen</strong>. Daarna kun je het per hand-out nog aanpassen.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={knopKlein}
            data-uitleg={`Vinkt alle hand-outs met hetzelfde figuur (${letter}) aan. Nog een keer klikken haalt de vinkjes weg.`}
            onClick={() => wissel(types.filter((t) => t.letter === letter).map((t) => t.sleutel))}
          >
            Zelfde figuur ({letter})
          </button>
          <button
            type="button"
            className={knopKlein}
            data-uitleg="Vinkt alle hand-outs met dezelfde lengte en maat aan. Nog een keer klikken haalt ze weg."
            onClick={() => wissel(types.filter((t) => t.categorie === categorie).map((t) => t.sleutel))}
          >
            Zelfde categorie ({categorie})
          </button>
          {letters
            .filter((l) => l.letter !== letter)
            .map((l) => (
              <button
                key={l.letter}
                type="button"
                className={knopKlein}
                data-uitleg={`Vinkt alle hand-outs van figuur ${l.letter} aan. Nog een keer klikken haalt de vinkjes weg.`}
                onClick={() => wissel(types.filter((t) => t.letter === l.letter).map((t) => t.sleutel))}
              >
                Alle {l.letter} ({l.naam})
              </button>
            ))}
          <button
            type="button"
            className={knopKlein}
            onClick={() => setGekozen(new Set())}
            data-uitleg="Haalt alle vinkjes weg."
          >
            Niets kiezen
          </button>
        </div>
        <p className={`text-xs ${laadFout ? tekstFout : tekstZacht}`}>
          {laadFout ??
            (gevuld ? (
              <>
                <span aria-hidden="true" className="text-accent">
                  ●
                </span>{" "}
                = hier staat al iets in &lsquo;{kop}&rsquo;. Zonder bolletje is het veld daar nog leeg.
              </>
            ) : (
              "Even kijken welke hand-outs hier al iets hebben…"
            ))}
        </p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
          {letters.map((l) => (
            <fieldset key={l.letter} className="flex flex-col gap-0.5">
              <legend className="mb-1 text-xs font-medium text-foreground/70">
                {l.letter} · {l.naam}
              </legend>
              {types
                .filter((t) => t.letter === l.letter)
                .map((t) => {
                  const vol = gevuld?.has(t.sleutel);
                  return (
                    <label
                      key={t.sleutel}
                      className="flex items-center gap-2 text-sm"
                      title={`${t.titel}${vol ? " (heeft hier al iets)" : gevuld ? " (nog leeg)" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={gekozen.has(t.sleutel)}
                        onChange={() => wissel([t.sleutel])}
                        className="accent-[var(--accent)]"
                      />
                      {t.sleutel}
                      {vol && (
                        <span className="text-accent" aria-label="heeft hier al iets">
                          ●
                        </span>
                      )}
                    </label>
                  );
                })}
            </fieldset>
          ))}
        </div>
        {aantalBeelden > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={metBeelden}
              onChange={(e) => setMetBeelden(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Ook de {aantalBeelden === 1 ? "foto" : `${aantalBeelden} foto's`} meenemen
            <UitlegIcoon tekst="Aangevinkt: de foto's van dit veld komen ook in de gekozen hand-outs, in plaats van de foto's die daar stonden. Uit: alleen de tekst, de foto's daar blijven." />
          </label>
        )}
        {doelen.length > 0 && verdeling && (
          <p className="text-sm" role="status">
            Je kiest {handouts(doelen.length)}:{" "}
            <strong>
              {verdeling.overschrijven.length} {verdeling.overschrijven.length === 1 ? "wordt" : "worden"} overschreven
            </strong>{" "}
            (daar staat al iets), {verdeling.leeg.length} {verdeling.leeg.length === 1 ? "is" : "zijn"} nog leeg.
          </p>
        )}
        <form action={kopieer} className="flex flex-wrap items-center gap-3">
          <WachtKnop
            disabled={doelen.length === 0}
            bevestiging={bevestiging}
            bezig="Bezig met kopiëren…"
            className={knop}
            data-uitleg={`Zet ${wat} in de gekozen hand-outs. Wat daar stond, is dan weg.`}
          >
            {doelen.length === 0 ? "Kies eerst hand-outs" : `Kopieer naar ${handouts(doelen.length)}`}
          </WachtKnop>
          {uitkomst && (
            <p role={uitkomst.ok ? "status" : "alert"} className={`text-sm ${uitkomst.ok ? tekstSucces : tekstFout}`}>
              {uitkomst.ok ? "✓ " : ""}
              {uitkomst.melding}
            </p>
          )}
        </form>
      </div>
    </details>
  );
}
