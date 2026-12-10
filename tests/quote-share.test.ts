import { afterEach, describe, expect, it, vi } from "vitest";
import { clientMailto, downloadPdf, pdfFile, sharePdf } from "@/lib/quoteShare";
import type { Quote } from "@/lib/quotes";

const q = { number: "DEV-2026-001", title: "T", validityDays: 30, totalCents: 1000, client: { name: "Dupont", contactName: "", email: "d@x.fr", phone: "", address: "" } } as Quote;
const file = () => pdfFile(q, new Uint8Array([1, 2, 3]));

afterEach(() => { vi.restoreAllMocks(); Object.assign(navigator, { share: undefined, canShare: undefined }); });

describe("partage du devis", () => {
  it("fichier PDF nommé d'après le devis", () => { expect(file().name).toBe("DEV-2026-001-Dupont.pdf"); expect(file().type).toBe("application/pdf"); });
  it("non supporté si le navigateur ne partage pas de fichier", async () => { expect(await sharePdf(q, file(), "D")).toBe("unsupported"); });
  it("partage avec le fichier joint, objet et texte", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share, canShare: () => true });
    expect(await sharePdf(q, file(), "Djince")).toBe("shared");
    expect(share.mock.calls[0][0].files).toHaveLength(1);
    expect(share.mock.calls[0][0].title).toContain("DEV-2026-001");
  });
  it("annulation par l'utilisateur ≠ erreur", async () => {
    Object.assign(navigator, { share: vi.fn().mockRejectedValue(new DOMException("x", "AbortError")), canShare: () => true });
    expect(await sharePdf(q, file(), "D")).toBe("cancelled");
  });
  it("mailto adressé au client, null sans e-mail", () => {
    expect(clientMailto(q, "D")).toContain("mailto:d%40x.fr");
    expect(clientMailto({ ...q, client: { ...q.client, email: "" } }, "D")).toBeNull();
  });
  it("téléchargement : crée un lien puis le retire", () => {
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    downloadPdf(file());
    expect(click).toHaveBeenCalled();
    expect(document.querySelector("a[download]")).toBeNull();
  });
});
