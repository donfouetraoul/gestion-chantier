import { describe, expect, it } from "vitest";
import { DEFAULT_COMPANY, DEFAULT_LOGO_SVG, formatSiret, normalizeCompany, parseCompany, validateCompany } from "@/lib/company";

describe("entreprise", () => {
  it("valeurs par défaut : DJINCE ELEC et son SIRET", () => {
    expect(DEFAULT_COMPANY.name).toBe("DJINCE ELEC");
    expect(DEFAULT_COMPANY.siret).toBe("89788106600020");
    expect(parseCompany(undefined)).toEqual(DEFAULT_COMPANY);
  });
  it("SIRET : 14 chiffres, formatage lisible, espaces tolérés", () => {
    expect(formatSiret("89788106600020")).toBe("897 881 066 00020");
    expect(validateCompany({ ...DEFAULT_COMPANY, siret: "897 881 066 00020" })).toEqual({});
    expect(validateCompany({ ...DEFAULT_COMPANY, siret: "123" }).siret).toBeTruthy();
    expect(normalizeCompany({ ...DEFAULT_COMPANY, siret: "897 881 066 00020" }).siret).toBe("89788106600020");
  });
  it("nom obligatoire, e-mail et logo contrôlés", () => {
    expect(validateCompany({ ...DEFAULT_COMPANY, name: " " }).name).toBeTruthy();
    expect(validateCompany({ ...DEFAULT_COMPANY, email: "pas-un-mail" }).email).toBeTruthy();
    expect(validateCompany({ ...DEFAULT_COMPANY, logo: "http://x/y.png" }).logo).toBeTruthy();
    expect(validateCompany({ ...DEFAULT_COMPANY, logo: "data:image/jpeg;base64," + "A".repeat(200_000) }).logo).toBeTruthy();
    expect(validateCompany({ ...DEFAULT_COMPANY, logo: "data:image/jpeg;base64,AAAA" })).toEqual({});
  });
  it("lecture tolérante : champs absents ou mal typés", () => {
    expect(parseCompany({ name: "ACME", siret: 5, phone: "01" })).toMatchObject({ name: "ACME", siret: DEFAULT_COMPANY.siret, phone: "01", logo: "" });
  });
  it("logo proposé : SVG valide avec éclair et hélice", () => {
    expect(DEFAULT_LOGO_SVG).toContain("<polygon");
    expect(DEFAULT_LOGO_SVG).toContain("rotate(120 60 60)");
  });
});
