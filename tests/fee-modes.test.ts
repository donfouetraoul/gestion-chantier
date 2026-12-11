import { describe, expect, it } from "vitest";
import { duePeriods, flatDate, flatEntryId, missingPeriods, parseFeeSettings } from "@/lib/ledger";

describe("forfait : périodes dues", () => {
  it("mensuel : du mois de départ au mois courant inclus, y compris à cheval sur l'année", () => {
    expect(duePeriods("monthly", "2026-11", "2027-01-15")).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(duePeriods("monthly", "2026-12", "2026-12-31")).toEqual(["2026-12"]);
  });
  it("annuel : une période par année depuis l'année de départ", () => {
    expect(duePeriods("annual", "2025-06", "2027-02-01")).toEqual(["2025", "2026", "2027"]);
  });
  it("pourcentage, départ vide ou futur : rien", () => {
    expect(duePeriods("percent", "2026-01", "2026-12-01")).toEqual([]);
    expect(duePeriods("monthly", "", "2026-12-01")).toEqual([]);
    expect(duePeriods("monthly", "2027-01", "2026-12-01")).toEqual([]);
  });
  it("plafonné à 120 périodes", () => { expect(duePeriods("monthly", "2000-01", "2026-12-01")).toHaveLength(120); });
  it("manquantes = dues moins déjà inscrites (idempotent)", () => {
    const have = [{ sourceId: "forfait", dueDate: "2026-11" }, { sourceId: "p1", dueDate: "2026-12" }];
    expect(missingPeriods("monthly", "2026-11", "2027-01-01", have)).toEqual(["2026-12", "2027-01"]);
    expect(missingPeriods("monthly", "2026-11", "2026-11-30", have)).toEqual([]);
  });
  it("identifiant et date d'écriture", () => {
    expect(flatEntryId("2026-12")).toBe("f_2026-12");
    expect(flatDate("2026-12")).toBe("2026-12-01");
    expect(flatDate("2026")).toBe("2026-01-01");
  });
  it("lecture des réglages : valeurs par défaut sûres", () => {
    expect(parseFeeSettings(undefined)).toEqual({ mode: "percent", percent: 2, flatAmount: 0, start: "" });
    expect(parseFeeSettings({ feeMode: "annual", feeFlatAmount: 60000, feeStart: "2026-12", maintenancePercent: 3 })).toEqual({ mode: "annual", percent: 3, flatAmount: 60000, start: "2026-12" });
    expect(parseFeeSettings({ feeMode: "bidon", feeStart: "x" })).toMatchObject({ mode: "percent", start: "" });
  });
});
