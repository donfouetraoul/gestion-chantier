import { describe, expect, it } from "vitest";
import { emptyExternal, filterExternals, summarizeLines, validateExternal, type External } from "@/lib/externals";
import { maintenanceBase, maintenanceFee } from "@/lib/maintenance";
import { installState, isIos, isIosSafari } from "@/lib/pwa";
import { validateFinance } from "@/lib/projects";

describe("frais de maintenance : TTC hors matériel", () => {
  it("projet sans matériel : 2 % du TTC", () => {
    expect(maintenanceBase(1000000, 300000, false)).toBe(1000000);
    expect(maintenanceFee(1000000, 0, false, 2)).toBe(20000);
  });
  it("matériel inclus : le matériel est exclu de la base", () => {
    expect(maintenanceBase(1000000, 300000, true)).toBe(700000);
    expect(maintenanceFee(1000000, 300000, true, 2)).toBe(14000); // 140,00 €
  });
  it("matériel supérieur au total : base 0, jamais négative ; pourcentage borné", () => {
    expect(maintenanceBase(100000, 500000, true)).toBe(0);
    expect(maintenanceFee(100000, 0, false, 150)).toBe(100000);
    expect(maintenanceFee(100000, 0, false, -5)).toBe(0);
  });
  it("arrondi au centime", () => expect(maintenanceFee(33333, 0, false, 2)).toBe(667));
  it("validateFinance : matériel ≤ facturé", () => {
    const f = { billedAmount: 100000, depositAmount: 0, materialAmount: 20000, installments: [] };
    expect(validateFinance(f)).toBeNull();
    expect(validateFinance({ ...f, materialAmount: 100001 })).toMatch(/matériel/i);
  });
});

describe("équipe externe", () => {
  it("validation", () => {
    expect(validateExternal(emptyExternal())).toMatch(/nom/i);
    expect(validateExternal({ ...emptyExternal(), name: "Paul" })).toBeNull();
    expect(validateExternal({ ...emptyExternal(), name: "Paul", phone: "abc" })).toMatch(/téléphone/i);
    expect(validateExternal({ ...emptyExternal(), name: "Paul", email: "x@" })).toMatch(/e-mail/i);
    expect(validateExternal({ ...emptyExternal(), name: "Paul", phone: "06 12 34 56 78", email: "p@x.fr" })).toBeNull();
  });
  const e = (id: string, name: string, kind: "worker" | "supplier", archived = false): External => ({ id, name, kind, phone: "", email: "", trade: "", notes: "", archived });
  it("filtre par type, texte, archivés ; tri alphabétique", () => {
    const l = [e("1", "Zoé", "worker"), e("2", "Alain", "supplier"), e("3", "Marc", "worker", true)];
    expect(filterExternals(l, { query: "", kind: "all", showArchived: false }).map((x) => x.id)).toEqual(["2", "1"]);
    expect(filterExternals(l, { query: "", kind: "worker", showArchived: true }).map((x) => x.id)).toEqual(["3", "1"]);
    expect(filterExternals(l, { query: "ala", kind: "all", showArchived: false }).map((x) => x.id)).toEqual(["2"]);
  });
  it("totaux de rémunération TTC : prévu, payé, reste, par type", () => {
    const s = summarizeLines([{ amount: 120000, paid: true, kind: "worker" }, { amount: 80000, paid: false, kind: "worker" }, { amount: 50050, paid: false, kind: "supplier" }]);
    expect(s).toEqual({ total: 250050, paid: 120000, remaining: 130050, workers: 200000, suppliers: 50050 });
    expect(summarizeLines([]).total).toBe(0);
  });
});

describe("installation sur mobile", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
  const iphoneChrome = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1";
  const android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
  it("détecte iPhone, Safari iOS et Android", () => {
    expect(isIos(iphone)).toBe(true);
    expect(isIos(android)).toBe(false);
    expect(isIos("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true); // iPad
    expect(isIosSafari(iphone)).toBe(true);
    expect(isIosSafari(iphoneChrome)).toBe(false);
  });
  it("état d'installation", () => {
    expect(installState({ standalone: true, ua: iphone })).toBe("installed");
    expect(installState({ standalone: false, ua: iphone })).toBe("ios");
    expect(installState({ standalone: false, ua: android })).toBe("other");
  });
});
