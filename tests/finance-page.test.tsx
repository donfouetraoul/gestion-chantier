import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const h = vi.hoisted(() => ({
  role: "admin" as string,
  saveTransaction: vi.fn(async () => {}), deleteTransaction: vi.fn(async () => {}),
  cb: {} as Record<string, (d: unknown) => void>,
}));
vi.mock("@/lib/projectsDb", () => ({
  watchProjects: (_r: string, _u: string, cb: (d: unknown) => void) => { h.cb.projects = cb; return () => {}; },
  watchFinances: (cb: (d: unknown) => void) => { h.cb.finances = cb; return () => {}; },
}));
vi.mock("@/lib/externalsDb", () => ({ watchAllLines: (cb: (d: unknown) => void) => { h.cb.lines = cb; return () => {}; } }));
vi.mock("@/lib/financeDb", () => ({
  watchTransactions: (cb: (d: unknown) => void) => { h.cb.txs = cb; return () => {}; },
  saveTransaction: h.saveTransaction, deleteTransaction: h.deleteTransaction,
}));
vi.mock("@/components/AuthProvider", () => ({
  useAuth: () => ({ state: { status: "ready", user: {}, profile: { uid: "me", email: "m@x.fr", displayName: "Moi", role: h.role, active: true } } }),
}));

import FinancePage from "@/app/(app)/finance/page";

const push = (k: string, d: unknown) => act(() => h.cb[k](d));
const project = { id: "p1", name: "Villa Martin", clientId: "c", clientName: "M", street: "", zip: "", city: "", status: "in_progress", startDate: "", plannedEndDate: "", actualEndDate: "", materialIncluded: true, notes: "", memberIds: [], managerIds: [], progress: 0, archived: false };

beforeEach(() => { h.role = "admin"; h.saveTransaction.mockClear(); h.deleteTransaction.mockClear(); });

describe("Page Finances", () => {
  it("refuse l'accès au chef de chantier", () => {
    h.role = "manager";
    render(<FinancePage />);
    expect(screen.getByText(/réservé à l'administrateur/i)).toBeTruthy();
  });

  it("affiche marge et rentabilité d'un projet à partir des montants, lignes et dépenses", () => {
    render(<FinancePage />);
    push("projects", [project]);
    push("finances", { p1: { billedAmount: 1000000, depositAmount: 0, materialAmount: 0, installments: [] } });
    push("lines", [{ id: "l1", projectId: "p1", externalId: "e", externalName: "Paul", kind: "worker", label: "", amount: 300000, paid: false }]);
    push("txs", [{ id: "t1", projectId: "p1", type: "expense", category: "material", amount: 200000, date: "2026-12-01", label: "Câbles" }]);
    expect(screen.getByText(/CA 10 000,00 € · marge 5 000,00 € · 50 %/)).toBeTruthy();
  });

  it("ajoute une dépense (montant TTC converti en centimes)", async () => {
    render(<FinancePage />);
    push("projects", [project]);
    fireEvent.click(screen.getByRole("button", { name: /^Dépense$/ }));
    fireEvent.change(screen.getByLabelText("Projet"), { target: { value: "p1" } });
    fireEvent.change(screen.getByLabelText("Montant TTC"), { target: { value: "1 200,50" } });
    fireEvent.change(screen.getByLabelText("Libellé"), { target: { value: "Peinture" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(h.saveTransaction).toHaveBeenCalledWith(null, expect.objectContaining({ projectId: "p1", type: "expense", category: "material", label: "Peinture" }), 120050, "me"));
  });

  it("refuse un montant invalide sans enregistrer", async () => {
    render(<FinancePage />);
    fireEvent.click(screen.getByRole("button", { name: /^Revenu$/ }));
    fireEvent.change(screen.getByLabelText("Montant TTC"), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(h.saveTransaction).not.toHaveBeenCalled();
  });

  it("supprime une écriture après confirmation", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<FinancePage />);
    push("projects", [project]);
    push("txs", [{ id: "t1", projectId: "", type: "expense", category: "transport", amount: 5000, date: "2026-12-02", label: "Essence" }]);
    fireEvent.click(screen.getByRole("button", { name: /Dépenses générales/ }));
    fireEvent.click(screen.getByRole("button", { name: /Actions pour Essence/ }));
    fireEvent.click(within(screen.getByRole("menu")).getByText("Supprimer"));
    await waitFor(() => expect(h.deleteTransaction).toHaveBeenCalledWith("t1"));
  });
});
