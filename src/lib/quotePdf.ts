import { DEFAULT_COMPANY, digitsOnly, type Company } from "@/lib/company";
import type { JpegImage } from "@/lib/logoImage";
import { PAGE, PdfDoc, textWidth, wrapText, type RGB } from "@/lib/pdf";
import { depositCents, formatQty, lineTotal, quoteTotal, sectionTotal, validUntil, type Quote, type QuoteLine, type QuoteSection } from "@/lib/quotes";
import { formatDateFr } from "@/lib/projects";
import { formatEuros } from "@/lib/users";

const ACCENT: RGB = [63, 81, 181]; // bleu indigo des devis de Djince
const ACCENT_MID: RGB = [186, 192, 228];
const ACCENT_LIGHT: RGB = [226, 229, 246];
const GREY: RGB = [100, 100, 100];
const INK: RGB = [30, 30, 30];
const M = 34; // marge
const R = PAGE.w - M;
const C = { num: M + 4, name: M + 36, qty: 392, unit: 405, pu: 484, total: R - 5 };
const NAME_W = C.qty - 26 - C.name;

/** Unité affichée sur le devis : « pièce » → « u ». */
export function displayUnit(u: string): string {
  const k = u.trim().toLowerCase();
  return k === "pièce" || k === "piece" || k === "" ? "u" : k === "mètre" ? "m" : k === "heure" ? "h" : u;
}

type Run = { text: string; bold: boolean };

/** Texte « Nom (gras) : description » découpé en lignes de segments. */
function flow(name: string, description: string, size: number, width: number): Run[][] {
  const words: Run[] = [];
  if (description.trim()) {
    name.trim().split(/\s+/).forEach((w, i, a) => words.push({ text: i === a.length - 1 ? `${w} :` : w, bold: true }));
    description.trim().split(/\s+/).forEach((w) => words.push({ text: w, bold: false }));
  } else name.trim().split(/\s+/).forEach((w) => words.push({ text: w, bold: false }));
  const lines: Run[][] = [];
  let cur: Run[] = [];
  let w = 0;
  for (const word of words) {
    const ww = textWidth(word.text, size, word.bold);
    const sp = cur.length ? textWidth(" ", size, word.bold) : 0;
    if (cur.length && w + sp + ww > width) { lines.push(cur); cur = []; w = 0; }
    const space = cur.length ? " " : "";
    const last = cur[cur.length - 1];
    if (last && last.bold === word.bold) last.text += space + word.text;
    else cur.push({ text: space + word.text, bold: word.bold });
    w += (space ? textWidth(" ", size, word.bold) : 0) + ww;
  }
  if (cur.length) lines.push(cur);
  return lines.length ? lines : [[{ text: "", bold: false }]];
}

