import type { ReactNode } from "react";

/** Montant : jamais coupé en deux lignes, chiffres alignés. À utiliser pour tout montant affiché. */
export function Amount({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`whitespace-nowrap tabular-nums ${className}`}>{children}</span>;
}

/** Classes à ajouter sur un élément qui contient un montant (ex. <strong>). */
export const AMOUNT_CLASS = "whitespace-nowrap tabular-nums";
