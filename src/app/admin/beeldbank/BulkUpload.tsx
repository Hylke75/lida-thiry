"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TOEGESTANE_TYPES } from "@/lib/beeldbank-regels";
import { kaart, knop, knopSecundair, tekstSucces, tekstZacht, toon } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { snelleControle, uploadBeeld, type UploadStap } from "./upload";

/** Zoveel bestanden tegelijk; de verwerking op de server gaat toch één voor één (serveracties wachten op elkaar). */
const TEGELIJK = 3;

type Status = "wachten" | "bezig" | "klaar" | "mislukt" | "geannuleerd";

interface Item {
  sleutel: string;
  naam: string;
  status: Status;
  stap?: UploadStap;
  fout?: string;
  id?: string;
}

const STATUS_TEKST: Record<Status, string> = {
  wachten: "wacht",
  bezig: "bezig",
  klaar: "klaar",
  mislukt: "mislukt",
  geannuleerd: "niet gedaan",
};

const STATUS_KLASSE: Record<Status, string> = {
  wachten: toon.grijs,
  bezig: toon.blauw,
  klaar: toon.groen,
  mislukt: toon.rood,
  geannuleerd: toon.grijs,
};

const STAP_TEKST: Record<UploadStap, string> = {
  controleren: "controleren…",
  uploaden: "uploaden…",
  verwerken: "verwerken…",
};

/**
 * Veel beelden tegelijk toevoegen: slepen of kiezen, daarna gaan ze er een voor een (drie tegelijk) in via
 * dezelfde route als de gewone uploadknop. Per bestand is te zien hoe het gaat; de rest kan worden gestopt.
 */
