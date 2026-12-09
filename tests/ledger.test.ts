import { describe, expect, it } from "vitest";
import {
  adjustmentNeeded, bySource, computeCharge, history, ledgerToCsv, parsePercent, sourceBalance, totals, type LedgerEntry,
} from "@/lib/ledger";

const e = (o: Partial<LedgerEntry>): LedgerEntry => ({
  id: "x", sourceType: "project", sourceId: "p1", sourceName: "Villa", kind: "charge", date: "2026-12-01", billedAmount: 0, materialAmount: 0, baseAmount: 0, percent: 2, amount: 0, note: "", createdAt: 1, ...o,
});

describe("calcul des frais", () => {
  it("2 % du TTC hors matériel quand le matériel est inclus", () => {
    expect(computeCharge(1000000, 300000, true, 2)).toEqual({ billedAmount: 1000000, materialAmount: 300000, baseAmount: 700000, percent: 2, amount: 14000 });
  });
  it("matériel ignoré si non inclus ; pourcentage modifiable", () => {
    expect(computeCharge(1000000, 300000, false, 2).amount).toBe(20000);
    expect(computeCharge(1000000, 0, false, 2.5).amount).toBe(25000);
    expect(computeCharge(1000000, 0, false, 0).amount).toBe(0);
  });
  it("jamais négatif, matériel supérieur au total", () => expect(computeCharge(100000, 900000, true, 2)).toMatchObject({ materialAmount: 100000, baseAmount: 0, amount: 0 }));
});

describe("pourcentage", () => {
  it.each([["2", 2], ["2,5", 2.5], ["2.25 %", 2.25], ["0", 0], ["100", 100]])("%s → %s", (i, o) => expect(parsePercent(i)).toBe(o));
  it.each(["", "abc", "-1", "101", "2,555", "1e2"])("invalide : %s", (i) => expect(parsePercent(i)).toBeNull());
});

describe("grand livre", () => {
  const entries = [
    e({ id: "1", amount: 14000, date: "2026-12-01" }),
    e({ id: "2", sourceId: "p2", sourceName: "Atelier", amount: 5000, date: "2026-12-03" }),
    e({ id: "3", kind: "reversal", amount: -14000, date: "2026-12-04", createdAt: 3 }),
    e({ id: "4", kind: "charge", amount: 12000, date: "2026-12-05", createdAt: 4 }),
    e({ id: "5", sourceType: "account", sourceId: "maintenance", sourceName: "Maintenance Application", kind: "payment", amount: -3000, date: "2026-12-06" }),
  ];
  it("solde par projet : charge, annulation, nouvelle charge", () => {
    expect(sourceBalance(entries, "project", "p1")).toBe(12000);
    expect(sourceBalance(entries, "project", "p2")).toBe(5000);
  });
  it("totaux : cumulés, réglés, reste dû", () => expect(totals(entries)).toEqual({ accrued: 17000, paid: 3000, due: 14000 }));
  it("une ligne par projet (hors règlements), triée par nom", () => {
    const rows = bySource(entries);
    expect(rows.map((r) => [r.sourceName, r.amount])).toEqual([["Atelier", 5000], ["Villa", 12000]]);
  });
  it("écart de recalcul", () => {
    expect(adjustmentNeeded(12000, 14000)).toBe(2000);
    expect(adjustmentNeeded(12000, 12000)).toBe(0);
    expect(adjustmentNeeded(12000, 9000)).toBe(-3000);
  });
  it("historique : récent d'abord, filtrable", () => {
    expect(history(entries).map((x) => x.id)).toEqual(["5", "4", "3", "2", "1"]);
    expect(history(entries, { sourceType: "project", sourceId: "p2" }).map((x) => x.id)).toEqual(["2"]);
  });
  it("export CSV", () => {
    const csv = ledgerToCsv([e({ billedAmount: 1000000, materialAmount: 300000, baseAmount: 700000, amount: 14000, note: "Projet facturé" })]).replace("﻿", "").split("\r\n");
    expect(csv[0]).toContain("Base (€)");
    expect(csv[1]).toBe("2026-12-01;Frais calculés;Projet;Villa;10000,00;3000,00;7000,00;2;140,00;Projet facturé");
  });
});
