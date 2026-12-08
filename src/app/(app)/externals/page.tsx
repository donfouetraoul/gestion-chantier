"use client";
import { useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, Pencil, Phone, Plus, Search, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { Modal } from "@/components/ui/Modal";
import { isAdminRole } from "@/lib/auth/rbac";
import {
  KIND_LABELS, emptyExternal, filterExternals, validateExternal, type External, type ExternalDraft, type ExternalKind,
} from "@/lib/externals";
import { createExternal, deleteExternal, externalHasLines, setExternalArchived, updateExternal, watchExternals } from "@/lib/externalsDb";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";

function ExternalForm({ initial, title, onSave, onClose }: { initial: ExternalDraft; title: string; onSave: (d: ExternalDraft) => Promise<void>; onClose: () => void }) {
  const [d, setD] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ExternalDraft>(k: K, v: ExternalDraft[K]) => setD((p) => ({ ...p, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateExternal(d);
    if (err) return setError(err);
    setBusy(true);
    try { await onSave(d); onClose(); } catch { setError("Enregistrement refusé ou impossible."); setBusy(false); }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block space-y-1 text-sm"><span>Type</span>
          <select className={input} value={d.kind} onChange={(e) => set("kind", e.target.value as ExternalKind)}>
            <option value="worker">Intervenant</option><option value="supplier">Fournisseur</option></select></label>
        <label className="block space-y-1 text-sm"><span>Nom</span><input className={input} value={d.name} maxLength={80} onChange={(e) => set("name", e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span>Métier / activité</span><input className={input} value={d.trade} maxLength={60} onChange={(e) => set("trade", e.target.value)} placeholder="ex : Électricien" /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-sm"><span>Téléphone</span><input className={input} inputMode="tel" value={d.phone} onChange={(e) => set("phone", e.target.value)} /></label>
          <label className="space-y-1 text-sm"><span>E-mail</span><input className={input} inputMode="email" value={d.email} onChange={(e) => set("email", e.target.value)} /></label>
        </div>
        <label className="block space-y-1 text-sm"><span>Notes</span><textarea className={input} rows={3} value={d.notes} onChange={(e) => set("notes", e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">Enregistrer</button>
      </form>
    </Modal>
  );
}

export default function ExternalsPage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  const [list, setList] = useState<External[]>([]);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ExternalKind | "all">("all");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<{ ext: External | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => (profile ? watchExternals(setList) : undefined), [profile]);
  const shown = useMemo(() => filterExternals(list, { query, kind, showArchived }), [list, query, kind, showArchived]);
  if (!profile) return null;
  const admin = isAdminRole(profile.role);

  async function run(a: () => Promise<void>) {
    setError(null);
    try { await a(); } catch { setError("Action refusée ou impossible."); }
  }

  async function remove(e: External) {
    if (await externalHasLines(e.id).catch(() => true)) return setError("Cette personne est rattachée à un projet : archivez-la plutôt que de la supprimer.");
    if (window.confirm(`Supprimer « ${e.name} » ?`)) await run(() => deleteExternal(e.id));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Équipe externe</h1>
        <button onClick={() => setEditing({ ext: null })} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"><Plus size={16} aria-hidden /> Ajouter</button>
      </div>
      <p className="text-sm text-slate-500">Intervenants et fournisseurs sans accès à l'application. Les montants TTC se saisissent dans chaque projet.</p>
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-48 flex-1"><Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input aria-label="Rechercher une personne" className={input + " pl-9"} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher…" /></label>
        <select aria-label="Filtrer par type" className={input + " w-auto"} value={kind} onChange={(e) => setKind(e.target.value as ExternalKind | "all")}>
          <option value="all">Tous</option><option value="worker">Intervenants</option><option value="supplier">Fournisseurs</option></select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> archivés</label>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {shown.length === 0 && <p className="text-sm text-slate-500">Aucune personne.</p>}
      {shown.map((e) => (
        <Accordion key={e.id} title={<span>{e.name}{e.archived && <span className="ml-2 rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">archivé</span>}</span>}
          subtitle={[KIND_LABELS[e.kind], e.trade].filter(Boolean).join(" · ")}
          actions={<KebabMenu label={`Actions pour ${e.name}`} actions={[
            { label: "Modifier", icon: <Pencil size={16} />, onSelect: () => setEditing({ ext: e }) },
            e.archived
              ? { label: "Désarchiver", icon: <ArchiveRestore size={16} />, onSelect: () => run(() => setExternalArchived(e, false)) }
              : { label: "Archiver", icon: <Archive size={16} />, onSelect: () => run(() => setExternalArchived(e, true)) },
            ...(admin ? [{ label: "Supprimer", icon: <Trash2 size={16} />, danger: true, onSelect: () => remove(e) }] : []),
          ]} />}>
          <div className="space-y-1 text-sm">
            {e.phone && <p className="flex items-center gap-1"><Phone size={14} aria-hidden /> <a className="underline" href={`tel:${e.phone.replace(/[^\d+]/g, "")}`}>{e.phone}</a></p>}
            {e.email && <p>{e.email}</p>}
            {e.notes && <p className="whitespace-pre-wrap">{e.notes}</p>}
            {!e.phone && !e.email && !e.notes && <p className="text-slate-500">Aucun détail.</p>}
          </div>
        </Accordion>
      ))}
      {editing && (
        <ExternalForm title={editing.ext ? "Modifier la personne" : "Nouvelle personne"}
          initial={editing.ext ? { kind: editing.ext.kind, name: editing.ext.name, phone: editing.ext.phone, email: editing.ext.email, trade: editing.ext.trade, notes: editing.ext.notes } : emptyExternal()}
          onClose={() => setEditing(null)}
          onSave={(d) => (editing.ext ? updateExternal(editing.ext, d) : createExternal(d, profile.uid).then(() => undefined))} />
      )}
    </div>
  );
}
