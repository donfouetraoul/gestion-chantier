"use client";
import { useEffect, useState } from "react";
import { DEFAULT_COMPANY, type Company } from "@/lib/company";
import { watchCompany } from "@/lib/companyDb";

/** Informations de l'entreprise en direct (valeurs par défaut tant que rien n'est enregistré ou si la lecture échoue). */
export function useCompany(): Company {
  const [company, setCompany] = useState<Company>(DEFAULT_COMPANY);
  useEffect(() => {
    try { return watchCompany(setCompany); } catch { return undefined; }
  }, []);
  return company;
}
