import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { SW_SOURCE } from "@/lib/serviceWorker";
import manifest from "@/app/manifest";
import { NetworkStatus } from "@/components/NetworkStatus";
import { PwaRegister } from "@/components/PwaRegister";
import OfflinePage from "@/app/offline/page";

/** Exécute le service worker dans un faux environnement et renvoie ses écouteurs. */
function loadSw(scope = "https://x.test/gestion-chantier/") {
  const handlers: Record<string, (e: unknown) => void> = {};
  const store = new Map<string, unknown>();
  const cache = {
    add: vi.fn(async (u: string) => { store.set(u, "page"); }),
    put: vi.fn(async (r: { url: string }, res: unknown) => { store.set(r.url, res); }),
  };
  const caches = {
    open: async () => cache,
    keys: async () => ["chantier-v1", "chantier-v2"],
    delete: vi.fn(async () => true),
    match: async (r: string | { url: string }) => store.get(typeof r === "string" ? r : r.url),
  };
  const self = { registration: { scope }, location: { origin: "https://x.test" }, addEventListener: (t: string, h: (e: unknown) => void) => { handlers[t] = h; }, skipWaiting: vi.fn(), clients: { claim: vi.fn() } };
  new Function("self", "caches", "fetch", "URL", SW_SOURCE)(self, caches, vi.fn(), URL);
  return { handlers, self, caches, store, cache };
}
const nav = (url: string) => ({ request: { method: "GET", url, mode: "navigate" }, respondWith: vi.fn() });

describe("Service worker", () => {
  it("le code est valide et précharge la page hors ligne et le tableau de bord", async () => {
    const { handlers, store } = loadSw();
    let done: Promise<unknown> = Promise.resolve();
    handlers.install({ waitUntil: (p: Promise<unknown>) => { done = p; } });
    await done;
    expect([...store.keys()]).toEqual(["https://x.test/gestion-chantier/offline/", "https://x.test/gestion-chantier/dashboard/"]);
  });
  it("n'active pas la nouvelle version tant que l'utilisateur ne l'a pas demandé", () => {
    const { handlers, self } = loadSw();
    handlers.install({ waitUntil: () => {} });
    expect(self.skipWaiting).not.toHaveBeenCalled();
    handlers.message({ data: "autre" });
    expect(self.skipWaiting).not.toHaveBeenCalled();
    handlers.message({ data: "SKIP_WAITING" });
    expect(self.skipWaiting).toHaveBeenCalled();
  });
  it("à l'activation : supprime les anciens caches et prend le contrôle", async () => {
    const { handlers, caches, self } = loadSw();
    let done: Promise<unknown> = Promise.resolve();
    handlers.activate({ waitUntil: (p: Promise<unknown>) => { done = p; } });
    await done;
    expect(caches.delete).toHaveBeenCalledWith("chantier-v1");
    expect(caches.delete).not.toHaveBeenCalledWith("chantier-v2");
    expect(self.clients.claim).toHaveBeenCalled();
  });
  it("hors ligne : page en cache, sinon tableau de bord, sinon page hors ligne", async () => {
    const { handlers, store } = loadSw();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    // le SW a capturé `fetch` à l'exécution : on le recrée avec un fetch qui échoue
    const failing = loadSwWithFetch(() => Promise.reject(new Error("offline")));
    store.set("https://x.test/gestion-chantier/offline/", "OFFLINE");
    failing.store.set("https://x.test/gestion-chantier/offline/", "OFFLINE");
    failing.store.set("https://x.test/gestion-chantier/dashboard/", "HOME");
    failing.store.set("https://x.test/gestion-chantier/tasks/", "TASKS");
    for (const [url, expected] of [["tasks/", "TASKS"], ["maintenance/", "HOME"]] as const) {
      const e = nav(`https://x.test/gestion-chantier/${url}`);
      failing.handlers.fetch(e);
      expect(await e.respondWith.mock.calls[0][0]).toBe(expected);
    }
    failing.store.delete("https://x.test/gestion-chantier/dashboard/");
    const e = nav("https://x.test/gestion-chantier/finance/");
    failing.handlers.fetch(e);
    expect(await e.respondWith.mock.calls[0][0]).toBe("OFFLINE");
    expect(handlers).toBeDefined();
  });
  it("ignore les requêtes autres que GET ou d'un autre domaine (Firestore, Google)", () => {
    const { handlers } = loadSw();
    const post = { request: { method: "POST", url: "https://x.test/a", mode: "cors" }, respondWith: vi.fn() };
    const ext = { request: { method: "GET", url: "https://firestore.googleapis.com/x", mode: "cors" }, respondWith: vi.fn() };
    handlers.fetch(post); handlers.fetch(ext);
    expect(post.respondWith).not.toHaveBeenCalled();
    expect(ext.respondWith).not.toHaveBeenCalled();
  });
});

