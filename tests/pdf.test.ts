import { describe, expect, it } from "vitest";
import { PdfDoc, textWidth, winAnsi, wrapText } from "@/lib/pdf";
import { buildQuotePdf } from "@/lib/quotePdf";
import type { Quote } from "@/lib/quotes";

const asText = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join("");

const quote = (n: number): Quote => ({
  id: "q", number: "DEV-2026-001", projectId: "p", projectName: "P", clientId: "c",
  client: { name: "Éric Dupont", contactName: "", email: "e@x.fr", phone: "0102030405", address: "1 rue A, 75001 Paris" },
  title: "Rénovation électrique", date: "2026-12-10", validityDays: 30, status: "draft",
  sections: [{ id: "s", roomId: "", label: "Salon", labourLabel: "Main d'œuvre", labourCents: 20000,
    lines: Array.from({ length: n }, (_, i) => ({ id: `l${i}`, equipmentId: "", name: `Prise numéro ${i}`, unit: "pièce", qty: 2, unitCents: 1250 })) }],
  globalLabourLabel: "Main d'œuvre générale", globalLabourCents: 5000, notes: "Paiement à réception.", totalCents: 0,
});

describe("PDF", () => {
  it("structure valide : en-tête, xref, EOF", () => {
    const d = new PdfDoc();
    d.text(10, 10, "Bonjour (test) \\ ok");
    const t = asText(d.build());
    expect(t.startsWith("%PDF-1.4")).toBe(true);
    expect(t.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(t).toContain("\\(test\\)");
    expect(t).toContain("/Count 1");
  });
  it("offsets xref exacts", () => {
    const t = asText(new PdfDoc().build());
    const start = parseInt(/startxref\n(\d+)/.exec(t)![1], 10);
    expect(t.slice(start, start + 4)).toBe("xref");
    const entries = [...t.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => parseInt(m[1], 10));
    entries.forEach((off, i) => expect(t.slice(off, off + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
  });
  it("accents et € encodés en WinAnsi", () => {
    expect(winAnsi("é€—").split("").map((c) => c.charCodeAt(0))).toEqual([0xe9, 0x80, 0x97]);
    expect(winAnsi("😀")).toBe("?");
  });
  it("largeur : le gras est plus large, le retour à la ligne respecte la largeur", () => {
    expect(textWidth("Total", 10, true)).toBeGreaterThan(textWidth("Total", 10));
    for (const l of wrapText("Un très long libellé de ligne de devis pour tester", 9, 80)) expect(textWidth(l, 9)).toBeLessThanOrEqual(80.01);
    expect(wrapText("Supercalifragilisticexpialidocious", 9, 50).length).toBeGreaterThan(1);
  });
  it("devis : contient numéro, client, pièce et total ; une page pour un petit devis", () => {
    const t = asText(buildQuotePdf({ ...quote(2), totalCents: 0 }, "Djince"));
    expect(t).toContain("DEV-2026-001");
    expect(t).toContain("Salon");
    expect(t).toContain("TOTAL TTC");
    expect(t).toContain("/Count 1");
    expect(t).toContain("(Page 1 / 1)");
  });
  it("devis long : plusieurs pages, numérotées", () => {
    const t = asText(buildQuotePdf(quote(80)));
    const pages = parseInt(/\/Count (\d+)/.exec(t)![1], 10);
    expect(pages).toBeGreaterThan(1);
    expect(t).toContain(`(Page ${pages} / ${pages})`);
  });
});
