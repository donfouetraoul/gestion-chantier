"use client";
import { isAdminRole } from "@/lib/auth/rbac";
import { useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, Building2, Copy, Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, User } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ClientForm } from "@/components/ClientForm";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { Modal } from "@/components/ui/Modal";
import {
  createClient, deleteClient, duplicateClient, setClientArchived, updateClient, watchClientContracts, watchClientProjects,
  watchClients, type HistoryItem,
} from "@/lib/clientsDb";
import { KIND_LABELS, filterClients, formatAddress, mapsLink, telLink, type Client } from "@/lib/clients";

function History({ title, watch, emptyText }: { title: string; watch: (cb: (i: HistoryItem[]) => void) => () => void; emptyText: string }) {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  useEffect(() => watch(setItems), [watch]);
  return (
    <div>
      <h3 className="text-sm font-medium">{title}{items ? ` (${items.length})` : ""}</h3>
      {items && items.length === 0 && <p className="text-sm text-slate-500">{emptyText}</p>}
      <ul className="mt-1 space-y-1">
        {items?.map((i) => (
          <li key={i.id} className="flex justify-between gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm dark:bg-slate-800">
            <span className="truncate">{i.label}</span><span className="text-slate-500">{i.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ClientDetails({ c }: { c: Client }) {
  const address = formatAddress(c);
  const map = mapsLink(c);
  const link = "inline-flex items-center gap-2 text-sm text-brand-700 underline dark:text-orange-400";
  const watchProjects = useMemo(() => (cb: (i: HistoryItem[]) => void) => watchClientProjects(c.id, cb), [c.id]);
  const watchContracts = useMemo(() => (cb: (i: HistoryItem[]) => void) => watchClientContracts(c.id, cb), [c.id]);
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-1.5">
        {c.contactName && <span className="inline-flex items-center gap-2 text-sm"><User size={16} aria-hidden /> {c.contactName}</span>}
        {c.phone && <a className={link} href={telLink(c.phone)}><Phone size={16} aria-hidden /> {c.phone}</a>}
        {c.email && <a className={link} href={`mailto:${c.email}`}><Mail size={16} aria-hidden /> {c.email}</a>}
        {address && (map ? <a className={link} href={map} target="_blank" rel="noopener noreferrer"><MapPin size={16} aria-hidden /> {address}</a>
          : <span className="text-sm">{address}</span>)}
        {!c.contactName && !c.phone && !c.email && !address && <p className="text-sm text-slate-500">Aucune coordonnée renseignée.</p>}
      </div>
      {c.notes && <p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/40">{c.notes}</p>}
      <History title="Projets" watch={watchProjects} emptyText="Aucun projet pour l'instant." />
      <History title="Contrats d'entretien" watch={watchContracts} emptyText="Aucun contrat pour l'instant." />
    </div>
  );
}

export default function ClientsPage() {
  const { state } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Client | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state.status !== "ready") return;
    return watchClients(setClients);
  }, [state.status]);

  const shown = useMemo(() => filterClients(clients, { query, showArchived }), [clients, query, showArchived]);
  if (state.status !== "ready") return null;
  const { profile } = state;
  const isAdmin = isAdminRole(profile.role);

  async function run(action: () => Promise<void>) {
    setError(null);
    try { await action(); } catch { setError("Action refusée ou impossible."); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Clients</h1>
        <button onClick={() => setEditing("new")} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white">
          <Plus size={16} aria-hidden /> Nouveau client
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-48 flex-1">
          <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input aria-label="Rechercher un client" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, téléphone, ville…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Afficher les archivés
        </label>
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="space-y-2">
        {shown.map((c) => (
          <Accordion
            key={c.id}
            title={<span className="inline-flex items-center gap-2">{c.kind === "company" ? <Building2 size={16} aria-hidden /> : <User size={16} aria-hidden />}{c.name}{c.archived && <span className="rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">archivé</span>}</span>}
            subtitle={[KIND_LABELS[c.kind], c.city, c.phone].filter(Boolean).join(" · ")}
            actions={
              <KebabMenu label={`Actions pour ${c.name}`} actions={[
                { label: "Modifier", icon: <Pencil size={16} />, onSelect: () => setEditing(c) },
                { label: "Dupliquer", icon: <Copy size={16} />, onSelect: () => run(() => duplicateClient(c, profile.uid)) },
                c.archived
                  ? { label: "Désarchiver", icon: <ArchiveRestore size={16} />, onSelect: () => run(() => setClientArchived(c.id, false)) }
                  : { label: "Archiver", icon: <Archive size={16} />, onSelect: () => run(() => setClientArchived(c.id, true)) },
                ...(isAdmin ? [{
                  label: "Supprimer", icon: <Trash2 size={16} />, danger: true,
                  onSelect: () => { if (window.confirm(`Supprimer définitivement « ${c.name} » ? Cette action est irréversible.`)) run(() => deleteClient(c.id)); },
                }] : []),
              ]} />
            }
          >
            <ClientDetails c={c} />
          </Accordion>
        ))}
        {shown.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
            {clients.length === 0 ? "Aucun client. Touchez « Nouveau client » pour commencer." : "Aucun résultat."}
          </p>
        )}
      </div>

      {editing && (
        <Modal title={editing === "new" ? "Nouveau client" : "Modifier le client"} onClose={() => setEditing(null)}>
          <ClientForm
            initial={editing === "new" ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSubmit={async (d) => {
              if (editing === "new") await createClient(d, profile.uid);
              else await updateClient(editing.id, d);
              setEditing(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
