import Link from "next/link";
import { huidigeBeheerder } from "@/lib/admin-auth";
import { leesInstellingen } from "@/lib/instellingen";
import { magPad } from "@/lib/rollen";
import { adminClient } from "@/lib/supabase/admin";
import { kaartVlak, knopKlein, tekstSucces, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import {
  bedrijfsgegevensIngevuld,
  handoutBewerkt,
  heeftEigenWachtwoord,
  LOG_WACHTWOORD,
  META_RONDLEIDING,
  META_VERBORGEN,
  metaVlag,
  zoBeginStappen,
  type ZoBeginStap,
} from "./zo-begin-regels";
import { markeerRondleidingGezien, openRondleiding, verbergZoBegin } from "./zoBegin.actie";

/** Voert een opvraging uit; bij een fout null (dan laten we die stap weg). */
async function veilig<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error("Zo begin je: opvragen mislukt.", e);
    return null;
  }
}

/** Of deze (uitgenodigde) beheerder ooit zelf een wachtwoord koos; dat staat in het logboek. */
async function wachtwoordGelogd(id: string): Promise<boolean> {
  const { count, error } = await adminClient()
    .from("beheer_log")
    .select("id", { count: "exact", head: true })
    .eq("gebruiker_id", id)
    .eq("actie", LOG_WACHTWOORD);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

async function handoutsBewerkt(): Promise<boolean> {
  // Een paar tientallen rijen; alleen de twee tijden.
  const { data, error } = await adminClient().from("adviestypes").select("aangemaakt_op, bijgewerkt_op");
  if (error) throw new Error(error.message);
  return handoutBewerkt((data ?? []) as { aangemaakt_op: string | null; bijgewerkt_op: string | null }[]);
}

const knopKleinAccent =
  "inline-flex min-h-9 items-center rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-background hover:opacity-90";

function Vinkje({ ok }: { ok: boolean }) {
  return ok ? (
    <span
      aria-label="gedaan"
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white dark:bg-emerald-500"
    >
      ✓
    </span>
  ) : (
    <span aria-label="nog te doen" className="size-6 shrink-0 rounded-full border-2 border-black/20 dark:border-white/25" />
  );
}

function Actie({ stap }: { stap: ZoBeginStap }) {
  if (stap.ok) return null;
  if (stap.id === "rondleiding") {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <form action={openRondleiding}>
          <button type="submit" className={knopKleinAccent}>
            {stap.knop} →
          </button>
        </form>
        <form action={markeerRondleidingGezien}>
          <button
            type="submit"
            className={knopKlein}
            data-uitleg="Al eerder bekeken? Klik hier, dan zetten we er een vinkje bij."
          >
            Ik heb hem bekeken
          </button>
        </form>
      </span>
    );
  }
  return (
    <Link href={stap.href} className={knopKleinAccent}>
      {stap.knop} →
    </Link>
  );
}

/**
 * Blok "Zo begin je" op het overzicht: een paar persoonlijke eerste stappen voor de ingelogde beheerder. Elke stap
 * krijgt vanzelf een vinkje als hij gedaan is. Met "Verbergen" verdwijnt het blok voorgoed (voor deze beheerder).
 * Wat de website nog nodig heeft om live te gaan, staat apart in "Klaar voor livegang".
 */
export async function ZoBegin() {
  const ik = await huidigeBeheerder();
  if (!ik || metaVlag(ik.user.user_metadata, META_VERBORGEN)) return null;
  const mag = (href: string) => magPad(ik.rol, href);

  const [gelogd, instellingen, handout] = await Promise.all([
    ik.user.invited_at ? veilig(() => wachtwoordGelogd(ik.user.id)) : Promise.resolve(false),
    mag("/admin/instellingen") ? veilig(leesInstellingen) : Promise.resolve(null),
    mag("/admin/types") ? veilig(handoutsBewerkt) : Promise.resolve(null),
  ]);

  const stappen = zoBeginStappen(
    {
      wachtwoord:
        gelogd === null ? null : heeftEigenWachtwoord({ uitgenodigdOp: ik.user.invited_at, wachtwoordGelogd: gelogd }),
      tweestap: ik.heeftFactor,
      rondleiding: metaVlag(ik.user.user_metadata, META_RONDLEIDING),
      bedrijfsgegevens: instellingen ? bedrijfsgegevensIngevuld(instellingen) : null,
      handout,
    },
    mag,
  );
  if (stappen.length === 0) return null;
  const klaar = stappen.filter((s) => s.ok).length;
  const alles = klaar === stappen.length;

  return (
    <section aria-labelledby="zo-begin-kop" className={`${kaartVlak} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="zo-begin-kop" className="text-lg">
          Zo begin je{" "}
          <UitlegIcoon tekst="Een paar eerste stappen voor jou. Als je een stap gedaan hebt, komt er vanzelf een vinkje bij." />
        </h2>
        <div className="flex items-center gap-3">
          <span className={`text-sm font-medium ${alles ? tekstSucces : tekstZacht}`}>
            {klaar} van {stappen.length} gedaan
          </span>
          <form action={verbergZoBegin}>
            <button
              type="submit"
              className={knopKlein}
              data-uitleg="Haal dit blok weg van het overzicht. Het komt niet meer terug."
            >
              Verbergen
            </button>
          </form>
        </div>
      </div>

      {alles && <p className={`text-sm ${tekstZacht}`}>Alles gedaan, goed bezig! Je kunt dit blok nu verbergen.</p>}

      <ul className="flex flex-col divide-y divide-black/5 dark:divide-white/10">
        {stappen.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
            <span className="flex min-w-0 items-center gap-3 text-sm">
              <Vinkje ok={s.ok} />
              <span className={s.ok ? "text-foreground/60 line-through decoration-foreground/30" : "font-medium"}>
                {s.label}
              </span>
              <UitlegIcoon tekst={s.uitleg} />
            </span>
            <Actie stap={s} />
          </li>
        ))}
      </ul>
    </section>
  );
}
