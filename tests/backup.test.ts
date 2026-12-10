import { describe, expect, it } from "vitest";
import { BACKUP_COLLECTIONS, assembleBackup, backupFileName, toPlain } from "@/lib/backup";

describe("sauvegarde", () => {
  it("horodatages Firestore → ISO, récursif, tableaux conservés", () => {
    const ts = { toDate: () => new Date("2026-12-10T10:00:00Z") };
    expect(toPlain({ a: ts, b: [{ c: ts }], d: 5, e: null, f: "x" })).toEqual({ a: "2026-12-10T10:00:00.000Z", b: [{ c: "2026-12-10T10:00:00.000Z" }], d: 5, e: null, f: "x" });
  });
  it("assemble : documents avec id, comptes, erreurs par collection sans tout bloquer", () => {
    const b = assembleBackup({
      clients: [{ id: "c1", data: () => ({ name: "Dupont" }) }],
      userRates: new Error("permission-denied"),
    }, "a@x.fr", new Date("2026-12-10T10:00:00Z"));
    expect(b.data.clients).toEqual([{ id: "c1", name: "Dupont" }]);
    expect(b.counts).toEqual({ clients: 1 });
    expect(b.errors).toEqual({ userRates: "permission-denied" });
    expect(b.exportedBy).toBe("a@x.fr");
    expect(b.app).toBe("gestion-chantier");
  });
  it("nom de fichier daté", () => { expect(backupFileName(new Date(2026, 11, 5))).toBe("sauvegarde-chantier-2026-12-05.json"); });
  it("couvre les collections métier (devis, finances, contrats)", () => {
    for (const c of ["quotes", "equipmentCatalog", "projectFinance", "maintenanceLedger", "transactions"]) expect(BACKUP_COLLECTIONS).toContain(c);
  });
});
