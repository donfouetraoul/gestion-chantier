import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  role: "admin" as string,
  recordPayment: vi.fn(async () => {}), recalculateProject: vi.fn(async () => 2000), updateFeeSettings: vi.fn(async () => {}), generateFlatCharges: vi.fn(async () => 0),
  cb: {} as Record<string, (d: unknown) => void>,
}));
vi.mock("@/lib/ledgerDb", () => ({
  watchLedger: (cb: (d: unknown) => void) => { h.cb.ledger = cb; return () => {}; },
  watchFeeSettings: (cb: (d: unknown) => void) => { h.cb.fees = cb; cb({ mode: "percent", percent: 2, flatAmount: 0, start: "" }); return () => {}; },
  recordPayment: h.recordPayment, recalculateProject: h.recalculateProject, updateFeeSettings: h.updateFeeSettings,
  generateFlatCharges: h.generateFlatCharges,
}));
vi.mock("@/lib/projectsDb", () => ({ watchProjects: (_r: string, _u: string, cb: (d: unknown) => void) => { h.cb.projects = cb; return () => {}; } }));
vi.mock("@/components/AuthProvider", () => ({
  useAuth: () => ({ state: { status: "ready", user: {}, profile: { uid: "me", email: "m@x.fr", displayName: "Moi", role: h.role, active: true } } }),
}));

vi.mock("@/lib/companyDb", () => ({ watchCompany: (cb: (c: unknown) => void) => { cb({ name: "DJINCE ELEC", siret: "89788106600020", phone: "", email: "", address: "", paymentTerms: "", logo: "" }); return () => {}; }, saveCompany: vi.fn(async () => {}) }));
import { FeesPanel as FeesPage } from "@/components/FeesPanel";
import SettingsPage from "@/app/(app)/settings/page";

const push = (k: string, d: unknown) => act(() => h.cb[k](d));
const entry = (o = {}) => ({ id: "1", sourceType: "project", sourceId: "p1", sourceName: "Villa Martin", kind: "charge", date: "2026-12-01", billedAmount: 1000000, materialAmount: 300000, baseAmount: 700000, percent: 2, amount: 14000, note: "Projet facturé", createdAt: 1, ...o });
const project = { id: "p1", name: "Villa Martin", status: "invoiced", materialIncluded: true };

beforeEach(() => { h.role = "admin"; Object.values(h).forEach((v) => typeof v === "function" && "mockClear" in v && v.mockClear()); });

describe("Page Frais appli", () => {
  it("réservée aux administrateurs", () => {
    h.role = "worker";
    render(<FeesPage />);
    expect(screen.getByText(/réservé à l'administrateur/i)).toBeTruthy();
  });
  it("affiche cumul, réglé, reste dû et le détail du calcul", () => {
    render(<FeesPage />);
    push("ledger", [entry(), entry({ id: "2", sourceType: "account", sourceId: "maintenance", kind: "payment", amount: -4000, percent: 0 })]);
    expect(screen.getByText("Reste dû").parentElement).toHaveTextContent("100,00");
    fireEvent.click(screen.getByRole("button", { name: /Villa Martin/ }));
    expect(screen.getByText(/base 7 000,00 € × 2 %/)).toBeTruthy();
  });
  it("l'administrateur (Djince) ne peut ni enregistrer un règlement ni recalculer", () => {
    render(<FeesPage />);
    push("ledger", [entry()]);
    expect(screen.queryByRole("button", { name: /Enregistrer un règlement/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Villa Martin/ }));
    expect(screen.queryByRole("button", { name: /Recalculer/ })).toBeNull();
  });
  it("le super admin enregistre un règlement et lance un recalcul", async () => {
    h.role = "superadmin";
    render(<FeesPage />);
    push("projects", [project]);
    push("ledger", [entry()]);
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer un règlement/ }));
    fireEvent.change(screen.getByLabelText("Montant reçu"), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Montant reçu"), { target: { value: "50,00" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(h.recordPayment).toHaveBeenCalledWith(5000, "", "me"));
    fireEvent.click(screen.getByRole("button", { name: /Villa Martin/ }));
    fireEvent.click(screen.getByRole("button", { name: /Recalculer/ }));
    await waitFor(() => expect(h.recalculateProject).toHaveBeenCalled());
    expect(await screen.findByRole("status")).toHaveTextContent("+ 20,00");
  });
});

describe("Page Paramètres (pourcentage)", () => {
  it("l'administrateur voit les frais et la sauvegarde, mais pas les réglages du mode de facturation", () => {
    render(<SettingsPage />);
    expect(screen.getByText("Frais de maintenance application")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Sauvegarder maintenant/ })).toBeTruthy();
    expect(screen.queryByLabelText("Pourcentage")).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Mode de facturation" })).toBeNull();
  });
  it("refusée au chef de chantier", () => {
    h.role = "manager";
    render(<SettingsPage />);
    expect(screen.getByText(/réservé à l'administrateur/i)).toBeTruthy();
  });
  it("le super admin passe en forfait mensuel : montant et mois obligatoires, puis enregistrement", async () => {
    h.role = "superadmin";
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole("radio", { name: "Forfait mensuel" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/forfait invalide/);
    fireEvent.change(screen.getByLabelText("Montant du forfait"), { target: { value: "50,00" } });
    fireEvent.change(screen.getByLabelText("Premier mois facturé"), { target: { value: "2026-12" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(h.updateFeeSettings).toHaveBeenCalledWith({ mode: "monthly", percent: 2, flatAmount: 5000, start: "2026-12" }));
  });
  it("super admin : le forfait annuel est proposé aussi", () => {
    h.role = "superadmin";
    render(<SettingsPage />);
    expect(screen.getByRole("radio", { name: "Forfait annuel" })).toBeTruthy();
  });
  it("le super admin modifie le taux ; valeurs invalides refusées", async () => {
    h.role = "superadmin";
    render(<SettingsPage />);
    const input = screen.getByLabelText("Pourcentage");
    fireEvent.change(input, { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(h.updateFeeSettings).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "2,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(h.updateFeeSettings).toHaveBeenCalledWith({ mode: "percent", percent: 2.5 }));
  });
});
