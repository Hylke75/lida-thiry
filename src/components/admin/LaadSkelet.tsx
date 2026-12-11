// Laadscherm (skelet) voor beheerpagina's, voor de loading.tsx-bestanden in src/app/admin/**.
//
// Next.js toont loading.tsx meteen na een klik in het menu, terwijl de pagina op de server nog gegevens ophaalt.
// De navigatie (AdminNav) staat in elke pagina zelf en niet in de layout, dus tijdens het laden is die er even
// niet. Daarom tekent dit skelet een rustige zijbalk met dezelfde klasse `.beheer-zijbalk`: zo blijft de pagina op
// een groot scherm op dezelfde plek staan (zie globals.css) en springt er niets heen en weer.
//
// Geen data, geen cookies: het skelet is vast en wordt daardoor vooraf geladen (prefetch).
// Het zachte knipperen staat alleen aan voor wie beweging wil (`motion-safe:`).

/** Breedte van de pagina; gelijk aan de `max-w-*` op de <main> van de echte pagina. */
type Breedte = "2xl" | "3xl" | "4xl" | "5xl" | "6xl" | "7xl";

// Volledige klassennamen uitschrijven: Tailwind vindt alleen klassen die letterlijk in de code staan.
const BREEDTE: Record<Breedte, string> = {
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
  "7xl": "max-w-7xl",
};

/** Grijs blokje; `className` bepaalt de maat. */
function Blok({ className = "" }: { className?: string }) {
  return <div className={`rounded-lg bg-black/[0.06] motion-safe:animate-pulse dark:bg-white/10 ${className}`} />;
}

/** Stille zijbalk (groot scherm) en kopbalk (telefoon), op de plek van de echte navigatie. */
function NavSkelet() {
  return (
    <>
      <div
        aria-hidden="true"
        className="beheer-zijbalk fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-2 border-r border-line bg-kaart px-3 lg:flex dark:border-white/15"
      >
        <div className="flex flex-col px-3 pt-6 pb-5">
          <span className="text-[11px] uppercase tracking-[0.2em] text-foreground/60">Beheer</span>
          <span className="font-serif text-2xl leading-tight tracking-tight">Lida Thiry</span>
        </div>
        {Array.from({ length: 8 }, (_, i) => (
          <Blok key={i} className="mx-3 h-5 w-3/5" />
        ))}
      </div>
      <div aria-hidden="true" className="flex items-center justify-between gap-3 border-b border-line pb-4 dark:border-white/15">
        <span className="font-serif text-xl tracking-tight lg:hidden">Beheer</span>
        <Blok className="h-10 w-24 rounded-full lg:h-9 lg:w-72" />
      </div>
    </>
  );
}

/** Een lijst: zoekbalk en een paar kaarten onder elkaar. */
function LijstSkelet() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Blok className="h-10 flex-1" />
        <Blok className="h-10 w-full rounded-full sm:w-28" />
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-4 rounded-lg border border-line bg-kaart px-4 py-3 dark:border-white/15"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Blok className="h-4 w-2/5" />
            <Blok className="h-3 w-3/5" />
          </div>
          <Blok className="h-6 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Een bewerkpagina: een paar kaarten met velden. */
function FormulierSkelet() {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: 2 }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-2xl border border-line bg-kaart p-4 sm:p-5 dark:border-white/15"
        >
          <Blok className="h-5 w-1/3" />
          {Array.from({ length: 3 }, (_, j) => (
            <div key={j} className="flex flex-col gap-1.5">
              <Blok className="h-3 w-1/4" />
              <Blok className="h-10 w-full" />
            </div>
          ))}
          <Blok className="h-9 w-32 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Laadscherm voor een beheerpagina.
 * - `soort`: "lijst" (overzicht met kaarten) of "formulier" (bewerkpagina).
 * - `titel`: de echte paginatitel; die staat er dan meteen, zodat je ziet dat je klik is aangekomen.
 * - `breedte`: dezelfde maximale breedte als de echte pagina, zodat er niets verspringt.
 */
export function LaadSkelet({
  soort = "lijst",
  titel,
  breedte = "3xl",
}: {
  soort?: "lijst" | "formulier";
  titel?: string;
  breedte?: Breedte;
}) {
  return (
    <main aria-busy="true" className={`mx-auto flex w-full ${BREEDTE[breedte]} flex-1 flex-col gap-6 p-4 sm:p-8`}>
      <NavSkelet />
      {/* Voor schermlezers: één rustige melding, de grijze blokjes zelf zijn verborgen. */}
      <p role="status" className="sr-only">
        Bezig met laden…
      </p>
      <div aria-hidden="true" className="flex flex-col gap-6">
        {titel ? (
          <p className="font-serif text-[clamp(1.9rem,3vw,2.6rem)] leading-[1.05] tracking-[-0.045em]">{titel}</p>
        ) : (
          <Blok className="h-8 w-48" />
        )}
        {soort === "lijst" ? <LijstSkelet /> : <FormulierSkelet />}
      </div>
    </main>
  );
}
