import { DJINCE_LOGO_DATA_URL } from "@/lib/djinceLogo";

/** Informations de l'entreprise (en-tête des devis, logo dans l'application). */
export interface Company {
  name: string;
  siret: string; // 14 chiffres, sans espaces
  phone: string;
  email: string;
  address: string;
  paymentTerms: string;
  logo: string; // data URL JPEG ; "" = logo d'origine de DJINCE ELEC
  legalName: string; // ex. « DJINCE ELEC EI » (pied de page des devis)
  insurance: string; // ex. « RCP et décennale : ERGO FRANCE n° … »
  iban: string;
  bic: string;
  vatNote: string; // ex. « TVA non applicable, art. 293 B du CGI » ; si renseigné : devis en franchise de TVA (HT = TTC)
  defaultDepositPercent: number; // 0 = pas d'acompte par défaut
  defaultIntro: string;
}

export const DEFAULT_COMPANY: Company = {
  name: "DJINCE ELEC", siret: "89788106600020", phone: "", email: "", paymentTerms: "", logo: "",
  address: "8 Rue de la Tuilerie Betouille, 77950 Rubelles",
  legalName: "DJINCE ELEC EI",
  insurance: "RCP et décennale : ERGO FRANCE n° SV75020721/09687 - 12 bis rue de la victoire 75009 Paris (France)",
  iban: "", bic: "", // à saisir dans l'application (jamais dans le code : le dépôt GitHub est public)
  vatNote: "TVA non applicable, art. 293 B du CGI. Non assujetti à la TVA.",
  defaultDepositPercent: 0, defaultIntro: "",
};

export const MAX_LOGO_CHARS = 150_000;

export type CompanyErrors = Partial<Record<keyof Company, string>>;

export function digitsOnly(s: string): string { return s.replace(/\D/g, ""); }

/** « 89788106600020 » → « 897 881 066 00020 ». */
export function formatSiret(s: string): string {
  const d = digitsOnly(s);
  if (d.length !== 14) return s;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
}

export function validateCompany(c: Company): CompanyErrors {
  const e: CompanyErrors = {};
  if (!c.name.trim()) e.name = "Le nom de l'entreprise est obligatoire.";
  else if (c.name.trim().length > 80) e.name = "80 caractères maximum.";
  if (c.siret.trim() && digitsOnly(c.siret).length !== 14) e.siret = "Le SIRET comporte 14 chiffres.";
  if (c.phone.length > 30) e.phone = "30 caractères maximum.";
  if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) e.email = "Adresse e-mail invalide.";
  if (c.address.length > 200) e.address = "200 caractères maximum.";
  if (c.paymentTerms.length > 600) e.paymentTerms = "600 caractères maximum.";
  if (c.legalName.length > 80) e.legalName = "80 caractères maximum.";
  if (c.insurance.length > 300) e.insurance = "300 caractères maximum.";
  if (c.iban.trim() && !/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(c.iban.replace(/\s/g, "").toUpperCase())) e.iban = "IBAN invalide (ex. FR76 …).";
  if (c.bic.length > 20) e.bic = "20 caractères maximum.";
  if (c.vatNote.length > 200) e.vatNote = "200 caractères maximum.";
  if (!Number.isFinite(c.defaultDepositPercent) || c.defaultDepositPercent < 0 || c.defaultDepositPercent > 100) e.defaultDepositPercent = "Entre 0 et 100 %.";
  if (c.defaultIntro.length > 600) e.defaultIntro = "600 caractères maximum.";
  if (c.logo && (!c.logo.startsWith("data:image/") || c.logo.length > MAX_LOGO_CHARS)) e.logo = "Logo invalide ou trop lourd.";
  return e;
}

export function normalizeCompany(c: Company): Company {
  return {
    name: c.name.trim(), siret: digitsOnly(c.siret), phone: c.phone.trim(), email: c.email.trim(), address: c.address.trim(),
    paymentTerms: c.paymentTerms.trim(), logo: c.logo,
    legalName: c.legalName.trim(), insurance: c.insurance.trim(), iban: c.iban.replace(/\s+/g, "").toUpperCase(), bic: c.bic.trim().toUpperCase(),
    vatNote: c.vatNote.trim(), defaultDepositPercent: c.defaultDepositPercent, defaultIntro: c.defaultIntro.trim(),
  };
}

/** Lecture tolérante du document Firestore ; les champs absents prennent la valeur par défaut (nom et SIRET de Djince). */
export function parseCompany(d: Record<string, unknown> | undefined): Company {
  const s = (v: unknown, fallback: string) => (typeof v === "string" ? v : fallback);
  if (!d) return DEFAULT_COMPANY;
  return {
    name: s(d.name, DEFAULT_COMPANY.name) || DEFAULT_COMPANY.name, siret: s(d.siret, DEFAULT_COMPANY.siret),
    phone: s(d.phone, ""), email: s(d.email, ""), address: s(d.address, "") || DEFAULT_COMPANY.address, paymentTerms: s(d.paymentTerms, ""), logo: s(d.logo, ""),
    legalName: s(d.legalName, "") || DEFAULT_COMPANY.legalName, insurance: s(d.insurance, "") || DEFAULT_COMPANY.insurance, iban: s(d.iban, ""), bic: s(d.bic, ""),
    vatNote: s(d.vatNote, DEFAULT_COMPANY.vatNote),
    defaultDepositPercent: typeof d.defaultDepositPercent === "number" ? d.defaultDepositPercent : 0, defaultIntro: s(d.defaultIntro, ""),
  };
}

/**
 * Logo proposé (en attendant un logo définitif) : éclair orange (électricité) devant une hélice de ventilateur
 * cerclée de bleu (climatisation, pompe à chaleur), sur fond bleu nuit.
 */
export const DEFAULT_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
<rect width="120" height="120" rx="26" fill="#0f2a4a"/>
<circle cx="60" cy="60" r="42" fill="none" stroke="#38bdf8" stroke-width="5"/>
<g fill="#38bdf8" fill-opacity="0.55">
<path d="M60 60C60 34 78 24 92 33C80 38 69 47 60 60Z"/>
<path d="M60 60C60 34 78 24 92 33C80 38 69 47 60 60Z" transform="rotate(120 60 60)"/>
<path d="M60 60C60 34 78 24 92 33C80 38 69 47 60 60Z" transform="rotate(240 60 60)"/>
</g>
<polygon points="67,14 35,67 56,67 49,106 86,50 63,50" fill="#f97316" stroke="#fff7ed" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

/** Logo d'origine : celui des devis actuels de Djince. (L'ancien logo proposé en SVG reste disponible ci-dessus.) */
export const DEFAULT_LOGO_DATA_URL = DJINCE_LOGO_DATA_URL;
