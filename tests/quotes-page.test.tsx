import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const h = vi.hoisted(() => ({
  quotes: null as null | ((q: unknown[]) => void), fin: null as null | ((f: unknown) => void), applyQuoteToProject: vi.fn(async () => {}), quotesErr: null as null | ((e: unknown) => void), equipErr: null as null | ((e: unknown) => void), projects: null as null | ((p: unknown[]) => void), equip: null as null | ((e: unknown[]) => void),
  createQuote: vi.fn(async () => "new1"), saveQuote: vi.fn(async () => {}), setQuoteStatus: vi.fn(async () => {}), deleteQuote: vi.fn(async () => {}),
  createEquipment: vi.fn(async () => {}), seedEquipment: vi.fn(async () => 0),
}));

vi.mock("@/lib/quotesDb", () => ({
  watchQuotes: (cb: (q: unknown[]) => void, err?: (e: unknown) => void) => { h.quotes = cb; h.quotesErr = err ?? null; return () => {}; },
  createQuote: h.createQuote, applyQuoteToProject: h.applyQuoteToProject, saveQuote: h.saveQuote, setQuoteStatus: h.setQuoteStatus, deleteQuote: h.deleteQuote,
  fetchProjectRooms: async () => [{ id: "r1", label: "Salon", order: 1, archived: false }],
}));
vi.mock("@/lib/projectsDb", () => ({
  watchProjects: (_r: string, _u: string, cb: (p: unknown[]) => void) => { h.projects = cb; return () => {}; },
  watchFinances: (cb: (f: unknown) => void) => { h.fin = cb; return () => {}; },
}));
vi.mock("@/lib/companyDb", () => ({ watchCompany: (cb: (c: unknown) => void) => { cb({ name: "DJINCE ELEC", siret: "89788106600020", phone: "", email: "", address: "", paymentTerms: "", logo: "" }); return () => {}; }, saveCompany: vi.fn() }));
vi.mock("@/lib/roomPlanDb", () => ({ fetchProjectPlan: async () => ({}) }));
vi.mock("@/lib/logoImage", () => ({ logoForPdf: async () => null }));
vi.mock("@/lib/clientsDb", () => ({
  watchClients: (cb: (c: unknown[]) => void) => { cb([{ id: "c1", name: "Dupont", contactName: "", email: "d@x.fr", phone: "", street: "1 rue A", zip: "75001", city: "Paris", archived: false }]); return () => {}; },
}));
vi.mock("@/lib/catalogDb", () => ({
  watchEquipment: (cb: (e: unknown[]) => void, err?: (e: unknown) => void) => { h.equip = cb; h.equipErr = err ?? null; return () => {}; },
  createEquipment: h.createEquipment, updateEquipment: vi.fn(), setEquipmentArchived: vi.fn(), deleteEquipment: vi.fn(), seedEquipment: h.seedEquipment,
}));
vi.mock("@/components/AuthProvider", () => ({
  useAuth: () => ({ state: { status: "ready", user: {}, profile: { uid: "u1", email: "a@x.fr", displayName: "Djince", role: "admin", active: true } } }),
}));

import QuotesPage from "@/app/(app)/quotes/page";

const equip = (o = {}) => ({ id: "e1", name: "Prise 2P+T", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 1250, archived: false, ...o });

beforeEach(() => { Object.values(h).forEach((f) => typeof f === "function" && "mockClear" in f && (f as { mockClear: () => void }).mockClear()); });

