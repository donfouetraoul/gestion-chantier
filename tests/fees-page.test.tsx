import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  role: "admin" as string,
  recordPayment: vi.fn(async () => {}), recalculateProject: vi.fn(async () => 2000), setPercent: vi.fn(async () => {}),
  cb: {} as Record<string, (d: unknown) => void>,
}));
vi.mock("@/lib/ledgerDb", () => ({
  watchLedger: (cb: (d: unknown) => void) => { h.cb.ledger = cb; return () => {}; },
  watchPercent: (cb: (d: unknown) => void) => { h.cb.percent = cb; cb(2); return () => {}; },
  recordPayment: h.recordPayment, recalculateProject: h.recalculateProject, setPercent: h.setPercent,
}));
vi.mock("@/lib/projectsDb", () => ({ watchProjects: (_r: string, _u: string, cb: (d: unknown) => void) => { h.cb.projects = cb; return () => {}; } }));
vi.mock("@/components/AuthProvider", () => ({
  useAuth: () => ({ state: { status: "ready", user: {}, profile: { uid: "me", email: "m@x.fr", displayName: "Moi", role: h.role, active: true } } }),
}));

import FeesPage from "@/app/(app)/fees/page";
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
  it("refusée à l'administrateur", () => {
    render(<SettingsPage />);
    expect(screen.getByText(/réservé au super administrateur/i)).toBeTruthy();
  });
  it("le super admin modifie le taux ; valeurs invalides refusées", async () => {
    h.role = "superadmin";
    render(<SettingsPage />);
    const input = screen.getByLabelText("Pourcentage");
    fireEvent.change(input, { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(h.setPercent).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "2,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(h.setPercent).toHaveBeenCalledWith(2.5));
  });
});
