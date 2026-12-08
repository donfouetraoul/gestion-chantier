import { describe, expect, it } from "vitest";
import { centsToInput, eurosToCents, filterUsers, formatEuros, isValidEmail, isValidPhone } from "@/lib/users";
import type { UserProfile } from "@/types/user";

describe("eurosToCents", () => {
  it("accepte entiers, virgule, point, symbole €", () => {
    expect(eurosToCents("35")).toBe(3500);
    expect(eurosToCents("35,5")).toBe(3550);
    expect(eurosToCents("35.50")).toBe(3550);
    expect(eurosToCents(" 12,05 € ")).toBe(1205);
    expect(eurosToCents("0")).toBe(0);
  });
  it("évite les erreurs de virgule flottante", () => {
    expect(eurosToCents("19,99")).toBe(1999);
    expect(eurosToCents("0,29")).toBe(29);
  });
  it("rejette négatif, texte, 3 décimales, vide et > 1000 €/h", () => {
    for (const bad of ["-5", "abc", "12,345", "", "1000,01", "1e3"]) expect(eurosToCents(bad)).toBeNull();
    expect(eurosToCents("1000")).toBe(100000);
  });
});

describe("formats", () => {
  it("formatEuros et centsToInput", () => {
    expect(formatEuros(3550).replace(/\s/g, " ")).toBe("35,50 €");
    expect(centsToInput(3550)).toBe("35,50");
    expect(eurosToCents(centsToInput(1999))).toBe(1999);
  });
  it("isValidEmail", () => {
    expect(isValidEmail("a.b@gmail.com")).toBe(true);
    for (const bad of ["", "a@b", "a b@c.fr", "@c.fr"]) expect(isValidEmail(bad)).toBe(false);
  });
  it("isValidPhone : facultatif mais cohérent", () => {
    expect(isValidPhone("")).toBe(true);
    expect(isValidPhone("+33 6 12 34 56 78")).toBe(true);
    expect(isValidPhone("06.12.34.56.78")).toBe(true);
    expect(isValidPhone("abc")).toBe(false);
    expect(isValidPhone("123")).toBe(false);
  });
});

describe("filterUsers", () => {
  const mk = (displayName: string, role: UserProfile["role"], active = true, phone?: string): UserProfile => ({
    uid: displayName, email: `${displayName.toLowerCase()}@x.fr`, displayName, role, active, phone,
  });
  const users = [mk("Zoé", "worker"), mk("Alice", "manager"), mk("Marc", "worker", false, "0612345678")];
  it("trie par nom", () => {
    expect(filterUsers(users, { query: "", role: "all", status: "all" }).map((u) => u.displayName)).toEqual(["Alice", "Marc", "Zoé"]);
  });
  it("filtre par rôle, statut et recherche (nom, e-mail, téléphone)", () => {
    expect(filterUsers(users, { query: "", role: "worker", status: "all" })).toHaveLength(2);
    expect(filterUsers(users, { query: "", role: "all", status: "inactive" }).map((u) => u.displayName)).toEqual(["Marc"]);
    expect(filterUsers(users, { query: "ALI", role: "all", status: "all" })).toHaveLength(1);
    expect(filterUsers(users, { query: "0612", role: "all", status: "all" })[0].displayName).toBe("Marc");
    expect(filterUsers(users, { query: "zzz", role: "all", status: "all" })).toHaveLength(0);
  });
});
