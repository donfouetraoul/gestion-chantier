import { describe, expect, it } from "vitest";
import {
  allowedTransitions, applyStatusChange, duplicateProjectName, emptyFinance, emptyProject, filterProjects, financeSummary,
  formatDateFr, isIsoDate, isLate, normalizeProject, todayIso, validateFinance, validateProject, type Project,
} from "@/lib/projects";
import { parseAmountCents } from "@/lib/money";
import { parseProject } from "@/lib/projectsDb";

const valid = { ...emptyProject(), name: "Maison Dupont", clientId: "c1" };

describe("dates", () => {
  it("isIsoDate refuse les dates impossibles", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("26-02-28")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
  it("todayIso utilise la date locale et formatDateFr l'affiche en français", () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(formatDateFr("2026-12-08")).toBe("08/12/2026");
    expect(formatDateFr("")).toBe("—");
  });
});

describe("transitions de statut", () => {
  it("cycle normal pour le chef de chantier", () => {
    expect(allowedTransitions("draft", "manager")).toEqual(["planned", "in_progress"]);
    expect(allowedTransitions("in_progress", "manager")).toEqual(["done", "suspended"]);
  });
  it("« Facturé » réservé à l'admin, dans les deux sens", () => {
    expect(allowedTransitions("done", "manager")).not.toContain("invoiced");
    expect(allowedTransitions("done", "admin")).toContain("invoiced");
    expect(allowedTransitions("invoiced", "manager")).toEqual([]);
    expect(allowedTransitions("invoiced", "admin")).toEqual(["done"]);
  });
  it("l'intervenant ne change jamais le statut manuellement", () => {
    for (const s of ["draft", "planned", "in_progress", "suspended", "done", "invoiced"] as const) {
      expect(allowedTransitions(s, "worker")).toEqual([]);
    }
  });
});

describe("applyStatusChange (dates automatiques)", () => {
  const base = { status: "planned" as const, startDate: "", actualEndDate: "" };
  it("démarrage : renseigne la date de début si vide, sinon la conserve", () => {
    expect(applyStatusChange(base, "in_progress", "2026-12-08").startDate).toBe("2026-12-08");
    expect(applyStatusChange({ ...base, startDate: "2026-11-01" }, "in_progress", "2026-12-08").startDate).toBe("2026-11-01");
  });
  it("terminé : fixe la fin réelle ; facturé la conserve", () => {
    const done = applyStatusChange({ ...base, status: "in_progress" }, "done", "2026-12-20");
    expect(done).toMatchObject({ status: "done", actualEndDate: "2026-12-20" });
    expect(applyStatusChange(done, "invoiced", "2027-01-05").actualEndDate).toBe("2026-12-20");
  });
  it("réouverture ou suspension : efface la fin réelle", () => {
    expect(applyStatusChange({ status: "done", startDate: "2026-11-01", actualEndDate: "2026-12-20" }, "in_progress", "2026-12-22").actualEndDate).toBe("");
  });
});

describe("isLate", () => {
  it("en retard seulement si non terminé et fin prévue dépassée", () => {
    expect(isLate({ status: "in_progress", plannedEndDate: "2026-12-01" }, "2026-12-08")).toBe(true);
    expect(isLate({ status: "done", plannedEndDate: "2026-12-01" }, "2026-12-08")).toBe(false);
    expect(isLate({ status: "in_progress", plannedEndDate: "2026-12-08" }, "2026-12-08")).toBe(false);
    expect(isLate({ status: "draft", plannedEndDate: "2026-01-01" }, "2026-12-08")).toBe(false);
    expect(isLate({ status: "in_progress", plannedEndDate: "" }, "2026-12-08")).toBe(false);
  });
});

describe("validateProject", () => {
  it("exige nom et client", () => {
    const e = validateProject(emptyProject());
    expect(e.name).toBeDefined();
    expect(e.clientId).toBeDefined();
    expect(validateProject(valid)).toEqual({});
  });
  it("contrôle les dates et leur cohérence", () => {
    expect(validateProject({ ...valid, startDate: "2026-13-01" }).startDate).toBeDefined();
    expect(validateProject({ ...valid, startDate: "2026-05-10", plannedEndDate: "2026-05-01" }).plannedEndDate).toBeDefined();
    expect(validateProject({ ...valid, startDate: "2026-05-10", actualEndDate: "2026-05-01" }).actualEndDate).toBeDefined();
    expect(validateProject({ ...valid, startDate: "2026-05-10", plannedEndDate: "2026-05-10" })).toEqual({});
  });
});

