import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({
  approveRequest: vi.fn(async () => {}),
  rejectRequest: vi.fn(async () => {}),
  createInvitation: vi.fn(async () => {}),
  deleteInvitation: vi.fn(async () => {}),
  updateUserAccess: vi.fn(async () => {}),
  updateUserDetails: vi.fn(async () => {}),
  setHourlyRate: vi.fn(async () => {}),
  cbs: {} as Record<string, (d: never) => void>,
}));

vi.mock("@/lib/access", () => ({
  approveRequest: api.approveRequest, rejectRequest: api.rejectRequest, createInvitation: api.createInvitation,
  deleteInvitation: api.deleteInvitation, updateUserAccess: api.updateUserAccess, updateUserDetails: api.updateUserDetails,
  setHourlyRate: api.setHourlyRate,
  watchAccessRequests: (cb: never) => { api.cbs.requests = cb; return () => {}; },
  watchInvitations: (cb: never) => { api.cbs.invitations = cb; return () => {}; },
  watchUsers: (cb: never) => { api.cbs.users = cb; return () => {}; },
  watchRates: (cb: never) => { api.cbs.rates = cb; return () => {}; },
}));
vi.mock("@/components/AuthProvider", () => ({
  useAuth: () => ({
    state: { status: "ready", user: {}, profile: { uid: "admin1", email: "a@x.fr", displayName: "Admin", role: "admin", active: true } },
  }),
}));

import UsersPage from "@/app/(app)/users/page";

const push = (k: string, d: unknown) => act(() => api.cbs[k](d as never));
const user = (uid: string, displayName: string, role = "worker", active = true) => ({ uid, email: `${uid}@x.fr`, displayName, role, active });

beforeEach(() => {
  Object.values(api).forEach((f) => typeof f === "function" && "mockClear" in f && (f as { mockClear: () => void }).mockClear());
  render(<UsersPage />);
  push("users", [user("admin1", "Admin", "admin"), user("w1", "Zoé"), user("w2", "Marc", "worker", false)]);
  push("rates", { w1: 3500 });
  push("requests", [{ uid: "n1", email: "nouveau@gmail.com", displayName: "Nouveau" }]);
});

describe("Page Accès et utilisateurs (intégration)", () => {
  it("affiche demandes, utilisateurs et taux horaire", () => {
    expect(screen.getByText(/Demandes d'accès \(1\)/)).toBeInTheDocument();
    expect(screen.getByText("Nouveau")).toBeInTheDocument();
    expect(screen.getByText(/Zoé/)).toBeInTheDocument();
    expect(screen.getByText(/35,00.€\/h/)).toBeInTheDocument();
  });
  it("autorise une demande avec le rôle choisi", async () => {
    fireEvent.change(screen.getByLabelText("Rôle pour Nouveau"), { target: { value: "manager" } });
    fireEvent.click(screen.getByRole("button", { name: /Autoriser/ }));
    await waitFor(() => expect(api.approveRequest).toHaveBeenCalledWith(expect.objectContaining({ uid: "n1" }), "manager"));
  });
  it("refuse une demande", () => {
    fireEvent.click(screen.getByRole("button", { name: "Refuser Nouveau" }));
    expect(api.rejectRequest).toHaveBeenCalledWith("n1");
  });
  it("filtre la liste par recherche et par statut", () => {
    fireEvent.change(screen.getByLabelText("Rechercher un utilisateur"), { target: { value: "marc" } });
    expect(screen.queryByText(/Zoé/)).toBeNull();
    expect(screen.getByText(/Marc/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Rechercher un utilisateur"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Filtrer par statut"), { target: { value: "active" } });
    expect(screen.queryByText(/Marc/)).toBeNull();
  });
  it("invitation : refuse un e-mail invalide ou déjà utilisateur, accepte un e-mail valide", async () => {
    fireEvent.click(screen.getByRole("button", { name: /Inviter une personne/ }));
    const field = screen.getByLabelText("E-mail Google à inviter");
    fireEvent.change(field, { target: { value: "pas-un-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Inviter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("invalide");
    fireEvent.change(field, { target: { value: "W1@x.fr" } });
    fireEvent.click(screen.getByRole("button", { name: "Inviter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("déjà");
    expect(api.createInvitation).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "Neuf@Gmail.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Inviter" }));
    await waitFor(() => expect(api.createInvitation).toHaveBeenCalledWith("neuf@gmail.com", "worker", "admin1"));
  });
  it("fiche utilisateur : enregistre rôle et taux horaire, rejette un taux invalide", async () => {
    fireEvent.click(screen.getByRole("button", { name: /Zoé/ }));
    const rate = screen.getByPlaceholderText("ex : 35,00");
    fireEvent.change(rate, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Taux horaire invalide");
    expect(api.setHourlyRate).not.toHaveBeenCalled();
    fireEvent.change(rate, { target: { value: "42,5" } });
    fireEvent.change(screen.getByLabelText("Rôle de Zoé"), { target: { value: "manager" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(api.setHourlyRate).toHaveBeenCalledWith("w1", 4250));
    expect(api.updateUserAccess).toHaveBeenCalledWith("w1", { role: "manager" });
  });
  it("on ne peut ni se désactiver ni changer son propre rôle", () => {
    fireEvent.click(screen.getByRole("button", { name: /Admin \(vous\)/ }));
    expect(screen.getByLabelText("Rôle de Admin")).toBeDisabled();
    expect(screen.queryAllByRole("button", { name: "Actions" })).toHaveLength(2); // Zoé et Marc seulement
  });
});
