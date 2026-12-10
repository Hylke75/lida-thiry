// Eenvoudige, veilige opmaak voor beheerbare teksten. Geen HTML: alleen
//   ## Kop / ### Subkop
//   - opsommingsteken
//   1. genummerde lijst (regels die met een getal en een punt beginnen)
//   > tip of kader (opeenvolgende regels die met "> " beginnen; ">" alleen = nieuwe alinea in het kader)
//   **vet**
//   [linktekst](https://…, mailto:… of /pad)
//   {variabele}              (ingevuld door de pagina of e-mail)
//   {blok} op een eigen regel (vervangen door een blok van de pagina, bijv. {bedrijfsgegevens})
//   ![omschrijving](https://…) op een eigen regel = afbeelding (alleen https)
// Lege regel = nieuwe alinea; een enkele regelovergang blijft een regelovergang.

import { slugify } from "../slug";

export type Inline =
  | { soort: "tekst"; tekst: string }
  | { soort: "vet"; kinderen: Inline[] }
  | { soort: "link"; url: string; kinderen: Inline[] }
  | { soort: "variabele"; naam: string }
  | { soort: "regel" };

export type Blok =
  | { soort: "kop"; niveau: 2 | 3; inhoud: Inline[] }
  | { soort: "alinea"; inhoud: Inline[] }
  | { soort: "lijst"; items: Inline[][] }
  | { soort: "genummerd"; start: number; items: Inline[][] }
  | { soort: "tip"; alineas: Inline[][] }
  | { soort: "blok"; naam: string }
  | { soort: "afbeelding"; url: string; alt: string };

/**
 * Een blokregel: {naam} alleen op een regel. Bloknamen zijn kleine letters,
 * cijfers en underscores (bijv. {nieuwsbrief_zomer_2026}); alleen het blok
 * {blog_categorie_<slug>} mag streepjes bevatten (de slug van een
 * categorienaam, bijv. {blog_categorie_kleuren-dragen} of {blog_categorie_kleuren-dragen_3}).
 */
export const BLOK_REGEL = /^\{([a-z][a-z0-9_]*|blog_categorie_[a-z0-9]+(?:-[a-z0-9]+)+(?:_\d{1,2})?)\}$/;

const VEILIGE_URL = /^(https?:\/\/|mailto:|\/(?!\/))/i;

/**
 * Of een link veilig is: http(s), mailto of een intern pad (één /). Backslashes,
 * tabs en regeleinden zijn nooit toegestaan: browsers lezen "/\evil.com" (en
 * "/<tab>/evil.com") als "//evil.com", een ander domein.
 */
export function veiligeUrl(url: string): boolean {
  const u = url.trim();
  return VEILIGE_URL.test(u) && !/[\\\t\n\r]/.test(u);
}

/** Zet een regel tekst om in inline-onderdelen. */
function parseerInline(tekst: string): Inline[] {
  const uit: Inline[] = [];
  let buffer = "";
  const spoel = () => {
    if (buffer) uit.push({ soort: "tekst", tekst: buffer });
    buffer = "";
  };
  let i = 0;
  while (i < tekst.length) {
    const rest = tekst.slice(i);
    if (rest[0] === "\n") {
      spoel();
      uit.push({ soort: "regel" });
      i += 1;
      continue;
    }
    if (rest.startsWith("**")) {
      const eind = rest.indexOf("**", 2);
      if (eind > 2) {
        spoel();
        uit.push({ soort: "vet", kinderen: parseerInline(rest.slice(2, eind)) });
        i += eind + 2;
        continue;
      }
    }
    if (rest[0] === "[") {
      const m = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(rest);
      if (m && veiligeUrl(m[2])) {
        spoel();
        uit.push({ soort: "link", url: m[2].trim(), kinderen: parseerInline(m[1]) });
        i += m[0].length;
        continue;
      }
    }
    if (rest[0] === "{") {
      const m = /^\{([a-z_]+)\}/.exec(rest);
      if (m) {
        spoel();
        uit.push({ soort: "variabele", naam: m[1] });
        i += m[0].length;
        continue;
      }
    }
    buffer += rest[0];
    i += 1;
  }
  spoel();
  return uit;
}

