import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ save: vi.fn(async () => {}), prepare: vi.fn(async () => "data:image/jpeg;base64,AAAA") }));
vi.mock("@/lib/companyDb", () => ({
  watchCompany: (cb: (c: unknown) => void) => { cb({ name: "DJINCE ELEC", siret: "89788106600020", phone: "", email: "", address: "", paymentTerms: "", logo: "" }); return () => {}; },
  saveCompany: h.save,
}));
vi.mock("@/lib/logoImage", () => ({ prepareLogo: h.prepare }));

import { CompanyPanel } from "@/components/CompanyPanel";

describe("Fiche entreprise", () => {
  it("affiche DJINCE ELEC, SIRET formaté, logo proposé", () => {
    render(<CompanyPanel />);
    expect(screen.getByLabelText(/Raison sociale/)).toHaveValue("DJINCE ELEC");
    expect(screen.getByLabelText(/SIRET/)).toHaveValue("897 881 066 00020");
    expect(screen.getByAltText("Logo DJINCE ELEC")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Logo d'origine/ })).toBeNull();
  });
  it("refuse un SIRET incomplet, enregistre sinon (SIRET sans espaces, conditions de paiement)", async () => {
    render(<CompanyPanel />);
    fireEvent.change(screen.getByLabelText(/SIRET/), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer l'entreprise/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/14 chiffres/);
    expect(h.save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/SIRET/), { target: { value: "897 881 066 00020" } });
    fireEvent.change(screen.getByLabelText(/Conditions de paiement/), { target: { value: "Acompte 30 %" } });
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer l'entreprise/ }));
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect((h.save.mock.calls[0] as unknown[])[0]).toMatchObject({ name: "DJINCE ELEC", paymentTerms: "Acompte 30 %" });
    expect(await screen.findByRole("status")).toHaveTextContent(/enregistrées/);
  });
  it("import d'un logo : aperçu mis à jour, retour possible au logo proposé", async () => {
    render(<CompanyPanel />);
    const input = screen.getByLabelText("Importer un logo");
    fireEvent.change(input, { target: { files: [new File(["x"], "logo.png", { type: "image/png" })] } });
    await waitFor(() => expect(screen.getByAltText("Logo DJINCE ELEC").getAttribute("src")).toBe("data:image/jpeg;base64,AAAA"));
    fireEvent.click(screen.getByRole("button", { name: /Logo d'origine/ }));
    expect(screen.getByAltText("Logo DJINCE ELEC").getAttribute("src")).toContain("data:image/jpeg;base64,/9j/");
  });
  it("refus Firebase : message avec la marche à suivre", async () => {
    h.save.mockRejectedValueOnce({ code: "permission-denied" } as never);
    render(<CompanyPanel />);
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer l'entreprise/ }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Publier/);
  });
});
