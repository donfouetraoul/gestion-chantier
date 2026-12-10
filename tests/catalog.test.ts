import { describe, expect, it } from "vitest";
import { STARTER_EQUIPMENT, emptyEquipment, filterEquipment, normalizeEquipment, validateEquipment, type Equipment } from "@/lib/catalog";

const item = (o: Partial<Equipment>): Equipment => ({ id: "1", name: "X", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 100, archived: false, ...o });

describe("catalogue", () => {
  it("valide : nom obligatoire, prix entier positif", () => {
    expect(validateEquipment(emptyEquipment()).name).toBeTruthy();
    expect(validateEquipment({ ...emptyEquipment(), name: "Prise", priceCents: -1 }).priceCents).toBeTruthy();
    expect(validateEquipment({ ...emptyEquipment(), name: "Prise", priceCents: 12.5 }).priceCents).toBeTruthy();
    expect(validateEquipment({ ...emptyEquipment(), name: "Prise", priceCents: 1250 })).toEqual({});
  });
  it("normalise les espaces", () => {
    expect(normalizeEquipment({ ...emptyEquipment(), name: "  Prise  ", brand: " Legrand " }).name).toBe("Prise");
  });
  it("recherche sans accents ni casse, sur nom et marque", () => {
    const l = [item({ id: "a", name: "Câble 2,5 mm²" }), item({ id: "b", name: "Prise", brand: "Legrand" })];
    expect(filterEquipment(l, { query: "cable" }).map((i) => i.id)).toEqual(["a"]);
    expect(filterEquipment(l, { query: "LEGRAND" }).map((i) => i.id)).toEqual(["b"]);
  });
  it("masque les archivés sauf demande, filtre par catégorie", () => {
    const l = [item({ id: "a", archived: true }), item({ id: "b", category: "Câbles" })];
    expect(filterEquipment(l, {}).map((i) => i.id)).toEqual(["b"]);
    expect(filterEquipment(l, { showArchived: true })).toHaveLength(2);
    expect(filterEquipment(l, { category: "Câbles", showArchived: true }).map((i) => i.id)).toEqual(["b"]);
  });
  it("liste de départ : tous valides, prix à 0 (aucun prix inventé)", () => {
    for (const e of STARTER_EQUIPMENT) { expect(validateEquipment(e)).toEqual({}); expect(e.priceCents).toBe(0); }
    expect(STARTER_EQUIPMENT.some((e) => e.brand === "Thermor")).toBe(true);
  });
});
