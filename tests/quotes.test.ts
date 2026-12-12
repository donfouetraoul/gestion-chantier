import { describe, expect, it } from "vitest";
import {
  emptySection, equipmentTotal, formatQty, labourTotal, lineFromEquipment, lineTotal, mailBody, mailSubject, mailtoLink, newQuote,
  nextQuoteNumber, parseQty, quoteFileName, quoteTotal, sectionTotal, validateQuote, withTotal, type QuoteDraft,
} from "@/lib/quotes";
import type { Project } from "@/lib/projects";
import type { Room } from "@/lib/rooms";
import type { Client } from "@/lib/clients";

const project = { id: "p1", name: "Rénovation Dupont", clientId: "c1", clientName: "Dupont", street: "1 rue A", zip: "75001", city: "Paris" } as Project;
const room = (id: string, label: string, order: number, archived = false) => ({ id, label, order, archived } as Room);
const client = { id: "c1", name: "Dupont", contactName: "", email: "d@x.fr", phone: "0102", street: "1 rue A", zip: "75001", city: "Paris" } as Client;

function draft(): QuoteDraft {
  const q = newQuote({ project, rooms: [room("r2", "Cuisine", 2), room("r1", "Salon", 1), room("r3", "Vieux", 3, true)], client, existingNumbers: [], today: "2026-12-10" });
  q.sections[0].lines.push({ id: "a", equipmentId: "e1", name: "Prise", description: "", unit: "pièce", qty: 4, unitCents: 1250 });
  q.sections[0].lines.push({ id: "b", equipmentId: "e2", name: "Câble", description: "", unit: "mètre", qty: 12.5, unitCents: 199 });
  q.sections[0].labourCents = 20000;
  q.globalLabourCents = 5000;
  return q;
}

describe("calculs de devis", () => {
  it("ligne = quantité × prix, arrondi au centime (12,5 m × 1,99 €)", () => {
    expect(lineTotal({ qty: 12.5, unitCents: 199 })).toBe(2488); // 2487,5 arrondi
    expect(lineTotal({ qty: 4, unitCents: 1250 })).toBe(5000);
  });
  it("totaux par pièce, équipements, main d'œuvre et général", () => {
    const q = draft();
    expect(sectionTotal(q.sections[0])).toBe(5000 + 2488 + 20000);
    expect(equipmentTotal(q)).toBe(7488);
    expect(labourTotal(q)).toBe(25000);
    expect(quoteTotal(q)).toBe(32488);
    expect(withTotal(q).totalCents).toBe(32488);
  });
  it("devis vide = 0", () => { expect(quoteTotal({ sections: [], globalLabourCents: 0 })).toBe(0); });
});

describe("création d'un devis", () => {
  it("une section par pièce non archivée, dans l'ordre ; client copié ; titre = projet", () => {
    const q = draft();
    expect(q.sections.map((s) => s.label)).toEqual(["Salon", "Cuisine"]);
    expect(q.sections[0].roomId).toBe("r1");
    expect(q.client).toMatchObject({ name: "Dupont", email: "d@x.fr", address: "1 rue A, 75001 Paris" });
    expect(q.title).toBe("Rénovation Dupont");
    expect(q.status).toBe("draft");
  });
  it("sans fiche client : repli sur le nom et l'adresse du projet", () => {
    const q = newQuote({ project, rooms: [], client: null, existingNumbers: [], today: "2026-12-10" });
    expect(q.client.name).toBe("Dupont");
    expect(q.client.email).toBe("");
  });
  it("numérotation DEV-AAAA-NNN par année", () => {
    expect(nextQuoteNumber([], "2026-12-10")).toBe("D202600001");
    expect(nextQuoteNumber(["DEV-2026-001", "DEV-2026-007", "DEV-2025-099"], "2026-01-02")).toBe("D202600008");
    expect(nextQuoteNumber(["D202600047", "DEV-2026-007"], "2026-05-02")).toBe("D202600048");
    expect(nextQuoteNumber(["D202600047"], "2027-01-02")).toBe("D202700001");
  });
  it("ligne depuis le catalogue : prix, unité et marque repris", () => {
    const l = lineFromEquipment({ id: "e", name: "Prise 2P+T", category: "", brand: "Legrand", reference: "", unit: "pièce", priceCents: 990, description: "", archived: false });
    expect(l).toMatchObject({ equipmentId: "e", name: "Prise 2P+T — Legrand", unitCents: 990, qty: 1 });
  });
});