describe("Catalogue", () => {
  it("catalogue vide : propose la liste de départ", async () => {
    render(<QuotesPage />);
    fireEvent.click(screen.getByRole("tab", { name: "Catalogue" }));
    act(() => h.equip!([]));
    fireEvent.click(screen.getByRole("button", { name: /liste de départ/ }));
    await waitFor(() => expect(h.seedEquipment).toHaveBeenCalledWith("u1", []));
  });
  it("affiche prix, signale « Prix à saisir » et crée un équipement puis ferme le formulaire", async () => {
    render(<QuotesPage />);
    fireEvent.click(screen.getByRole("tab", { name: "Catalogue" }));
    act(() => h.equip!([equip(), equip({ id: "e2", name: "Split", priceCents: 0 })]));
    expect(screen.getByText(/12,50/)).toBeInTheDocument();
    expect(screen.getByText("Prix à saisir")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Ajouter un équipement/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Le nom est obligatoire.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Nom/), { target: { value: "Câble 2,5" } });
    fireEvent.change(screen.getByLabelText(/Prix unitaire/), { target: { value: "1,99" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(h.createEquipment).toHaveBeenCalled());
    expect((h.createEquipment.mock.calls[0] as unknown[])[0]).toMatchObject({ name: "Câble 2,5", priceCents: 199 });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("Liste de départ", () => {
  it("toujours accessible (même catalogue rempli), indique le nombre ajouté", async () => {
    render(<QuotesPage />);
    fireEvent.click(screen.getByRole("tab", { name: "Catalogue" }));
    act(() => h.equip!([equip()]));
    h.seedEquipment.mockResolvedValueOnce(5 as never);
    fireEvent.click(screen.getByRole("button", { name: /Ajouter la liste de départ/ }));
    expect(await screen.findByText(/5 équipements ajoutés/)).toBeInTheDocument();
    expect(h.seedEquipment).toHaveBeenCalledWith("u1", [expect.objectContaining({ name: "Prise 2P+T" })]);
  });
});

describe("Devis", () => {
  it("état vide puis création : pièces du projet, équipement du catalogue, main d'œuvre, total, enregistrement", async () => {
    render(<QuotesPage />);
    act(() => { h.quotes!([]); h.projects!([{ id: "p1", name: "Rénovation", clientId: "c1", clientName: "Dupont", street: "", zip: "", city: "", archived: false }]); });
    expect(screen.getByText(/Aucun devis/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Nouveau devis/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(await screen.findByText("Devis D" + new Date().getFullYear() + "00001")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Salon")).toBeInTheDocument();
    expect(screen.getByDisplayValue("d@x.fr")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Prestation \/ équipement du catalogue/ }));
    act(() => h.equip!([equip()]));
    const pick = () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Prise 2P\+T/ }));
    pick();
    pick(); // 2e clic → quantité 2
    fireEvent.click(screen.getByRole("button", { name: /^Terminé/ }));
    expect(screen.getByLabelText(/Quantité Prise/)).toHaveValue("2");

    fireEvent.change(screen.getByLabelText("Main d'œuvre Salon (€ TTC)"), { target: { value: "200" } });
    fireEvent.change(screen.getByLabelText("Main d'œuvre générale (€ TTC)"), { target: { value: "50" } });
    // 2 × 12,50 + 200 + 50 = 275,00
    const total = screen.getByText("Total TTC").parentElement!;
    expect(total.textContent).toContain("275,00");

    fireEvent.click(screen.getAllByRole("button", { name: "Enregistrer" })[0]);
    await waitFor(() => expect(h.createQuote).toHaveBeenCalled());
    const saved = (h.createQuote.mock.calls[0] as unknown[])[0] as { totalCents: number; sections: { lines: unknown[] }[] };
    expect(saved.totalCents).toBe(27500);
    expect(saved.sections[0].lines).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText(/^Devis D\d{9}$/)).toBeNull()); // retour à la liste
  });

  it("liste : numéro, client, statut, total ; suppression après confirmation", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<QuotesPage />);
    act(() => h.quotes!([{ id: "q1", number: "DEV-2026-001", title: "Rénovation", client: { name: "Dupont", contactName: "", email: "", phone: "", address: "" }, date: "2026-12-10", status: "sent", totalCents: 123456, sections: [], globalLabourCents: 0, globalLabourLabel: "", notes: "", validityDays: 30, projectId: "p", projectName: "", clientId: "c" }]));
    expect(screen.getByText(/DEV-2026-001 · Rénovation/)).toBeInTheDocument();
    expect(screen.getByText("Envoyé")).toBeInTheDocument();
    expect(screen.getByText(/1\s234,56/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Actions pour le devis DEV-2026-001"));
    fireEvent.click(await screen.findByText("Supprimer"));
    await waitFor(() => expect(h.deleteQuote).toHaveBeenCalledWith("q1"));
  });

  it("envoi : le PDF est prêt, e-mail du client proposé, partage non supporté signalé", async () => {
    render(<QuotesPage />);
    act(() => { h.quotes!([{ id: "q1", number: "DEV-2026-001", title: "Rénovation", client: { name: "Dupont", contactName: "", email: "d@x.fr", phone: "", address: "" }, date: "2026-12-10", status: "draft", totalCents: 1000, sections: [{ id: "s", roomId: "", label: "Salon", labourLabel: "MO", labourCents: 1000, lines: [] }], globalLabourCents: 0, globalLabourLabel: "", notes: "", validityDays: 30, projectId: "p", projectName: "", clientId: "c" }]); });
    fireEvent.click(screen.getByText(/DEV-2026-001 · Rénovation/));
    fireEvent.click((await screen.findAllByRole("button", { name: /Envoyer le devis/ }))[0]);
    const dlg = await screen.findByRole("dialog");
    expect(await within(dlg).findByText(/DEV-2026-001-Dupont\.pdf/)).toBeInTheDocument();
    expect(within(dlg).getByText("d@x.fr")).toBeInTheDocument();
    const mail = within(dlg).getByRole("link", { name: /Ouvrir l'e-mail/ });
    expect(mail.getAttribute("href")).toContain("mailto:d%40x.fr");
    fireEvent.click(within(dlg).getByRole("button", { name: /Partager le PDF/ }));
    expect(await within(dlg).findByText(/partage de fichier n'est pas disponible/)).toBeInTheDocument();
  });
});

describe("Droits, pièces repliables, quantités", () => {
  const start = async () => {
    render(<QuotesPage />);
    act(() => { h.quotes!([]); h.projects!([{ id: "p1", name: "Rénovation", clientId: "c1", clientName: "Dupont", street: "", zip: "", city: "", archived: false }]); });
    fireEvent.click(screen.getByRole("button", { name: /Nouveau devis/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    await screen.findByDisplayValue("Salon");
  };
  it("catalogue refusé par Firebase : message clair avec la marche à suivre", () => {
    render(<QuotesPage />);
    fireEvent.click(screen.getByRole("tab", { name: "Catalogue" }));
    act(() => h.equipErr!({ code: "permission-denied" }));
    expect(screen.getByRole("alert").textContent).toMatch(/permission-denied.*Publier/);
  });
  it("enregistrement refusé : affiche la cause (règles non publiées)", async () => {
    h.createQuote.mockRejectedValueOnce({ code: "permission-denied" } as never);
    await start();
    fireEvent.click(screen.getAllByRole("button", { name: "Enregistrer" })[0]);
    expect((await screen.findByRole("alert")).textContent).toMatch(/permission-denied/);
  });
  it("une seule pièce ouverte à la fois", async () => {
    render(<QuotesPage />);
    act(() => { h.quotes!([]); h.projects!([{ id: "p1", name: "R", clientId: "c1", clientName: "D", street: "", zip: "", city: "", archived: false }]); });
    fireEvent.click(screen.getByRole("button", { name: /Nouveau devis/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    await screen.findByDisplayValue("Salon");
    fireEvent.click(screen.getByRole("button", { name: /Ajouter une pièce/ }));
    expect(screen.getByDisplayValue("Pièce 2")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Salon")).toBeNull(); // la première s'est repliée
    fireEvent.click(screen.getByRole("button", { name: /^Salon/ }));
    expect(screen.getByDisplayValue("Salon")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Pièce 2")).toBeNull();
  });
  it("quantité : liste de 1 à 10 pour une pièce, saisie libre pour des mètres", async () => {
    await start();
    fireEvent.click(screen.getByRole("button", { name: /Prestation \/ équipement du catalogue/ }));
    act(() => h.equip!([equip(), equip({ id: "e2", name: "Câble 2,5", unit: "mètre", brand: "" })]));
    const dlg = () => within(screen.getByRole("dialog"));
    fireEvent.click(dlg().getByRole("button", { name: /Prise 2P\+T/ }));
    fireEvent.click(dlg().getByRole("button", { name: /Câble 2,5/ }));
    fireEvent.click(dlg().getByRole("button", { name: /^Terminé/ }));
    const sel = screen.getByLabelText(/Quantité Prise/) as HTMLSelectElement;
    expect(sel.tagName).toBe("SELECT");
    expect(sel.options).toHaveLength(11); // 1…10 + « Autre… »
    fireEvent.change(sel, { target: { value: "7" } });
    expect(screen.getByLabelText(/Quantité Prise/)).toHaveValue("7");
    expect((screen.getByLabelText(/Quantité Câble/) as HTMLElement).tagName).toBe("INPUT");
  });
});

describe("Sélecteur d'équipements", () => {
  const open = async () => {
    render(<QuotesPage />);
    act(() => { h.quotes!([]); h.projects!([{ id: "p1", name: "R", clientId: "c1", clientName: "D", street: "", zip: "", city: "", archived: false }]); });
    fireEvent.click(screen.getByRole("button", { name: /Nouveau devis/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    await screen.findByDisplayValue("Salon");
    fireEvent.click(screen.getByRole("button", { name: /Prestation \/ équipement du catalogue/ }));
    act(() => h.equip!([
      equip(), equip({ id: "e2", name: "Câble 2,5", category: "Câbles", brand: "", unit: "mètre" }),
      equip({ id: "e3", name: "Mitigeur", category: "Plomberie", brand: "" }),
    ]));
    return within(screen.getByRole("dialog"));
  };
  it("filtre par catégorie (seules les catégories du catalogue sont proposées)", async () => {
    const dlg = await open();
    expect(dlg.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Toutes", "Électricité", "Câbles", "Plomberie"]);
    fireEvent.click(dlg.getByRole("radio", { name: "Plomberie" }));
    expect(dlg.getByText("Mitigeur")).toBeTruthy();
    expect(dlg.queryByText("Câble 2,5")).toBeNull();
    fireEvent.click(dlg.getByRole("radio", { name: "Toutes" }));
    expect(dlg.getByText("Câble 2,5")).toBeTruthy();
  });
  it("retour visuel : pastille ×n sur l'équipement ajouté, compteur sur « Terminé » (bouton en haut)", async () => {
    const dlg = await open();
    fireEvent.click(dlg.getByRole("button", { name: /^Mitigeur/ }));
    fireEvent.click(dlg.getByRole("button", { name: /^Mitigeur/ }));
    expect(dlg.getByText("×2")).toBeTruthy();
    expect(dlg.getByRole("button", { name: "Terminé (2)" })).toBeTruthy();
  });
});

describe("Devis accepté → facturation du projet", () => {
  const quote = (o = {}) => ({ id: "q1", number: "DEV-2026-001", title: "Rénovation", client: { name: "Dupont", contactName: "", email: "d@x.fr", phone: "", address: "" }, date: "2026-12-10", status: "accepted", totalCents: 0,
    sections: [{ id: "s", roomId: "", label: "Salon", labourLabel: "MO", labourCents: 20000, lines: [{ id: "l", equipmentId: "e1", name: "Prise", unit: "pièce", qty: 4, unitCents: 1250 }] }],
    globalLabourCents: 5000, globalLabourLabel: "", notes: "", validityDays: 30, projectId: "p1", projectName: "Villa", clientId: "c1", ...o });
  const proj = (o = {}) => ({ id: "p1", name: "Villa", clientId: "c1", clientName: "Dupont", street: "", zip: "", city: "", archived: false, status: "in_progress", materialIncluded: false, ...o });
  const open = (q = quote(), p = proj(), f: unknown = undefined) => {
    render(<QuotesPage />);
    act(() => { h.quotes!([q]); h.projects!([p]); h.fin!(f ? { p1: f } : {}); });
    fireEvent.click(screen.getByText(/DEV-2026-001 · Rénovation/));
  };

  it("devis non accepté : pas de bloc de facturation", () => {
    open(quote({ status: "sent" }));
    expect(screen.queryByRole("button", { name: /Appliquer au projet/ })).toBeNull();
  });
  it("applique le total TTC au projet, matériel exclu si fourni, acompte conservé", async () => {
    open(quote(), proj(), { billedAmount: 0, depositAmount: 10000, materialAmount: 0, installments: [] });
    fireEvent.click(screen.getByRole("button", { name: "Appliquer au projet" }));
    const dlg = within(screen.getByRole("dialog"));
    // 4 × 12,50 + 200 + 50 = 300,00 €
    expect(dlg.getByText(/300,00/)).toBeInTheDocument();
    fireEvent.click(dlg.getByRole("checkbox"));
    expect(dlg.getByText(/compté pour/).textContent).toContain("50,00");
    fireEvent.click(dlg.getByRole("button", { name: "Appliquer" }));
    await waitFor(() => expect(h.applyQuoteToProject).toHaveBeenCalled());
    const [quoteId, projectId, finance, materialIncluded, previous] = h.applyQuoteToProject.mock.calls[0] as unknown[];
    expect([quoteId, projectId, materialIncluded, previous]).toEqual(["q1", "p1", true, false]);
    expect(finance).toMatchObject({ billedAmount: 30000, materialAmount: 5000, depositAmount: 10000 });
  });
  it("projet déjà facturé : refusé avec explication", () => {
    open(quote(), proj({ status: "invoiced" }));
    fireEvent.click(screen.getByRole("button", { name: "Appliquer au projet" }));
    const dlg = within(screen.getByRole("dialog"));
    expect(dlg.getByRole("alert")).toHaveTextContent(/déjà « Facturé »/);
    expect(dlg.getByRole("button", { name: "Appliquer" })).toBeDisabled();
  });
  it("acompte supérieur au nouveau montant : refusé", () => {
    open(quote(), proj(), { billedAmount: 0, depositAmount: 999900, materialAmount: 0, installments: [] });
    fireEvent.click(screen.getByRole("button", { name: "Appliquer au projet" }));
    expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent(/acompte/i);
  });
  it("devis déjà appliqué : date et montant affichés", () => {
    open(quote({ appliedAt: "2026-12-11", appliedCents: 30000 }));
    expect(screen.getByText(/Montant appliqué le/).textContent).toContain("300,00");
    expect(screen.getByRole("button", { name: "Réappliquer au projet" })).toBeInTheDocument();
  });
});
