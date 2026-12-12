import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const db = vi.hoisted(() => ({
  push: null as null | ((r: unknown[]) => void),
  addRooms: vi.fn(async () => {}), updateRoom: vi.fn(async () => {}), setRoomArchived: vi.fn(async () => {}),
  deleteRoom: vi.fn(async () => {}), duplicateRoom: vi.fn(async () => {}),
  tasksPush: null as null | ((t: unknown[]) => void),
  createTasks: vi.fn(async () => {}), setTaskStatus: vi.fn(async () => {}), deleteTask: vi.fn(async () => {}),
}));
vi.mock("@/lib/tasksDb", () => ({
  watchProjectTasks: (_id: string, cb: (t: unknown[]) => void) => { db.tasksPush = cb; return () => {}; },
  createTasks: db.createTasks, setTaskStatus: db.setTaskStatus, deleteTask: db.deleteTask,
  updateTask: vi.fn(async () => {}), syncRoomLabel: vi.fn(async () => {}), setActualMinutes: vi.fn(async () => {}),
  watchComments: (_id: string, cb: (c: unknown[]) => void) => { cb([]); return () => {}; },
  watchPhotos: (_id: string, cb: (c: unknown[]) => void) => { cb([]); return () => {}; },
  addComment: vi.fn(), deleteComment: vi.fn(), addPhoto: vi.fn(), deletePhoto: vi.fn(),
}));
vi.mock("@/lib/roomsDb", () => ({
  watchRooms: (_id: string, cb: (r: unknown[]) => void) => { db.push = cb; return () => {}; },
  addRooms: db.addRooms, updateRoom: db.updateRoom, setRoomArchived: db.setRoomArchived,
  deleteRoom: db.deleteRoom, duplicateRoom: db.duplicateRoom,
}));

const plans = vi.hoisted(() => ({ push: null as null | ((p: unknown) => void), save: vi.fn(async () => {}) }));
vi.mock("@/lib/roomPlanDb", () => ({
  watchProjectPlan: (_id: string, cb: (p: unknown) => void) => { plans.push = cb; return () => {}; },
  saveRoomPlan: plans.save,
}));
const qs = vi.hoisted(() => ({ push: null as null | ((q: unknown[]) => void) }));
vi.mock("@/lib/quotesDb", () => ({ watchQuotes: (cb: (q: unknown[]) => void) => { qs.push = cb; return () => {}; } }));
vi.mock("@/lib/catalogDb", () => ({
  watchEquipment: (cb: (i: unknown[]) => void) => { cb([{ id: "e1", name: "Installation prise", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 8000, description: "fourniture et pose", archived: false }]); return () => {}; },
}));

import { RoomsSection } from "@/components/RoomsSection";
import { emptyProject, type Project } from "@/lib/projects";

const project: Project = { ...emptyProject(), id: "p1", name: "Villa", clientId: "c", status: "in_progress", managerIds: [], progress: 0, archived: false };
const room = (id: string, label: string, extra = {}) => ({
  id, projectId: "p1", type: "bedroom", label, status: "todo", progress: 0, doneCount: 0, totalCount: 0, order: 1, notes: "", archived: false, ...extra,
});
const show = (rooms: unknown[]) => act(() => db.push!(rooms));

beforeEach(() => {
  Object.values(db).forEach((f) => typeof f === "function" && "mockClear" in f && (f as { mockClear(): void }).mockClear());
});

