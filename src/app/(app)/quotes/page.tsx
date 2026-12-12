"use client";
import { useEffect, useMemo, useState } from "react";
import { Copy, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Amount } from "@/components/ui/Amount";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { Modal } from "@/components/ui/Modal";
import { CatalogTab } from "@/components/quotes/CatalogTab";
import { QuoteEditor } from "@/components/quotes/QuoteEditor";
import { watchClients } from "@/lib/clientsDb";
import type { Client } from "@/lib/clients";
import { todayIso, type Project, type ProjectFinance } from "@/lib/projects";
import { watchFinances, watchProjects } from "@/lib/projectsDb";
import {
  QUOTE_STATUS_LABELS, QUOTE_STATUS_STYLES, nextQuoteNumber, newQuote, type Quote, type QuoteDraft,
} from "@/lib/quotes";
import { applyQuoteToProject, createQuote, deleteQuote, fetchProjectRooms, saveQuote, setQuoteStatus, watchQuotes } from "@/lib/quotesDb";
import { dbErrorMessage } from "@/lib/dbErrors";
import { fetchProjectPlan } from "@/lib/roomPlanDb";
import { useCompany } from "@/lib/useCompany";
import { formatEuros } from "@/lib/users";

type Tab = "quotes" | "catalog";
type Editing = { id: string | null; draft: QuoteDraft } | null;

export default function QuotesPage() {
  const { state } = useAuth();
  const company = useCompany();
  const [tab, setTab] = useState<Tab>("quotes");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [finances, setFinances] = useState<Record<string, ProjectFinance>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [editing, setEditing] = useState<Editing>(null);
  const [creating, setCreating] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [preselect, setPreselect] = useState<string | null>(null);

  const ready = state.status === "ready";
  const role = ready ? state.profile.role : null;
  const uid = ready ? state.profile.uid : "";
  useEffect(() => {
    if (!role) return;
    const subs = [watchQuotes(setQuotes, (e) => setError(dbErrorMessage(e, "Lecture des devis"))), watchProjects(role, uid, setProjects), watchClients(setClients), watchFinances(setFinances)];
    return () => subs.forEach((u) => u());
  }, [role, uid]);

  // Lien depuis la fiche d'un projet : /quotes/?project=ID ouvre directement « Nouveau devis ».
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("project");
    if (p) setPreselect(p);
  }, []);
  useEffect(() => {
    if (preselect && projects.some((p) => p.id === preselect)) {
      setProjectId(preselect);
      setCreating(true);
      setPreselect(null);
    }
  }, [preselect, projects]);

  const activeProjects = useMemo(() => projects.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name, "fr")), [projects]);
  if (!ready) return null;
  const { profile } = state;

  async function start() {
    setError(null);
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;
    try {
      const rooms = await fetchProjectRooms(project.id);
      const plan = await fetchProjectPlan(project.id).catch(() => ({}));
      const client = clients.find((c) => c.id === project.clientId) ?? null;
      const draft = newQuote({ project, rooms, client, existingNumbers: quotes.map((q) => q.number), today: todayIso(), plan, defaults: { depositPercent: company.defaultDepositPercent, intro: company.defaultIntro } });
      setCreating(false);
      setEditing({ id: null, draft });
    } catch { setError("Impossible de préparer le devis."); }
  }

  async function run(action: () => Promise<void>) {
    setError(null);
    try { await action(); } catch (e) { setError(dbErrorMessage(e)); }
  }

  const tabBtn = (t: Tab, label: string) => (
    <button role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
      className={`flex-1 rounded-lg px-3 py-2 text-sm ${tab === t ? "bg-brand-600 font-medium text-white" : "border border-slate-300 dark:border-slate-700"}`}>{label}</button>
  );

  if (editing) {
    return (
      <QuoteEditor
        initial={editing.draft} id={editing.id} issuer={profile.displayName}
        project={projects.find((p) => p.id === editing.draft.projectId) ?? null}
        finance={finances[editing.draft.projectId]}
        onApply={(quoteId, plan, projectMaterialIncluded) => applyQuoteToProject(quoteId, editing.draft.projectId, plan.finance, plan.materialIncluded, projectMaterialIncluded)}
        onBack={() => setEditing(null)}
        onSave={async (d, id) => { if (id) { await saveQuote(id, d); return id; } return createQuote(d, profile.uid); }}
        onSent={async (id) => { const cur = quotes.find((q) => q.id === id); if (!cur || cur.status === "draft") await setQuoteStatus(id, "sent"); }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Devis</h1>
      <div role="tablist" className="flex gap-2">{tabBtn("quotes", "Devis")}{tabBtn("catalog", "Catalogue")}</div>

      {tab === "catalog" && <CatalogTab uid={profile.uid} />}

      {tab === "quotes" && (
        <>
          <div className="flex justify-end">
            <button onClick={() => { setProjectId(activeProjects[0]?.id ?? ""); setCreating(true); }} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white">
              <Plus size={16} aria-hidden /> Nouveau devis
            </button>
          </div>
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div className="space-y-2">
            {quotes.map((q) => (
              <div key={q.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing({ id: q.id, draft: (({ id: _id, ...d }) => d)(q) })}>
                  <p className="flex items-center gap-2 text-sm font-medium"><FileText size={16} aria-hidden className="shrink-0" /><span className="truncate">{q.number} · {q.title}</span></p>
                  <p className="truncate text-xs text-slate-500">{q.client.name || "Sans client"} · {q.date}</p>
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs ${QUOTE_STATUS_STYLES[q.status]}`}>{QUOTE_STATUS_LABELS[q.status]}</span>
                </button>
                <Amount className="shrink-0 text-sm font-semibold">{formatEuros(q.totalCents)}</Amount>
                <KebabMenu label={`Actions pour le devis ${q.number}`} actions={[
                  { label: "Modifier", icon: <Pencil size={16} />, onSelect: () => setEditing({ id: q.id, draft: (({ id: _id, ...d }) => d)(q) }) },
                  { label: "Dupliquer", icon: <Copy size={16} />, onSelect: () => run(async () => {
                    const { id: _id, ...d } = q;
                    await createQuote({ ...d, number: nextQuoteNumber(quotes.map((x) => x.number), d.date), status: "draft", title: `${d.title} (copie)` }, profile.uid);
                  }) },
                  { label: "Supprimer", icon: <Trash2 size={16} />, danger: true, onSelect: () => { if (window.confirm(`Supprimer le devis ${q.number} ? Cette action est irréversible.`)) run(() => deleteQuote(q.id)); } },
                ]} />
              </div>
            ))}
            {quotes.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                Aucun devis. Touchez « Nouveau devis » : une section est créée pour chaque pièce du projet.
              </p>
            )}
          </div>
        </>
      )}

      {creating && (
        <Modal title="Nouveau devis" onClose={() => setCreating(false)}>
          <div className="space-y-3">
            {activeProjects.length === 0
              ? <p className="text-sm text-slate-500">Aucun projet. Créez d'abord un projet avec ses pièces.</p>
              : (
                <label className="block space-y-1 text-sm"><span>Projet</span>
                  <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900">
                    {activeProjects.map((p) => <option key={p.id} value={p.id}>{p.name}{p.clientName ? ` — ${p.clientName}` : ""}</option>)}
                  </select></label>
              )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setCreating(false)} className="rounded-lg border px-4 py-2 text-sm">Annuler</button>
              <button onClick={start} disabled={!projectId} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">Continuer</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
