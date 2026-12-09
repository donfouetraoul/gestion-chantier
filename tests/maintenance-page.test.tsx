import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const h = vi.hoisted(() => ({
  role: "admin" as string,
  completeIntervention: vi.fn(async () => "2027-12-15"), createContract: vi.fn(async () => {}), markInstallmentPaid: vi.fn(async () => {}),
  updateContract: vi.fn(async () => {}), reopenIntervention: vi.fn(async () => {}), updateInterventionReport: vi.fn(async () => {}), setContractStatus: vi.fn(async () => {}), cancelIntervention: vi.fn(async () => {}), deleteContract: vi.fn(async () => {}),
  cb: {} as Record<string, (d: unknown) => void>,
}));

vi.mock("@/lib/contractsDb", () => ({
  completeIntervention: h.completeIntervention, createContract: h.createContract, markInstallmentPaid: h.markInstallmentPaid,
  updateContract: h.updateContract, reopenIntervention: h.reopenIntervention, updateInterventionReport: h.updateInterventionReport, setContractStatus: h.setContractStatus, cancelIntervention: h.cancelIntervention, deleteContract: h.deleteContract,
  watchContracts: (_s: boolean, _u: string, cb: (d: unknown) => void) => { h.cb.contracts = cb; return () => {}; },
  watchInterventions: (_s: boolean, _u: string, cb: (d: unknown) => void) => { h.cb.interventions = cb; return () => {}; },
  watchContractFinances: (cb: (d: unknown) => void) => { h.cb.finances = cb; return () => {}; },
}));
vi.mock("@/lib/clientsDb", () => ({ watchClients: (cb: (d: unknown) => void) => { h.cb.clients = cb; return () => {}; } }));
vi.mock("@/lib/access", () => ({ watchUsers: (cb: (d: unknown) => void) => { h.cb.users = cb; return () => {}; } }));
vi.mock("@/components/AuthProvider", () => ({
  useAuth: () => ({ state: { status: "ready", user: {}, profile: { uid: "me", email: "m@x.fr", displayName: "Moi", role: h.role, active: true } } }),
}));

import MaintenancePage from "@/app/(app)/maintenance/page";

const push = (k: string, d: unknown) => act(() => h.cb[k](d));
const contract = { id: "k1", clientId: "c1", clientName: "Dupont", address: "1 rue A", equipment: "Chaudière", technicianId: "w1", technicianName: "Walid", frequency: "annual", firstDate: "2026-12-15", notes: "", status: "active", archived: false };
const planned = { id: "i1", contractId: "k1", technicianId: "w1", plannedDate: "2020-01-10", status: "planned", reportNotes: "", doneAt: "", previousId: "" };
const client = { id: "c1", name: "Dupont", kind: "individual", contactName: "", phone: "", email: "", street: "5 rue B", zip: "75000", city: "Paris", notes: "", archived: false };
const fin = { annualPrice: 48000, paymentMode: "annual", schedule: [{ dueDate: "2026-12-15", amount: 48000, paidAt: "" }] };

function setup(role: string) {
  h.role = role;
  render(<MaintenancePage />);
  push("contracts", [contract]); push("interventions", [planned]);
  if (h.cb.clients) { push("clients", [client]); push("users", [{ uid: "w1", email: "w@x.fr", displayName: "Walid", role: "worker", active: true }, { uid: "s1", email: "s@x.fr", displayName: "Super", role: "superadmin", active: true }]); }
  if (role === "admin") push("finances", { k1: fin });
}

beforeEach(() => { vi.clearAllMocks(); h.cb = {}; });

