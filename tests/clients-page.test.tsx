import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const db = vi.hoisted(() => ({
  createClient: vi.fn(async () => {}), updateClient: vi.fn(async () => {}), setClientArchived: vi.fn(async () => {}),
  duplicateClient: vi.fn(async () => {}), deleteClient: vi.fn(async () => {}),
  push: null as null | ((c: unknown[]) => void),
  role: "manager",
}));

vi.mock("@/lib/clientsDb", () => ({
  createClient: db.createClient, updateClient: db.updateClient, setClientArchived: db.setClientArchived,
  duplicateClient: db.duplicateClient, deleteClient: db.deleteClient,
  watchClients: (cb: (c: unknown[]) => void) => { db.push = cb; return () => {}; },
  watchClientProjects: (_id: string, cb: (i: unknown[]) => void) => { cb([{ id: "p1", label: "Rénovation cuisine", status: "in_progress" }]); return () => {}; },
  watchClientContracts: (_id: string, cb: (i: unknown[]) => void) => { cb([]); return () => {}; },
}));
vi.mock("@/components/AuthProvider", () => ({
  useAuth: () => ({ state: { status: "ready", user: {}, profile: { uid: "u1", email: "a@x.fr", displayName: "Moi", role: db.role, active: true } } }),
}));

import ClientsPage from "@/app/(app)/clients/page";

const mk = (id: string, name: string, extra = {}) => ({
  id, name, kind: "individual", contactName: "", phone: "", email: "", street: "", zip: "", city: "", notes: "", archived: false, ...extra,
});
const show = (list: unknown[]) => act(() => db.push!(list));

beforeEach(() => {
  [db.createClient, db.updateClient, db.setClientArchived, db.duplicateClient, db.deleteClient].forEach((f) => f.mockClear());
  db.role = "manager";
});

describe("Page Clients (intégration)", () => {
  it("état vide, puis liste triée sans les archivés", () => {
    render(<ClientsPage />);
    show([]);
    expect(screen.getByText(/Aucun client/)).toBeInTheDocument();
    show([mk("2", "Zola"), mk("1", "Alpha"), mk("3", "Vieux", { archived: true })]);
    const titles = screen.getAllByRole("button", { name: /Alpha|Zola/ }).map((b) => b.textContent);
    expect(titles[0]).toContain("Alpha");
    expect(screen.queryByText("Vieux")).toBeNull();
    fireEvent.click(screen.getByLabelText("Afficher les archivés"));
    expect(screen.getByText("Vieux")).toBeInTheDocument();
  });

  it("création : refuse un nom vide puis enregistre le client", async () => {
    render(<ClientsPage />);
    show([]);
    fireEvent.click(screen.getByRole("button", { name: /Nouveau client/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Le nom est obligatoire.")).toBeInTheDocument();
    expect(db.createClient).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Nom et prénom/), { target: { value: "Dupont Marie" } });
    fireEvent.change(screen.getByLabelText("Téléphone"), { target: { value: "06 12 34 56 78" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(db.createClient).toHaveBeenCalledWith(expect.objectContaining({ name: "Dupont Marie", phone: "06 12 34 56 78" }), "u1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("le type Professionnel affiche raison sociale et contact", () => {
    render(<ClientsPage />);
    show([]);
    fireEvent.click(screen.getByRole("button", { name: /Nouveau client/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Professionnel" }));
    expect(screen.getByLabelText(/Raison sociale/)).toBeInTheDocument();
    expect(screen.getByLabelText("Personne à contacter")).toBeInTheDocument();
  });

  it("modifier, dupliquer, archiver via le menu ⋮", async () => {
    render(<ClientsPage />);
    show([mk("1", "Alpha", { city: "Lyon" })]);
    const menu = () => screen.getByRole("button", { name: "Actions pour Alpha" });
    fireEvent.click(menu());
    fireEvent.click(screen.getByRole("menuitem", { name: "Dupliquer" }));
    expect(db.duplicateClient).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }), "u1");
    fireEvent.click(menu());
    fireEvent.click(screen.getByRole("menuitem", { name: "Archiver" }));
    expect(db.setClientArchived).toHaveBeenCalledWith("1", true);
    fireEvent.click(menu());
    fireEvent.click(screen.getByRole("menuitem", { name: "Modifier" }));
    fireEvent.change(screen.getByLabelText(/Nom et prénom/), { target: { value: "Alpha 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(db.updateClient).toHaveBeenCalledWith("1", expect.objectContaining({ name: "Alpha 2" })));
  });

  it("le chef de chantier ne peut pas supprimer ; l'admin peut, après confirmation", () => {
    const confirm = vi.spyOn(window, "confirm");
    const { unmount } = render(<ClientsPage />);
    show([mk("1", "Alpha")]);
    fireEvent.click(screen.getByRole("button", { name: "Actions pour Alpha" }));
    expect(screen.queryByRole("menuitem", { name: "Supprimer" })).toBeNull();
    unmount();

    db.role = "admin";
    render(<ClientsPage />);
    show([mk("1", "Alpha")]);
    fireEvent.click(screen.getByRole("button", { name: "Actions pour Alpha" }));
    confirm.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("menuitem", { name: "Supprimer" }));
    expect(db.deleteClient).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Actions pour Alpha" }));
    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("menuitem", { name: "Supprimer" }));
    expect(db.deleteClient).toHaveBeenCalledWith("1");
    confirm.mockRestore();
  });

  it("déplier un client : coordonnées cliquables, notes et historique", () => {
    render(<ClientsPage />);
    show([mk("1", "Alpha", { phone: "06 11 22 33 44", email: "a@b.fr", street: "1 rue A", zip: "69000", city: "Lyon", notes: "Digicode 1234" })]);
    fireEvent.click(screen.getByRole("button", { name: /^Alpha/ }));
    expect(screen.getByRole("link", { name: /06 11 22 33 44/ })).toHaveAttribute("href", "tel:0611223344");
    expect(screen.getByRole("link", { name: /a@b.fr/ })).toHaveAttribute("href", "mailto:a@b.fr");
    expect(screen.getByRole("link", { name: /1 rue A/ }).getAttribute("href")).toContain("google.com/maps");
    expect(screen.getByText("Digicode 1234")).toBeInTheDocument();
    expect(screen.getByText("Rénovation cuisine")).toBeInTheDocument();
    expect(screen.getByText("Aucun contrat pour l'instant.")).toBeInTheDocument();
  });

  it("recherche par ville", () => {
    render(<ClientsPage />);
    show([mk("1", "Alpha", { city: "Lyon" }), mk("2", "Zola", { city: "Nice" })]);
    fireEvent.change(screen.getByLabelText("Rechercher un client"), { target: { value: "nice" } });
    expect(screen.queryByRole("button", { name: /^Alpha/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Zola/ })).toBeInTheDocument();
  });
});
