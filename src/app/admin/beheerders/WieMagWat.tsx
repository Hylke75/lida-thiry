import { Fragment } from "react";
import { heeftRecht, RECHT_GROEPEN, RECHTEN, ROL_LABEL, ROL_UITLEG, ROLLEN } from "@/lib/rollen";
import { tekstSucces, tekstZacht } from "@/components/admin/stijl";

/**
 * Tabel "Wie mag wat?": per onderdeel van het beheer (rijen) welke rol het mag (kolommen). Alles komt uit
 * src/lib/rollen.ts, dus de tabel klopt altijd met wat het beheer echt toestaat. Op een telefoon scrolt de tabel
 * opzij.
 */
export function WieMagWat() {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
      <table className="w-full min-w-[34rem] border-collapse text-sm">
        <caption className="sr-only">Wie mag wat: per onderdeel welke rol het mag</caption>
        <thead>
          <tr className="border-b border-black/10 dark:border-white/15">
            <th scope="col" className="py-2 pr-3 text-left font-medium">
              Onderdeel
            </th>
            {ROLLEN.map((r) => (
              <th
                key={r}
                scope="col"
                className="w-24 cursor-help px-2 py-2 text-center font-medium"
                data-uitleg={ROL_UITLEG[r]}
              >
                {ROL_LABEL[r]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {RECHT_GROEPEN.map((g) => (
            <Fragment key={g.label}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={ROLLEN.length + 1}
                  className="pb-1 pt-4 text-left text-xs font-semibold uppercase tracking-[0.12em] text-foreground/60"
                >
                  {g.label}
                </th>
              </tr>
              {g.rechten.map((recht) => (
                <tr key={recht} className="border-t border-black/5 dark:border-white/10">
                  <th scope="row" className={`py-1.5 pr-3 text-left font-normal ${tekstZacht}`}>
                    {RECHTEN[recht].label}
                  </th>
                  {ROLLEN.map((r) =>
                    heeftRecht(r, recht) ? (
                      <td key={r} className={`px-2 py-1.5 text-center font-semibold ${tekstSucces}`}>
                        <span aria-hidden="true">✓</span>
                        <span className="sr-only">mag</span>
                      </td>
                    ) : (
                      <td key={r} className="px-2 py-1.5 text-center text-foreground/40">
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">mag niet</span>
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
