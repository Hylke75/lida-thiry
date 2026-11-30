import { plekVan, type PdfPagina } from "@/lib/pdf/plekken";

/** Een A4-pagina in het klein, met de vakken van de paginaproef; het vak van `veld` is gemarkeerd. */
export function MiniPagina({ pagina, veld, breedte = 64 }: { pagina: PdfPagina; veld?: string; breedte?: number }) {
  const B = 100;
  const H = 141;
  return (
    <svg
      viewBox={`0 0 ${B} ${H}`}
      width={breedte}
      height={(breedte * H) / B}
      role="img"
      aria-label={`Pagina ${pagina.nummer}: ${pagina.titel}`}
      className="shrink-0 rounded-sm border border-black/15 bg-white shadow-sm dark:border-white/25"
    >
      {pagina.vakken.map((v, i) => {
        const actief = Boolean(veld && v.veld === veld);
        const x = v.x * B;
        const y = v.y * H;
        const b = v.b * B;
        const h = v.h * H;
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={b}
              height={h}
              rx={0.8}
              fill={actief ? "#CE026E" : v.veld ? "#EDEDED" : "#D8EA8C"}
              fillOpacity={actief ? 0.85 : 1}
              stroke={actief ? "#CE026E" : "#BDBDBD"}
              strokeWidth={0.5}
            />
            {v.foto && (
              <path
                d={`M${x} ${y}L${x + b} ${y + h}M${x + b} ${y}L${x} ${y + h}`}
                stroke={actief ? "#fff" : "#BDBDBD"}
                strokeWidth={0.5}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** "Waar staat dit in de PDF?": de pagina in het klein met het vak gemarkeerd, en een omschrijving. */
export function PdfPlek({ veld }: { veld: string | null }) {
  const plek = plekVan(veld);
  if (!plek) {
    return (
      <p className="text-xs text-foreground/70">
        In de PDF: op een extra pagina na de jurken (eigen onderdeel, hoort bij geen vast vak).
      </p>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <MiniPagina pagina={plek.pagina} veld={veld ?? undefined} />
      <p className="text-xs leading-relaxed text-foreground/80">
        <span className="font-medium text-foreground">In de PDF:</span> pagina {plek.pagina.nummer} &lsquo;{plek.pagina.titel}
        &rsquo;
        {plek.omschrijving ? <>, {plek.omschrijving}</> : null}.
      </p>
    </div>
  );
}
