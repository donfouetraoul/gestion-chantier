import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@/lib/useReminders", () => ({ useReminders: () => h.list }));
vi.mock("next/link", () => ({ default: ({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: () => void }) => <a href={href} onClick={onClick}>{children}</a> }));

import { NotificationBell } from "@/components/NotificationBell";

const profile = { uid: "u1", email: "a@x.fr", displayName: "A", role: "admin", active: true } as never;
const rem = (key: string, bucket: string, title: string) => ({ key, sourceKey: key, bucket, title, body: "corps", href: "/maintenance", days: 1, kind: "intervention", date: "2026-12-10", technicianId: "", financial: false });

beforeEach(() => { window.localStorage.clear(); h.list = [rem("k1|J-1", "J-1", "Entretien : Chaudière"), rem("k2|late", "late", "Entretien : Clim")]; });

describe("Cloche des rappels", () => {
  it("affiche le nombre de non lus et la liste", () => {
    render(<NotificationBell profile={profile} />);
    expect(screen.getByRole("button", { name: "Rappels : 2 non lus" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Rappels/ }));
    expect(screen.getByText("Entretien : Chaudière")).toBeInTheDocument();
    expect(screen.getByText("Demain")).toBeInTheDocument();
    expect(screen.getByText("En retard")).toBeInTheDocument();
  });
  it("tout marquer comme lu : le compteur disparaît et reste mémorisé", () => {
    const { unmount } = render(<NotificationBell profile={profile} />);
    fireEvent.click(screen.getByRole("button", { name: /Rappels/ }));
    fireEvent.click(screen.getByRole("button", { name: /Tout marquer comme lu/ }));
    expect(screen.getByRole("button", { name: "Rappels" })).toBeInTheDocument();
    unmount();
    render(<NotificationBell profile={profile} />);
    expect(screen.getByRole("button", { name: "Rappels" })).toBeInTheDocument();
  });
  it("aucun rappel : message clair", () => {
    h.list = [];
    render(<NotificationBell profile={profile} />);
    fireEvent.click(screen.getByRole("button", { name: "Rappels" }));
    expect(screen.getByText(/Rien à signaler/)).toBeInTheDocument();
  });
});