describe("validation", () => {
  it("devis valide", () => { expect(validateQuote(draft())).toEqual({}); });
  it("titre, pièces, quantité et nom de ligne contrôlés", () => {
    const q = draft();
    expect(validateQuote({ ...q, title: " " }).title).toBeTruthy();
    expect(validateQuote({ ...q, sections: [] }).sections).toBeTruthy();
    const bad = draft(); bad.sections[0].lines[0].qty = 0;
    expect(validateQuote(bad).lines).toBeTruthy();
    const bad2 = draft(); bad2.sections[0].lines[0].name = "";
    expect(validateQuote(bad2).lines).toBeTruthy();
    const bad3 = draft(); bad3.sections[0].lines[0].qty = 1.234;
    expect(validateQuote(bad3).lines).toBeTruthy();
  });
  it("section sans ligne acceptée", () => {
    const q = draft(); q.sections.push(emptySection("Garage"));
    expect(validateQuote(q)).toEqual({});
  });
});

describe("quantités", () => {
  it("parseQty accepte virgule/point, 2 décimales max, > 0", () => {
    expect(parseQty("12,5")).toBe(12.5);
    expect(parseQty("3")).toBe(3);
    expect(parseQty("0")).toBeNull();
    expect(parseQty("1,234")).toBeNull();
    expect(parseQty("abc")).toBeNull();
    expect(parseQty("-2")).toBeNull();
  });
  it("formatQty", () => { expect(formatQty(2)).toBe("2"); expect(formatQty(12.5)).toBe("12,5"); });
});

describe("devis repris du projet", () => {
  it("les prestations saisies par pièce (niveau, lignes, main d'œuvre) sont reprises dans le devis", () => {
    const l = { id: "x", equipmentId: "e1", name: "Installation prise", description: "fourniture et pose", unit: "pièce", qty: 3, unitCents: 8000 };
    const q = newQuote({ project, rooms: [room("r2", "Cuisine", 2), room("r1", "Salon", 1)], client, existingNumbers: [], today: "2026-12-10",
      plan: { r1: { zone: "Étage", lines: [l], labourLabel: "Pose", labourCents: 5000 } } });
    expect(q.sections.map((s) => s.label)).toEqual(["Salon", "Cuisine"]);
    expect(q.sections[0]).toMatchObject({ zone: "Étage", labourLabel: "Pose", labourCents: 5000 });
    expect(q.sections[0].lines[0]).toMatchObject({ name: "Installation prise", qty: 3, unitCents: 8000, description: "fourniture et pose" });
    expect(q.sections[0].lines[0].id).not.toBe("x");
    expect(q.sections[1].lines).toHaveLength(0);
    expect(quoteTotal(q)).toBe(3 * 8000 + 5000);
  });
});

describe("e-mail et fichier", () => {
  const q = { ...draft(), totalCents: 32488 };
  it("nom de fichier sans accents ni caractères spéciaux", () => {
    expect(quoteFileName({ number: "DEV-2026-001", client: { ...q.client, name: "Éric & Fils" } })).toBe("DEV-2026-001-Eric-Fils.pdf");
  });
  it("objet et corps mentionnent numéro, titre et total TTC", () => {
    expect(mailSubject(q)).toContain("D202600001");
    const body = mailBody({ ...q, number: "DEV-2026-001" }, "Djince");
    expect(body).toContain("324,88");
    expect(body).toContain("Bonjour Dupont");
    expect(body.endsWith("Djince")).toBe(true);
  });
  it("mailto encodé", () => {
    const l = mailtoLink("a+b@x.fr", "Devis é", "Ligne 1\nLigne 2");
    expect(l.startsWith("mailto:a%2Bb%40x.fr?subject=")).toBe(true);
    expect(l).toContain("%0A");
  });
});
