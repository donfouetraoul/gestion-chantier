import { describe, expect, it } from "vitest";
import {
  canChangeStatus, emptyDraft, formatMinutes, groupMyTasks, isTaskLate, parseDuration, roomFromTasks, validateTaskDraft, type Task,
} from "@/lib/tasks";
import { LIBRARY, averageMinutes } from "@/lib/library";
import { fitSize } from "@/lib/image";

const t = (o: Partial<Task>): Task => ({
  id: "x", projectId: "p", roomId: "r", roomLabel: "Salon", name: "T", description: "", categoryId: "", priority: "normal", assigneeIds: [], externalIds: [],
  estimatedMinutes: 0, actualMinutes: 0, dueDate: "", status: "todo", blockedReason: "", order: 1, ...o,
});

describe("parseDuration / formatMinutes", () => {
  it.each([["2,5", 150], ["2.5", 150], ["1h30", 90], ["2h", 120], ["90min", 90], ["45 min", 45], ["3", 180], ["", 0]])("%s → %s", (i, o) => expect(parseDuration(i)).toBe(o));
  it.each(["abc", "-2", "2h99x", "5000"])("invalide : %s", (i) => expect(parseDuration(i)).toBeNull());
  it("formate", () => { expect(formatMinutes(150)).toBe("2 h 30"); expect(formatMinutes(45)).toBe("45 min"); expect(formatMinutes(120)).toBe("2 h"); expect(formatMinutes(0)).toBe("—"); });
});

describe("validateTaskDraft", () => {
  it("nom obligatoire, date valide", () => {
    expect(validateTaskDraft(emptyDraft())).toMatch(/nom/i);
    expect(validateTaskDraft({ ...emptyDraft(), name: "Ok" })).toBeNull();
    expect(validateTaskDraft({ ...emptyDraft(), name: "Ok", dueDate: "12/05" })).toMatch(/date/i);
  });
});

describe("roomFromTasks : pièce terminée automatiquement", () => {
  it("aucune tâche : statut manuel conservé", () => expect(roomFromTasks("in_progress", [])).toMatchObject({ status: "in_progress", progress: 50, totalCount: 0 }));
  it("toutes terminées ⇒ pièce terminée", () => expect(roomFromTasks("todo", [t({ status: "done" }), t({ status: "done" })])).toMatchObject({ status: "done", progress: 100, doneCount: 2 }));
  it("une terminée sur trois ⇒ en cours 33 %", () => expect(roomFromTasks("todo", [t({ status: "done" }), t({}), t({})])).toMatchObject({ status: "in_progress", progress: 33 }));
  it("une tâche bloquée compte comme activité", () => expect(roomFromTasks("done", [t({ status: "blocked" }), t({})]).status).toBe("in_progress"));
  it("rouvrir une tâche rouvre la pièce", () => expect(roomFromTasks("done", [t({ status: "done" }), t({ status: "todo" })]).status).toBe("in_progress"));
  it("toutes à faire ⇒ à faire", () => expect(roomFromTasks("done", [t({}), t({})])).toMatchObject({ status: "todo", progress: 0 }));
});

describe("Mes tâches", () => {
  const today = "2026-12-08";
  it("retard / aujourd'hui / à venir / sans date / terminées, triées par priorité", () => {
    const g = groupMyTasks([
      t({ id: "a", dueDate: "2026-12-01" }), t({ id: "b", dueDate: today }), t({ id: "c", dueDate: "2026-12-20" }), t({ id: "d" }),
      t({ id: "e", dueDate: "2026-12-01", status: "done" }), t({ id: "f", dueDate: today, priority: "urgent" }),
    ], today);
    expect(g.late.map((x) => x.id)).toEqual(["a"]);
    expect(g.today.map((x) => x.id)).toEqual(["f", "b"]);
    expect(g.upcoming.map((x) => x.id)).toEqual(["c"]);
    expect(g.noDate.map((x) => x.id)).toEqual(["d"]);
    expect(g.done.map((x) => x.id)).toEqual(["e"]);
  });
  it("retard : pas si terminée", () => { expect(isTaskLate(t({ dueDate: "2026-12-01" }), today)).toBe(true); expect(isTaskLate(t({ dueDate: "2026-12-01", status: "done" }), today)).toBe(false); });
});

describe("droits de statut", () => {
  it("staff : toujours ; intervenant : seulement ses tâches", () => {
    expect(canChangeStatus("admin", "u", t({}))).toBe(true);
    expect(canChangeStatus("manager", "u", t({}))).toBe(true);
    expect(canChangeStatus("worker", "u", t({ assigneeIds: ["u"] }))).toBe(true);
    expect(canChangeStatus("worker", "u", t({ assigneeIds: ["v"] }))).toBe(false);
    expect(canChangeStatus(undefined, "u", t({ assigneeIds: ["u"] }))).toBe(false);
  });
});

describe("bibliothèque métier & image", () => {
  it("9 métiers, chacun avec tâches et matériaux", () => {
    expect(LIBRARY).toHaveLength(9);
    LIBRARY.forEach((c) => { expect(c.tasks.length).toBeGreaterThan(0); expect(c.materials.length).toBeGreaterThan(0); expect(averageMinutes(c)).toBeGreaterThan(0); });
    expect(new Set(LIBRARY.map((c) => c.id)).size).toBe(9);
  });
  it("fitSize réduit sans agrandir", () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
