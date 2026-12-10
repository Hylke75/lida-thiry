"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { markeerRondleidingGezien } from "../zoBegin.actie";
import { rondleidingBekeken } from "./bekeken";
import { DIAS, type DiaBeeld } from "./dias";

/**
 * De rondleiding: een presentatie in dia's over hoe het beheer werkt. Bladeren
 * met de knoppen, de bolletjes of ← en →. "Presenteren" zet hem over het hele
 * scherm (handig op een groot scherm of beamer).
 *
 * Wie de laatste dia haalt (of de helft heeft gezien), krijgt in "Zo begin je" op het overzicht het vinkje
 * "Rondleiding bekeken". `alGezien`: dat vinkje staat er al, dan hoeft er niets meer bewaard te worden.
 */
export function Rondleiding({ toegestaan, alGezien = false }: { toegestaan: readonly string[]; alGezien?: boolean }) {
  const [nr, setNr] = useState(0);
  const [vol, setVol] = useState(false);
  const vlak = useRef<HTMLDivElement>(null);
  const dia = DIAS[nr];
  const laatste = DIAS.length - 1;

  // Bijhouden welke dia's op het scherm stonden; één keer melden dat de rondleiding bekeken is.
  const gezien = useRef(new Set<number>());
  const gemeld = useRef(alGezien);
  const [, start] = useTransition();
  useEffect(() => {
    gezien.current.add(nr);
    if (gemeld.current || !rondleidingBekeken(gezien.current, DIAS.length)) return;
    gemeld.current = true;
    start(() => markeerRondleidingGezien());
  }, [nr]);

  const ga = useCallback((n: number) => setNr(Math.max(0, Math.min(laatste, n))), [laatste]);

  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      const doel = e.target as HTMLElement | null;
      if (doel?.closest("input, textarea, select, [contenteditable]")) return;
      // Sneltoetsen van de browser (Alt+← is terug, Ctrl/Cmd+pijl) niet afvangen.
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && vol)) {
        e.preventDefault();
        setNr((n) => Math.min(laatste, n + 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        setNr((n) => Math.max(0, n - 1));
      } else if (e.key === "Home") setNr(0);
      else if (e.key === "End") setNr(laatste);
    };
    const schermWissel = () => setVol(document.fullscreenElement === vlak.current);
    document.addEventListener("keydown", toets);
    document.addEventListener("fullscreenchange", schermWissel);
    return () => {
      document.removeEventListener("keydown", toets);
      document.removeEventListener("fullscreenchange", schermWissel);
    };
  }, [laatste, vol]);

  const presenteer = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void vlak.current?.requestFullscreen?.();
  };

  const link = dia.link && toegestaan.includes(dia.link.href) ? dia.link : null;

  return (
    <div
      ref={vlak}
      className={`flex flex-col overflow-hidden rounded-3xl border border-black/10 bg-kaart shadow-[var(--shadow)] dark:border-white/15 ${
        vol ? "h-screen justify-center rounded-none border-0 p-[4vw]" : ""
      }`}
    >
      {/* Voortgang */}
      <div className="h-1.5 w-full bg-accent-zacht" aria-hidden="true">
        <div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${((nr + 1) / DIAS.length) * 100}%` }} />
      </div>

      <section
        key={nr}
        aria-roledescription="dia"
        aria-label={`Dia ${nr + 1} van ${DIAS.length}: ${dia.titel}`}
        className={`grid flex-1 items-center gap-8 p-6 motion-safe:animate-[dia-in_0.35s_ease-out] sm:p-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] ${
          vol ? "lg:gap-16" : "min-h-[34rem]"
        }`}
      >
        <div className="flex flex-col gap-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            {nr + 1} / {DIAS.length} · {dia.kicker}
          </p>
          <h2 className={`font-serif leading-[1.05] tracking-tight ${vol ? "text-6xl" : "text-4xl sm:text-5xl"}`}>
            {dia.titel}
          </h2>
          <p className={`text-foreground/80 ${vol ? "text-2xl" : "text-lg"}`}>{dia.tekst}</p>
          <ul className={`flex flex-col gap-2.5 ${vol ? "text-xl" : "text-base"}`}>
            {dia.punten.map((p) => (
              <li key={p} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-[0.45em] size-2 shrink-0 rounded-full bg-accent"
                />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          {link && (
            <Link
              href={link.href}
              className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-background hover:opacity-90"
            >
              {link.label} →
            </Link>
          )}
        </div>
        <div className="flex justify-center" aria-hidden="true">
          <Plaatje beeld={dia.beeld} />
        </div>
      </section>

      {/* Bediening */}
      <nav
        aria-label="Dia's"
        className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 px-6 py-4 dark:border-white/15"
      >
        <button
          type="button"
          onClick={() => ga(nr - 1)}
          disabled={nr === 0}
          className="rounded-full border border-black/15 px-4 py-2 text-sm hover:bg-black/5 disabled:opacity-40 dark:border-white/20 dark:hover:bg-white/5"
        >
          ← Vorige
        </button>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {DIAS.map((d, i) => (
            <button
              key={d.titel}
              type="button"
              onClick={() => ga(i)}
              aria-label={`Dia ${i + 1}: ${d.titel}`}
              aria-current={i === nr ? "step" : undefined}
              className={`h-2.5 rounded-full transition-all ${i === nr ? "w-7 bg-accent" : "w-2.5 bg-black/15 hover:bg-black/30 dark:bg-white/20"}`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={presenteer}
            className="hidden rounded-full border border-black/15 px-4 py-2 text-sm hover:bg-black/5 sm:inline-block dark:border-white/20 dark:hover:bg-white/5"
          >
            {vol ? "Stoppen ✕" : "Presenteren ⤢"}
          </button>
          {nr < laatste ? (
            <button
              type="button"
              onClick={() => ga(nr + 1)}
              className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-background hover:opacity-90"
            >
              Volgende →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => ga(0)}
              className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-background hover:opacity-90"
            >
              Opnieuw ↺
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Plaatjes: kleine, getekende schermpjes in de huisstijl.             */
/* ------------------------------------------------------------------ */

function Kaartje({ children, className = "" }: { children: ReactNode; className?: string }) {
  // Een eigen achtergrond (bg-…) in className gaat voor de standaard.
  const vlak = /(^|\s)bg-/.test(className) ? "" : "bg-background";
  return (
    <div className={`rounded-2xl border border-black/10 p-4 shadow-sm dark:border-white/15 ${vlak} ${className}`}>
      {children}
    </div>
  );
}

/** Een grijze tekstregel. */
function Regel({ w = "100%", sterk = false }: { w?: string; sterk?: boolean }) {
  return <div className={`h-2 rounded-full ${sterk ? "bg-foreground/35" : "bg-foreground/12"}`} style={{ width: w }} />;
}

function Vraagteken({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex size-6 items-center justify-center rounded-full border-2 border-accent text-xs font-bold text-accent ${className}`}
    >
      ?
    </span>
  );
}