export function BulkUpload() {
  const router = useRouter();
  const invoer = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [sleepOver, setSleepOver] = useState(false);
  const wachtrij = useRef<{ sleutel: string; bestand: File }[]>([]);
  const actief = useRef(0);
  const teller = useRef(0);

  const bezig = items.some((i) => i.status === "wachten" || i.status === "bezig");

  // Niet per ongeluk wegklikken terwijl er nog wordt geüpload.
  useEffect(() => {
    if (!bezig) return;
    const waarschuw = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", waarschuw);
    return () => window.removeEventListener("beforeunload", waarschuw);
  }, [bezig]);

  function wijzig(sleutel: string, wijziging: Partial<Item>) {
    setItems((oud) => oud.map((i) => (i.sleutel === sleutel ? { ...i, ...wijziging } : i)));
  }

  /** Start nieuwe uploads zolang er plek is; ververst de pagina als alles klaar is. */
  function pomp() {
    while (actief.current < TEGELIJK && wachtrij.current.length > 0) {
      const volgende = wachtrij.current.shift()!;
      actief.current++;
      void verwerk(volgende.sleutel, volgende.bestand).finally(() => {
        actief.current--;
        if (actief.current === 0 && wachtrij.current.length === 0) router.refresh();
        else pomp();
      });
    }
  }

  async function verwerk(sleutel: string, bestand: File) {
    wijzig(sleutel, { status: "bezig", stap: "controleren" });
    const uitkomst = await uploadBeeld(bestand, null, { stil: true, stap: (stap) => wijzig(sleutel, { stap }) });
    if (uitkomst.ok) wijzig(sleutel, { status: "klaar", id: uitkomst.id, stap: undefined });
    else wijzig(sleutel, { status: "mislukt", fout: uitkomst.fouten.join(" "), stap: undefined });
  }

  function voegToe(bestanden: FileList | File[]) {
    const nieuw: Item[] = [];
    for (const bestand of Array.from(bestanden)) {
      const sleutel = `b${++teller.current}`;
      // Verkeerd type of te groot: meteen melden, niet eerst in de rij zetten.
      const fout = snelleControle(bestand);
      nieuw.push({ sleutel, naam: bestand.name, status: fout ? "mislukt" : "wachten", fout: fout ?? undefined });
      if (!fout) wachtrij.current.push({ sleutel, bestand });
    }
    if (!nieuw.length) return;
    setItems((oud) => [...oud, ...nieuw]);
    pomp();
  }

  function stop() {
    const gestopt = new Set(wachtrij.current.map((w) => w.sleutel));
    wachtrij.current = [];
    setItems((oud) => oud.map((i) => (gestopt.has(i.sleutel) ? { ...i, status: "geannuleerd" } : i)));
    if (actief.current === 0) router.refresh();
  }

  function opVallen(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setSleepOver(false);
    if (e.dataTransfer.files?.length) voegToe(e.dataTransfer.files);
  }

  const totaal = items.length;
  const tel = (s: Status) => items.filter((i) => i.status === s).length;
  const klaar = tel("klaar");
  const mislukt = tel("mislukt");
  const geannuleerd = tel("geannuleerd");
  const afgerond = klaar + mislukt + geannuleerd;
  const procent = totaal ? Math.round((afgerond / totaal) * 100) : 0;

  return (
    <section className={kaart}>
      <h2 className="text-lg font-semibold">
        Veel beelden tegelijk toevoegen
        <UitlegIcoon tekst="Sleep een hele stapel foto's hierheen. Ze gaan er een voor een in. Elke foto wordt een nieuw beeld in de beeldbank." />
      </h2>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setSleepOver(true);
        }}
        onDragLeave={() => setSleepOver(false)}
        onDrop={opVallen}
        className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center text-sm ${
          sleepOver ? "border-accent bg-accent-zacht" : "border-black/15 dark:border-white/20"
        }`}
        data-uitleg="Sleep foto's van je computer naar dit vak en laat ze los. Of klik op de knop om ze te kiezen."
      >
        <p>Sleep hier je foto&apos;s naartoe (JPG, PNG of WebP, elk hooguit 15 MB).</p>
        <input
          ref={invoer}
          type="file"
          multiple
          accept={TOEGESTANE_TYPES.join(",")}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) voegToe(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => invoer.current?.click()}
          className={knopSecundair}
          data-uitleg="Kies een of meer foto's op je computer. Houd Ctrl (of Cmd op een Mac) ingedrukt om er meer te kiezen."
        >
          Foto&apos;s kiezen
        </button>
      </div>

      {totaal > 0 && (
        <>
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-sm">
              <span>
                {afgerond} van {totaal} gedaan
              </span>
              {bezig && (
                <button
                  type="button"
                  onClick={stop}
                  className={knopSecundair}
                  data-uitleg="De foto's die nog wachten, worden niet meer toegevoegd. Wat al bezig is, maakt de computer nog af."
                >
                  Stoppen
                </button>
              )}
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/15"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={procent}
              aria-label="Voortgang van het uploaden"
            >
              <div className="h-full bg-accent transition-all" style={{ width: `${procent}%` }} />
            </div>
          </div>

          <ul className="flex max-h-80 flex-col divide-y divide-black/5 overflow-y-auto text-sm dark:divide-white/10">
            {items.map((i) => (
              <li key={i.sleutel} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
                <span
                  className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_KLASSE[i.status]}`}
                >
                  {i.status === "bezig" && i.stap ? STAP_TEKST[i.stap] : STATUS_TEKST[i.status]}
                </span>
                <span className="min-w-0 flex-1 break-all">{i.naam}</span>
                {i.status === "klaar" && i.id && (
                  <Link
                    href={`/admin/beeldbank/${i.id}`}
                    className="text-xs underline underline-offset-4"
                    data-uitleg="Open dit beeld om het een naam en onderdeel te geven."
                  >
                    bekijken
                  </Link>
                )}
                {i.fout && <span className="basis-full text-xs text-red-700 dark:text-red-300">{i.fout}</span>}
              </li>
            ))}
          </ul>

          {!bezig && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm" role="status">
              <p>
                <span className={klaar ? tekstSucces : ""}>
                  {klaar} {klaar === 1 ? "beeld is" : "beelden zijn"} toegevoegd.
                </span>
                {mislukt > 0 && ` ${mislukt} niet gelukt (zie de reden hierboven).`}
                {geannuleerd > 0 && ` ${geannuleerd} niet gedaan omdat je op Stoppen klikte.`}
                {klaar > 0 && (
                  <span className={`block ${tekstZacht}`}>
                    Geef de nieuwe beelden nog een naam en onderdeel: klik op ‘bekijken’.
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => setItems([])}
                className={knop}
                data-uitleg="Maakt dit lijstje leeg. De toegevoegde foto's blijven gewoon in de beeldbank."
              >
                Lijst leegmaken
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
