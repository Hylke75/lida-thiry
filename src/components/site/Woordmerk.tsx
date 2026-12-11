import { Afbeelding } from "@/components/Afbeelding";

export interface LogoGegevens {
  url: string;
  alt: string;
  breedte: number | null;
  hoogte: number | null;
}

/**
 * Het typografische woordmerk (ontwerp december 2026, .brand): de naam in
 * Georgia, strak gespatieerd, met daaronder een kleine regel in de systeemletter. Staat er een logo in
 * Beheer → Website → Instellingen, dan staat dat logo er in plaats van.
 */
export function Woordmerk({
  naam,
  subregel,
  logo,
}: {
  naam: string;
  subregel: string;
  logo?: LogoGegevens | null;
}) {
  if (logo) {
    return (
      <Afbeelding
        src={logo.url}
        alt={logo.alt}
        breedte={logo.breedte}
        hoogte={logo.hoogte}
        sizes="224px"
        prioriteit
        className="h-10 w-auto max-w-[14rem] object-contain"
      />
    );
  }
  return (
    <span className="inline-flex flex-col leading-none text-ink">
      <span className="font-serif text-[clamp(1.6rem,2.4vw,2.4rem)] leading-[1.04] font-normal tracking-[-0.055em]">{naam}</span>
      {subregel && <span className="mt-[0.3rem] font-sans text-[0.72rem] leading-[1.35] font-semibold tracking-[0.04em]">{subregel}</span>}
    </span>
  );
}
