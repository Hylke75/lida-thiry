"use client";

import { startTransition, useActionState, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  resetTweestap,
  stuurInlogLink,
  verwijderBeheerder,
  voegBeheerderToe,
  wijzigRol,
  wijzigWachtwoord,
  type BeheerUitkomst,
} from "./acties";
import { MIN_WACHTWOORD } from "@/lib/beheerder-regels";
import { ROL_LABEL, ROL_UITLEG, ROLLEN, type Rol } from "@/lib/rollen";
import { invoerBreed, knop, knopKlein } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";

type Actie = (vorige: BeheerUitkomst | null, fd: FormData) => Promise<BeheerUitkomst>;

function KopieerLink({ link }: { link: string }) {
  const [gekopieerd, setGekopieerd] = useState(false);
  return (
    <span className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
      <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Inloglink" className={`${invoerBreed} font-mono text-xs`} />
      <button
        type="button"
        className={knopKlein}
        data-uitleg="Kopieert de link. Stuur hem zelf naar die persoon, bijvoorbeeld via WhatsApp."
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setGekopieerd(true);
          } catch {
            setGekopieerd(false);
          }
        }}
      >
        {gekopieerd ? "Gekopieerd ✓" : "Kopieer link"}
      </button>
    </span>
  );
}

function Uitkomst({ uitkomst, bezig }: { uitkomst: BeheerUitkomst | null; bezig: boolean }) {
  if (bezig) return <p className="basis-full text-sm text-foreground/70">Bezig…</p>;
  if (!uitkomst) return null;
  return (
    <div
      role={uitkomst.ok ? "status" : "alert"}
      className={`basis-full text-sm ${uitkomst.ok ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}
    >
      <p>{uitkomst.ok ? `✓ ${uitkomst.melding}` : uitkomst.melding}</p>
      {uitkomst.link && (
        <>
          <KopieerLink link={uitkomst.link} />
          <p className="mt-1 text-xs text-foreground/70">
            Deze link logt direct in. Deel hem alleen met de beheerder zelf; hij werkt één keer en is beperkt
            geldig (standaard 1 uur).
          </p>
        </>
      )}
    </div>
  );
}

function Formulier({
  actie,
  bevestig,
  legenNaSucces = false,
  className,
  children,
}: {
  actie: Actie;
  bevestig?: string;
  legenNaSucces?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [uitkomst, voerUit, bezig] = useActionState(async (v: BeheerUitkomst | null, fd: FormData) => {
    const r = await actie(v, fd);
    if (r.ok && legenNaSucces) ref.current?.reset();
    return r;
  }, null);

  function verstuur(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (bevestig && !window.confirm(bevestig)) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => voerUit(fd));
  }

  return (
    <form ref={ref} onSubmit={verstuur} className={className}>
      <fieldset disabled={bezig} className="contents">
        {children}
      </fieldset>
      <Uitkomst uitkomst={uitkomst} bezig={bezig} />
    </form>
  );
}

export function ToevoegFormulier() {
  return (
    <Formulier actie={voegBeheerderToe} legenNaSucces className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <input
        type="email"
        name="email"
        required
        autoComplete="off"
        placeholder="naam@voorbeeld.nl"
        aria-label="E-mailadres van de nieuwe beheerder"
        className={`${invoerBreed} sm:flex-1`}
      />
      <select
        name="rol"
        defaultValue="beheerder"
        aria-label="Rol"
        data-uitleg="Wat deze persoon mag doen in het beheer. Bovenaan de pagina staat wat elke rol mag."
        className={`${invoerBreed} sm:w-40`}
      >
        {ROLLEN.map((r) => (
          <option key={r} value={r}>
            {ROL_LABEL[r]}
          </option>
        ))}
      </select>
      <button className={knop} data-uitleg="Geeft deze persoon toegang tot het beheer. Ze krijgt meteen een mail.">
        Toevoegen
      </button>
    </Formulier>
  );
}

export function RolKeuze({ id, email, rol, vergrendeld }: { id: string; email: string; rol: Rol; vergrendeld: string | null }) {
  if (vergrendeld) {
    return (
      <span className="text-xs text-foreground/70" title={vergrendeld}>
        {ROL_LABEL[rol]}
      </span>
    );
  }
  return (
    <Formulier actie={wijzigRol} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="gebruiker_id" value={id} />
      <select
        name="rol"
        defaultValue={rol}
        aria-label={`Rol van ${email}`}
        title={ROL_UITLEG[rol]}
        className="rounded-lg border border-black/15 bg-kaart px-2 py-1 text-xs dark:border-white/20"
      >
        {ROLLEN.map((r) => (
          <option key={r} value={r}>
            {ROL_LABEL[r]}
          </option>
        ))}
      </select>
      <button className={knopKlein} data-uitleg="Bewaart de gekozen rol. Er gaat geen mail naar deze persoon.">
        Rol opslaan
      </button>
    </Formulier>
  );
}

export function RijActies({
  id,
  email,
  isIkZelf,
  isLaatste,
  tweestap,
}: {
  id: string;
  email: string;
  isIkZelf: boolean;
  isLaatste: boolean;
  tweestap: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {tweestap && !isIkZelf && (
          <Formulier
            actie={resetTweestap}
            bevestig={`De tweestapsverificatie van ${email} uitzetten? Doe dit alleen als diegene de app kwijt is en je zeker weet dat het verzoek echt van diegene komt.`}
            className="flex flex-col gap-1"
          >
            <input type="hidden" name="gebruiker_id" value={id} />
            <button
              className={knopKlein}
              data-uitleg="Zet de extra code bij inloggen uit. Doe dit alleen als iemand haar telefoon kwijt is."
            >
              Tweestap resetten
            </button>
          </Formulier>
        )}
        <Formulier actie={stuurInlogLink} bevestig={`Een inloglink sturen naar ${email}?`} className="flex flex-col gap-1">
          <input type="hidden" name="gebruiker_id" value={id} />
          <button className={knopKlein} data-uitleg="Deze persoon krijgt een mail met een link om in te loggen of een nieuw wachtwoord te kiezen.">
            Inloglink sturen
          </button>
        </Formulier>
        {!isIkZelf && !isLaatste && (
          <Formulier
            actie={verwijderBeheerder}
            bevestig={`${email} verwijderen als beheerder? Het account blijft bestaan, maar heeft daarna geen toegang meer tot het beheer.`}
            className="flex flex-col gap-1"
          >
            <input type="hidden" name="gebruiker_id" value={id} />
            <button
              className={`${knopKlein} text-red-700 dark:text-red-300`}
              data-uitleg="Deze persoon kan daarna niet meer in het beheer. Je kunt haar later weer toevoegen."
            >
              Verwijderen
            </button>
          </Formulier>
        )}
      </div>
    </div>
  );
}

export function WachtwoordFormulier({ email }: { email: string }) {
  return (
    <Formulier actie={wijzigWachtwoord} legenNaSucces className="flex flex-col gap-3">
      {/* Voor wachtwoordbeheerders: koppelt het nieuwe wachtwoord aan het juiste account. */}
      <input type="email" name="gebruikersnaam" value={email} autoComplete="username" readOnly hidden />
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-black/70 dark:text-white/70">
          Nieuw wachtwoord (minstens {MIN_WACHTWOORD} tekens){" "}
          <UitlegIcoon tekst="Hiermee log je voortaan in. Kies iets lang en moeilijk te raden." />
        </span>
        <input type="password" name="wachtwoord" required minLength={MIN_WACHTWOORD} autoComplete="new-password" className={invoerBreed} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-black/70 dark:text-white/70">
          Nieuw wachtwoord nog een keer <UitlegIcoon tekst="Typ hetzelfde nog eens. Zo weet je zeker dat je geen typfout maakte." />
        </span>
        <input type="password" name="herhaling" required minLength={MIN_WACHTWOORD} autoComplete="new-password" className={invoerBreed} />
      </label>
      <button className={`${knop} w-fit`} data-uitleg="Vanaf nu log je in met het nieuwe wachtwoord.">
        Wachtwoord opslaan
      </button>
    </Formulier>
  );
}
