import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { InstallButton } from "@/components/InstallButton";

const setEnv = (ua: string, standalone: boolean) => {
  Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
  window.matchMedia = vi.fn().mockReturnValue({ matches: standalone, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never;
};
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36";
afterEach(() => vi.restoreAllMocks());

describe("Bouton Installer", () => {
  it("masqué quand l'application est déjà installée", () => {
    setEnv(IPHONE, true);
    render(<InstallButton />);
    expect(screen.queryByRole("button", { name: /Installer/ })).toBeNull();
  });
  it("iPhone : affiche le mode d'emploi Safari (Partager → Sur l'écran d'accueil)", () => {
    setEnv(IPHONE, false);
    render(<InstallButton />);
    fireEvent.click(screen.getByRole("button", { name: /Installer l'application/ }));
    expect(screen.getByText(/Sur l'écran d'accueil/)).toBeTruthy();
    expect(screen.getByText("Partager")).toBeTruthy();
  });
  it("Android : le clic déclenche l'invite d'installation du navigateur", async () => {
    setEnv(ANDROID, false);
    render(<InstallButton />);
    const prompt = vi.fn(async () => {});
    const ev = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome: "accepted" as const }) });
    act(() => { window.dispatchEvent(ev); });
    fireEvent.click(screen.getByRole("button", { name: /Installer l'application/ }));
    await act(async () => {});
    expect(prompt).toHaveBeenCalled();
  });
  it("Android sans invite automatique : explique le menu ⋮ de Chrome", () => {
    setEnv(ANDROID, false);
    render(<InstallButton />);
    fireEvent.click(screen.getByRole("button", { name: /Installer l'application/ }));
    expect(screen.getByText(/Installer l'application/, { selector: "strong" })).toBeTruthy();
  });
});
