import { mailBody, mailSubject, mailtoLink, quoteFileName, type Quote } from "@/lib/quotes";

export function pdfFile(q: Quote, bytes: Uint8Array): File {
  return new File([bytes as BlobPart], quoteFileName(q), { type: "application/pdf" });
}

/** Le téléphone sait-il partager un fichier PDF (feuille de partage : Mail, WhatsApp, Gmail…) ? */
export function canShareFile(file: File): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

export type ShareResult = "shared" | "cancelled" | "unsupported";

export async function sharePdf(q: Quote, file: File, sender: string): Promise<ShareResult> {
  if (!canShareFile(file)) return "unsupported";
  try {
    await navigator.share({ files: [file], title: mailSubject(q), text: mailBody(q, sender) });
    return "shared";
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
    return "unsupported";
  }
}

/** Télécharge / ouvre le PDF (aperçu et pièce jointe manuelle). */
export function downloadPdf(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Lien « nouvel e-mail » adressé au client, objet et texte pré-remplis (le PDF se joint à la main). */
export function clientMailto(q: Quote, sender: string): string | null {
  return q.client.email ? mailtoLink(q.client.email, mailSubject(q), mailBody(q, sender)) : null;
}
