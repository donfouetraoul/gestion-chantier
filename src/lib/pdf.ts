/**
 * Mini générateur PDF (aucune dépendance) : texte Helvetica, traits et aplats, pages A4.
 * Suffit pour un devis ; hors-ligne, 100 % dans le navigateur.
 */

const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
  667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,
  556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,
  722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,
  556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

const SPECIAL: Record<string, number> = { "€": 0x80, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94, "–": 0x96, "—": 0x97, "œ": 0x9c, "Œ": 0x8c, "…": 0x85, "•": 0x95 };

/** Texte → octets WinAnsi (un caractère = un octet). */
export function winAnsi(s: string): string {
  let out = "";
  for (const ch of s.replace(/[  ]/g, " ")) {
    const c = ch.codePointAt(0)!;
    if (SPECIAL[ch] !== undefined) out += String.fromCharCode(SPECIAL[ch]);
    else if (c === 0x0a || c === 0x0d || c === 0x09) out += " ";
    else if (c >= 0x20 && c <= 0xff) out += String.fromCharCode(c);
    else out += "?";
  }
  return out;
}

function glyphWidth(ch: string, bold: boolean): number {
  const t = bold ? W_BOLD : W_REG;
  if (ch === "€" || ch === "œ") return 556;
  if (ch === "—") return 1000;
  if (ch === "–") return 556;
  const base = ch.normalize("NFD")[0];
  const c = base.charCodeAt(0);
  return c >= 32 && c <= 126 ? t[c - 32] : 556;
}

export function textWidth(s: string, size: number, bold = false): number {
  let w = 0;
  for (const ch of s.replace(/[  ]/g, " ")) w += glyphWidth(ch, bold);
  return (w * size) / 1000;
}

/** Coupe un texte en lignes qui tiennent dans maxWidth (mots trop longs coupés). */
export function wrapText(s: string, size: number, maxWidth: number, bold = false): string[] {
  const lines: string[] = [];
  for (const para of s.split("\n")) {
    let cur = "";
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (textWidth(word, size, bold) > maxWidth && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && textWidth(word.slice(0, n), size, bold) > maxWidth) n--;
        if (cur) { lines.push(cur); cur = ""; }
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      const next = cur ? `${cur} ${word}` : word;
      if (textWidth(next, size, bold) <= maxWidth) cur = next;
      else { if (cur) lines.push(cur); cur = word; }
    }
    lines.push(cur);
  }
  return lines;
}

export type RGB = [number, number, number];
export const PAGE = { w: 595.28, h: 841.89 };

const esc = (s: string) => winAnsi(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const n2 = (n: number) => (Math.round(n * 100) / 100).toString();
const col = (c: RGB) => c.map((v) => n2(v / 255)).join(" ");

export class PdfDoc {
  private pages: string[][] = [[]];
  private images: { bytes: Uint8Array; width: number; height: number }[] = [];

  get pageCount() { return this.pages.length; }
  addPage() { this.pages.push([]); }
  private cur() { return this.pages[this.pages.length - 1]; }
  private forPage(i: number) { return this.pages[i]; }

  /** y = distance depuis le HAUT de la page (plus naturel pour une mise en page). */
  text(x: number, y: number, s: string, o: { size?: number; bold?: boolean; color?: RGB; align?: "left" | "right" | "center"; page?: number } = {}) {
    const size = o.size ?? 10;
    const w = textWidth(s, size, o.bold);
    const px = o.align === "right" ? x - w : o.align === "center" ? x - w / 2 : x;
    const target = o.page === undefined ? this.cur() : this.forPage(o.page);
    target.push(`BT /${o.bold ? "F2" : "F1"} ${n2(size)} Tf ${col(o.color ?? [30, 30, 30])} rg ${n2(px)} ${n2(PAGE.h - y)} Td (${esc(s)}) Tj ET`);
  }

  rect(x: number, y: number, w: number, h: number, fill: RGB) {
    this.cur().push(`${col(fill)} rg ${n2(x)} ${n2(PAGE.h - y - h)} ${n2(w)} ${n2(h)} re f`);
  }

  /** Image JPEG placée dans le rectangle (x, y depuis le haut, largeur, hauteur). */
  image(img: { bytes: Uint8Array; width: number; height: number }, x: number, y: number, w: number, h: number) {
    this.images.push(img);
    this.cur().push(`q ${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${n2(PAGE.h - y - h)} cm /Im${this.images.length} Do Q`);
  }

  line(x1: number, y1: number, x2: number, y2: number, color: RGB = [200, 200, 200], width = 0.5) {
    this.cur().push(`${col(color)} RG ${n2(width)} w ${n2(x1)} ${n2(PAGE.h - y1)} m ${n2(x2)} ${n2(PAGE.h - y2)} l S`);
  }

  /** Binaire PDF complet. */
  build(): Uint8Array {
    const objs: string[] = [];
    const add = (body: string) => { objs.push(body); return objs.length; };
    const catalog = add(""); // 1
    const pagesRoot = add(""); // 2
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const imgRefs = this.images.map((im, i) => {
      let bin = "";
      for (let k = 0; k < im.bytes.length; k++) bin += String.fromCharCode(im.bytes[k]);
      return `/Im${i + 1} ${add(`<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bin.length} >>\nstream\n${bin}\nendstream`)} 0 R`;
    });
    const xobjects = imgRefs.length ? ` /XObject << ${imgRefs.join(" ")} >>` : "";
    const kids: number[] = [];
    for (const ops of this.pages) {
      const stream = ops.join("\n");
      const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pagesRoot} 0 R /MediaBox [0 0 ${n2(PAGE.w)} ${n2(PAGE.h)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${xobjects} >> /Contents ${content} 0 R >>`));
    }
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesRoot} 0 R >>`;
    objs[pagesRoot - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

    let out = "%PDF-1.4\n";
    const offsets: number[] = [];
    objs.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}