/** Zet een opgemaakte tekst om in blokken. */
export function parseerOpmaak(tekst: string): Blok[] {
  const blokken: Blok[] = [];
  const regels = tekst.replace(/\r\n?/g, "\n").split("\n");
  let alinea: string[] = [];
  let lijst: string[] = [];
  let genummerd: { start: number; items: string[] } | null = null;
  // Het kader (tip): alinea's van regels; een regel ">" zonder tekst begint een nieuwe alinea.
  let tip: string[][] | null = null;

  const sluitAlinea = () => {
    if (alinea.length) blokken.push({ soort: "alinea", inhoud: parseerInline(alinea.join("\n")) });
    alinea = [];
  };
  const sluitLijst = () => {
    if (lijst.length) blokken.push({ soort: "lijst", items: lijst.map(parseerInline) });
    lijst = [];
  };
  const sluitGenummerd = () => {
    if (genummerd?.items.length) blokken.push({ soort: "genummerd", start: genummerd.start, items: genummerd.items.map(parseerInline) });
    genummerd = null;
  };
  const sluitTip = () => {
    const alineas = (tip ?? []).filter((a) => a.length).map((a) => parseerInline(a.join("\n")));
    if (alineas.length) blokken.push({ soort: "tip", alineas });
    tip = null;
  };
  /** Sluit alles wat open staat, behalve `behalve` (dat loopt door). */
  const sluit = (behalve?: "lijst" | "genummerd" | "tip") => {
    sluitAlinea();
    if (behalve !== "lijst") sluitLijst();
    if (behalve !== "genummerd") sluitGenummerd();
    if (behalve !== "tip") sluitTip();
  };

  for (const ruweRegel of regels) {
    const regel = ruweRegel.trimEnd();
    const kop = /^(#{2,3})\s+(.+)$/.exec(regel.trim());
    const item = /^\s*[-*]\s+(.+)$/.exec(regel);
    // Genummerd: "1. tekst" (hooguit drie cijfers, zodat "2026. Een jaar…" gewone tekst blijft).
    const nummer = /^\s*(\d{1,3})\.\s+(.+)$/.exec(regel);
    // Kader: "> tekst", of ">" alleen (nieuwe alinea binnen het kader).
    const kader = /^\s*>(?:\s+(.*))?$/.exec(regel);
    // Bloknamen (zie BLOK_REGEL), net als in paginas/regels.ts.
    const blok = BLOK_REGEL.exec(regel.trim());
    const beeld = /^!\[([^\]\n]*)\]\((https:\/\/[^)\s]+)\)$/.exec(regel.trim());
    if (!regel.trim()) {
      sluit();
    } else if (kop) {
      sluit();
      blokken.push({ soort: "kop", niveau: kop[1].length === 2 ? 2 : 3, inhoud: parseerInline(kop[2]) });
    } else if (item) {
      sluit("lijst");
      lijst.push(item[1]);
    } else if (nummer) {
      sluit("genummerd");
      genummerd ??= { start: Number(nummer[1]), items: [] };
      genummerd.items.push(nummer[2]);
    } else if (kader) {
      sluit("tip");
      tip ??= [[]];
      const inhoud = (kader[1] ?? "").trim();
      if (inhoud) tip[tip.length - 1].push(inhoud);
      else if (tip[tip.length - 1].length) tip.push([]);
    } else if (beeld) {
      sluit();
      blokken.push({ soort: "afbeelding", url: beeld[2], alt: beeld[1].trim() });
    } else if (blok) {
      sluit();
      blokken.push({ soort: "blok", naam: blok[1] });
    } else {
      sluitLijst();
      sluitGenummerd();
      sluitTip();
      alinea.push(regel.trim());
    }
  }
  sluit();
  return blokken;
}

