import { describe, expect, it } from "vitest";
import { can, canAccessPath, navForRole } from "@/lib/auth/rbac";

describe("rbac.can", () => {
  it("l'admin a accès aux finances, utilisateurs et statistiques", () => {
    for (const p of ["finance.view", "finance.manage", "users.manage", "stats.view", "settings.manage"] as const) {
      expect(can("admin", p)).toBe(true);
    }
  });
  it("le chef de chantier gère projets/équipes mais n'a aucun accès financier", () => {
    expect(can("manager", "projects.manage")).toBe(true);
    expect(can("manager", "teams.manage")).toBe(true);
    expect(can("manager", "finance.view")).toBe(false);
    expect(can("manager", "users.manage")).toBe(false);
  });
  it("l'intervenant n'a que ses tâches, photos et entretiens affectés", () => {
    expect(can("worker", "tasks.updateOwn")).toBe(true);
    expect(can("worker", "photos.add")).toBe(true);
    expect(can("worker", "projects.manage")).toBe(false);
    expect(can("worker", "finance.view")).toBe(false);
  });
  it("sans rôle : rien", () => {
    expect(can(null, "tasks.updateOwn")).toBe(false);
    expect(can(undefined, "finance.view")).toBe(false);
  });
});

describe("navigation et routes", () => {
  it("masque finances/utilisateurs/paramètres aux non-admins", () => {
    const hrefs = (r: "manager" | "worker") => navForRole(r).map((i) => i.href);
    expect(hrefs("manager")).not.toContain("/finance");
    expect(hrefs("manager")).not.toContain("/users");
    expect(hrefs("worker")).toEqual(["/dashboard", "/projects", "/tasks", "/maintenance"]);
  });
  it("refuse l'accès direct par URL aux routes interdites", () => {
    expect(canAccessPath("worker", "/finance/")).toBe(false);
    expect(canAccessPath("worker", "/finance/invoices")).toBe(false);
    expect(canAccessPath("manager", "/users")).toBe(false);
    expect(canAccessPath("admin", "/finance")).toBe(true);
    expect(canAccessPath("worker", "/dashboard/")).toBe(true);
  });
  it("ne confond pas un préfixe voisin (/financeX)", () => {
    expect(canAccessPath("worker", "/financement")).toBe(true);
  });
});
