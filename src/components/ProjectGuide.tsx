"use client";
import Link from "next/link";
import { Check, FileText } from "lucide-react";
import { Amount } from "@/components/ui/Amount";
import { planIsEmpty, planTotal, type ProjectPlan } from "@/lib/roomPlan";
import type { Room } from "@/lib/rooms";
import type { Quote } from "@/lib/quotes";
import { QUOTE_STATUS_LABELS } from "@/lib/quotes";
import { formatEuros } from "@/lib/users";

/** Fil conducteur du projet pour l'administrateur : 1) pièces, 2) prestations par pièce, 3) devis. Montre où l'on en est et la suite. */
export function ProjectGuide({ projectId, rooms, plan, quotes }: { projectId: string; rooms: Room[]; plan: ProjectPlan; quotes: Quote[] }) {
  const active = rooms.filter((r) => !r.archived);
  const planned = active.filter((r) => !planIsEmpty(plan[r.id]));
  const total = active.reduce((t, r) => t + planTotal(plan[r.id]), 0);
  const mine = quotes.filter((q) => q.projectId === projectId);
  const steps = [
    { done: active.length > 0, title: "Pièces", text: active.length ? `${active.length} pièce${active.length > 1 ? "s" : ""} ajoutée${active.length > 1 ? "s" : ""}` : "Ajoutez les pièces du projet (salon, chambre…) ci-dessous." },
    { done: planned.length > 0, title: "Prestations par pièce",
      text: planned.length ? `${planned.length} pièce${planned.length > 1 ? "s" : ""} sur ${active.length} avec prestations` : "Ouvrez une pièce, onglet « Prestations / devis », et ajoutez-y prestations et équipements." },
    { done: mine.length > 0, title: "Devis", text: mine.length ? `${mine.length} devis : ${mine.slice(0, 2).map((q) => `${q.number} (${QUOTE_STATUS_LABELS[q.status].toLowerCase()})`).join(", ")}` : "Créez le devis : tout ce qui est saisi y est repris." },
  ];
  return (
    <div className="space-y-3 rounded-xl border border-brand-600/40 bg-brand-600/5 p-3 text-sm" aria-label="Étapes du projet">
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-start gap-2">
            <span aria-hidden className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${s.done ? "bg-emerald-600 text-white" : "border border-slate-400 text-slate-500"}`}>
              {s.done ? <Check size={14} /> : i + 1}
            </span>
            <span><span className="font-medium">{s.title}</span><span className="sr-only">{s.done ? " (fait)" : " (à faire)"}</span><br /><span className="text-slate-600 dark:text-slate-300">{s.text}</span></span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">Estimation : <Amount>{formatEuros(total)}</Amount></span>
        <Link href={`/quotes/?project=${projectId}`} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 font-medium ${planned.length ? "bg-brand-600 text-white" : "border border-slate-300 dark:border-slate-700"}`}>
          <FileText size={16} aria-hidden /> {mine.length ? "Nouveau devis du projet" : "Créer le devis du projet"}
        </Link>
      </div>
    </div>
  );
}
