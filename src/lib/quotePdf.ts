import { DEFAULT_COMPANY, formatSiret, type Company } from "@/lib/company";
import type { JpegImage } from "@/lib/logoImage";
import { PAGE, PdfDoc, wrapText, type RGB } from "@/lib/pdf";
import { equipmentTotal, formatQty, labourTotal, lineTotal, quoteTotal, sectionTotal, type Quote } from "@/lib/quotes";
import { formatEuros } from "@/lib/users";
import { formatDateFr } from "@/lib/projects";

const ORANGE: RGB = [234, 88, 12];
const GREY: RGB = [100, 100, 100];
const LIGHT: RGB = [244, 244, 245];
const M = 40; // marge
const R = PAGE.w - M;
const COL = { qty: 330, unit: 395, pu: 470, total: R };

/** Génère le PDF du devis (prix TTC) avec l'en-tête de l'entreprise (logo, nom, SIRET, coordonnées) et ses conditions de paiement. */
export function buildQuotePdf(q: Quote, company: Company = DEFAULT_COMPANY, logo: JpegImage | null = null): Uint8Array {
  const doc = new PdfDoc();
  let y = M;
  const bottom = PAGE.h - 55;
  const ensure = (h: number) => { if (y + h > bottom) { doc.addPage(); y = M; } };

  // En-tête : logo + entreprise à gauche, devis à droite
  const LOGO = 58;
  let tx = M;
  if (logo) {
    const ratio = logo.width / logo.height;
    const w = ratio >= 1 ? LOGO : LOGO * ratio;
    const h = ratio >= 1 ? LOGO / ratio : LOGO;
    doc.image(logo, M, y, w, h);
    tx = M + LOGO + 10;
  }
  const id = [
    company.siret ? `SIRET ${formatSiret(company.siret)}` : "", company.phone ? `Tél. ${company.phone}` : "", company.email,
    ...wrapText(company.address, 8.5, 250),
  ].filter(Boolean);
  doc.text(tx, y + 12, company.name, { size: 15, bold: true, color: ORANGE });
  id.forEach((l, i) => doc.text(tx, y + 25 + i * 11, l, { size: 8.5, color: GREY }));
  doc.text(R, y + 12, "DEVIS", { size: 20, bold: true, align: "right" });
  doc.text(R, y + 27, q.number, { size: 11, bold: true, align: "right" });
  doc.text(R, y + 40, `Date : ${formatDateFr(q.date)}`, { size: 9, color: GREY, align: "right" });
  doc.text(R, y + 52, `Valable ${q.validityDays} jours`, { size: 9, color: GREY, align: "right" });
  y += Math.max(LOGO, 25 + id.length * 11) + 16;

  // Client
  const addr = wrapText(q.client.address, 9, 230);
  const clientLines = [q.client.name, q.client.contactName, ...addr, q.client.phone, q.client.email].filter(Boolean);
  const boxH = 22 + clientLines.length * 12;
  doc.rect(M, y, R - M, boxH, LIGHT);
  doc.text(M + 8, y + 14, "CLIENT", { size: 8, bold: true, color: GREY });
  clientLines.forEach((l, i) => doc.text(M + 8, y + 28 + i * 12, l, { size: 10, bold: i === 0 }));
  y += boxH + 14;

  const titleLines = wrapText(q.title, 13, R - M, true);
  titleLines.forEach((l) => { doc.text(M, y + 10, l, { size: 13, bold: true }); y += 16; });
  y += 6;

  const header = () => {
    doc.rect(M, y, R - M, 16, [229, 229, 231]);
    doc.text(M + 6, y + 11.5, "Désignation", { size: 8.5, bold: true });
    doc.text(COL.qty, y + 11.5, "Qté", { size: 8.5, bold: true, align: "right" });
    doc.text(COL.unit - 4, y + 11.5, "Unité", { size: 8.5, bold: true });
    doc.text(COL.pu, y + 11.5, "P.U. TTC", { size: 8.5, bold: true, align: "right" });
    doc.text(COL.total - 6, y + 11.5, "Total TTC", { size: 8.5, bold: true, align: "right" });
    y += 20;
  };

  for (const s of q.sections) {
    const hasContent = s.lines.length > 0 || s.labourCents > 0;
    if (!hasContent) continue;
    ensure(70);
    doc.text(M, y + 12, s.label || "Pièce", { size: 11, bold: true, color: ORANGE });
    y += 18;
    header();
    for (const l of s.lines) {
      const name = wrapText(l.name, 9, COL.qty - 60 - M);
      const h = name.length * 11 + 4;
      ensure(h + 2);
      name.forEach((t, i) => doc.text(M + 6, y + 9 + i * 11, t, { size: 9 }));
      doc.text(COL.qty, y + 9, formatQty(l.qty), { size: 9, align: "right" });
      doc.text(COL.unit - 4, y + 9, l.unit, { size: 9, color: GREY });
      doc.text(COL.pu, y + 9, formatEuros(l.unitCents), { size: 9, align: "right" });
      doc.text(COL.total - 6, y + 9, formatEuros(lineTotal(l)), { size: 9, align: "right" });
      y += h;
      doc.line(M, y - 1, R, y - 1, [225, 225, 225]);
    }
    if (s.labourCents > 0) {
      ensure(16);
      doc.text(M + 6, y + 9, s.labourLabel || "Main d'œuvre", { size: 9, bold: true });
      doc.text(COL.total - 6, y + 9, formatEuros(s.labourCents), { size: 9, align: "right" });
      y += 15;
    }
    ensure(18);
    doc.text(COL.pu - 40, y + 11, `Sous-total ${s.label || "pièce"}`, { size: 9, bold: true, align: "right" });
    doc.text(COL.total - 6, y + 11, formatEuros(sectionTotal(s)), { size: 9, bold: true, align: "right" });
    y += 26;
  }

  if (q.globalLabourCents > 0) {
    ensure(24);
    doc.text(M + 6, y + 10, q.globalLabourLabel || "Main d'œuvre générale", { size: 10, bold: true });
    doc.text(COL.total - 6, y + 10, formatEuros(q.globalLabourCents), { size: 10, bold: true, align: "right" });
    y += 24;
  }

  // Récapitulatif
  ensure(100);
  doc.line(M, y, R, y, [160, 160, 160], 0.8);
  y += 8;
  const row = (label: string, value: string, bold = false, size = 10) => {
    doc.text(COL.pu + 20 - 150, y + 10, label, { size, bold });
    doc.text(R - 6, y + 10, value, { size, bold, align: "right" });
    y += size + 6;
  };
  row("Équipements", formatEuros(equipmentTotal(q)));
  row("Main d'œuvre", formatEuros(labourTotal(q)));
  y += 2;
  doc.rect(R - 220, y, 220, 26, ORANGE);
  doc.text(R - 212, y + 17.5, "TOTAL TTC", { size: 11, bold: true, color: [255, 255, 255] });
  doc.text(R - 8, y + 17.5, formatEuros(quoteTotal(q)), { size: 12, bold: true, color: [255, 255, 255], align: "right" });
  y += 40;

  if (q.notes.trim()) {
    const lines = wrapText(q.notes, 9, R - M);
    ensure(24);
    doc.text(M, y + 10, "Notes", { size: 9, bold: true, color: GREY });
    y += 16;
    for (const l of lines) { ensure(12); doc.text(M, y + 9, l, { size: 9 }); y += 11; }
    y += 8;
  }

  if (company.paymentTerms.trim()) {
    const lines = wrapText(company.paymentTerms, 9, R - M);
    ensure(24);
    doc.text(M, y + 10, "Conditions de paiement", { size: 9, bold: true, color: GREY });
    y += 16;
    for (const l of lines) { ensure(12); doc.text(M, y + 9, l, { size: 9 }); y += 11; }
    y += 8;
  }

  ensure(40);
  doc.text(M, y + 12, "Bon pour accord (date, signature) :", { size: 9, color: GREY });
  doc.line(M + 175, y + 28, M + 400, y + 28, [150, 150, 150]);

  // Pied de page + numéros
  const total = doc.pageCount;
  for (let i = 0; i < total; i++) {
    doc.text(M, PAGE.h - 28, `${company.name}${company.siret ? ` — SIRET ${formatSiret(company.siret)}` : ""} — ${q.number} — montants en euros TTC`, { size: 8, color: GREY, page: i });
    doc.text(R, PAGE.h - 28, `Page ${i + 1} / ${total}`, { size: 8, color: GREY, align: "right", page: i });
  }
  return doc.build();
}
