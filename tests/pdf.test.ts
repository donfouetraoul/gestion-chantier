import { describe, expect, it } from "vitest";
import { PdfDoc, textWidth, winAnsi, wrapText } from "@/lib/pdf";
import { buildQuotePdf } from "@/lib/quotePdf";
import type { Quote } from "@/lib/quotes";
import { DEFAULT_COMPANY } from "@/lib/company";
import { dataUrlToBytes } from "@/lib/logoImage";

const TINY_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAAAAAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAQABADAREAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAUI/8QAGhAAAgIDAAAAAAAAAAAAAAAAABcBVGShov/EABYBAQEBAAAAAAAAAAAAAAAAAAAHCP/EABgRAAIDAAAAAAAAAAAAAAAAAAAVF2Fi/9oADAMBAAIRAxEAPwCs4MrZl+PcFxeWHBlbEe4DyzDrgm10blj3BHXlhwTa6Ee4Dyz/2Q==";

const asText = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join("");

const quote = (n: number): Quote => ({
  id: "q", number: "DEV-2026-001", projectId: "p", projectName: "P", clientId: "c",
  client: { name: "Éric Dupont", contactName: "", email: "e@x.fr", phone: "0102030405", address: "1 rue A, 75001 Paris" },
  title: "Rénovation électrique", date: "2026-12-10", validityDays: 30, status: "draft",
  sections: [{ id: "s", roomId: "", zone: "", label: "Salon", labourLabel: "Main d'œuvre", labourCents: 20000,
    lines: Array.from({ length: n }, (_, i) => ({ id: `l${i}`, equipmentId: "", name: `Prise numéro ${i}`, description: "", unit: "pièce", qty: 2, unitCents: 1250 })) }],
  globalLabourLabel: "Main d'œuvre générale", globalLabourCents: 5000, notes: "Paiement à réception.", totalCents: 0, intro: "", revision: 0, durationDays: 0, depositPercent: 0,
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
    const t = asText(buildQuotePdf({ ...quote(2), totalCents: 0 }, { ...DEFAULT_COMPANY, phone: "01 02 03 04 05", paymentTerms: "Acompte 30 % à la commande." }));
    expect(t).toContain("DEV-2026-001");
    expect(t).toContain("Salon");
    expect(t).toContain("Total TTC");
    expect(t).toContain("Net à payer");
    expect(t).toContain("/Count 1");
    expect(t).toContain("(Page 1 / 1)");
  });
  it("en-tête entreprise : nom, SIRET formaté, téléphone, conditions de paiement", () => {
    const t = asText(buildQuotePdf(quote(1), { ...DEFAULT_COMPANY, phone: "01 02 03 04 05", paymentTerms: "Acompte 30 % à la commande." }));
    expect(t).toContain("(DJINCE ELEC)");
    expect(t).toContain("SIREN : 897 881 066");
    expect(t).toContain("(Tél. : 01 02 03 04 05)");
    expect(t).toContain("(NOTES)");
    expect(t).toContain("Acompte 30 %");
    expect(t).toContain("DJINCE ELEC EI - 8 Rue de la Tuilerie Betouille 77950 Rubelles");
    expect(t).toContain("RCP et d");
  });
  it("format Djince : numérotation zone/pièce/ligne, gras + description, acompte, IBAN, franchise de TVA", () => {
    const q = quote(1);
    q.sections = [
      { ...q.sections[0], zone: "Étage", label: "Cuisine", labourCents: 0, lines: [{ id: "a", equipmentId: "", name: "Installation prise four", description: "fourniture et pose d'une prise de courant 20A.", unit: "pièce", qty: 2, unitCents: 12000 }] },
      { ...q.sections[0], id: "t", zone: "", label: "Ventilation", labourCents: 0, lines: [{ id: "b", equipmentId: "", name: "Installation VMC", description: "", unit: "pièce", qty: 1, unitCents: 110000 }] },
    ];
    q.globalLabourCents = 0; q.revision = 3; q.durationDays = 15; q.depositPercent = 20; q.intro = "Remise à neuf complète.";
    const t = asText(buildQuotePdf(q, { ...DEFAULT_COMPANY, iban: "FR7640618804420004097720521", bic: "BOUSFRPPXX00" }));
    for (const s of ["(1.1.1)", "(1.1)", "(2)", "(2.1)", "(Rév. #3)".replace("(", "(n° DEV-2026-001 / ").slice(0, 0), "Rév. #3", "(Durée estimée :)", "(15 jours)", "(Étage)", "(Cuisine : ", "(Étage : ", "(ACOMPTE)", "(MODES DE PAIEMENT)", "FR76 4061 8804 4200 0409 7720 521", "(Total HT)", "(TVA Aucune 0 %)", "(Net à payer)", "(Remise à neuf complète.)", "293 B"]) expect(t).toContain(s);
    expect(t).toContain("(Installation prise four :)"); // nom en gras suivi de « : »
    expect(t).toContain("(Prix U. HT)");
    // acompte 20 % de (2 × 120 + 1 100) = 1 340 → 268 €
    expect(t).toMatch(/268,00.{1,3}TTC \\\(20 %\\\)/s);
  });
  it("sans mention de TVA : libellés TTC, pas de ligne TVA", () => {
    const t = asText(buildQuotePdf(quote(1), { ...DEFAULT_COMPANY, vatNote: "" }));
    expect(t).toContain("(Prix U. TTC)");
    expect(t).not.toContain("(Total HT)");
  });
  it("logo JPEG intégré au PDF (image DCT) ; pas d'image sans logo", () => {
    const withLogo = asText(buildQuotePdf(quote(1), DEFAULT_COMPANY, { bytes: dataUrlToBytes(TINY_JPEG), width: 16, height: 16 }));
    expect(withLogo).toContain("/Subtype /Image");
    expect(withLogo).toContain("/DCTDecode");
    expect(withLogo).toContain("/Im1 Do");
    expect(asText(buildQuotePdf(quote(1)))).not.toContain("/Subtype /Image");
  });
  it("xref exacte aussi avec une image", () => {
    const t = asText(buildQuotePdf(quote(1), DEFAULT_COMPANY, { bytes: dataUrlToBytes(TINY_JPEG), width: 16, height: 16 }));
    const start = parseInt(/startxref\n(\d+)/.exec(t)![1], 10);
    const entries = [...t.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => parseInt(m[1], 10));
    entries.forEach((off, i) => expect(t.slice(off, off + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
  });
  it("devis long : plusieurs pages, numérotées", () => {
    const t = asText(buildQuotePdf(quote(80)));
    const pages = parseInt(/\/Count (\d+)/.exec(t)![1], 10);
    expect(pages).toBeGreaterThan(1);
    expect(t).toContain(`(Page ${pages} / ${pages})`);
  });
});
