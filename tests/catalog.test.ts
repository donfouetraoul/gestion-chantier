import { describe, expect, it } from "vitest";
import { CATEGORIES, STARTER_EQUIPMENT, STARTER_PRESTATIONS, missingStarter, emptyEquipment, filterEquipment, normalizeEquipment, validateEquipment, type Equipment } from "@/lib/catalog";

const item = (o: Partial<Equipment>): Equipment => ({ id: "1", name: "X", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 100, description: "", archived: false, ...o });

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
    for (const c of CATEGORIES.filter((c) => !c.startsWith("Prestations"))) expect(STARTER_EQUIPMENT.some((e) => e.category === c)).toBe(true);
    const keys = [...STARTER_PRESTATIONS, ...STARTER_EQUIPMENT].map((e) => `${e.name}|${e.brand}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const e of [...STARTER_PRESTATIONS, ...STARTER_EQUIPMENT]) expect(CATEGORIES).toContain(e.category);
  });
  it("missingStarter : n'ajoute pas ce qui existe déjà (sans accents ni casse)", () => {
    const all = STARTER_PRESTATIONS.length + STARTER_EQUIPMENT.length;
    expect(missingStarter([])).toHaveLength(all);
    const first = STARTER_EQUIPMENT[0];
    expect(missingStarter([{ name: first.name.toUpperCase(), brand: first.brand }])).toHaveLength(all - 1);
    expect(missingStarter([...STARTER_PRESTATIONS, ...STARTER_EQUIPMENT])).toHaveLength(0);
  });
  it("prestations de Djince : prix réels de ses devis, description pour le devis", () => {
    const by = (n: string) => STARTER_PRESTATIONS.find((p) => p.name === n)!;
    expect(by("Installation tableau électrique").priceCents).toBe(180000);
    expect(by("Installation spot").priceCents).toBe(7000);
    expect(by("Installation prise").description).toContain("16A");
    expect(by("Fourniture système de climatisation").priceCents).toBe(265000);
    expect(by("Prise en charge Consuel").priceCents).toBe(0);
    expect(STARTER_PRESTATIONS.every((p) => p.description.length > 0)).toBe(true);
  });
});
