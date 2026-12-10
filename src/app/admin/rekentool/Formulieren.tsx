"use client";

import { useActionState } from "react";
import { invoerBreed, kaartVlak, knop, label, tekstUitleg, toon } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { verstuurZonderLegen } from "@/components/admin/editor/behoudInvoer";
import type { LidaGrenzen } from "@/rekenkern/config/lida-model";
import { proefBereken, slaRekenmodelOp, type ProefUitkomst, type Status } from "./acties";

function Uitkomst({ status }: { status: Status | null }) {
  if (!status) return null;
  return (
    <p role={status.ok ? "status" : "alert"} className={`rounded-lg px-4 py-3 text-sm ${status.ok ? toon.groen : toon.rood}`}>
      {status.melding}
    </p>
  );
}

/** De grenzen van Lida's methode, met uitleg, in procenten. */
const GRENS_VELDEN: { sleutel: keyof LidaGrenzen; label: string; uitleg: string; simpel: string }[] = [
  {
    sleutel: "zandloperTailleMax",
    simpel: "Hoe smal de taille moet zijn voor een Zandloper. Een lager getal: minder klanten worden Zandloper.",
    label: "Zandloper: taille hooguit … % van borst of heup",
    uitleg: "Jouw regel: de taille is 25% kleiner dan de heup- of borstomtrek, dus 75%. Een kleiner getal maakt de Zandloper strenger.",
  },
  {
    sleutel: "heupBredMin",
    simpel: "Hoeveel groter de heup moet zijn dan de borst. Dan heeft de klant vollere heupen.",
    label: "Heupen voller: heup minstens … % groter dan de borst",
    uitleg: "Vanaf hier kijkt de berekening of het een Lepel of een Peer is. Daaronder zijn borst en heup ‘in balans’ (Zandloper of Rechthoek).",
  },
  {
    sleutel: "borstBredMin",
    simpel: "Hoeveel groter de borst moet zijn dan de heup. Dan heeft de klant een vollere borst.",
    label: "Borst voller: borst minstens … % groter dan de heup",
    uitleg: "Met duidelijke taille een Zandloper, zonder een Omgekeerde driehoek.",
  },
  {
    sleutel: "lepelHogeHeupMin",
    simpel: "Is de hoge heup minstens zo breed? Dan wordt het een Lepel.",
    label: "Lepel: hoge heup minstens … % van de lage heup",
    uitleg: "Het ‘plankje’: de heup begint direct onder de taille, dus de hoge heup is bijna even breed als de lage heup.",
  },
  {
    sleutel: "peerHogeHeupMax",
    simpel: "Is de hoge heup hooguit zo breed? Dan wordt het een Peer.",
    label: "Peer: hoge heup hooguit … % van de lage heup",
    uitleg: "De ronde overgang van taille naar heup. Valt het tussen Peer en Lepel in, dan beslist de handentest (kort = Lepel, lang = Peer); anders kiest de klant zelf of vraagt een stijladvies op afstand aan.",
  },
  {
    sleutel: "appelTailleMin",
    simpel: "Is de taille minstens zo breed? Dan wordt het een Appel.",
    label: "Appel: taille minstens … % van de kleinste van borst en heup",
    uitleg: "Jouw regel: bij de Appel is de taille even breed of breder dan de buste of heupen (100%). 97% laat wat ruimte voor meetverschil. Ook wie in de spiegel ‘taille’ als breedste punt kiest, wordt een Appel, tenzij de maten een duidelijk smallere taille laten zien. De Appel komt pas uit de test als het O-silhouet aan staat met alle 12 hand-outs.",
  },
];

const alsProcent = (f: number) => String(Math.round(f * 1000) / 10).replace(".", ",");

/** Schakelaar FFIT / Lida en de grenzen van Lida's methode. */
export function RekenmodelFormulier({ model, grenzen }: { model: "ffit" | "lida"; grenzen: LidaGrenzen }) {
  const [status, actie, bezig] = useActionState<Status | null, FormData>(slaRekenmodelOp, null);
  return (
    <form onSubmit={verstuurZonderLegen(actie)} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-1 font-medium">
          Rekenmethode van de test
          <UitlegIcoon tekst="Kies hoe de test het figuur van de klant uitrekent." />
        </legend>
        <label className="flex items-start gap-2">
          <input type="radio" name="rekenmodel" value="ffit" defaultChecked={model === "ffit"} className="mt-1" />
          <span>
            <strong>FFIT-methode</strong> (zoals nu): alleen de omtrekken van borst, taille, hoge heup en heup, in vaste
            centimeters.
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="radio" name="rekenmodel" value="lida" defaultChecked={model === "lida"} className="mt-1" />
          <span>
            <strong>Jouw methode</strong>: omtrekken in procenten, plus de schouderbreedte, het breedste punt in de spiegel en
            de handentest. De test krijgt dan een extra stap &ldquo;Je proporties&rdquo;.
          </span>
        </label>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {GRENS_VELDEN.map((v) => (
          <label key={v.sleutel} className={label}>
            <span>
              {v.label}
              <UitlegIcoon tekst={v.simpel} />
            </span>
            <span className="flex items-center gap-2">
              <input
                name={v.sleutel}
                inputMode="decimal"
                defaultValue={alsProcent(grenzen[v.sleutel])}
                required
                className={`${invoerBreed} max-w-28`}
              />
              <span>%</span>
            </span>
            <span className={tekstUitleg}>{v.uitleg}</span>
          </label>
        ))}
      </div>

      <Uitkomst status={status} />
      <div>
        <button
          disabled={bezig}
          className={knop}
          data-uitleg="Bewaart de methode en de getallen. Klanten die vanaf nu de test doen, krijgen dit."
        >
          {bezig ? "Bezig…" : "Opslaan"}
        </button>
      </div>
    </form>
  );
}

