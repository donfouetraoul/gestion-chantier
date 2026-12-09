import { describe, expect, it } from "vitest";
import { parseUserProfile } from "@/lib/auth/profile";
import { authErrorMessage } from "@/lib/auth/errors";
import { readFirebaseConfig } from "@/lib/firebase/config";
import { resolveDark } from "@/components/ThemeProvider";

describe("parseUserProfile", () => {
  const base = { email: "a@b.fr", displayName: "Ana", role: "manager", active: true };
  it("accepte un profil valide", () => {
    expect(parseUserProfile("u1", base)).toEqual({ uid: "u1", ...base });
  });
  it("rejette un rôle inconnu, un document incomplet ou non objet", () => {
    expect(parseUserProfile("u1", { ...base, role: "superuser" })).toBeNull();
    expect(parseUserProfile("u1", { email: "a@b.fr" })).toBeNull();
    expect(parseUserProfile("u1", null)).toBeNull();
  });
});

describe("authErrorMessage", () => {
  it("ne distingue pas e-mail inconnu / mauvais mot de passe (anti-énumération)", () => {
    expect(authErrorMessage("auth/user-not-found")).toBe(authErrorMessage("auth/wrong-password"));
  });
  it("gère les cas réseau, blocage et inconnus", () => {
    expect(authErrorMessage("auth/network-request-failed")).toMatch(/réseau/);
    expect(authErrorMessage("auth/too-many-requests")).toMatch(/Trop de tentatives/);
    expect(authErrorMessage(undefined)).toMatch(/erreur/);
  });
});

describe("readFirebaseConfig", () => {
  const full = {
    NEXT_PUBLIC_FIREBASE_API_KEY: "k",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "d",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "p",
    NEXT_PUBLIC_FIREBASE_APP_ID: "a",
  };
  it("retourne la config complète", () => {
    expect(readFirebaseConfig(full)).toEqual({ apiKey: "k", authDomain: "d", projectId: "p", appId: "a" });
  });
  it("retourne null si une valeur manque", () => {
    expect(readFirebaseConfig({ ...full, NEXT_PUBLIC_FIREBASE_APP_ID: "" })).toBeNull();
    expect(readFirebaseConfig({})).toBeNull();
  });
});

describe("resolveDark", () => {
  it("applique le choix explicite ou la préférence système", () => {
    expect(resolveDark("dark", false)).toBe(true);
    expect(resolveDark("light", true)).toBe(false);
    expect(resolveDark("system", true)).toBe(true);
    expect(resolveDark("system", false)).toBe(false);
  });
});

import { buildAccessRequest } from "@/lib/access";
describe("buildAccessRequest", () => {
  it("normalise l'e-mail et le nom", () => {
    expect(buildAccessRequest({ email: " Djince@Gmail.com ", displayName: " Djince M. " })).toEqual({ email: "djince@gmail.com", displayName: "Djince M." });
  });
  it("retombe sur l'e-mail si le nom Google est absent", () => {
    expect(buildAccessRequest({ email: "a@b.fr", displayName: null }).displayName).toBe("a@b.fr");
  });
});
describe("authErrorMessage Google", () => {
  it("fermeture de la fenêtre Google : pas de message d'erreur", () => {
    expect(authErrorMessage("auth/popup-closed-by-user")).toBe("");
  });
  it("domaine non autorisé : explique où corriger", () => {
    expect(authErrorMessage("auth/unauthorized-domain")).toMatch(/Domaines autorisés/);
  });
});

describe("rôle super administrateur", () => {
  const base = { email: "a@gmail.com", displayName: "Moi", active: true };
  it("accepte « superadmin » exactement", () => expect(parseUserProfile("u", { ...base, role: "superadmin" })?.role).toBe("superadmin"));
  it("refuse « Super Administrateur », majuscules ou espaces", () => {
    for (const r of ["Super Administrateur", "SuperAdmin", "super admin", "superadmin "]) expect(parseUserProfile("u", { ...base, role: r })).toBeNull();
  });
});
