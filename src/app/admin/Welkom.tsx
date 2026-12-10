import Link from "next/link";
import type { ReactNode } from "react";
import { huidigeBeheerder } from "@/lib/admin-auth";
import { magPad } from "@/lib/rollen";

/** "Goedemorgen" / "Goedemiddag" / "Goedenavond", in Nederlandse tijd. */
export function groet(nu: Date = new Date()): string {
  const uur = Number(new Intl.DateTimeFormat("nl-NL", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Amsterdam" }).format(nu));
  if (uur >= 6 && uur < 12) return "Goedemorgen";
  if (uur >= 12 && uur < 18) return "Goedemiddag";
  return "Goedenavond";
}

/** Voornaam uit een e-mailadres als dat er duidelijk een is ("lida@…" → "Lida"), anders null. */
export function voornaamUitEmail(email: string | null | undefined): string | null {
  const eerste = (email ?? "").split("@")[0].split(/[._+-]/)[0];
  if (!/^[a-z]{2,20}$/i.test(eerste)) return null;
  return eerste[0].toUpperCase() + eerste.slice(1).toLowerCase();
}

const SNELKOPPELINGEN = [
  { href: "/admin/types", titel: "Hand-outs bewerken", uitleg: "Teksten en beelden per figuurtype" },
  { href: "/admin/beeldbank", titel: "Beeldbank", uitleg: "Alle foto's in de hand-outs" },
  { href: "/admin/bestellingen", titel: "Bestellingen", uitleg: "Klanten en hun adviezen" },
  { href: "/admin/berichten", titel: "Berichten", uitleg: "Vragen van klanten" },
  { href: "/admin/afspraken", titel: "Agenda", uitleg: "Afspraken en beschikbaarheid" },
  { href: "/admin/blog", titel: "Blog", uitleg: "Berichten schrijven en publiceren" },
  { href: "/admin/paginas", titel: "Website", uitleg: "Pagina's en teksten van de site" },
] as const;

function Pijl() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** Begroeting en snelkoppelingen bovenaan het overzicht. `children` (bijv. "Te doen") komt direct onder de begroeting. */
export async function Welkom({ children }: { children?: ReactNode }) {
  const ik = await huidigeBeheerder();
  const naam = voornaamUitEmail(ik?.user.email);
  const links = SNELKOPPELINGEN.filter((s) => magPad(ik?.rol, s.href));
  const [hoofd, ...rest] = links;

  return (
    <section aria-labelledby="welkom-kop" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-foreground/70">
          {groet()}
          {naam ? `, ${naam}` : ""}
        </p>
        <h1 id="welkom-kop" className="text-3xl leading-tight tracking-tight sm:text-4xl">
          Persoonlijk kledingadvies. <span className="text-accent">Alles op één plek.</span>
        </h1>
      </div>

      {children}

      <Link
        href="/admin/rondleiding"
        className="group flex flex-col gap-4 rounded-2xl border border-accent/25 bg-accent-zacht/60 p-5 transition-colors hover:border-accent sm:flex-row sm:items-center sm:gap-6"
      >
        <span
          aria-hidden="true"
          className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-accent text-2xl text-background"
        >
          ▶
        </span>
        <span className="flex flex-1 flex-col gap-1">
          <span className="font-serif text-xl tracking-tight">Nieuw hier? Bekijk de rondleiding</span>
          <span className="text-sm text-foreground/75">
            In 12 korte dia&rsquo;s zie je hoe het hele systeem werkt: van de test tot het advies in de mail.
          </span>
        </span>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-background group-hover:opacity-90">
          Start de rondleiding <Pijl />
        </span>
      </Link>

      <p className="flex items-start gap-2.5 text-sm text-foreground/75">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex size-[18px] shrink-0 items-center justify-center rounded-full border border-accent font-sans text-[11px] font-bold leading-none text-accent"
        >
          ?
        </span>
        <span>
          <strong className="font-medium text-foreground">Overal uitleg:</strong> beweeg je muis over een rond vraagteken,
          over een menu-item of over &lsquo;Uitleg bij deze pagina&rsquo; bovenaan. Klikken mag ook. Op een telefoon of
          tablet tik je erop.
        </span>
      </p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {hoofd && (
          <Link
            href={hoofd.href}
            className="group flex flex-col justify-between gap-6 rounded-2xl bg-accent p-5 text-background sm:col-span-2 xl:col-span-1 xl:row-span-3"
          >
            <span className="text-xs uppercase tracking-[0.15em] opacity-80">Meest gebruikt</span>
            <span className="flex flex-col gap-1">
              <span className="font-serif text-2xl leading-tight">{hoofd.titel}</span>
              <span className="text-sm opacity-90">{hoofd.uitleg}</span>
            </span>
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-background px-4 py-2 text-sm font-medium text-foreground">
              Openen
              <Pijl />
            </span>
          </Link>
        )}
        {rest.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group flex items-center gap-3 rounded-2xl border border-black/10 bg-kaart p-4 transition-colors hover:border-accent/40 dark:border-white/15"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium">{s.titel}</span>
              <span className="text-sm text-foreground/70">{s.uitleg}</span>
            </span>
            <span className="text-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-accent">
              <Pijl />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
