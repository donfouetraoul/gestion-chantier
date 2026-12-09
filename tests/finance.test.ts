import { describe, expect, it } from "vitest";
import { emptyTransaction, formatPct, projectResult, sumResults, transactionsToCsv, validateTransaction, type Transaction } from "@/lib/finance";
import type { ProjectExternalLine } from "@/lib/externals";

const tx = (o: Partial<Transaction>): Transaction => ({ id: "t", projectId: "p1", type: "expense", category: "material", amount: 0, date: "2026-12-01", label: "", ...o });
const line = (o: Partial<ProjectExternalLine>): ProjectExternalLine => ({ id: "l", projectId: "p1", externalId: "e", externalName: "Paul", kind: "worker", label: "", amount: 0, paid: false, ...o });
const fin = { billedAmount: 1000000, depositAmount: 300000, materialAmount: 200000, installments: [{ dueDate: "2027-01-01", amount: 400000, paid: true }, { dueDate: "2027-02-01", amount: 300000, paid: false }] };
const P = { materialIncluded: true };

describe("résultat d'un projet", () => {
  it("CA, encaissé (acompte + échéances payées + revenus), reste à encaisser", () => {
    const r = projectResult(P, fin, [], [tx({ type: "income", category: "payment", amount: 50000 })]);
    expect(r.revenue).toBe(1000000);
    expect(r.received).toBe(300000 + 400000 + 50000);
    expect(r.outstanding).toBe(250000);
  });
  it("coûts : matériaux (dépenses + fournisseurs), main d'œuvre (saisie + intervenants), autres", () => {
    const r = projectResult(P, fin, [line({ amount: 150000 }), line({ kind: "supplier", amount: 40000, paid: true })], [
      tx({ category: "material", amount: 100000 }), tx({ category: "labor", amount: 20000 }), tx({ category: "transport", amount: 5000 }),
    ]);
    expect(r.materialCost).toBe(140000);
    expect(r.laborCost).toBe(170000);
    expect(r.otherCost).toBe(5000);
    expect(r.committed).toBe(315000);
    expect(r.margin).toBe(685000);
    expect(r.marginPct).toBe(68.5);
  });
  it("décaissé = dépenses + rémunérations payées ; trésorerie = encaissé − décaissé", () => {
    const r = projectResult(P, fin, [line({ amount: 150000, paid: true }), line({ amount: 50000 })], [tx({ amount: 100000 })]);
    expect(r.paidOut).toBe(250000);
    expect(r.cashBalance).toBe(700000 - 250000);
  });
  it("marge négative et CA nul", () => {
    const loss = projectResult(P, fin, [line({ amount: 1200000 })], []);
    expect(loss.margin).toBe(-200000);
    expect(loss.marginPct).toBe(-20);
    const none = projectResult(P, undefined, [], [tx({ amount: 1000 })]);
    expect(none.revenue).toBe(0);
    expect(none.marginPct).toBeNull();
    expect(formatPct(null)).toBe("—");
  });
  it("matériel prévu seulement si le projet inclut le matériel", () => {
    expect(projectResult(P, fin, [], []).materialBudget).toBe(200000);
    expect(projectResult({ materialIncluded: false }, fin, [], []).materialBudget).toBe(0);
  });
  it("totaux : la marge globale est recalculée, pas moyennée", () => {
    const a = projectResult(P, fin, [line({ amount: 500000 })], []);
    const b = projectResult(P, { ...fin, billedAmount: 100000, depositAmount: 0, materialAmount: 0, installments: [] }, [line({ amount: 50000 })], []);
    const s = sumResults([a, b]);
    expect(s.revenue).toBe(1100000);
    expect(s.committed).toBe(550000);
    expect(s.margin).toBe(550000);
    expect(s.marginPct).toBe(50);
  });
});

describe("validation d'une écriture", () => {
  const ok = { ...emptyTransaction("expense", "", "2026-12-09"), amount: "1 200,50" };
  it("valide : montant en centimes", () => expect(validateTransaction(ok)).toEqual({ error: null, cents: 120050 }));
  it("refuse montant nul/invalide, date invalide, revenu sans projet", () => {
    expect(validateTransaction({ ...ok, amount: "" }).error).toMatch(/montant/i);
    expect(validateTransaction({ ...ok, amount: "0" }).error).toMatch(/montant/i);
    expect(validateTransaction({ ...ok, amount: "abc" }).error).toMatch(/montant/i);
    expect(validateTransaction({ ...ok, date: "2026-13-45" }).error).toMatch(/date/i);
    expect(validateTransaction({ ...emptyTransaction("income", "", "2026-12-09"), amount: "100" }).error).toMatch(/projet/i);
    expect(validateTransaction({ ...emptyTransaction("income", "p1", "2026-12-09"), amount: "100" }).error).toBeNull();
    expect(validateTransaction({ ...ok, category: "payment" }).error).toMatch(/catégorie/i);
  });
});

describe("export CSV", () => {
  it("séparateur ;, virgule décimale, guillemets échappés, tri par date", () => {
    const csv = transactionsToCsv([
      tx({ id: "2", date: "2026-12-05", amount: 120050, label: 'Câbles "3G"; prises' }),
      tx({ id: "1", date: "2026-12-01", projectId: "", amount: 5000, category: "transport" }),
    ], () => "Villa Martin");
    const lines = csv.replace("﻿", "").split("\r\n");
    expect(lines[0]).toBe("Date;Type;Catégorie;Projet;Libellé;Montant TTC (€)");
    expect(lines[1]).toBe("2026-12-01;Dépense;Déplacement;Général;;50,00");
    expect(lines[2]).toBe('2026-12-05;Dépense;Matériaux;Villa Martin;"Câbles ""3G""; prises";1200,50');
  });
});
