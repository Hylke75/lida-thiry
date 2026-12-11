import type { Metadata } from "next";
import { Opmaak } from "@/components/Opmaak";
import { knopKlassen } from "@/components/site/Basis";
import { KLEINE_LETTERS, MELDING_FOUT } from "@/components/site/InhoudFormulier";
import { leesSectie } from "@/lib/inhoud/lees";
import { NIEUWSBRIEF_AFMELDEN } from "@/lib/inhoud/groepen/nieuwsbrief";
import { contactViaToken } from "@/lib/nieuwsbrief/beheer";
import { TOKEN_PATROON, UUID_PATROON } from "@/lib/nieuwsbrief/links";
import { Kader } from "../../Kader";
import { afmelden, bewaarVoorkeuren, opnieuwAanmelden } from "./acties";
import { leesInstellingen } from "@/lib/instellingen";
import { ontleedInteresses } from "@/lib/nieuwsbrief/contactregels";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Afmelden voor de nieuwsbrief",
  robots: { index: false, follow: false },
};

const hoofdknop = `${knopKlassen()} cursor-pointer`;
const tweedeKnop = `${knopKlassen({ variant: "outline", klein: true })} cursor-pointer`;

// Afmelden gebeurt pas na een klik op de knop (POST): virusscanners en
// linkvoorbeelden openen links in mails automatisch, en mogen niemand afmelden.
// Voor mailprogramma's met een afmeldknop is er /api/nb/afmelden (RFC 8058).
export default async function AfmeldPagina({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ v?: string; stap?: string }>;
}) {
  const [{ token }, { v, stap }, t, instellingen] = await Promise.all([
    params,
    searchParams,
    leesSectie(NIEUWSBRIEF_AFMELDEN),
    leesInstellingen().catch(() => ({}) as Record<string, string | null>),
  ]);
  const interesses = ontleedInteresses(instellingen.nb_interesses);
  const contact = TOKEN_PATROON.test(token) ? await contactViaToken(token).catch(() => null) : null;
  if (!contact) return <Kader titel={t.ongeldig_titel} tekst={t.ongeldig_tekst} />;

  const fout = stap === "fout" && (
    <p role="alert" className={MELDING_FOUT}>
      Er ging iets mis. Probeer het nog eens.
    </p>
  );

  if (contact.status === "aangemeld" && stap === "aangemeld") {
    return <Kader titel={t.welkom_terug_titel} tekst={t.welkom_terug_tekst} />;
  }

  if (contact.status === "aangemeld" || contact.status === "onbevestigd") {
    return (
      <Kader titel={t.vraag_titel} tekst={t.vraag_tekst}>
        {fout}
        {stap === "voorkeuren" && (
          <p role="status" className="m-0 text-[15px] text-ink-soft">
            Je voorkeuren zijn opgeslagen.
          </p>
        )}
        {contact.status === "aangemeld" && interesses.length > 0 && (
          <form action={bewaarVoorkeuren} className="mb-4 flex w-full flex-col items-center gap-4 border-b border-line pb-7">
            <input type="hidden" name="token" value={token} />
            <p className="m-0 text-[15px] text-ink-soft">Liever alleen mails over wat jou interesseert? Kies je onderwerpen:</p>
            <fieldset className="m-0 flex flex-col items-start gap-2 border-0 p-0">
              <legend className="sr-only">Onderwerpen</legend>
              {interesses.map((i) => (
                <label key={i.tag} className="flex items-center gap-2 text-[15px]">
                  <input type="checkbox" name="interesse" value={i.tag} defaultChecked={contact.tags.includes(i.tag)} className="accent-[var(--accent)]" />
                  {i.label}
                </label>
              ))}
            </fieldset>
            <button className={tweedeKnop}>Voorkeuren opslaan</button>
          </form>
        )}
        <form action={afmelden}>
          <input type="hidden" name="token" value={token} />
          {v && UUID_PATROON.test(v) && <input type="hidden" name="v" value={v} />}
          <button className={hoofdknop}>{t.knop}</button>
        </form>
      </Kader>
    );
  }

  // Afgemeld (of het adres is onbestelbaar of als spam gemeld): niets meer te doen.
  return (
    <Kader titel={t.afgemeld_titel} tekst={t.afgemeld_tekst}>
      {fout}
      {contact.status === "afgemeld" && (
        <form action={opnieuwAanmelden} className="mt-4 flex w-full flex-col items-center gap-4 border-t border-line pt-7">
          <input type="hidden" name="token" value={token} />
          <p className="m-0 text-[15px] text-ink-soft">{t.opnieuw_tekst}</p>
          <button className={tweedeKnop}>{t.opnieuw_knop}</button>
          <div className={KLEINE_LETTERS}>
            <Opmaak tekst={t.opnieuw_toestemming} />
          </div>
        </form>
      )}
    </Kader>
  );
}
