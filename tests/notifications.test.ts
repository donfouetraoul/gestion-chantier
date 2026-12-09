import { describe, expect, it } from "vitest";
import {
  bucketFor, buildReminders, daysBetween, emptySources, isEmailDay, parseReadSet, planEmails, pruneRead, recipientsOf, remindersFor, todayParis, type Person, type Sources,
} from "@/lib/notifications";

const TODAY = "2026-12-09";
const contract = { id: "k1", equipment: "Chaudière", clientName: "Dupont", address: "1 rue A", technicianId: "w1", status: "active", archived: false };
const iv = (id: string, plannedDate: string, extra = {}) => ({ id, contractId: "k1", technicianId: "w1", plannedDate, status: "planned", ...extra });
const src = (over: Partial<Sources> = {}): Sources => ({ ...emptySources(), contracts: [contract], ...over });
const people: Person[] = [
  { uid: "a1", email: "Admin@x.fr", displayName: "Djince", role: "admin", active: true },
  { uid: "s1", email: "super@x.fr", displayName: "Super", role: "superadmin", active: true },
  { uid: "m1", email: "mgr@x.fr", displayName: "Marie", role: "manager", active: true },
  { uid: "w1", email: "walid@x.fr", displayName: "Walid", role: "worker", active: true },
  { uid: "w2", email: "paul@x.fr", displayName: "Paul", role: "worker", active: true },
  { uid: "w3", email: "off@x.fr", displayName: "Off", role: "admin", active: false },
];

