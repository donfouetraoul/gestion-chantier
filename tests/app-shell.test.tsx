import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard/" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("@/components/AuthProvider", () => ({ useAuth: () => ({ signOut: vi.fn() }) }));
vi.mock("@/components/InstallButton", () => ({ InstallButton: () => null }));
vi.mock("@/components/ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/components/NotificationBell", () => ({ NotificationBell: () => null }));

import { AppShell } from "@/components/AppShell";

const profile = (role: string) => ({ uid: "u", email: "a@x.fr", displayName: "Moi", role, active: true }) as never;

describe("Navigation mobile", () => {
  it("administrateur : Finances, Frais appli et Accès visibles directement dans la barre (deux lignes)", () => {
    render(<AppShell profile={profile("admin")}><p>x</p></AppShell>);
    const bar = screen.getByRole("navigation", { name: "Navigation mobile" });
    for (const label of ["Finances", "Frais appli", "Accès", "Devis"]) expect(within(bar).getByText(label)).toBeTruthy();
    expect(within(bar).queryByRole("button")).toBeNull();
    expect(bar.style.gridTemplateColumns).toBe("repeat(5, minmax(0px, 1fr))"); // 10 onglets = 2 lignes de 5
  });
  it("super administrateur : l'onglet Accès est visible", () => {
    render(<AppShell profile={profile("superadmin")}><p>x</p></AppShell>);
    const bar = screen.getByRole("navigation", { name: "Navigation mobile" });
    expect(within(bar).getByText("Accès")).toBeTruthy();
  });
  it("super admin voit Paramètres, pas l'administrateur", () => {
    const { unmount } = render(<AppShell profile={profile("superadmin")}><p>x</p></AppShell>);
    expect(screen.getAllByText("Paramètres").length).toBeGreaterThan(0);
    unmount();
    render(<AppShell profile={profile("admin")}><p>x</p></AppShell>);
    expect(screen.queryByText("Paramètres")).toBeNull();
  });
});