const pct = (f: number) => `${Math.round(f * 100)}%`;

/** Proefberekening: rekent maten door met beide methodes, zonder iets op te slaan. */
export function Proefberekening() {
  const [uitkomst, actie, bezig] = useActionState<ProefUitkomst | Status | null, FormData>(proefBereken, null);
  const omtrek = "De omtrek in centimeters, zoals de klant hem meet.";
  const velden: [string, string, string, string][] = [
    ["lengte", "Lengte", "cm", "Hiermee kiest de test welke van de 12 hand-outs past."],
    ["gewicht", "Gewicht", "kg", "Hiermee kiest de test welke van de 12 hand-outs past."],
    ["borst", "Borst", "cm", omtrek],
    ["taille", "Taille", "cm", omtrek],
    ["hoge_heup", "Hoge heup", "cm", omtrek],
    ["heup", "Heup", "cm", omtrek],
  ];
  return (
    <form onSubmit={verstuurZonderLegen(actie)} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {velden.map(([naam, tekst, eenheid, uitleg]) => (
          <label key={naam} className={label}>
            <span>
              {tekst} ({eenheid})
              <UitlegIcoon tekst={uitleg} />
            </span>
            <input name={naam} inputMode="decimal" required className={invoerBreed} />
          </label>
        ))}
        <label className={label}>
          <span>
            Breedste punt in de spiegel
            <UitlegIcoon tekst="Welk deel van haar lichaam de klant in de spiegel het breedst vindt." />
          </span>
          <select name="breedste_punt" defaultValue="gelijk" className={invoerBreed}>
            <option value="schouders">Schouders</option>
            <option value="gelijk">Ongeveer gelijk</option>
            <option value="heupen">Heupen</option>
            <option value="taille">Taille</option>
          </select>
        </label>
        <label className={label}>
          <span>
            Bovenlichaam (handentest)
            <UitlegIcoon tekst="Wat de klant bij de handentest zag: is haar bovenlijf kort, gemiddeld of lang?" />
          </span>
          <select name="bovenlichaam" defaultValue="gemiddeld" className={invoerBreed}>
            <option value="kort">Kort</option>
            <option value="gemiddeld">Gemiddeld</option>
            <option value="lang">Lang</option>
          </select>
        </label>
      </div>
      <div>
        <button
          disabled={bezig}
          className={knop}
          data-uitleg="Rekent uit welk figuur deze klant krijgt. Er wordt niets bewaard."
        >
          {bezig ? "Bezig…" : "Bereken"}
        </button>
      </div>

      {uitkomst && "categorie" in uitkomst ? (
        <div className="grid gap-3 sm:grid-cols-2" role="status">
          <div className={kaartVlak}>
            <p className="text-xs text-foreground/70">FFIT-methode</p>
            <p className="font-serif text-xl">
              {uitkomst.ffit.letter ? `${uitkomst.categorie.nummer}${uitkomst.ffit.letter} · ${uitkomst.ffit.naam}` : "Geen type"}
            </p>
            <p className="text-sm text-foreground/70">Uitkomst FFIT: {uitkomst.ffit.type}</p>
          </div>
          <div className={kaartVlak}>
            <p className="text-xs text-foreground/70">Jouw methode</p>
            <p className="font-serif text-xl">
              {uitkomst.lida.letter
                ? `${uitkomst.categorie.nummer}${uitkomst.lida.letter} · ${uitkomst.lida.naam}`
                : "Geen duidelijk silhouet"}
            </p>
            <p className="text-sm">{uitkomst.lida.uitleg}</p>
            <p className="mt-1 text-xs text-foreground/70">
              Heup t.o.v. borst {pct(uitkomst.lida.kengetallen.heupVoorsprong)} · taille {pct(uitkomst.lida.kengetallen.tailleRatio)}{" "}
              van de grootste omtrek · hoge heup {pct(uitkomst.lida.kengetallen.hogeHeupRatio)} van de lage heup
            </p>
          </div>
          <p className="text-sm text-foreground/70 sm:col-span-2">
            Categorie {uitkomst.categorie.nummer}: {uitkomst.categorie.titel}. Er is niets opgeslagen.
          </p>
        </div>
      ) : (
        <Uitkomst status={uitkomst as Status | null} />
      )}
    </form>
  );
}
