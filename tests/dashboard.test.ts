import { describe, expect, it } from "vitest";
import { compactEuros, costBreakdown, monthlySeries, niceMax, statusCounts, taskCounts, yearlySeries, yearsOf } from "@/lib/dashboard";

const tx = (type: "income" | "expense", amount: number, date: string) => ({ type, amount, date });

describe("séries mensuelles et annuelles", () => {
  const txs = [tx("income", 100000, "2026-01-15"), tx("expense", 30000, "2026-01-20"), tx("expense", 5000, "2026-03-01"), tx("income", 7000, "2025-12-31"), tx("expense", 1, "date-invalide")];
  it("12 mois, revenus et dépenses séparés, autres années ignorées", () => {
    const s = monthlySeries(txs, 2026);
    expect(s).toHaveLength(12);
    expect(s[0]).toMatchObject({ label: "janv.", income: 100000, expense: 30000 });
    expect(s[2].expense).toBe(5000);
    expect(s.reduce((a, p) => a + p.income, 0)).toBe(100000);
  });
  it("par année, triées, dates invalides ignorées", () => {
    expect(yearlySeries(txs)).toEqual([{ label: "2025", income: 7000, expense: 0 }, { label: "2026", income: 100000, expense: 35000 }]);
  });
  it("années proposées : récentes d'abord, année en cours toujours présente", () => {
    expect(yearsOf(txs, 2027)).toEqual([2027, 2026, 2025]);
    expect(yearsOf([], 2026)).toEqual([2026]);
  });
});

describe("compteurs", () => {
  it("tâches : retard = non terminée, avec date dépassée", () => {
    const c = taskCounts([
      { status: "todo", dueDate: "2026-12-01" }, { status: "in_progress", dueDate: "" }, { status: "blocked", dueDate: "2026-12-09" },
      { status: "done", dueDate: "2026-11-01" }, { status: "in_progress", dueDate: "2026-12-08" },
    ], "2026-12-09");
    expect(c).toEqual({ total: 5, todo: 1, inProgress: 2, blocked: 1, done: 1, late: 2 });
  });
  it("projets par statut : archivés exclus, ordre respecté", () => {
    const r = statusCounts([{ status: "draft" }, { status: "done" }, { status: "done", archived: true }, { status: "done" }], ["draft", "done", "invoiced"] as const);
    expect(r).toEqual([{ status: "draft", count: 1 }, { status: "done", count: 2 }, { status: "invoiced", count: 0 }]);
  });
  it("répartition des coûts", () => {
    expect(costBreakdown({ materialCost: 1, laborCost: 2, otherCost: 3 }).map((c) => c.value)).toEqual([1, 2, 3]);
  });
});

describe("axes", () => {
  it("montants compacts", () => {
    expect(compactEuros(0)).toBe("0 €");
    expect(compactEuros(45000)).toBe("450 €");
    expect(compactEuros(120000)).toBe("1,2 k€");
    expect(compactEuros(250000000)).toBe("2,5 M€");
    expect(compactEuros(-120000)).toBe("−1,2 k€");
  });
  it("valeur maximale d'axe arrondie", () => {
    expect(niceMax(0)).toBe(100);
    expect(niceMax(130)).toBe(200);
    expect(niceMax(2300)).toBe(2500);
    expect(niceMax(100000)).toBe(100000);
    expect(niceMax(100001)).toBe(200000);
  });
});