describe("RoomsSection (intégration)", () => {
  it("état vide puis ajout de 2 chambres : libellés numérotés", async () => {
    render(<RoomsSection project={project} canEdit uid="u1" />);
    show([]);
    expect(screen.getByText(/Aucune pièce/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Type de pièce")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une pièce" }));
    fireEvent.change(screen.getByLabelText("Type de pièce"), { target: { value: "bedroom" } });
    fireEvent.change(screen.getByLabelText("Quantité"), { target: { value: "2" } });
    expect(within(screen.getByLabelText("Quantité")).getAllByRole("option")).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: /Ajouter/ }));
    await waitFor(() => expect(db.addRooms).toHaveBeenCalledWith(project, [], "bedroom", ["Chambre 1", "Chambre 2"], "u1"));
    // le formulaire se referme : il faut re-toucher le bouton pour créer à nouveau
    await waitFor(() => expect(screen.queryByLabelText("Type de pièce")).toBeNull());
    expect(screen.getByRole("button", { name: "Ajouter une pièce" })).toBeInTheDocument();
  });

  it("une troisième chambre prend le premier numéro libre", async () => {
    render(<RoomsSection project={project} canEdit uid="u1" />);
    show([room("1", "Chambre"), room("3", "Chambre 3")]);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une pièce" }));
    fireEvent.change(screen.getByLabelText("Type de pièce"), { target: { value: "bedroom" } });
    fireEvent.click(screen.getByRole("button", { name: /Ajouter/ }));
    await waitFor(() => expect(db.addRooms).toHaveBeenCalledWith(project, expect.any(Array), "bedroom", ["Chambre 2"], "u1"));
  });

  it("pièce libre : nom obligatoire et unique", async () => {
    render(<RoomsSection project={project} canEdit uid="u1" />);
    show([room("1", "Buanderie", { type: "other" })]);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une pièce" }));
    fireEvent.change(screen.getByLabelText("Type de pièce"), { target: { value: "other" } });
    fireEvent.click(screen.getByRole("button", { name: /Ajouter/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Saisissez un nom");
    fireEvent.change(screen.getByLabelText("Nom de la nouvelle pièce"), { target: { value: "buanderie" } });
    fireEvent.click(screen.getByRole("button", { name: /Ajouter/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("déjà ce nom");
    fireEvent.change(screen.getByLabelText("Nom de la nouvelle pièce"), { target: { value: "Cellier" } });
    fireEvent.click(screen.getByRole("button", { name: /Ajouter/ }));
    await waitFor(() => expect(db.addRooms).toHaveBeenCalledWith(project, expect.any(Array), "other", ["Cellier"], "u1"));
  });

  it("statut manuel d'une pièce sans tâche", () => {
    render(<RoomsSection project={project} canEdit uid="u1" />);
    show([room("1", "Salon", { type: "living" })]);
    fireEvent.click(screen.getByRole("button", { name: /^Salon/ }));
    fireEvent.click(screen.getByRole("button", { name: "Terminée" }));
    expect(db.updateRoom).toHaveBeenCalledWith(project, expect.any(Array), "1", { status: "done" });
  });

  it("pièce avec tâches : statut automatique, pas de boutons manuels", () => {
    render(<RoomsSection project={project} canEdit uid="u1" />);
    show([room("1", "Cuisine", { type: "kitchen", totalCount: 4, doneCount: 1, progress: 25, status: "in_progress" })]);
    expect(screen.getByText(/1\/4 tâches/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Cuisine/ }));
    expect(screen.getByText(/calculé automatiquement/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Terminée" })).toBeNull();
  });

  it("menu ⋮ : renommer, dupliquer (numéro suivant), archiver, supprimer avec confirmation", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<RoomsSection project={project} canEdit uid="u1" />);
    show([room("1", "Chambre")]);
    const menu = () => fireEvent.click(screen.getByRole("button", { name: "Actions pour Chambre" }));
    menu(); fireEvent.click(screen.getByRole("menuitem", { name: "Dupliquer" }));
    expect(db.duplicateRoom).toHaveBeenCalledWith(project, expect.any(Array), "1", "Chambre 2", "u1");
    menu(); fireEvent.click(screen.getByRole("menuitem", { name: "Archiver" }));
    expect(db.setRoomArchived).toHaveBeenCalledWith(project, expect.any(Array), "1", true);
    menu(); fireEvent.click(screen.getByRole("menuitem", { name: "Supprimer" }));
    expect(db.deleteRoom).toHaveBeenCalledWith(project, expect.any(Array), "1");
    menu(); fireEvent.click(screen.getByRole("menuitem", { name: "Modifier" }));
    fireEvent.click(screen.getByRole("button", { name: /^Chambre/ }));
    fireEvent.change(screen.getByLabelText("Nom de la pièce"), { target: { value: "Chambre enfant" } });
    fireEvent.click(screen.getByRole("button", { name: "Renommer" }));
    await waitFor(() => expect(db.updateRoom).toHaveBeenCalledWith(project, expect.any(Array), "1", { label: "Chambre enfant" }));
    confirm.mockRestore();
  });

  it("archivées masquées par défaut, affichables", () => {
    render(<RoomsSection project={project} canEdit uid="u1" />);
    show([room("1", "Salon"), room("2", "Garage", { archived: true })]);
    expect(screen.queryByRole("button", { name: /^Garage/ })).toBeNull();
    fireEvent.click(screen.getByLabelText(/archivées \(1\)/));
    expect(screen.getByRole("button", { name: /^Garage/ })).toBeInTheDocument();
  });

  it("intervenant : lecture seule (aucun ajout, aucun menu, aucun bouton de statut)", () => {
    render(<RoomsSection project={project} canEdit={false} uid="w1" />);
    show([room("1", "Salon")]);
    expect(screen.queryByLabelText("Type de pièce")).toBeNull();
    expect(screen.queryByRole("button", { name: "Actions pour Salon" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Salon/ }));
    expect(screen.queryByRole("button", { name: "Terminée" })).toBeNull();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("tâches : affichage, ajout depuis la bibliothèque, statut", async () => {
    render(<RoomsSection project={project} canEdit uid="u1" me={{ uid: "u1", role: "manager", displayName: "Chef" }} />);
    show([room("1", "Salon")]);
    act(() => db.tasksPush!([{ id: "t1", projectId: "p1", roomId: "1", roomLabel: "Salon", name: "Peindre", description: "", categoryId: "painting", priority: "normal", assigneeIds: [], estimatedMinutes: 90, actualMinutes: 0, dueDate: "", status: "todo", blockedReason: "", order: 1 }]));
    fireEvent.click(screen.getByRole("button", { name: /^Salon/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Peindre/ }));
    fireEvent.click(within(screen.getByRole("group", { name: "Statut de la tâche" })).getByRole("button", { name: "En cours" }));
    await waitFor(() => expect(db.setTaskStatus).toHaveBeenCalledWith(expect.objectContaining({ id: "t1" }), "in_progress"));

    fireEvent.click(screen.getByRole("button", { name: /Bibliothèque/ }));
    fireEvent.click(screen.getByLabelText(/Pose des luminaires/));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter à la pièce" }));
    await waitFor(() => expect(db.createTasks).toHaveBeenCalledWith("p1", "1", "Salon", [expect.objectContaining({ categoryId: "electricity" })], "u1"));
  });

  it("« Bloquée » exige un motif", async () => {
    render(<RoomsSection project={project} canEdit uid="u1" me={{ uid: "u1", role: "manager", displayName: "Chef" }} />);
    show([room("1", "Salon")]);
    act(() => db.tasksPush!([{ id: "t1", projectId: "p1", roomId: "1", roomLabel: "Salon", name: "Peindre", description: "", categoryId: "", priority: "normal", assigneeIds: [], estimatedMinutes: 0, actualMinutes: 0, dueDate: "", status: "todo", blockedReason: "", order: 1 }]));
    fireEvent.click(screen.getByRole("button", { name: /^Salon/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Peindre/ }));
    fireEvent.click(within(screen.getByRole("group", { name: "Statut de la tâche" })).getByRole("button", { name: "Bloquée" }));
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    expect(await screen.findByText("Indiquez le motif du blocage.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Motif du blocage"), { target: { value: "Attente matériel" } });
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    await waitFor(() => expect(db.setTaskStatus).toHaveBeenCalledWith(expect.objectContaining({ id: "t1" }), "blocked", "Attente matériel"));
  });

  it("un intervenant non affecté ne voit pas les boutons de statut", async () => {
    render(<RoomsSection project={project} canEdit={false} uid="w1" me={{ uid: "w1", role: "worker", displayName: "Ouvrier" }} />);
    show([room("1", "Salon")]);
    act(() => db.tasksPush!([{ id: "t1", projectId: "p1", roomId: "1", roomLabel: "Salon", name: "Peindre", description: "", categoryId: "", priority: "normal", assigneeIds: ["autre"], estimatedMinutes: 0, actualMinutes: 0, dueDate: "", status: "todo", blockedReason: "", order: 1 }]));
    fireEvent.click(screen.getByRole("button", { name: /^Salon/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Peindre/ }));
    expect(screen.queryByRole("group", { name: "Statut de la tâche" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Bibliothèque/ })).toBeNull();
  });

  it("onglet « Prestations / devis » réservé aux administrateurs : ajout depuis le catalogue puis enregistrement", async () => {
    const { unmount } = render(<RoomsSection project={project} canEdit uid="u1" />);
    show([room("r1", "Salon")]);
    fireEvent.click(screen.getByText("Salon"));
    expect(screen.queryByRole("tab", { name: /Prestations/ })).toBeNull();
    unmount();

    render(<RoomsSection project={project} canEdit canPlan uid="u1" />);
    show([room("r1", "Salon")]);
    act(() => plans.push!({ r1: { zone: "", lines: [], labourLabel: "Main d'œuvre", labourCents: 0 } }));
    fireEvent.click(screen.getByText("Salon"));
    fireEvent.click(screen.getByRole("tab", { name: /Prestations/ }));
    fireEvent.click(screen.getByRole("button", { name: /Prestation \/ équipement du catalogue/ }));
    fireEvent.click(await screen.findByText("Installation prise"));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Terminé/ }));
    expect(screen.getAllByText(/80,00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(plans.save).toHaveBeenCalled());
    const [pid, rid, plan] = plans.save.mock.calls[0] as unknown as [string, string, { lines: { name: string; qty: number; unitCents: number; description: string }[] }];
    expect([pid, rid]).toEqual(["p1", "r1"]);
    expect(plan.lines[0]).toMatchObject({ name: "Installation prise", qty: 1, unitCents: 8000, description: "fourniture et pose" });
  });

  it("fil conducteur : étapes pièces / prestations / devis et copie depuis une autre pièce", async () => {
    render(<RoomsSection project={project} canEdit canPlan uid="u1" />);
    show([room("r1", "Salon", { order: 1 }), room("r2", "Chambre", { order: 2 })]);
    const guide = screen.getByLabelText("Étapes du projet");
    expect(within(guide).getByText(/2 pièces ajoutées/)).toBeInTheDocument();
    expect(within(guide).getByText(/Ouvrez une pièce/)).toBeInTheDocument();
    expect(within(guide).getByRole("link", { name: /Créer le devis du projet/ }).getAttribute("href")).toMatch(/^\/quotes\/?\?project=p1$/);

    const line = { id: "l", equipmentId: "e1", name: "Installation prise", description: "", unit: "pièce", qty: 2, unitCents: 8000 };
    act(() => plans.push!({ r1: { zone: "Étage", lines: [line], labourLabel: "Main d'œuvre", labourCents: 0 } }));
    act(() => qs.push!([{ id: "q", projectId: "p1", number: "D202600001", status: "sent" }]));
    expect(within(guide).getByText(/1 pièce sur 2 avec prestations/)).toBeInTheDocument();
    expect(within(guide).getByText(/D202600001 \(envoyé\)/)).toBeInTheDocument();
    expect(within(guide).getByText(/160,00/)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Chambre"));
    fireEvent.click(screen.getAllByRole("tab", { name: /Prestations/ }).at(-1)!);
    fireEvent.change(screen.getByLabelText("Copier depuis une autre pièce"), { target: { value: "r1" } });
    expect(screen.getByDisplayValue("Installation prise")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Étage")).toBeInTheDocument();
  });
});
