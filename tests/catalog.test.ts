import { describe, expect, it } from "vitest";
import { CATEGORIES, STARTER_EQUIPMENT, missingStarter, emptyEquipment, filterEquipment, normalizeEquipment, validateEquipment, type Equipment } from "@/lib/catalog";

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
  it("liste de départ riche : toutes les catégories couvertes, pas de doublon, catégories connues", () => {
    expect(STARTER_EQUIPMENT.length).toBeGreaterThan(150);
    for (const c of CATEGORIES) expect(STARTER_EQUIPMENT.some((e) => e.category === c)).toBe(true);
    const keys = STARTER_EQUIPMENT.map((e) => `${e.name}|${e.brand}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const e of STARTER_EQUIPMENT) expect(CATEGORIES).toContain(e.category);
  });
  it("missingStarter : n'ajoute pas ce qui existe déjà (sans accents ni casse)", () => {
    expect(missingStarter([])).toHaveLength(STARTER_EQUIPMENT.length);
    const first = STARTER_EQUIPMENT[0];
    expect(missingStarter([{ name: first.name.toUpperCase(), brand: first.brand }])).toHaveLength(STARTER_EQUIPMENT.length - 1);
    expect(missingStarter(STARTER_EQUIPMENT)).toHaveLength(0);
  });
});
