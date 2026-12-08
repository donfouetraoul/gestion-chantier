import { describe, expect, it } from "vitest";
import {
  duplicateName, emptyClient, filterClients, formatAddress, mapsLink, normalizeClient, telLink, validateClient, type Client,
} from "@/lib/clients";
import { parseClient } from "@/lib/clientsDb";

describe("validateClient", () => {
  it("exige un nom", () => {
    expect(validateClient(emptyClient()).name).toBeDefined();
    expect(validateClient({ ...emptyClient(), name: "   " }).name).toBeDefined();
    expect(validateClient({ ...emptyClient(), name: "Dupont" })).toEqual({});
  });
  it("valide e-mail, téléphone, code postal et notes quand renseignés", () => {
    const base = { ...emptyClient(), name: "X" };
    expect(validateClient({ ...base, email: "pas-un-mail" }).email).toBeDefined();
    expect(validateClient({ ...base, phone: "abc" }).phone).toBeDefined();
    expect(validateClient({ ...base, zip: "12345678901" }).zip).toBeDefined();
    expect(validateClient({ ...base, notes: "a".repeat(2001) }).notes).toBeDefined();
    expect(validateClient({ ...base, email: "a@b.fr", phone: "06 12 34 56 78" })).toEqual({});
  });
  it("limite le nom à 120 caractères", () => {
    expect(validateClient({ ...emptyClient(), name: "a".repeat(121) }).name).toBeDefined();
  });
});

describe("normalizeClient / adresses / liens", () => {
  it("nettoie les espaces et met l'e-mail en minuscules", () => {
    const n = normalizeClient({ ...emptyClient(), name: "  Dupont ", email: " A@B.FR ", city: " Lyon " });
    expect(n).toMatchObject({ name: "Dupont", email: "a@b.fr", city: "Lyon" });
  });
  it("formatAddress gère les champs manquants", () => {
    expect(formatAddress({ street: "1 rue A", zip: "69000", city: "Lyon" })).toBe("1 rue A, 69000 Lyon");
    expect(formatAddress({ street: "", zip: "", city: "Lyon" })).toBe("Lyon");
    expect(formatAddress({ street: "", zip: "", city: "" })).toBe("");
  });
  it("mapsLink encode l'adresse, null si vide", () => {
    expect(mapsLink({ street: "1 rue A", zip: "69000", city: "Lyon" })).toBe(
      "https://www.google.com/maps/search/?api=1&query=1%20rue%20A%2C%2069000%20Lyon");
    expect(mapsLink({ street: "", zip: "", city: "" })).toBeNull();
  });
  it("telLink garde chiffres et +", () => {
    expect(telLink("+33 6 12.34.56.78")).toBe("tel:+33612345678");
  });
  it("duplicateName n'empile pas les « (copie) »", () => {
    expect(duplicateName("Dupont")).toBe("Dupont (copie)");
    expect(duplicateName("Dupont (copie)")).toBe("Dupont (copie)");
  });
});

describe("filterClients", () => {
  const mk = (name: string, extra: Partial<Client> = {}): Client => ({ ...emptyClient(), id: name, name, archived: false, ...extra });
  const list = [mk("Zola", { city: "Nice" }), mk("Alpha", { phone: "0611223344" }), mk("Vieux", { archived: true })];
  it("masque les archivés par défaut et trie par nom", () => {
    expect(filterClients(list, { query: "", showArchived: false }).map((c) => c.name)).toEqual(["Alpha", "Zola"]);
    expect(filterClients(list, { query: "", showArchived: true })).toHaveLength(3);
  });
  it("recherche dans nom, ville, téléphone sans tenir compte de la casse", () => {
    expect(filterClients(list, { query: "nice", showArchived: false })[0].name).toBe("Zola");
    expect(filterClients(list, { query: "0611", showArchived: false })[0].name).toBe("Alpha");
    expect(filterClients(list, { query: "zzz", showArchived: false })).toHaveLength(0);
  });
});

describe("parseClient (document Firestore → Client)", () => {
  it("applique des valeurs par défaut sûres", () => {
    const c = parseClient("id1", { name: "A", kind: "bizarre", archived: "oui" });
    expect(c).toMatchObject({ id: "id1", name: "A", kind: "individual", archived: false, phone: "" });
    expect(parseClient("id2", { name: "B", kind: "company", archived: true })).toMatchObject({ kind: "company", archived: true });
  });
});