describe("dates et paliers", () => {
  it("daysBetween", () => {
    expect(daysBetween("2026-12-09", "2026-12-16")).toBe(7);
    expect(daysBetween("2026-12-09", "2026-12-08")).toBe(-1);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
  it("paliers", () => {
    expect([-3, 0, 1, 2, 7, 8].map(bucketFor)).toEqual(["late", "J", "J-1", "J-7", "J-7", null]);
  });
  it("e-mails uniquement à 7 j, 1 j, jour J", () => {
    expect([8, 7, 6, 3, 2, 1, 0, -1].filter(isEmailDay)).toEqual([7, 1, 0]);
  });
  it("todayParis : fuseau de Paris (23h30 UTC = lendemain à Paris en hiver)", () => {
    expect(todayParis(new Date("2026-12-09T23:30:00Z"))).toBe("2026-12-10");
    expect(todayParis(new Date("2026-12-09T10:00:00Z"))).toBe("2026-12-09");
  });
});

describe("construction des rappels", () => {
  it("intervention à 7 jours, demain, aujourd'hui, en retard ; au-delà de 7 jours rien", () => {
    const r = buildReminders(src({ interventions: [iv("a", "2026-12-16"), iv("b", "2026-12-10"), iv("c", "2026-12-09"), iv("d", "2026-12-01"), iv("e", "2026-12-17")] }), TODAY);
    expect(r.map((x) => [x.sourceKey, x.bucket])).toEqual([["iv:d", "late"], ["iv:c", "J"], ["iv:b", "J-1"], ["iv:a", "J-7"]]);
    expect(r[1].body).toContain("aujourd'hui");
    expect(r[0].body).toContain("en retard de 8 jours");
  });
  it("ignore les interventions réalisées, annulées, ou d'un contrat terminé/archivé", () => {
    const base = [iv("a", "2026-12-10", { status: "done" }), iv("b", "2026-12-10", { status: "cancelled" })];
    expect(buildReminders(src({ interventions: base }), TODAY)).toEqual([]);
    expect(buildReminders(src({ interventions: [iv("a", "2026-12-10")], contracts: [{ ...contract, status: "ended" }] }), TODAY)).toEqual([]);
    expect(buildReminders(src({ interventions: [iv("a", "2026-12-10")], contracts: [{ ...contract, archived: true }] }), TODAY)).toEqual([]);
  });
  it("échéances de contrat et de projet : seulement les impayées", () => {
    const r = buildReminders(src({
      contractSchedules: { k1: [{ dueDate: "2026-12-10", amount: 4000, paidAt: "" }, { dueDate: "2026-12-10", amount: 100, paidAt: "2026-12-01" }] },
      projects: [{ id: "p1", name: "Villa", archived: false }, { id: "p2", name: "Vieux", archived: true }],
      projectInstallments: { p1: [{ dueDate: "2026-12-12", amount: 70000, paid: false }, { dueDate: "2026-12-12", amount: 1, paid: true }], p2: [{ dueDate: "2026-12-12", amount: 5, paid: false }] },
    }), TODAY);
    expect(r.map((x) => x.sourceKey)).toEqual(["cd:k1:2026-12-10", "pd:p1:2026-12-12"]);
    expect(r[0].body).toContain("40,00");
    expect(r.every((x) => x.financial)).toBe(true);
  });
  it("la clé change de palier : le rappel réapparaît à J-1", () => {
    const a = buildReminders(src({ interventions: [iv("a", "2026-12-14")] }), TODAY)[0];
    const b = buildReminders(src({ interventions: [iv("a", "2026-12-14")] }), "2026-12-13")[0];
    expect(a.sourceKey).toBe(b.sourceKey);
    expect(a.key).not.toBe(b.key);
  });
});

describe("qui voit quoi", () => {
  const all = buildReminders(src({
    interventions: [iv("a", "2026-12-10"), iv("b", "2026-12-10", { technicianId: "w2" })],
    contractSchedules: { k1: [{ dueDate: "2026-12-10", amount: 4000, paidAt: "" }] },
  }), TODAY);
  it("technicien : uniquement ses interventions, aucun montant", () => {
    expect(remindersFor(all, { uid: "w1", role: "worker" }).map((r) => r.sourceKey)).toEqual(["iv:a"]);
  });
  it("chef de chantier : toutes les interventions, pas les échéances", () => {
    expect(remindersFor(all, { uid: "m1", role: "manager" }).map((r) => r.kind)).toEqual(["intervention", "intervention"]);
  });
  it("administrateur : tout", () => {
    expect(remindersFor(all, { uid: "a1", role: "admin" })).toHaveLength(3);
  });
});

describe("e-mails du job quotidien", () => {
  const reminders = buildReminders(src({
    interventions: [iv("a", "2026-12-10")],
    contractSchedules: { k1: [{ dueDate: "2026-12-10", amount: 4000, paidAt: "" }] },
  }), TODAY);
  it("destinataires : technicien + administrateurs actifs ; jamais le super administrateur ni le chef de chantier", () => {
    const iR = reminders.find((r) => r.kind === "intervention")!;
    expect(recipientsOf(iR, people).map((p) => p.uid).sort()).toEqual(["a1", "w1"]);
    const fR = reminders.find((r) => r.financial)!;
    expect(recipientsOf(fR, people).map((p) => p.uid)).toEqual(["a1"]);
  });
  it("un e-mail par rappel et destinataire, avec lien vers l'application", () => {
    const plans = planEmails(reminders, people, new Set(), "https://app.test");
    expect(plans).toHaveLength(3);
    expect(plans[0].text).toContain("https://app.test/maintenance");
    expect(plans.every((p) => p.subject.startsWith("Rappel — "))).toBe(true);
  });
  it("idempotent : déjà envoyés = aucun doublon", () => {
    const first = planEmails(reminders, people, new Set(), "u");
    expect(planEmails(reminders, people, new Set(first.map((p) => p.key)), "u")).toEqual([]);
    expect(planEmails(reminders, people, new Set([first[0].key]), "u")).toHaveLength(2);
  });
  it("pas d'e-mail entre les paliers (à 3 jours) ni en retard", () => {
    expect(planEmails(buildReminders(src({ interventions: [iv("a", "2026-12-12"), iv("b", "2026-12-01")] }), TODAY), people, new Set(), "u")).toEqual([]);
  });
});

describe("« lu » mémorisé", () => {
  it("parse robuste et nettoyage des clés périmées", () => {
    expect([...parseReadSet("n'importe quoi")]).toEqual([]);
    expect([...parseReadSet('["a",3,"b"]')]).toEqual(["a", "b"]);
    const cur = buildReminders(src({ interventions: [iv("a", "2026-12-10")] }), TODAY);
    expect(pruneRead(new Set([cur[0].key, "vieux"]), cur)).toEqual([cur[0].key]);
  });
});
