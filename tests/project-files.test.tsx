import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { CHUNK_CHARS, cleanName, displaySize, fileKind, splitChunks, validateUpload } from "@/lib/projectFiles";

const h = vi.hoisted(() => ({
  push: null as null | ((f: unknown[]) => void),
  upload: vi.fn(async () => {}), del: vi.fn(async () => {}),
  blob: vi.fn(async () => new Blob(["x"], { type: "application/pdf" })),
}));
vi.mock("@/lib/projectFilesDb", () => ({
  watchProjectFiles: (_id: string, cb: (f: unknown[]) => void) => { h.push = cb; return () => {}; },
  uploadProjectFile: h.upload, deleteProjectFile: h.del, fetchProjectFileBlob: h.blob,
}));
import { ProjectFilesPanel } from "@/components/ProjectFilesPanel";

describe("plans : règles de format", () => {
  it("image ou PDF acceptés, le reste refusé", () => {
    expect(fileKind({ type: "application/pdf", name: "a" })).toBe("pdf");
    expect(fileKind({ type: "", name: "Plan.PDF" })).toBe("pdf");
    expect(fileKind({ type: "image/png", name: "a.png" })).toBe("image");
    expect(fileKind({ type: "", name: "photo.HEIC" })).toBe("image");
    expect(fileKind({ type: "application/zip", name: "a.zip" })).toBeNull();
  });
  it("PDF limité à 3 Mo, message clair", () => {
    expect(validateUpload({ type: "application/pdf", name: "a.pdf", size: 2_900_000 })).toBeNull();
    expect(validateUpload({ type: "application/pdf", name: "a.pdf", size: 3_100_000 })).toMatch(/3 Mo maximum/);
    expect(validateUpload({ type: "text/plain", name: "a.txt", size: 10 })).toMatch(/Format non accepté/);
  });
  it("découpage en morceaux sous la limite Firestore, sans perte", () => {
    const data = "a".repeat(CHUNK_CHARS * 2 + 5);
    const parts = splitChunks(data);
    expect(parts).toHaveLength(3);
    expect(parts.every((p) => p.length <= CHUNK_CHARS)).toBe(true);
    expect(parts.join("")).toBe(data);
  });
  it("affichage de la taille et du nom", () => {
    expect(displaySize(2_400_000)).toBe("2,4 Mo");
    expect(displaySize(40_000)).toBe("40 Ko");
    expect(cleanName("  Plan   RDC.pdf ")).toBe("Plan RDC.pdf");
  });
});

describe("ProjectFilesPanel", () => {
  beforeEach(() => { h.upload.mockClear(); h.del.mockClear(); URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn(); });
  const file = { id: "f1", projectId: "p", name: "Plan RDC.pdf", kind: "pdf", mime: "application/pdf", size: 2_000_000, chunks: 4, uploadedByName: "Djince", createdAt: "2026-12-12" };

  it("liste, consultation d'un PDF, ajout et suppression", async () => {
    render(<ProjectFilesPanel projectId="p" canEdit uid="u" uploaderName="Djince" />);
    expect(screen.getByText(/Aucun plan/)).toBeInTheDocument();
    act(() => h.push!([file]));
    expect(screen.getByText(/PDF · 2,0 Mo/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Consulter Plan RDC.pdf" }));
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByRole("link", { name: /Ouvrir le PDF/ }).getAttribute("href")).toBe("blob:x");
    fireEvent.click(within(dlg).getByRole("button", { name: "Fermer" }));

    const f = new File(["%PDF"], "etage.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Ajouter un plan"), { target: { files: [f] } });
    await waitFor(() => expect(h.upload).toHaveBeenCalledWith("p", f, "u", "Djince"));

    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Supprimer Plan RDC.pdf" }));
    await waitFor(() => expect(h.del).toHaveBeenCalledWith(expect.objectContaining({ id: "f1" })));
  });

  it("erreur d'ajout affichée ; intervenant : consultation seule", async () => {
    h.upload.mockRejectedValueOnce(new Error("PDF trop lourd (4,0 Mo) : 3 Mo maximum.") as never);
    const { unmount } = render(<ProjectFilesPanel projectId="p" canEdit uid="u" uploaderName="D" />);
    fireEvent.change(screen.getByLabelText("Ajouter un plan"), { target: { files: [new File(["x"], "a.pdf", { type: "application/pdf" })] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(/3 Mo maximum/);
    unmount();
    render(<ProjectFilesPanel projectId="p" canEdit={false} uid="u" uploaderName="W" />);
    act(() => h.push!([file]));
    expect(screen.queryByLabelText("Ajouter un plan")).toBeNull();
    expect(screen.queryByRole("button", { name: /Supprimer/ })).toBeNull();
  });
});
