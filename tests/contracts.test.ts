import { describe, expect, it } from "vitest";
import {
  addPeriod, buildSchedule, historyOf, isOverdue, nextAfterClose, nextIntervention, normalizeContract, plannedList, scheduleSummary,
  validateContract, validateContractFinance, emptyContract, type Intervention,
} from "@/lib/contracts";

const iv = (id: string, date: string, status: Intervention["status"] = "planned", contractId = "k1"): Intervention =>
  ({ id, contractId, technicianId: "w1", plannedDate: date, status, reportNotes: "", doneAt: "", previousId: "" });

describe("addPeriod", () => {
  it("+1 an", () => expect(addPeriod("2026-12-15", "annual")).toBe("2027-12-15"));
  it("+1 an depuis le 29 février → 28 février", () => expect(addPeriod("2028-02-29", "annual")).toBe("2029-02-28"));
  it("+1 mois, passage d'année", () => expect(addPeriod("2026-12-15", "monthly")).toBe("2027-01-15"));
  it("+1 mois : 31 janvier → fin février (bissextile ou non)", () => {
    expect(addPeriod("2027-01-31", "monthly")).toBe("2027-02-28");
    expect(addPeriod("2028-01-31", "monthly")).toBe("2028-02-29");
  });
  it("date invalide → chaîne vide", () => expect(addPeriod("2026-13-40", "annual")).toBe(""));
});

describe("validation", () => {
  it("champs obligatoires", () => {
    const e = validateContract(emptyContract());
    expect(Object.keys(e).sort()).toEqual(["clientId", "equipment", "firstDate"]);
  });
  it("contrat valide", () => {
    expect(validateContract({ ...emptyContract(), clientId: "c1", equipment: "Chaudière", firstDate: "2026-12-15" })).toEqual({});
  });
  it("normalise : pas de nom de technicien sans technicien", () => {
    expect(normalizeContract({ ...emptyContract(), equipment: " X ", technicianName: "Paul" }).technicianName).toBe("");
  });
});

describe("échéancier", () => {
  it("annuel : une ligne", () => expect(buildSchedule(48000, "annual", "2026-12-15")).toEqual([{ dueDate: "2026-12-15", amount: 48000, paidAt: "" }]));
  it("mensuel : 12 lignes dont la somme égale le prix (reste sur la 1re)", () => {
    const s = buildSchedule(10001, "monthly", "2026-01-31");
    expect(s).toHaveLength(12);
    expect(s.reduce((a, x) => a + x.amount, 0)).toBe(10001);
    expect(s[0].amount).toBe(838); // 833 + reste 5
    expect(s[1].amount).toBe(833);
    expect(s[1].dueDate).toBe("2026-02-28");
    expect(s[11].dueDate).toBe("2026-12-31");
  });
  it("personnalisé : trié par date, total = prix", () => {
    const s = buildSchedule(30000, "schedule", "", [{ dueDate: "2027-01-01", amount: 10000, paidAt: "" }, { dueDate: "2026-06-01", amount: 20000, paidAt: "" }]);
    expect(s.map((x) => x.dueDate)).toEqual(["2026-06-01", "2027-01-01"]);
    expect(validateContractFinance({ annualPrice: 30000, paymentMode: "schedule", schedule: s })).toBeNull();
    expect(validateContractFinance({ annualPrice: 40000, paymentMode: "schedule", schedule: s })).toMatch(/total/);
  });
  it("personnalisé sans ligne → erreur ; montant nul → erreur", () => {
    expect(validateContractFinance({ annualPrice: 0, paymentMode: "schedule", schedule: [] })).toMatch(/au moins/);
    expect(validateContractFinance({ annualPrice: 100, paymentMode: "schedule", schedule: [{ dueDate: "2026-01-01", amount: 0, paidAt: "" }] })).toMatch(/positif/);
  });
  it("synthèse", () => {
    expect(scheduleSummary([{ dueDate: "a", amount: 100, paidAt: "2026-01-01" }, { dueDate: "b", amount: 50, paidAt: "" }])).toEqual({ total: 150, paid: 100, remaining: 50 });
  });
});

describe("interventions et chaînage", () => {
  const list = [iv("a", "2027-03-01"), iv("b", "2026-12-15"), iv("c", "2026-01-01", "done"), iv("d", "2026-11-01", "planned", "k2")];
  it("prochaine intervention d'un contrat", () => expect(nextIntervention(list, "k1")?.id).toBe("b"));
  it("liste prévue triée, sans réalisées", () => expect(plannedList(list).map((i) => i.id)).toEqual(["d", "b", "a"]));
  it("historique du plus récent au plus ancien", () => expect(historyOf(list, "k1").map((i) => i.id)).toEqual(["a", "b", "c"]));
  it("retard", () => {
    expect(isOverdue(iv("x", "2026-12-01"), "2026-12-09")).toBe(true);
    expect(isOverdue(iv("x", "2026-12-09"), "2026-12-09")).toBe(false);
    expect(isOverdue(iv("x", "2026-12-01", "done"), "2026-12-09")).toBe(false);
  });
  it("clôture ⇒ suivante : annuelle +1 an, mensuelle +1 mois", () => {
    expect(nextAfterClose({ plannedDate: "2026-12-15" }, { frequency: "annual", status: "active", archived: false })).toBe("2027-12-15");
    expect(nextAfterClose({ plannedDate: "2026-12-15" }, { frequency: "monthly", status: "active", archived: false })).toBe("2027-01-15");
  });
  it("contrat terminé ou archivé : pas de suivante", () => {
    expect(nextAfterClose({ plannedDate: "2026-12-15" }, { frequency: "annual", status: "ended", archived: false })).toBeNull();
    expect(nextAfterClose({ plannedDate: "2026-12-15" }, { frequency: "annual", status: "active", archived: true })).toBeNull();
  });
});