/** Platte tekst van inline-onderdelen (regelovergang = spatie). */
export function inlineTekst(delen: readonly Inline[], variabelen: Readonly<Record<string, string | number>> = {}): string {
  return delen
    .map((d) =>
      d.soort === "tekst"
        ? d.tekst
        : d.soort === "regel"
          ? " "
          : d.soort === "variabele"
            ? String(variabelen[d.naam] ?? `{${d.naam}}`)
            : inlineTekst(d.kinderen, variabelen),
    )
    .join("");
}

/**
 * Stabiele ankers (id's) voor de koppen in een tekst, in volgorde: een slug van
 * de koptekst ("Wat is een A-figuur?" → "wat-is-een-a-figuur"), uniek gemaakt
 * met -2, -3, … Een kop zonder bruikbare tekst wordt "kop". Index = positie in
 * de blokkenlijst; alleen koppen staan erin.
 */
export function kopAnkers(blokken: readonly Blok[]): Map<number, string> {
  const uit = new Map<number, string>();
  const gebruikt = new Set<string>();
  blokken.forEach((b, i) => {
    if (b.soort !== "kop") return;
    const basis = slugify(inlineTekst(b.inhoud), 60) || "kop";
    let id = basis;
    for (let n = 2; gebruikt.has(id); n++) id = `${basis}-${n}`;
    gebruikt.add(id);
    uit.set(i, id);
  });
  return uit;
}