describe("Page Entretien", () => {
  it("technicien : voit son intervention en retard, ni contrats ni bouton de création", () => {
    setup("worker");
    expect(screen.getByText("Chaudière")).toBeInTheDocument();
    expect(screen.getByText("En retard")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nouveau contrat/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Contrats" })).toBeNull();
  });

  it("clôture : rapport transmis, message avec la date de la prochaine intervention, fenêtre fermée", async () => {
    setup("worker");
    fireEvent.click(screen.getByRole("button", { name: /Clôturer/ }));
    fireEvent.change(screen.getByLabelText("Rapport d'intervention"), { target: { value: "Filtre changé" } });
    fireEvent.click(screen.getByRole("button", { name: "Clôturer l'intervention" }));
    await waitFor(() => expect(h.completeIntervention).toHaveBeenCalledWith(planned, contract, "Filtre changé", "me"));
    expect(await screen.findByRole("status")).toHaveTextContent("15/12/2027");
    expect(screen.queryByLabelText("Rapport d'intervention")).toBeNull();
  });

  it("administrateur : tarifs visibles, encaissement d'une échéance", async () => {
    setup("admin");
    fireEvent.click(screen.getByRole("button", { name: "Contrats" }));
    fireEvent.click(screen.getByRole("button", { name: /^Chaudière/ }));
    expect(screen.getAllByText("480,00 €", { selector: "span" }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Encaisser l'échéance du 15\/12\/2026/ }));
    await waitFor(() => expect(h.markInstallmentPaid).toHaveBeenCalledWith(contract, fin, 0, "me"));
  });

  it("interventions réalisées : visibles, rapport modifiable, réouverture par le personnel", async () => {
    setup("admin");
    const done = { ...planned, id: "i0", status: "done", doneAt: "2026-12-01", plannedDate: "2026-11-30", reportNotes: "Filtre HS" };
    push("interventions", [planned, done]);
    expect(screen.queryByText("Filtre HS")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Réalisées \(1\)/ }));
    expect(screen.getByText("Filtre HS")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Modifier le rapport/ }));
    fireEvent.change(screen.getByLabelText("Rapport d'intervention"), { target: { value: "Filtre remplacé" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le rapport" }));
    await waitFor(() => expect(h.updateInterventionReport).toHaveBeenCalledWith(done, "Filtre remplacé"));
    await waitFor(() => expect(screen.queryByLabelText("Rapport d'intervention")).toBeNull());
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: /Rouvrir/ }));
    await waitFor(() => expect(h.reopenIntervention).toHaveBeenCalledWith(done));
  });

  it("technicien : voit ses interventions réalisées et corrige le rapport, mais ne peut pas rouvrir", () => {
    setup("worker");
    push("interventions", [{ ...planned, id: "i0", status: "done", doneAt: "2026-12-01", reportNotes: "OK" }]);
    fireEvent.click(screen.getByRole("button", { name: /Réalisées/ }));
    expect(screen.getByRole("button", { name: /Modifier le rapport/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Rouvrir/ })).toBeNull();
  });

  it("encaissement refusé : message explicite sur les règles Firestore", async () => {
    h.markInstallmentPaid.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "permission-denied" }));
    setup("admin");
    fireEvent.click(screen.getByRole("button", { name: "Contrats" }));
    fireEvent.click(screen.getByRole("button", { name: /^Chaudière/ }));
    fireEvent.click(screen.getByRole("button", { name: /Encaisser l'échéance/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/permission-denied.*règles Firestore/);
  });

  it("chef de chantier : aucun montant", () => {
    setup("manager");
    fireEvent.click(screen.getByRole("button", { name: "Contrats" }));
    fireEvent.click(screen.getByRole("button", { name: /^Chaudière/ }));
    expect(screen.queryByText(/Tarifs et échéances/)).toBeNull();
  });

  it("création : validation, super admin non proposé comme technicien, fenêtre refermée après enregistrement", async () => {
    setup("admin");
    fireEvent.click(screen.getByRole("button", { name: /Nouveau contrat/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Choisissez un client.")).toBeInTheDocument();
    expect(screen.getByText("L'équipement est obligatoire.")).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("option", { name: "Super" })).toBeNull();
    fireEvent.change(within(dialog).getAllByRole("combobox")[0], { target: { value: "c1" } });
    fireEvent.change(within(dialog).getByPlaceholderText(/Chaudière gaz/), { target: { value: "Climatisation" } });
    fireEvent.change(within(dialog).getAllByRole("combobox")[1], { target: { value: "w1" } });
    fireEvent.change(dialog.querySelector('input[type="date"]') as HTMLInputElement, { target: { value: "2027-03-01" } });
    fireEvent.change(within(dialog).getByLabelText("Prix annuel TTC"), { target: { value: "480" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(h.createContract).toHaveBeenCalled());
    const [data, f] = h.createContract.mock.calls[0] as unknown as [Record<string, unknown>, { annualPrice: number; schedule: unknown[] }, string];
    expect(data).toMatchObject({ clientId: "c1", clientName: "Dupont", equipment: "Climatisation", technicianId: "w1", technicianName: "Walid", firstDate: "2027-03-01", address: "5 rue B, 75000 Paris" });
    expect(f.annualPrice).toBe(48000);
    expect(f.schedule).toHaveLength(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