function Plaatje({ beeld }: { beeld: DiaBeeld }) {
  const lijst = "w-full max-w-md";
  switch (beeld) {
    case "reis":
      return (
        <div className={`${lijst} grid grid-cols-2 gap-3`}>
          {[
            ["1", "Test kopen", "op je website"],
            ["2", "Maten invullen", "de test rekent"],
            ["3", "Figuur zien", "bijvoorbeeld de zandloper"],
            ["4", "Advies in de mail", "een mooie PDF"],
          ].map(([n, t, s], i) => (
            <Kaartje key={n} className={i === 3 ? "bg-accent text-background" : ""}>
              <span
                className={`mb-3 inline-flex size-8 items-center justify-center rounded-full font-serif text-lg ${
                  i === 3 ? "bg-background text-accent" : "bg-accent-zacht text-accent"
                }`}
              >
                {n}
              </span>
              <p className="font-medium">{t}</p>
              <p className={`text-sm ${i === 3 ? "opacity-80" : "text-foreground/60"}`}>{s}</p>
            </Kaartje>
          ))}
        </div>
      );
    case "menu":
      return (
        <Kaartje className={`${lijst} flex flex-col gap-1.5`}>
          <p className="px-2 pb-2 font-serif text-xl">Lida Thiry</p>
          {[
            ["Klanten", ["Relaties", "Afspraken", "Verkoop"]],
            ["Kledingadvies", ["Advies", "Beeldbank"]],
            ["Website en nieuwsbrief", ["Website", "Nieuwsbrief"]],
          ].map(([kop, items]) => (
            <div key={kop as string} className="flex flex-col gap-1 pb-2">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground/50">{kop}</p>
              {(items as string[]).map((it) => (
                <p
                  key={it}
                  className={`rounded-xl px-3 py-2 text-sm ${it === "Advies" ? "bg-accent text-background" : "text-foreground/75"}`}
                >
                  {it}
                </p>
              ))}
            </div>
          ))}
        </Kaartje>
      );
    case "uitleg":
      return (
        <div className={`${lijst} relative flex flex-col gap-4`}>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-accent/40 bg-accent-zacht px-4 py-1.5 text-sm font-medium text-accent">
            <Vraagteken className="size-5 border" /> Uitleg bij deze pagina
          </span>
          <Kaartje className="flex flex-col gap-3">
            <p className="flex items-center gap-1 text-sm font-medium">
              Titel <Vraagteken className="ml-1 size-5 border" />
            </p>
            <div className="h-10 rounded-lg border border-black/15 dark:border-white/20" />
          </Kaartje>
          <div className="relative ml-16 -mt-2 w-64 rounded-xl bg-foreground px-4 py-3 text-sm text-background shadow-lg">
            <span className="absolute -top-1.5 left-6 size-3 rotate-45 bg-foreground" />
            De klant ziet dit als grote kop bij haar uitslag.
          </div>
        </div>
      );
    case "figuren":
      return (
        <Kaartje className={lijst}>
          <p className="mb-3 font-serif text-xl">Zandloper</p>
          <div className="grid grid-cols-[auto_repeat(4,minmax(0,1fr))] gap-1.5 text-center text-xs">
            <span />
            {["tenger", "gemiddeld", "vol", "plus"].map((m) => (
              <span key={m} className="pb-1 text-foreground/55">
                {m}
              </span>
            ))}
            {["kort", "gemiddeld", "lang"].map((l, r) => (
              <FiguurRij key={l} lengte={l} rij={r} />
            ))}
          </div>
        </Kaartje>
      );
    case "editor":
      return (
        <div className={`${lijst} grid grid-cols-[1.1fr_1fr] gap-3`}>
          <Kaartje className="flex flex-col gap-2.5">
            <p className="text-sm font-medium">Broeken</p>
            <div className="flex flex-col gap-1.5 rounded-lg border border-black/15 p-2.5 dark:border-white/20">
              <Regel />
              <Regel w="85%" />
              <Regel w="60%" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="aspect-[2/3] rounded-md bg-accent-zacht" />
              ))}
            </div>
            <span className="w-fit rounded-full bg-accent px-3 py-1 text-xs text-background">Opslaan</span>
          </Kaartje>
          <div className="flex flex-col gap-2 rounded-2xl bg-foreground/8 p-3">
            <p className="text-center text-[11px] text-foreground/55">Zo ziet de klant het</p>
            <div className="flex flex-1 flex-col gap-1.5 rounded-md bg-white p-3 shadow-sm">
              <p className="font-serif text-sm text-[#6f2d59]">Broeken</p>
              <div className="h-1.5 w-full rounded-full bg-black/10" />
              <div className="h-1.5 w-4/5 rounded-full bg-black/10" />
              <div className="mt-1 grid grid-cols-3 gap-1">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="aspect-[2/3] rounded-sm bg-[#ffe0da]" />
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    case "onderdelen":
      return (
        <div className={`${lijst} flex flex-col items-center gap-3`}>
          <Kaartje className="w-56 border-accent/50 text-center">
            <p className="text-sm font-medium">Tekst over broeken</p>
            <p className="text-xs text-foreground/55">één keer veranderen</p>
          </Kaartje>
          <div className="text-2xl text-accent">↓ ↓ ↓</div>
          <div className="grid w-full grid-cols-4 gap-2">
            {["1X", "2X", "5X", "9X"].map((s) => (
              <Kaartje key={s} className="p-2.5 text-center">
                <p className="font-serif text-lg text-accent">{s}</p>
                <p className="text-[11px] text-foreground/55">bijgewerkt ✓</p>
              </Kaartje>
            ))}
          </div>
        </div>
      );
    case "beeldbank":
      return (
        <div className={`${lijst} grid grid-cols-3 gap-3`}>
          {[
            ["goedgekeurd", "bg-emerald-100 text-emerald-800"],
            ["vergroot", "bg-amber-100 text-amber-800"],
            ["origineel", "bg-black/5 text-foreground/70"],
            ["goedgekeurd", "bg-emerald-100 text-emerald-800"],
            ["goedgekeurd", "bg-emerald-100 text-emerald-800"],
            ["vervangen", "bg-sky-100 text-sky-800"],
          ].map(([label, kleur], i) => (
            <Kaartje key={i} className="flex flex-col gap-2 p-2.5">
              <div className="flex aspect-[2/3] items-end justify-center rounded-lg bg-accent-zacht/70">
                <div className="mb-3 h-3/5 w-2/5 rounded-t-full bg-accent/30" />
              </div>
              <span className={`w-fit rounded-full px-2 py-0.5 text-[10px] ${kleur}`}>{label}</span>
            </Kaartje>
          ))}
        </div>
      );
    case "test":
      return (
        <Kaartje className={`${lijst} flex flex-col gap-3`}>
          {[
            ["Borst", "96"],
            ["Taille", "74"],
            ["Heup", "100"],
          ].map(([m, w]) => (
            <div key={m} className="flex items-center justify-between gap-3">
              <span className="text-sm">{m}</span>
              <span className="rounded-lg border border-black/15 px-3 py-1 text-sm tabular-nums dark:border-white/20">{w} cm</span>
            </div>
          ))}
          <div className="mt-2 flex items-center gap-3 rounded-xl bg-accent p-3 text-background">
            <span className="font-serif text-3xl">X</span>
            <span>
              <span className="block text-xs opacity-80">Uitkomst</span>
              <span className="font-medium">De zandloper</span>
            </span>
          </div>
        </Kaartje>
      );
    case "klanten":
      return (
        <div className={`${lijst} flex flex-col gap-2.5`}>
          {[
            ["A", "Anna de Vries", "advies verstuurd"],
            ["M", "Marieke Jansen", "afspraak di 10:00"],
            ["S", "Sophie Bakker", "nieuw bericht"],
          ].map(([l, n, s]) => (
            <Kaartje key={n} className="flex items-center gap-3 p-3">
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-accent-zacht font-medium text-accent">
                {l}
              </span>
              <span className="flex-1">
                <span className="block text-sm font-medium">{n}</span>
                <span className="block text-xs text-foreground/55">{s}</span>
              </span>
              <span className="text-foreground/40">→</span>
            </Kaartje>
          ))}
          <p className="text-center text-xs text-foreground/50">Voorbeeldnamen</p>
        </div>
      );
    case "website":
      return (
        <Kaartje className={`${lijst} flex flex-col gap-3 p-0`}>
          <div className="flex items-center gap-1.5 border-b border-black/10 px-4 py-2.5 dark:border-white/15">
            <span className="size-2.5 rounded-full bg-[#ff8877]" />
            <span className="size-2.5 rounded-full bg-[#f6d879]" />
            <span className="size-2.5 rounded-full bg-[#b8d3ae]" />
          </div>
          <div className="flex flex-col gap-2.5 px-5 pb-5">
            <p className="font-serif text-2xl">Over mij</p>
            <Regel />
            <Regel w="90%" />
            <Regel w="70%" />
            <div className="mt-1 flex gap-2">
              <span className="rounded-full border border-black/15 px-3 py-1 text-xs dark:border-white/20">Voorbeeld</span>
              <span className="rounded-full bg-accent px-3 py-1 text-xs text-background">Online zetten</span>
            </div>
          </div>
        </Kaartje>
      );
    case "veilig":
      return (
        <div className={`${lijst} grid grid-cols-3 gap-3 text-center`}>
          {[
            ["↺", "Vorige versie"],
            ["🗑", "Prullenbak"],
            ["✉", "Verstuurd blijft"],
          ].map(([i, t]) => (
            <Kaartje key={t} className="flex flex-col items-center gap-2 py-6">
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-accent-zacht text-2xl text-accent">
                {i}
              </span>
              <span className="text-sm font-medium">{t}</span>
            </Kaartje>
          ))}
        </div>
      );
    case "klaar":
      return (
        <div className="flex size-56 items-center justify-center rounded-full bg-accent-zacht">
          <span className="flex size-36 items-center justify-center rounded-full bg-accent font-serif text-6xl text-background">
            ✓
          </span>
        </div>
      );
  }
}

function FiguurRij({ lengte, rij }: { lengte: string; rij: number }) {
  return (
    <>
      <span className="pr-2 text-left text-foreground/55">{lengte}</span>
      {[1, 2, 3, 4].map((k) => {
        const code = rij * 4 + k;
        const klaar = (code * 7) % 5 !== 0;
        return (
          <span
            key={k}
            className={`rounded-lg py-2.5 font-serif text-base ${klaar ? "bg-accent text-background" : "bg-accent-zacht text-accent"}`}
          >
            {code}X
          </span>
        );
      })}
    </>
  );
}