describe("normalizeProject", () => {
  it("ne garde que les champs autorisés (aucun champ interne ne part vers Firestore)", () => {
    const polluted = { ...valid, id: "x", progress: 50, archived: true, managerIds: ["a"], name: "  A  ", memberIds: ["u", "u", "v"] };
    const n = normalizeProject(polluted as never) as unknown as Record<string, unknown>;
    expect(n.id).toBeUndefined();
    expect(n.progress).toBeUndefined();
    expect(n.archived).toBeUndefined();
    expect(n.managerIds).toBeUndefined();
    expect(n.name).toBe("A");
    expect(n.memberIds).toEqual(["u", "v"]);
  });
  it("copie : nom sans empilement", () => {
    expect(duplicateProjectName("A (copie)")).toBe("A (copie)");
    expect(duplicateProjectName("A")).toBe("A (copie)");
  });
});

describe("montants et finance", () => {
  it("parseAmountCents accepte espaces, virgule, € ; rejette le reste", () => {
    expect(parseAmountCents("12 500,50 €")).toBe(1250050);
    expect(parseAmountCents("12 500")).toBe(1250000);
    expect(parseAmountCents("0,1")).toBe(10);
    for (const bad of ["", "-1", "1,234", "abc", "100000000"]) expect(parseAmountCents(bad)).toBeNull();
  });
  it("validateFinance : acompte ≤ facturé, échéances valides, total ≤ facturé", () => {
    const f = { billedAmount: 100000, materialAmount: 0, depositAmount: 30000, installments: [{ dueDate: "2026-12-31", amount: 70000, paid: false }] };
    expect(validateFinance(f)).toBeNull();
    expect(validateFinance({ ...f, depositAmount: 200000 })).toMatch(/acompte/i);
    expect(validateFinance({ ...f, installments: [{ dueDate: "", amount: 10, paid: false }] })).toMatch(/date/);
    expect(validateFinance({ ...f, installments: [{ dueDate: "2026-12-31", amount: 0, paid: false }] })).toMatch(/montant/);
    expect(validateFinance({ ...f, installments: [{ dueDate: "2026-12-31", amount: 70001, paid: false }] })).toMatch(/dépassent/);
    expect(validateFinance(emptyFinance())).toBeNull();
  });
  it("financeSummary : reçu = acompte + échéances payées", () => {
    const s = financeSummary({
      billedAmount: 100000, materialAmount: 0, depositAmount: 30000,
      installments: [{ dueDate: "2026-12-01", amount: 30000, paid: true }, { dueDate: "2027-01-01", amount: 20000, paid: false }],
    });
    expect(s).toEqual({ received: 60000, outstanding: 40000, unscheduled: 20000 });
  });
});

describe("filtres et lecture Firestore", () => {
  const mk = (name: string, extra: Partial<Project> = {}): Project => ({
    ...emptyProject(), id: name, name, clientName: "Client", managerIds: [], progress: 0, archived: false, ...extra,
  });
  const list = [mk("B", { startDate: "2026-01-01", city: "Lyon" }), mk("A", { startDate: "2026-06-01", status: "in_progress" }), mk("Old", { archived: true })];
  it("masque les archivés, filtre statut/recherche, trie du plus récent au plus ancien", () => {
    expect(filterProjects(list, { query: "", status: "all", showArchived: false }).map((p) => p.name)).toEqual(["A", "B"]);
    expect(filterProjects(list, { query: "", status: "in_progress", showArchived: false })).toHaveLength(1);
    expect(filterProjects(list, { query: "lyon", status: "all", showArchived: false })[0].name).toBe("B");
    expect(filterProjects(list, { query: "", status: "all", showArchived: true })).toHaveLength(3);
  });
  it("parseProject : valeurs par défaut sûres", () => {
    const p = parseProject("i", { name: "X", status: "zzz", memberIds: ["a", 5], materialIncluded: false });
    expect(p).toMatchObject({ status: "draft", memberIds: ["a"], materialIncluded: false, progress: 0, archived: false });
  });
});
