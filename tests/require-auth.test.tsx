import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { AuthState } from "@/components/AuthProvider";

const replace = vi.fn();
let pathname = "/dashboard/";
let state: AuthState = { status: "loading" };

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => pathname }));
vi.mock("@/lib/access", () => ({ claimOwnerIfEligible: vi.fn(async () => false), acceptInvitationIfAny: vi.fn(async () => false), ensureAccessRequest: vi.fn(async () => {}) }));
vi.mock("@/components/AuthProvider", () => ({ useAuth: () => ({ state, signOut: vi.fn() }) }));

import { RequireAuth } from "@/components/RequireAuth";

const profile = (role: "admin" | "manager" | "worker") => ({
  uid: "u1", email: "a@b.fr", displayName: "Ana", role, active: true,
});
const user = {} as never;

beforeEach(() => {
  replace.mockClear();
  pathname = "/dashboard/";
});

describe("RequireAuth (intégration gardes d'accès)", () => {
  it("redirige vers /login quand déconnecté", () => {
    state = { status: "signedOut" };
    render(<RequireAuth>{() => <p>secret</p>}</RequireAuth>);
    expect(replace).toHaveBeenCalledWith("/login/");
    expect(screen.queryByText("secret")).toBeNull();
  });
  it("affiche un état d'attente pendant le chargement", () => {
    state = { status: "loading" };
    render(<RequireAuth>{() => <p>secret</p>}</RequireAuth>);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
  it("compte Google sans profil : demande d'accès envoyée, rien d'accessible", async () => {
    state = { status: "noProfile", user: { email: "x@gmail.com" } as never };
    const { unmount } = render(<RequireAuth>{() => <p>secret</p>}</RequireAuth>);
    expect(await screen.findByText("Demande d'accès envoyée")).toBeInTheDocument();
    expect(screen.queryByText("secret")).toBeNull();
    unmount();
  });
  it("profil au rôle mal écrit : affiche la valeur lue et les rôles possibles", async () => {
    state = { status: "noProfile", user: { email: "x@gmail.com" } as never, invalidRole: "Super Administrateur" };
    const { unmount } = render(<RequireAuth>{() => <p>secret</p>}</RequireAuth>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Super Administrateur");
    expect(screen.getByRole("alert")).toHaveTextContent("superadmin");
    expect(screen.queryByText("secret")).toBeNull();
    unmount();
  });
  it("bloque un compte désactivé", () => {
    state = { status: "inactive", user, profile: { ...profile("worker"), active: false } };
    render(<RequireAuth>{() => <p>secret</p>}</RequireAuth>);
    expect(screen.getByText("Compte désactivé")).toBeInTheDocument();
    expect(screen.queryByText("secret")).toBeNull();
  });
  it("laisse passer un utilisateur autorisé et lui transmet son profil", () => {
    state = { status: "ready", user, profile: profile("worker") };
    render(<RequireAuth>{(p) => <p>salut {p.displayName}</p>}</RequireAuth>);
    expect(screen.getByText("salut Ana")).toBeInTheDocument();
  });
  it("refuse un intervenant sur /finance, accepte l'admin", () => {
    pathname = "/finance/";
    state = { status: "ready", user, profile: profile("worker") };
    const { unmount } = render(<RequireAuth>{() => <p>compta</p>}</RequireAuth>);
    expect(screen.getByText("Accès refusé")).toBeInTheDocument();
    unmount();
    state = { status: "ready", user, profile: profile("admin") };
    render(<RequireAuth>{() => <p>compta</p>}</RequireAuth>);
    expect(screen.getByText("compta")).toBeInTheDocument();
  });
  it("affiche l'aide de configuration si Firebase n'est pas configuré", () => {
    state = { status: "unconfigured" };
    render(<RequireAuth>{() => <p>secret</p>}</RequireAuth>);
    expect(screen.getByText(/Configuration Firebase manquante/)).toBeInTheDocument();
  });
});