/** De ##-koppen van een tekst met hun anker, voor het blok {inhoudsopgave}. */
export function inhoudsopgave(tekst: string): { id: string; tekst: string }[] {
  const blokken = parseerOpmaak(tekst);
  const ankers = kopAnkers(blokken);
  return blokken.flatMap((b, i) => (b.soort === "kop" && b.niveau === 2 ? [{ id: ankers.get(i) ?? "kop", tekst: inlineTekst(b.inhoud).trim() }] : []));
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface HtmlOpties {
  /** Waarden voor {variabele}; worden ge-escaped. */
  variabelen?: Readonly<Record<string, string | number>>;
  /** Kant-en-klare HTML voor {blok}-regels (niet ge-escaped). */
  blokken?: Readonly<Record<string, string>>;
  /** Inline-stijlen per element (voor e-mail). */
  /** Zonder "ol" krijgt een genummerde lijst de stijl van "ul"; zonder "tip" krijgt een kader die van "p". */
  stijl?: Partial<Record<"h2" | "h3" | "p" | "ul" | "ol" | "li" | "a" | "img" | "tip", string>>;
}

function inlineHtml(delen: Inline[], o: HtmlOpties): string {
  const st = (el: "a") => (o.stijl?.[el] ? ` style="${o.stijl[el]}"` : "");
  return delen
    .map((d) => {
      switch (d.soort) {
        case "tekst":
          return escapeHtml(d.tekst);
        case "regel":
          return "<br>";
        case "vet":
          return `<strong>${inlineHtml(d.kinderen, o)}</strong>`;
        case "link":
          return `<a href="${escapeHtml(d.url)}"${st("a")}>${inlineHtml(d.kinderen, o)}</a>`;
        case "variabele":
          return o.variabelen && d.naam in o.variabelen
            ? escapeHtml(String(o.variabelen[d.naam]))
            : escapeHtml(`{${d.naam}}`);
      }
    })
    .join("");
}

/** Zet opgemaakte tekst om in (veilige) HTML, bijvoorbeeld voor e-mails. */
export function opmaakNaarHtml(tekst: string, o: HtmlOpties = {}): string {
  const st = (el: keyof NonNullable<HtmlOpties["stijl"]>) => (o.stijl?.[el] ? ` style="${o.stijl[el]}"` : "");
  return parseerOpmaak(tekst)
    .map((b) => {
      switch (b.soort) {
        case "kop":
          return `<h${b.niveau}${st(b.niveau === 2 ? "h2" : "h3")}>${inlineHtml(b.inhoud, o)}</h${b.niveau}>`;
        case "alinea":
          return `<p${st("p")}>${inlineHtml(b.inhoud, o)}</p>`;
        case "lijst":
          return `<ul${st("ul")}>${b.items.map((i) => `<li${st("li")}>${inlineHtml(i, o)}</li>`).join("")}</ul>`;
        case "genummerd": {
          const ol = o.stijl?.ol ?? o.stijl?.ul;
          const start = b.start !== 1 ? ` start="${b.start}"` : "";
          return `<ol${start}${ol ? ` style="${ol}"` : ""}>${b.items.map((i) => `<li${st("li")}>${inlineHtml(i, o)}</li>`).join("")}</ol>`;
        }
        case "tip": {
          const tip = o.stijl?.tip ?? o.stijl?.p;
          return b.alineas.map((a) => `<p${tip ? ` style="${tip}"` : ""}>${inlineHtml(a, o)}</p>`).join("\n");
        }
        case "blok":
          return o.blokken?.[b.naam] ?? "";
        case "afbeelding":
          return `<img src="${escapeHtml(b.url)}" alt="${escapeHtml(b.alt)}"${st("img")}>`;
      }
    })
    .join("\n");
}

/**
 * Platte-tekstversie van een e-mail: alinea's blijven alinea's, lijsten worden
 * "- item" (of "1. item"), regelovergangen blijven staan en links krijgen hun
 * adres erachter ("tekst (https://…)"). Een intern pad (/pad) wordt met
 * `basisUrl` een volledig adres.
 */
export function opmaakNaarMailTekst(
  tekst: string,
  variabelen: Readonly<Record<string, string | number>> = {},
  basisUrl = "",
): string {
  const volledig = (url: string) => (url.startsWith("/") && basisUrl ? `${basisUrl.replace(/\/$/, "")}${url}` : url);
  const plat = (delen: readonly Inline[]): string =>
    delen
      .map((d) => {
        switch (d.soort) {
          case "tekst":
            return d.tekst;
          case "regel":
            return "\n";
          case "variabele":
            return String(variabelen[d.naam] ?? `{${d.naam}}`);
          case "vet":
            return plat(d.kinderen);
          case "link": {
            const label = plat(d.kinderen).trim();
            const url = volledig(d.url).replace(/^mailto:/i, "");
            return label && label !== url ? `${label} (${url})` : url;
          }
        }
      })
      .join("");
  return parseerOpmaak(tekst)
    .map((b) => {
      switch (b.soort) {
        case "kop":
          return plat(b.inhoud).toUpperCase();
        case "alinea":
          return plat(b.inhoud);
        case "lijst":
          return b.items.map((i) => `- ${plat(i)}`).join("\n");
        case "genummerd":
          return b.items.map((i, n) => `${b.start + n}. ${plat(i)}`).join("\n");
        case "tip":
          return b.alineas.map(plat).join("\n\n");
        case "afbeelding":
        case "blok":
          return "";
      }
    })
    .filter((r) => r.trim() !== "")
    .join("\n\n");
}

/** Platte tekst zonder opmaaktekens (bijv. voor meta-omschrijvingen). */
export function opmaakNaarTekst(tekst: string, variabelen: Readonly<Record<string, string | number>> = {}): string {
  const plat = (delen: Inline[]) => inlineTekst(delen, variabelen);
  return parseerOpmaak(tekst)
    .map((b) =>
      b.soort === "lijst" || b.soort === "genummerd"
        ? b.items.map(plat).join(" ")
        : b.soort === "tip"
          ? b.alineas.map(plat).join(" ")
          : b.soort === "blok" || b.soort === "afbeelding"
            ? ""
            : plat(b.inhoud),
    )
    .filter(Boolean)
    .join(" ");
}
