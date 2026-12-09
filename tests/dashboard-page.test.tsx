import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const h = vi.hoisted(() => {
  const state = { role: "admin", cb: {} as Record<string, (d: unknown) => void>, countUsage: vi.fn(async () => [{ name: "tasks", label: "Tâches", count: 12 }, { name: "clients", label: "Clients", count: null }]) };
  const reg = (k: string) => (...a: unknown[]) => { state.cb[k] = a[a.length - 1] as (d: unknown) => void; return () => {}; };
  return { ...state, state, reg };
});

vi.mock("@/components/AuthProvider", () => ({ useAuth: () => ({ state: { status: "ready", user: {}, profile: { uid: "me", email: "m@x.fr", displayName: "Djince M", role: h.state.role, active: true } } }) }));
vi.mock("@/lib/tasksDb", () => ({ watchAllTasks: h.reg("allTasks"), watchMyTasks: h.reg("myTasks") }));
vi.mock("@/lib/contractsDb", () => ({ watchContracts: h.reg("contracts"), watchInterventions: h.reg("interventions") }));
vi.mock("@/lib/projectsDb", () => ({ watchProjects: h.reg("projects"), watchFinances: h.reg("finances") }));
vi.mock("@/lib/externalsDb", () => ({ watchAllLines: h.reg("lines") }));
vi.mock("@/lib/financeDb", () => ({ watchTransactions: h.reg("txs") }));
vi.mock("@/lib/ledgerDb", () => ({ watchLedger: h.reg("ledger") }));
vi.mock("@/lib/usageDb", () => ({ countUsage: h.state.countUsage }));
vi.mock("@/lib/projects", async (orig) => ({ ...(await orig<typeof import("@/lib/projects")>()), todayIso: () => "2026-12-09" }));

import DashboardPage from "@/app/(app)/dashboard/page";

const push = (k: string, d: unknown) => act(() => h.state.cb[k](d));
const task = (id: string, status: string, dueDate = "") => ({ id, status, dueDate, projectId: "p1", assigneeIds: [] });
const proj = (id: string, status: string, archived = false) => ({ id, name: id, status, archived, materialIncluded: false });

function setup(role: string) {
  h.state.role = role; h.state.cb = {};
  render(<DashboardPage />);
}
beforeEach(() => vi.clearAllMocks());

describe("Tableau de bord", () => {
  it("technicien : ses tâches et entretiens, aucun projet ni montant", () => {
    setup("worker");
    push("myTasks", [task("a", "todo", "2026-12-01"), task("b", "in_progress")]);
    expect(screen.getByRole("link", { name: /Tâches en retard 1/ })).toBeInTheDocument();
    expect(screen.queryByLabelText("Projets")).toBeNull();
    expect(screen.queryByLabelText("Finances")).toBeNull();
    expect(h.state.cb.allTasks).toBeUndefined();
  });

  it("chef de chantier : projets par statut sans les archivés, aucun montant", () => {
    setup("manager");
    push("allTasks", [task("a", "todo")]);
    push("projects", [proj("p1", "in_progress"), proj("p2", "in_progress"), proj("p3", "done", true)]);
    const section = screen.getByLabelText("Projets");
    expect(within(section).getByText("Projets (2)")).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: /En cours 2/ })).toBeInTheDocument();
    expect(screen.queryByLabelText("Finances")).toBeNull();
  });

  it("entretiens : en retard et sous 7 jours comptés, contrats terminés ignorés", () => {
    setup("manager");
    push("contracts", [
      { id: "k1", equipment: "Chaudière", clientName: "Dupont", status: "active", archived: false },
      { id: "k2", equipment: "Clim", clientName: "Durand", status: "ended", archived: false },
    ]);
    push("interventions", [
      { id: "i1", contractId: "k1", plannedDate: "2026-12-01", status: "planned" },
      { id: "i2", contractId: "k1", plannedDate: "2026-12-12", status: "planned" },
      { id: "i3", contractId: "k1", plannedDate: "2026-12-30", status: "planned" },
      { id: "i4", contractId: "k2", plannedDate: "2026-12-10", status: "planned" },
      { id: "i5", contractId: "k1", plannedDate: "2026-12-10", status: "done" },
    ]);
    expect(screen.getByRole("link", { name: /Entretiens en retard 1/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Entretiens \(7 jours\) 1/ })).toBeInTheDocument();
    expect(within(screen.getByLabelText("Prochains entretiens")).getAllByRole("listitem")).toHaveLength(3);
  });

  it("administrateur : chiffres d'affaires, marge, graphique par mois et par année", () => {
    setup("admin");
    push("projects", [proj("p1", "in_progress")]);
    push("finances", { p1: { billedAmount: 1000000, depositAmount: 0, materialAmount: 0, installments: [] } });
    push("txs", [{ id: "t1", projectId: "p1", type: "expense", category: "material", amount: 250000, date: "2026-03-05", label: "" }, { id: "t2", projectId: "p1", type: "income", category: "other", amount: 100000, date: "2025-06-05", label: "" }]);
    push("ledger", [{ id: "l1", kind: "charge", amount: 20000 }]);
    const fin = screen.getByLabelText("Finances");
    expect(within(fin).getByRole("link", { name: /Chiffre d'affaires 10\s?000,00/ })).toBeInTheDocument();
    expect(within(fin).getByRole("link", { name: /Marge réelle 7\s?500,00/ })).toBeInTheDocument();
    expect(within(fin).getByRole("link", { name: /Reste à encaisser 9\s?000,00/ })).toBeInTheDocument(); // 10 000 − 1 000 reçus (revenu saisi)
    expect(screen.getByRole("img", { name: "Revenus et dépenses saisis, 2026" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Par année" }));
    expect(screen.getByRole("img", { name: "Revenus et dépenses saisis, par année" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cumulés 200,00/ })).toBeInTheDocument();
  });

  it("l'administrateur ne voit pas le compteur d'utilisation ; le super administrateur le calcule à la demande", async () => {
    setup("admin");
    expect(screen.queryByRole("button", { name: /Utilisation/ })).toBeNull();
    document.body.innerHTML = "";
    setup("superadmin");
    expect(h.state.countUsage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Utilisation/ }));
    fireEvent.click(screen.getByRole("button", { name: "Calculer" }));
    await waitFor(() => expect(screen.getByText("Tâches")).toBeInTheDocument());
    expect(screen.getByText("n/d")).toBeInTheDocument();
    expect(screen.getByText(/Total :/)).toHaveTextContent("12");
  });
});
