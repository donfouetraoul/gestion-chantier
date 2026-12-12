"use client";
import { useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Plus, Send, Trash2 } from "lucide-react";
import { Amount } from "@/components/ui/Amount";
import { EquipmentPicker } from "@/components/quotes/EquipmentPicker";
import { MoneyInput, QtyField } from "@/components/quotes/NumberInputs";
import { Modal } from "@/components/ui/Modal";
import { SendQuoteDialog } from "@/components/quotes/SendQuoteDialog";
import {
  QUOTE_STATUS_LABELS, QUOTE_STATUSES, emptySection, equipmentTotal, freeLine, isValidEmail, labourTotal, lineFromEquipment, lineTotal,
  depositCents, planQuoteBilling, quoteTotal, sectionTotal, validateQuote, withTotal, type Quote, type QuoteDraft, type QuoteLine, type QuoteSection, type QuoteStatus,
} from "@/lib/quotes";
import { dbErrorMessage } from "@/lib/dbErrors";
import { useCompany } from "@/lib/useCompany";
import { formatDateFr, type Project, type ProjectFinance } from "@/lib/projects";
import { formatEuros } from "@/lib/users";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900";

export function QuoteEditor({ initial, id, issuer, project, finance, onSave, onBack, onSent, onApply }: {
  initial: QuoteDraft;
  id: string | null;
  issuer: string;
  /** Projet du devis et sa finance (pour « Appliquer au projet »). */
  project: Project | null;
  finance: ProjectFinance | undefined;
  /** Enregistre le devis et renvoie son identifiant. */
  onSave: (d: QuoteDraft, id: string | null) => Promise<string>;
  onBack: () => void;
  onSent: (id: string) => Promise<void>;
  onApply: (quoteId: string, plan: ReturnType<typeof planQuoteBilling>, projectMaterialIncluded: boolean) => Promise<void>;
}) {
  const company = useCompany();
  const [q, setQ] = useState<QuoteDraft>(initial);
  const [savedId, setSavedId] = useState<string | null>(id);
  const [openId, setOpenId] = useState<string | null>(initial.sections[0]?.id ?? null); // une seule pièce ouverte à la fois
  const [picker, setPicker] = useState<string | null>(null); // id de section
  const [sending, setSending] = useState<Quote | null>(null);
  const [errors, setErrors] = useState<ReturnType<typeof validateQuote>>({});
  const [busy, setBusy] = useState(false);
  const [billing, setBilling] = useState(false);
  const [materialProvided, setMaterialProvided] = useState(project?.materialIncluded ?? false);
  const [billErr, setBillErr] = useState<string | null>(null);
  const [applied, setApplied] = useState<{ at: string; cents: number } | null>(initial.appliedAt ? { at: initial.appliedAt, cents: initial.appliedCents ?? 0 } : null);
  const [fail, setFail] = useState<string | null>(null);

  const patchSection = (sid: string, f: (s: QuoteSection) => QuoteSection) =>
    setQ((p) => ({ ...p, sections: p.sections.map((s) => (s.id === sid ? f(s) : s)) }));
  const patchLine = (sid: string, i: number, patch: Partial<QuoteLine>) =>
    patchSection(sid, (s) => ({ ...s, lines: s.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  const total = useMemo(() => quoteTotal(q), [q]);

  async function save(): Promise<string | null> {
    setFail(null);
    const errs = validateQuote(q);
    setErrors(errs);
    if (Object.keys(errs).length) return null;
    setBusy(true);
    try {
      const nid = await onSave(withTotal(q), savedId);
      setSavedId(nid);
      setBusy(false);
      return nid;
    } catch (e) {
      setFail(dbErrorMessage(e, "Enregistrement"));
      setBusy(false);
      return null;
    }
  }

  async function saveAndClose() { if (await save()) onBack(); }
  async function saveAndSend() {
    const nid = await save();
    if (nid) setSending({ ...withTotal(q), id: nid });
  }

  const section = picker ? q.sections.find((s) => s.id === picker) : null;

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-sm text-slate-600 dark:text-slate-300"><ArrowLeft size={16} aria-hidden /> Retour aux devis</button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Devis {q.number}</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={saveAndClose} className="rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-60">Enregistrer</button>
          <button type="button" disabled={busy} onClick={saveAndSend} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"><Send size={16} aria-hidden /> Envoyer le devis</button>
        </div>
        <select aria-label="Statut du devis" value={q.status} onChange={(e) => setQ({ ...q, status: e.target.value as QuoteStatus })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
          {QUOTE_STATUSES.map((s) => <option key={s} value={s}>{QUOTE_STATUS_LABELS[s]}</option>)}
        </select>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <label className="block space-y-1 text-sm"><span>Titre du devis *</span>
          <input className={input} value={q.title} onChange={(e) => setQ({ ...q, title: e.target.value })} aria-invalid={!!errors.title} />
          {errors.title && <span role="alert" className="text-red-600 dark:text-red-400">{errors.title}</span>}</label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-sm"><span>Numéro du devis</span>
            <input className={input} value={q.number} onChange={(e) => setQ({ ...q, number: e.target.value })} aria-invalid={!!errors.number} />
            {errors.number && <span role="alert" className="text-red-600 dark:text-red-400">{errors.number}</span>}</label>
          <label className="block space-y-1 text-sm"><span>Révision (Rév. #)</span>
            <input className={input} inputMode="numeric" value={q.revision || ""} placeholder="aucune" onChange={(e) => setQ({ ...q, revision: Math.max(0, Math.min(999, parseInt(e.target.value.replace(/\D/g, ""), 10) || 0)) })} /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-sm"><span>Date</span><input type="date" className={input} value={q.date} onChange={(e) => setQ({ ...q, date: e.target.value })} />
            {errors.date && <span role="alert" className="text-red-600 dark:text-red-400">{errors.date}</span>}</label>
          <label className="block space-y-1 text-sm"><span>Validité (jours)</span>
            <select className={input} value={q.validityDays} onChange={(e) => setQ({ ...q, validityDays: Number(e.target.value) })}>{[15, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-sm"><span>Durée estimée (jours)</span>
            <input className={input} inputMode="numeric" value={q.durationDays || ""} placeholder="non indiquée" onChange={(e) => setQ({ ...q, durationDays: Math.max(0, Math.min(999, parseInt(e.target.value.replace(/\D/g, ""), 10) || 0)) })} /></label>
          <label className="block space-y-1 text-sm"><span>Acompte à la signature (%)</span>
            <input className={input} inputMode="decimal" value={q.depositPercent || ""} placeholder="aucun" onChange={(e) => { const n = parseFloat(e.target.value.replace(",", ".")); setQ({ ...q, depositPercent: Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0 }); }} />
            {errors.deposit && <span role="alert" className="text-red-600 dark:text-red-400">{errors.deposit}</span>}</label>
        </div>
        <label className="block space-y-1 text-sm"><span>Introduction (description des travaux, en haut du devis)</span>
          <textarea className={input} rows={3} value={q.intro} onChange={(e) => setQ({ ...q, intro: e.target.value })} placeholder="Ex. : Remise à neuf de l'installation complète aux normes…" /></label>
        <div className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
          <p className="font-medium">{q.client.name || "Client non renseigné"}</p>
          {q.client.address && <p>{q.client.address}</p>}
          {q.client.phone && <p>{q.client.phone}</p>}
          <label className="mt-2 block space-y-1"><span>E-mail du client</span>
            <input type="email" inputMode="email" className={input} value={q.client.email} onChange={(e) => setQ({ ...q, client: { ...q.client, email: e.target.value } })} />
            {q.client.email && !isValidEmail(q.client.email) && <span role="alert" className="text-amber-700 dark:text-amber-400">Adresse e-mail incomplète.</span>}</label>
        </div>
      </div>

      {errors.sections && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errors.sections}</p>}
      {errors.lines && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errors.lines}</p>}

      <datalist id="zones">{["Rez de chaussée", "Étage", "Sous-sol", "Combles", "Extérieur"].map((z) => <option key={z} value={z} />)}</datalist>
      {q.sections.map((s) => (
        <section key={s.id} aria-label={s.label || "Pièce"} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <button type="button" aria-expanded={openId === s.id} onClick={() => setOpenId(openId === s.id ? null : s.id)}
            className="flex w-full items-center gap-2 text-left">
            {openId === s.id ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
            <span className="min-w-0 flex-1 truncate font-medium">{s.label || "Pièce"}<span className="ml-2 text-xs font-normal text-slate-500">{s.zone ? `${s.zone} · ` : ""}{s.lines.length} ligne{s.lines.length > 1 ? "s" : ""}</span></span>
            <Amount className="shrink-0 text-sm font-medium">{formatEuros(sectionTotal(s))}</Amount>
          </button>
          {openId === s.id && <div className="mt-3 space-y-3">
          <div className="flex items-center gap-2">
            <input aria-label="Nom de la pièce" className={`${input} font-medium`} value={s.label} onChange={(e) => patchSection(s.id, (x) => ({ ...x, label: e.target.value }))} placeholder="Nom de la pièce" />
            <button type="button" aria-label={`Supprimer la pièce ${s.label}`} onClick={() => { if (s.lines.length === 0 || window.confirm(`Retirer « ${s.label || "cette pièce"} » du devis ?`)) setQ((p) => ({ ...p, sections: p.sections.filter((x) => x.id !== s.id) })); }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"><Trash2 size={18} aria-hidden /></button>
          </div>

          <label className="block space-y-1 text-sm"><span>Niveau / zone (regroupe les pièces sur le devis)</span>
            <input aria-label={`Niveau de ${s.label || "la pièce"}`} list="zones" className={input} value={s.zone} onChange={(e) => patchSection(s.id, (x) => ({ ...x, zone: e.target.value }))} placeholder="Ex. : Rez de chaussée, Étage (facultatif)" /></label>

          {s.lines.length === 0 && <p className="text-sm text-slate-500">Aucune prestation ni équipement dans cette pièce.</p>}
          {s.lines.map((l, i) => (
            <div key={l.id} className="space-y-1.5 rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <input aria-label="Désignation" className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" value={l.name} onChange={(e) => patchLine(s.id, i, { name: e.target.value })} />
                <button type="button" aria-label={`Retirer ${l.name}`} onClick={() => patchSection(s.id, (x) => ({ ...x, lines: x.lines.filter((_, k) => k !== i) }))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"><Trash2 size={16} aria-hidden /></button>
              </div>
              <textarea aria-label={`Description ${l.name}`} rows={l.description ? 2 : 1} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900" value={l.description} onChange={(e) => patchLine(s.id, i, { description: e.target.value })} placeholder="Description (facultatif) : fourniture et pose de…" />
              <div className="grid grid-cols-[5rem_1fr_1fr] items-center gap-2 text-sm">
                <QtyField label={`Quantité ${l.name}`} unit={l.unit} value={l.qty} onChange={(n) => patchLine(s.id, i, { qty: n })} />
                <MoneyInput label={`Prix unitaire ${l.name} (par ${l.unit})`} value={l.unitCents} onChange={(c) => patchLine(s.id, i, { unitCents: c })} />
                <Amount className="text-right font-medium">{formatEuros(lineTotal(l))}</Amount>
              </div>
              <p className="text-xs text-slate-500">{l.unit} · prix par {l.unit}</p>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setPicker(s.id)} className="inline-flex items-center gap-1 rounded-lg border border-brand-600 px-3 py-2 text-sm font-medium text-brand-700 dark:text-orange-400"><Plus size={16} aria-hidden /> Prestation / équipement du catalogue</button>
            <button type="button" onClick={() => patchSection(s.id, (x) => ({ ...x, lines: [...x.lines, freeLine()] }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700">Ligne libre</button>
          </div>

          <div className="grid grid-cols-[1fr_8rem] items-center gap-2">
            <input aria-label={`Libellé main d'œuvre ${s.label}`} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" value={s.labourLabel} onChange={(e) => patchSection(s.id, (x) => ({ ...x, labourLabel: e.target.value }))} />
            <MoneyInput label={`Main d'œuvre ${s.label} (€ TTC)`} value={s.labourCents} onChange={(c) => patchSection(s.id, (x) => ({ ...x, labourCents: c }))} />
          </div>
          <p className="flex justify-between text-sm font-medium"><span>Sous-total {s.label || "pièce"}</span><Amount>{formatEuros(sectionTotal(s))}</Amount></p>
          </div>}
        </section>
      ))}

      <button type="button" onClick={() => { const ns = emptySection(`Pièce ${q.sections.length + 1}`); setQ((p) => ({ ...p, sections: [...p.sections, ns] })); setOpenId(ns.id); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"><Plus size={16} aria-hidden /> Ajouter une pièce</button>

      <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <div className="grid grid-cols-[1fr_8rem] items-center gap-2">
          <input aria-label="Libellé main d'œuvre générale" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" value={q.globalLabourLabel} onChange={(e) => setQ({ ...q, globalLabourLabel: e.target.value })} />
          <MoneyInput label="Main d'œuvre générale (€ TTC)" value={q.globalLabourCents} onChange={(c) => setQ({ ...q, globalLabourCents: c })} />
        </div>
        <label className="block space-y-1 text-sm"><span>Notes (conditions, délais…)</span><textarea className={input} rows={3} value={q.notes} onChange={(e) => setQ({ ...q, notes: e.target.value })} /></label>
      </div>

      {q.status === "accepted" && project && (
        <div className="space-y-2 rounded-xl border border-emerald-500 bg-emerald-50 p-3 text-sm dark:bg-emerald-950/30">
          <p className="font-medium">Devis accepté : facturation du projet « {project.name} »</p>
          {applied
            ? <p>Montant appliqué le {formatDateFr(applied.at)} : <Amount className="font-semibold">{formatEuros(applied.cents)}</Amount>.</p>
            : <p>Le total du devis peut devenir le montant facturé du projet, sans ressaisie.</p>}
          <button type="button" disabled={busy} onClick={() => { setBillErr(null); setBilling(true); }} className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white disabled:opacity-60">
            {applied ? "Réappliquer au projet" : "Appliquer au projet"}
          </button>
        </div>
      )}

      <div className="space-y-1 rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">
        <p className="flex justify-between"><span>Équipements</span><Amount>{formatEuros(equipmentTotal(q))}</Amount></p>
        <p className="flex justify-between"><span>Main d'œuvre</span><Amount>{formatEuros(labourTotal(q))}</Amount></p>
        <p className="flex justify-between text-base font-semibold"><span>Total{company.vatNote ? " (HT = TTC, TVA non applicable)" : " TTC"}</span><Amount>{formatEuros(total)}</Amount></p>
        {q.depositPercent > 0 && <p className="flex justify-between"><span>Acompte à la signature ({q.depositPercent} %)</span><Amount>{formatEuros(depositCents(q))}</Amount></p>}
      </div>

      {fail && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{fail}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" disabled={busy} onClick={saveAndClose} className="rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-60">Enregistrer</button>
        <button type="button" disabled={busy} onClick={saveAndSend} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"><Send size={16} aria-hidden /> Envoyer le devis</button>
      </div>

      {picker && section && (
        <EquipmentPicker title={`Ajouter à ${section.label || "la pièce"}`} counts={Object.fromEntries(section.lines.filter((l) => l.equipmentId).map((l) => [l.equipmentId, l.qty]))} onClose={() => setPicker(null)}
          onPick={(e) => patchSection(picker, (x) => {
            const same = x.lines.findIndex((l) => l.equipmentId === e.id);
            return same >= 0 ? { ...x, lines: x.lines.map((l, k) => (k === same ? { ...l, qty: l.qty + 1 } : l)) } : { ...x, lines: [...x.lines, lineFromEquipment(e)] };
          })} />
      )}
      {billing && project && (() => {
        const plan = planQuoteBilling(q, project, finance, materialProvided);
        return (
          <Modal title="Appliquer le devis au projet" onClose={() => setBilling(false)}>
            <div className="space-y-3 text-sm">
              <p>Montant facturé du projet : <Amount>{formatEuros(plan.previousBilled)}</Amount> → <strong><Amount>{formatEuros(plan.finance.billedAmount)}</Amount></strong> TTC.</p>
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={materialProvided} onChange={(e) => setMaterialProvided(e.target.checked)} />
                <span>Le matériel est fourni par {company.name} : il est compté pour <Amount>{formatEuros(plan.finance.materialAmount)}</Amount> et exclu de la base des frais de maintenance.</span></label>
              <p className="text-slate-500">L'acompte et les échéances déjà saisis sont conservés. Le statut du projet ne change pas.</p>
              {(plan.error || billErr) && <p role="alert" className="text-red-600 dark:text-red-400">{plan.error ?? billErr}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setBilling(false)} className="rounded-lg border px-4 py-2">Annuler</button>
                <button type="button" disabled={!!plan.error || busy} className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white disabled:opacity-60"
                  onClick={async () => {
                    setBillErr(null);
                    const nid = await save();
                    if (!nid) { setBilling(false); return; }
                    try {
                      await onApply(nid, plan, project.materialIncluded);
                      setApplied({ at: new Date().toISOString().slice(0, 10), cents: plan.finance.billedAmount });
                      setBilling(false);
                    } catch (e) { setBillErr(dbErrorMessage(e, "Application au projet")); }
                  }}>Appliquer</button>
              </div>
            </div>
          </Modal>
        );
      })()}
      {sending && <SendQuoteDialog quote={sending} company={company} issuer={issuer} onClose={() => setSending(null)} onSent={() => { void onSent(sending.id); setQ((p) => ({ ...p, status: p.status === "draft" ? "sent" : p.status })); }} />}
    </div>
  );
}
