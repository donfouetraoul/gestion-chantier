import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard/" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("@/components/AuthProvider", () => ({ useAuth: () => ({ signOut: vi.fn() }) }));
vi.mock("@/components/InstallButton", () => ({ InstallButton: () => null }));
vi.mock("@/components/ThemeToggle", () => ({ ThemeToggle: () => null }));

import { AppShell } from "@/components/AppShell";

const profile = (role: string) => ({ uid: "u", email: "a@x.fr", displayName: "Moi", role, active: true }) as never;

describe("Navigation mobile", () => {
  it("administrateur : « Plus » donne accès à Finances, Frais appli et Accès", () => {
    render(<AppShell profile={profile("admin")}><p>x</p></AppShell>);
    const bar = screen.getByRole("navigation", { name: "Navigation mobile" });
    expect(within(bar).queryByText("Finances")).toBeNull();
    fireEvent.click(within(bar).getByRole("button", { name: "Plus de modules" }));
    const menu = screen.getByRole("menu", { name: "Autres modules" });
    for (const label of ["Finances", "Frais appli", "Accès"]) expect(within(menu).getByText(label)).toBeTruthy();
  });
  it("intervenant : pas de bouton Plus", () => {
    render(<AppShell profile={profile("worker")}><p>x</p></AppShell>);
    expect(screen.queryByRole("button", { name: "Plus de modules" })).toBeNull();
  });
  it("super admin voit Paramètres, pas l'administrateur", () => {
    const { unmount } = render(<AppShell profile={profile("superadmin")}><p>x</p></AppShell>);
    expect(screen.getAllByText("Paramètres").length).toBeGreaterThan(0);
    unmount();
    render(<AppShell profile={profile("admin")}><p>x</p></AppShell>);
    expect(screen.queryByText("Paramètres")).toBeNull();
  });
});