const siren = (siret: string) => { const d = digitsOnly(siret); return d.length >= 9 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 9)}` : ""; };

/**
 * PDF du devis, présenté comme les devis actuels de Djince : logo et coordonnées en en-tête, client, introduction, tableau
 * numéroté zone → pièce → ligne avec sous-totaux, acompte, modes de paiement, totaux (franchise de TVA : HT = TTC), notes,
 * signature, pied de page légal sur chaque page.
 */
export function buildQuotePdf(q: Quote, company: Company = DEFAULT_COMPANY, logo: JpegImage | null = null): Uint8Array {
  q = { ...q, intro: q.intro ?? "", revision: q.revision ?? 0, durationDays: q.durationDays ?? 0, depositPercent: q.depositPercent ?? 0,
    sections: q.sections.map((x) => ({ ...x, zone: x.zone ?? "", lines: x.lines.map((l) => ({ ...l, description: l.description ?? "" })) })) };
  company = { ...DEFAULT_COMPANY, ...company };
  const doc = new PdfDoc();
  const franchise = company.vatNote.trim() !== "";
  const tax = franchise ? "HT" : "TTC";
  let y = M;
  const bottom = PAGE.h - 66;
  let inTable = false;

  const tableHeader = () => {
    doc.rect(M, y, R - M, 18, ACCENT);
    const o = { size: 8, bold: true, color: [255, 255, 255] as RGB };
    doc.text(C.num, y + 12, "N°", o);
    doc.text(C.name, y + 12, "Désignation", o);
    doc.text(C.qty, y + 12, "Qté.", { ...o, align: "right" });
    doc.text(C.unit, y + 12, "Unité", o);
    doc.text(C.pu, y + 12, `Prix U. ${tax}`, { ...o, align: "right" });
    doc.text(C.total, y + 12, `Total ${tax}`, { ...o, align: "right" });
    y += 20;
  };
  const ensure = (h: number) => {
    if (y + h > bottom) { doc.addPage(); y = M; if (inTable) tableHeader(); }
  };

  // ----- En-tête -----
  let leftBottom = y;
  if (logo) {
    const maxW = 104, maxH = 64;
    const ratio = logo.width / logo.height;
    const w = Math.min(maxW, maxH * ratio);
    doc.image(logo, M, y, w, w / ratio);
    leftBottom = y + w / ratio + 14;
  }
  doc.text(M, leftBottom + 8, company.name, { size: 12, bold: true, color: ACCENT });
  const addr = company.address.split(/\s*,\s*/).filter(Boolean);
  const idLines = [...addr, siren(company.siret) ? `SIREN : ${siren(company.siret)}` : "", company.phone ? `Tél. : ${company.phone}` : "", company.email].filter(Boolean);
  idLines.forEach((l, i) => doc.text(M, leftBottom + 21 + i * 10.5, l, { size: 8.5 }));
  const leftEnd = leftBottom + 21 + idLines.length * 10.5;

  doc.text(R, y + 24, "DEVIS", { size: 26, bold: true, color: ACCENT, align: "right" });
  const num = `n° ${q.number}`;
  const rev = q.revision > 0 ? ` / Rév. #${q.revision}` : "";
  doc.text(R, y + 40, `${num}${rev}`, { size: 9.5, color: ACCENT, align: "right" });
  const meta: [string, string][] = [["En date du :", formatDateFr(q.date)], ["Valide jusqu'au :", formatDateFr(validUntil(q.date, q.validityDays))]];
  if (q.durationDays > 0) meta.push(["Durée estimée :", `${q.durationDays} jour${q.durationDays > 1 ? "s" : ""}`]);
  meta.forEach(([k, v], i) => {
    doc.text(R - 82, y + 58 + i * 12, k, { size: 8.5, align: "right" });
    doc.text(R, y + 58 + i * 12, v, { size: 8.5, align: "right", color: ACCENT });
  });

  // Client
  const cx = 300;
  let cy = Math.max(y + 58 + meta.length * 12 + 14, y + 100);
  doc.text(cx, cy, "CLIENT", { size: 8, color: ACCENT });
  doc.line(cx, cy + 3, R, cy + 3, ACCENT, 0.6);
  cy += 15;
  const clientLines = [q.client.name, q.client.contactName, ...wrapText(q.client.address, 8.5, R - cx), q.client.phone, q.client.email].filter(Boolean);
  clientLines.forEach((l, i) => { doc.text(cx, cy, l, { size: 8.5, bold: i === 0 }); cy += 10.5; });
  y = Math.max(leftEnd, cy) + 14;

  // Titre + introduction
  if (q.title.trim()) {
    wrapText(q.title, 11, R - M, true).forEach((l) => { doc.text(M, y + 8, l, { size: 11, bold: true }); y += 14; });
    y += 2;
  }
  if (q.intro.trim()) {
    for (const para of q.intro.split(/\n+/)) {
      for (const l of wrapText(para, 8.5, R - M, true)) { ensure(12); doc.text(M, y + 8, l, { size: 8.5, bold: true }); y += 11; }
    }
    y += 6;
  }

  // ----- Tableau numéroté -----
  inTable = true;
  ensure(60);
  tableHeader();

  const lineRow = (no: string, name: string, description: string, qty: number, unit: string, unitCents: number, total: number) => {
    const lines = flow(name, description, 8.5, NAME_W);
    const h = lines.length * 10.5 + 7;
    ensure(h);
    doc.text(C.num, y + 10, no, { size: 8 });
    lines.forEach((runs, i) => {
      let x = C.name;
      for (const r of runs) { doc.text(x, y + 10 + i * 10.5, r.text, { size: 8.5, bold: r.bold }); x += textWidth(r.text, 8.5, r.bold); }
    });
    doc.text(C.qty, y + 10, formatQty(qty), { size: 8.5, align: "right" });
    doc.text(C.unit + 4, y + 10, displayUnit(unit), { size: 8.5 });
    doc.text(C.pu, y + 10, formatEuros(unitCents), { size: 8.5, align: "right" });
    doc.text(C.total, y + 10, formatEuros(total), { size: 8.5, align: "right" });
    y += h;
    doc.line(M, y - 1, R, y - 1, [225, 225, 225]);
  };
  const band = (no: string, label: string, fill: RGB, size: number, h: number) => {
    ensure(h + 24); // évite un titre seul en bas de page
    doc.rect(M, y, R - M, h, fill);
    doc.text(C.num, y + h - 5.5, no, { size: size - 1, color: INK });
    doc.text(C.name - 6, y + h - 5.5, label, { size, color: INK });
    y += h + 2;
  };
  const subtotal = (label: string, amount: number, fill: RGB) => {
    const text = `${label} : ${formatEuros(amount)}`;
    const w = textWidth(text, 8, true) + 16;
    ensure(24);
    y += 4;
    doc.rect(R - w, y, w, 15, fill);
    doc.text(R - 8, y + 10.5, text, { size: 8, bold: true, align: "right" });
    y += 20;
  };

  const roomLines = (s: QuoteSection, prefix: string) => {
    let k = 0;
    s.lines.forEach((l: QuoteLine) => { k += 1; lineRow(`${prefix}.${k}`, l.name, l.description, l.qty, l.unit, l.unitCents, lineTotal(l)); });
    if (s.labourCents > 0) { k += 1; lineRow(`${prefix}.${k}`, s.labourLabel || "Main d'œuvre", "", 1, "u", s.labourCents, s.labourCents); }
  };
  const nonEmpty = (s: QuoteSection) => s.lines.length > 0 || s.labourCents > 0;

  let top = 0;
  const sections = q.sections.filter(nonEmpty);
  for (let i = 0; i < sections.length; ) {
    const s = sections[i];
    if (s.zone.trim()) {
      top += 1;
      const group: QuoteSection[] = [];
      while (i < sections.length && sections[i].zone.trim() === s.zone.trim()) { group.push(sections[i]); i += 1; }
      band(String(top), s.zone.trim(), ACCENT_MID, 10.5, 17);
      group.forEach((g, m) => {
        band(`${top}.${m + 1}`, g.label || "Pièce", ACCENT_LIGHT, 9.5, 15);
        roomLines(g, `${top}.${m + 1}`);
        subtotal(g.label || "Pièce", sectionTotal(g), ACCENT_LIGHT);
      });
      subtotal(s.zone.trim(), group.reduce((t, g) => t + sectionTotal(g), 0), ACCENT_MID);
    } else {
      top += 1;
      band(String(top), s.label || "Pièce", ACCENT_MID, 10.5, 17);
      roomLines(s, String(top));
      subtotal(s.label || "Pièce", sectionTotal(s), ACCENT_MID);
      i += 1;
    }
  }
  if (q.globalLabourCents > 0) {
    top += 1;
    lineRow(String(top), q.globalLabourLabel || "Main d'œuvre générale", "", 1, "u", q.globalLabourCents, q.globalLabourCents);
  }
  inTable = false;

  // ----- Acompte, modes de paiement, totaux, notes -----
  const total = quoteTotal(q);
  const deposit = depositCents(q);
  const iban = company.iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();
  const noteLines = [company.vatNote, q.notes, company.paymentTerms].map((t) => t.trim()).filter(Boolean)
    .flatMap((t) => t.split(/\n+/).flatMap((p) => wrapText(p, 8.5, R - M - 10)));
  ensure(150 + (deposit > 0 ? 24 : 0) + (iban ? 36 : 0) + noteLines.length * 11);
  y += 10;
  const top0 = y;
  let ly = y;
  if (deposit > 0) {
    doc.text(M + 4, ly + 8, "ACOMPTE", { size: 8, color: ACCENT });
    doc.line(M + 4, ly + 11, 270, ly + 11, ACCENT, 0.6);
    doc.text(M + 4, ly + 25, `${formatEuros(deposit)} TTC (${formatQty(q.depositPercent)} %) à la signature`, { size: 9, bold: true });
    ly += 40;
  }
  if (iban || company.bic) {
    doc.text(M + 4, ly + 8, "MODES DE PAIEMENT", { size: 8, color: ACCENT });
    doc.line(M + 4, ly + 11, 270, ly + 11, ACCENT, 0.6);
    doc.text(M + 8, ly + 25, "Virement bancaire", { size: 8.5 });
    if (iban) { doc.text(M + 8, ly + 37, "IBAN", { size: 8.5, color: GREY }); doc.text(M + 70, ly + 37, iban, { size: 8.5 }); }
    if (company.bic) { doc.text(M + 8, ly + 49, "BIC", { size: 8.5, color: GREY }); doc.text(M + 70, ly + 49, company.bic, { size: 8.5 }); }
    doc.text(M + 8, ly + 63, "Chèque", { size: 8.5 });
    ly += 76;
  }

  const rx = 320;
  let ry = top0;
  const trow = (label: string, value: string, bold = false) => {
    doc.text(rx, ry + 9, label, { size: 9, bold });
    doc.text(R - 5, ry + 9, value, { size: 9, bold, align: "right" });
    ry += 15;
  };
  if (franchise) {
    trow("Total HT", formatEuros(total));
    trow("TVA Aucune 0 %", formatEuros(0));
  }
  trow("Total TTC", formatEuros(total), true);
  doc.line(rx, ry, R, ry, ACCENT, 0.6);
  ry += 2;
  trow("Net à payer", formatEuros(total), true);
  ry += 8;
  doc.text(rx, ry + 9, "Mention « Bon pour Accord », date et signature", { size: 8.5 });
  doc.rect(rx, ry + 14, R - rx, 54, [248, 248, 250]);
  ry += 72;

  y = Math.max(ly, ry) + 6;
  if (noteLines.length) {
    ensure(24 + noteLines.length * 11);
    doc.text(M + 4, y + 8, "NOTES", { size: 8, color: ACCENT });
    doc.line(M + 4, y + 11, 270, y + 11, ACCENT, 0.6);
    y += 22;
    for (const l of noteLines) { doc.text(M + 4, y, l, { size: 8.5 }); y += 11; }
  }

  // ----- Pied de page légal + numéros de page -----
  const pages = doc.pageCount;
  const foot = [company.legalName || company.name, [siren(company.siret) ? `SIREN ${siren(company.siret)}` : "", ""].filter(Boolean).join("")].filter(Boolean);
  for (let i = 0; i < pages; i++) {
    const fy = PAGE.h - 40;
    doc.text(M, fy, `${company.legalName || company.name}${company.address ? ` - ${company.address.replace(/\s*,\s*/, " ")}` : ""}`, { size: 7, color: GREY, page: i });
    let k = 1;
    if (foot[1]) { doc.text(M, fy + 9 * k, foot[1], { size: 7, color: GREY, page: i }); k += 1; }
    if (company.insurance.trim()) doc.text(M, fy + 9 * k, company.insurance.trim(), { size: 7, color: GREY, page: i });
    doc.text(R, fy, `Page ${i + 1} / ${pages}`, { size: 7, color: GREY, align: "right", page: i });
    doc.text(R, fy + 9, `Devis n°${q.number}`, { size: 7, color: GREY, align: "right", page: i });
  }
  return doc.build();
}