function loadSwWithFetch(fetchImpl: () => Promise<unknown>) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const store = new Map<string, unknown>();
  const caches = {
    open: async () => ({ add: async () => {}, put: async () => {} }), keys: async () => [], delete: async () => true,
    match: async (r: string | { url: string }) => store.get(typeof r === "string" ? r : r.url),
  };
  const self = { registration: { scope: "https://x.test/gestion-chantier/" }, location: { origin: "https://x.test" }, addEventListener: (t: string, h: (e: unknown) => void) => { handlers[t] = h; }, skipWaiting: () => {}, clients: { claim: () => {} } };
  new Function("self", "caches", "fetch", "URL", SW_SOURCE)(self, caches, fetchImpl, URL);
  return { handlers, store };
}

describe("Manifeste", () => {
  it("installable : standalone, icônes 192/512 (dont maskable), raccourcis", () => {
    const m = manifest();
    expect(m.display).toBe("standalone");
    expect(m.icons?.map((i) => `${i.sizes}:${i.purpose}`)).toEqual(["192x192:any", "512x512:any", "512x512:maskable"]);
    expect(m.shortcuts?.map((s) => s.name)).toEqual(["Tableau de bord", "Mes tâches", "Entretien"]);
    expect(m.start_url).toContain("/dashboard/");
  });
});

describe("Bandeau hors ligne", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it("apparaît hors ligne, puis « connexion rétablie » quelques secondes", () => {
    render(<NetworkStatus />);
    expect(screen.queryByRole("status")).toBeNull();
    act(() => { window.dispatchEvent(new Event("offline")); });
    expect(screen.getByRole("status")).toHaveTextContent(/Hors ligne/);
    act(() => { window.dispatchEvent(new Event("online")); });
    expect(screen.getByRole("status")).toHaveTextContent(/Connexion rétablie/);
    act(() => { vi.advanceTimersByTime(4000); });
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("Page hors ligne", () => {
  it("explique et propose de réessayer", () => {
    render(<OfflinePage />);
    expect(screen.getByRole("heading", { name: "Vous êtes hors ligne" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});

describe("Mise à jour de l'application", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("propose « Actualiser » quand une nouvelle version attend, puis lui demande de s'activer", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const waiting = { postMessage: vi.fn() };
    const reg = { waiting, addEventListener: vi.fn(), update: vi.fn(async () => {}) };
    const sw = { controller: {}, register: vi.fn(async () => reg), addEventListener: vi.fn() };
    Object.defineProperty(navigator, "serviceWorker", { value: sw, configurable: true });
    render(<PwaRegister />);
    const btn = await screen.findByRole("button", { name: /Actualiser/ });
    fireEvent.click(btn);
    expect(waiting.postMessage).toHaveBeenCalledWith("SKIP_WAITING");
    expect(sw.addEventListener).toHaveBeenCalledWith("controllerchange", expect.any(Function), { once: true });
  });
  it("rien à afficher sans nouvelle version", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const reg = { waiting: null, addEventListener: vi.fn(), update: vi.fn(async () => {}) };
    Object.defineProperty(navigator, "serviceWorker", { value: { controller: {}, register: vi.fn(async () => reg), addEventListener: vi.fn() }, configurable: true });
    render(<PwaRegister />);
    await act(async () => {});
    expect(screen.queryByRole("button")).toBeNull();
  });
});
