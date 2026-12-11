import { describe, expect, it } from "vitest";
import { can, canAccessPath, isAdminRole, isStaffRole, navForRole } from "@/lib/auth/rbac";

describe("rbac.can", () => {
  it("l'admin a accès aux finances, utilisateurs et statistiques", () => {
    for (const p of ["finance.view", "finance.manage", "users.manage", "stats.view", "projects.manage", "clients.manage"] as const) {
      expect(can("admin", p)).toBe(true);
      expect(can("superadmin", p)).toBe(true);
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

describe("super administrateur et administrateur", () => {
  it("seul le super admin modifie les réglages ; l'administrateur consulte les frais dans Paramètres", () => {
    expect(can("superadmin", "settings.manage")).toBe(true);
    expect(can("admin", "settings.manage")).toBe(false);
    expect(navForRole("admin").map((i) => i.href)).toContain("/settings");
    expect(navForRole("admin").map((i) => i.href)).not.toContain("/fees");
    expect(navForRole("manager").map((i) => i.href)).not.toContain("/settings");
    expect(navForRole("superadmin").map((i) => i.href)).toContain("/settings");
  });
  it("l'administrateur (chef de chantier) voit projets, équipe externe, finances et accès", () => {
    const hrefs = navForRole("admin").map((i) => i.href);
    for (const h of ["/projects", "/externals", "/finance", "/users", "/clients", "/tasks"]) expect(hrefs).toContain(h);
  });
  it("un intervenant ne voit pas l'équipe externe", () => {
    expect(navForRole("worker").map((i) => i.href)).not.toContain("/externals");
    expect(canAccessPath("worker", "/externals")).toBe(false);
  });
  it("isAdminRole / isStaffRole", () => {
    expect(isAdminRole("superadmin") && isAdminRole("admin")).toBe(true);
    expect(isAdminRole("manager")).toBe(false);
    expect(isStaffRole("manager")).toBe(true);
    expect(isStaffRole("worker")).toBe(false);
  });
});

describe("Devis et catalogue", () => {
  it("réservés à l'administrateur et au super administrateur", async () => {
    const { canAccessPath } = await import("@/lib/auth/rbac");
    expect(canAccessPath("admin", "/quotes")).toBe(true);
    expect(canAccessPath("superadmin", "/quotes/")).toBe(true);
    expect(canAccessPath("manager", "/quotes")).toBe(false);
    expect(canAccessPath("worker", "/quotes")).toBe(false);
  });
});
