import { describe, expect, it } from "vitest";
import { pdfHash } from "../PdfVoorbeeld";

describe("pdfHash", () => {
  it("verbergt de zijbalk met miniaturen en toont op paginabreedte", () => {
    const h = pdfHash(null);
    expect(h.startsWith("#")).toBe(true);
    expect(h).toContain("navpanes=0");
    expect(h).toContain("pagemode=none");
    expect(h).toContain("view=FitH");
  });

  it("springt naar het onderwerp waar je aan werkt", () => {
    const h = pdfHash("veld-broeken");
    expect(h).toContain("nameddest=veld-broeken");
    expect(h).toContain("navpanes=0");
    expect(h).not.toContain("view=FitH");
  });
});
