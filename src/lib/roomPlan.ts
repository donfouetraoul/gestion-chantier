import { lineTotal, type QuoteLine } from "@/lib/quotes";

/** Prestations et équipements prévus dans une pièce d'un projet (repris tels quels dans le devis). */
export interface RoomPlan {
  zone: string; // niveau (« Rez de chaussée », « Étage »…), facultatif
  lines: QuoteLine[];
  labourLabel: string;
  labourCents: number;
}
/** Plan d'un projet : une entrée par identifiant de pièce. */
export type ProjectPlan = Record<string, RoomPlan>;

export const emptyPlan = (): RoomPlan => ({ zone: "", lines: [], labourLabel: "Main d'œuvre", labourCents: 0 });

export const planTotal = (p: RoomPlan | undefined): number => (p ? p.lines.reduce((t, l) => t + lineTotal(l), 0) + p.labourCents : 0);
export const planIsEmpty = (p: RoomPlan | undefined): boolean => !p || (p.lines.length === 0 && p.labourCents === 0);
