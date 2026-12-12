"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Amount } from "@/components/ui/Amount";
import { RoomPlanEditor } from "@/components/quotes/RoomPlanEditor";
import { dbErrorMessage } from "@/lib/dbErrors";
import { newId } from "@/lib/quotes";
import { emptyPlan, planTotal, type RoomPlan } from "@/lib/roomPlan";
import { saveRoomPlan } from "@/lib/roomPlanDb";
import { formatEuros } from "@/lib/users";

/** Onglet « Devis » d'une pièce : prestations et équipements prévus, enregistrés dans le projet puis repris dans le devis. */
export function RoomPlanPanel({ projectId, roomId, roomLabel, plan, uid, copyFrom = [] }: {
  projectId: string; roomId: string; roomLabel: string; plan: RoomPlan | undefined; uid: string; copyFrom?: { id: string; label: string; plan: RoomPlan }[];
}) {
  const [draft, setDraft] = useState<RoomPlan>(plan ?? emptyPlan());
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (!dirty) setDraft(plan ?? emptyPlan()); }, [plan, dirty]);

  async function save() {
    setBusy(true); setMsg(null);
    try { await saveRoomPlan(projectId, roomId, draft, uid); setDirty(false); setMsg({ ok: true, text: "Enregistré." }); }
    catch (e) { setMsg({ ok: false, text: dbErrorMessage(e, "Enregistrement") }); }
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <p className="text-slate-500">Saisissez ici les prestations et équipements de la pièce : ils seront repris tels quels quand vous créerez le devis du projet.</p>
      {copyFrom.length > 0 && (
        <label className="block space-y-1"><span className="text-slate-600 dark:text-slate-300">Gagner du temps : copier les prestations d'une autre pièce</span>
          <select aria-label="Copier depuis une autre pièce" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" value=""
            onChange={(e) => {
              const src = copyFrom.find((c) => c.id === e.target.value);
              if (!src) return;
              setDraft((d) => ({ ...d, zone: d.zone || src.plan.zone, lines: [...d.lines, ...src.plan.lines.map((l) => ({ ...l, id: newId() }))] }));
              setDirty(true); setMsg(null);
            }}>
            <option value="">Choisir une pièce…</option>
            {copyFrom.map((c) => <option key={c.id} value={c.id}>{c.label} ({c.plan.lines.length} ligne{c.plan.lines.length > 1 ? "s" : ""})</option>)}
          </select></label>
      )}
      <RoomPlanEditor label={roomLabel} value={draft} onChange={(p) => { setDraft(p); setDirty(true); setMsg(null); }} />
      <div className="sticky bottom-24 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
        <span className="font-medium">Total prévu : <Amount>{formatEuros(planTotal(draft))}</Amount></span>
        <button type="button" disabled={!dirty || busy} onClick={save} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-4 py-2 font-medium text-white disabled:opacity-50">
          {!dirty && msg?.ok ? <><Check size={16} aria-hidden /> Enregistré</> : "Enregistrer"}
        </button>
      </div>
      {dirty && <p className="text-amber-700 dark:text-amber-400">Modifications non enregistrées.</p>}
      {msg && !msg.ok && <p role="alert" className="text-red-600 dark:text-red-400">{msg.text}</p>}
    </div>
  );
}
