"use client";
import { useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, CheckCircle2, Pencil, Plus, Power, Trash2, XCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ContractForm } from "@/components/ContractForm";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { Modal } from "@/components/ui/Modal";
import { watchUsers } from "@/lib/access";
import { isAdminRole, isStaffRole } from "@/lib/auth/rbac";
import { watchClients } from "@/lib/clientsDb";
import type { Client } from "@/lib/clients";
import {
  FREQUENCY_LABELS, INTERVENTION_LABELS, STATUS_LABELS, historyOf, isOverdue, nextIntervention, plannedList, scheduleSummary,
  type Contract, type ContractFinance, type Intervention,
} from "@/lib/contracts";
import {
  cancelIntervention, completeIntervention, createContract, deleteContract, markInstallmentPaid, setContractStatus, updateContract,
  watchContractFinances, watchContracts, watchInterventions,
} from "@/lib/contractsDb";
import { formatDateFr, todayIso } from "@/lib/projects";
import { formatEuros } from "@/lib/users";
import type { UserProfile } from "@/types/user";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";

function CloseModal({ i, c, onSubmit, onClose }: { i: Intervention; c: Contract; onSubmit: (notes: string) => Promise<void>; onClose: () => void }) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await onSubmit(notes); onClose(); } catch { setError("Clôture refusée ou impossible."); setBusy(false); }
  }
  return (
    <Modal title={`Clôturer — ${c.equipment}`} onClose={onClose}>
      <form onSubmit={go} className="space-y-3">
        <p className="text-sm text-slate-500">Intervention prévue le {formatDateFr(i.plannedDate)}. La prochaine sera planifiée automatiquement.</p>
        <label className="block space-y-1 text-sm"><span>Rapport d'intervention</span>
          <textarea className={input} rows={4} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">Clôturer l'intervention</button>
      </form>
    </Modal>
  );
}

export default function MaintenancePage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  const staff = profile ? isStaffRole(profile.role) : false;
  const admin = profile ? isAdminRole(profile.role) : false;
  const uid = profile?.uid ?? "";
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [finances, setFinances] = useState<Record<string, ContractFinance>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [tab, setTab] = useState<"todo" | "contracts">("todo");
  const [editing, setEditing] = useState<Contract | "new" | null>(null);
  const [closing, setClosing] = useState<Intervention | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => (profile ? watchContracts(staff, uid, setContracts) : undefined), [profile, staff, uid]);
  useEffect(() => (profile ? watchInterventions(staff, uid, setInterventions) : undefined), [profile, staff, uid]);
  useEffect(() => (admin ? watchContractFinances(setFinances) : undefined), [admin]);
  useEffect(() => (staff ? watchClients(setClients) : undefined), [staff]);
  useEffect(() => (staff ? watchUsers(setUsers) : undefined), [staff]);

  const byId = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts]);
  const technicians = useMemo(
    () => users.filter((u) => u.active && u.role !== "superadmin").sort((a, b) => a.displayName.localeCompare(b.displayName, "fr")).map((u) => ({ uid: u.uid, displayName: u.displayName })),
    [users],
  );
  if (!profile) return null;
  const today = todayIso();
  const todo = plannedList(interventions).filter((i) => byId.has(i.contractId));
  const shown = contracts.filter((c) => showArchived || !c.archived);

  async function run(a: () => Promise<void>) {
    setError(null);
    try { await a(); } catch (e) {
      const code = typeof (e as { code?: unknown })?.code === "string" ? (e as { code: string }).code : "";
      setError(code === "permission-denied"
        ? "Action refusée par Firebase (permission-denied). Vérifiez que les dernières règles Firestore ont bien été publiées."
        : `Action impossible${code ? ` (${code})` : ""}. Réessayez.`);
    }
  }
  async function remove(c: Contract) {
    if (window.confirm(`Supprimer le contrat « ${c.equipment} » et son historique ?`)) await run(() => deleteContract(c));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Entretien</h1>
        {staff && (
          <button onClick={() => setEditing("new")} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"><Plus size={16} aria-hidden /> Nouveau contrat</button>
        )}
      </div>
      {staff && (
        <div role="group" aria-label="Affichage" className="flex gap-2">
          {([["todo", "Interventions"], ["contracts", "Contrats"]] as const).map(([k, label]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}
              className={`rounded-full border px-4 py-1.5 text-sm ${tab === k ? "border-brand-600 bg-brand-600/10 font-medium" : "border-slate-300 dark:border-slate-700"}`}>{label}</button>
          ))}
        </div>
      )}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {(!staff || tab === "todo") && (
        <section aria-label="Interventions à faire" className="space-y-2">
          {todo.length === 0 && <p className="text-sm text-slate-500">{staff ? "Aucune intervention prévue." : "Aucune intervention ne vous est affectée."}</p>}
          {todo.map((i) => {
            const c = byId.get(i.contractId)!;
            return (
              <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{c.equipment} <span className="text-slate-500">— {c.clientName}</span></p>
                  <p className="text-slate-500">{formatDateFr(i.plannedDate)}{c.address ? ` · ${c.address}` : ""}{c.technicianName ? ` · ${c.technicianName}` : ""}
                    {isOverdue(i, today) && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">En retard</span>}</p>
                </div>
                <button onClick={() => setClosing(i)} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"><CheckCircle2 size={16} aria-hidden /> Clôturer</button>
              </div>
            );
          })}
        </section>
      )}

      {staff && tab === "contracts" && (
        <section aria-label="Contrats" className="space-y-2">
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> afficher les archivés</label>
          {shown.length === 0 && <p className="text-sm text-slate-500">Aucun contrat. Touchez « Nouveau contrat » pour commencer.</p>}
          {shown.map((c) => {
            const fin = finances[c.id];
            const next = nextIntervention(interventions, c.id);
            const sum = fin ? scheduleSummary(fin.schedule) : null;
            return (
              <Accordion key={c.id}
                title={<span>{c.equipment} <span className="text-slate-500">— {c.clientName}</span>{c.archived && <span className="ml-2 rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">archivé</span>}</span>}
                subtitle={`${STATUS_LABELS[c.status]} · ${FREQUENCY_LABELS[c.frequency]}${next ? ` · prochaine : ${formatDateFr(next.plannedDate)}` : ""}`}
                actions={<KebabMenu label={`Actions pour ${c.equipment}`} actions={[
                  { label: "Modifier", icon: <Pencil size={16} />, onSelect: () => setEditing(c) },
                  c.status === "active"
                    ? { label: "Mettre fin au contrat", icon: <Power size={16} />, onSelect: () => window.confirm("Mettre fin à ce contrat ? Les interventions à venir seront annulées.") && run(() => setContractStatus(c, { status: "ended" })) }
                    : { label: "Réactiver", icon: <Power size={16} />, onSelect: () => run(() => setContractStatus(c, { status: "active" })) },
                  c.archived
                    ? { label: "Désarchiver", icon: <ArchiveRestore size={16} />, onSelect: () => run(() => setContractStatus(c, { archived: false })) }
                    : { label: "Archiver", icon: <Archive size={16} />, onSelect: () => run(() => setContractStatus(c, { archived: true })) },
                  ...(admin ? [{ label: "Supprimer", icon: <Trash2 size={16} />, danger: true, onSelect: () => remove(c) }] : []),
                ]} />}>
                <div className="space-y-3 text-sm">
                  {c.address && <p>{c.address}</p>}
                  <p className="text-slate-500">Technicien : {c.technicianName || "non affecté"}</p>
                  {c.notes && <p className="whitespace-pre-wrap">{c.notes}</p>}
                  {admin && (
                    <div className="space-y-1 rounded-xl border border-violet-300 p-3 dark:border-violet-800">
                      <p className="font-medium">Tarifs et échéances (TTC)</p>
                      {!fin || fin.annualPrice === 0 ? <p className="text-slate-500">Aucun tarif saisi. Utilisez « Modifier ».</p> : (
                        <>
                          <p>Prix annuel : <strong>{formatEuros(fin.annualPrice)}</strong></p>
                          <ul className="space-y-1">
                            {fin.schedule.map((s, idx) => (
                              <li key={s.dueDate} className="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                                <span>{formatDateFr(s.dueDate)} · {formatEuros(s.amount)}</span>
                                {s.paidAt ? <span className="text-emerald-700 dark:text-emerald-400">Encaissée le {formatDateFr(s.paidAt)}</span>
                                  : <button aria-label={`Encaisser l'échéance du ${formatDateFr(s.dueDate)}`} onClick={() => run(() => markInstallmentPaid(c, fin, idx, uid))}
                                      className="rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700">Encaisser</button>}
                              </li>
                            ))}
                          </ul>
                          {sum && <p>Encaissé : {formatEuros(sum.paid)} · <strong>Reste : {formatEuros(sum.remaining)}</strong></p>}
                        </>
                      )}
                    </div>
                  )}
                  <div className="space-y-1">
                    <p className="font-medium">Historique des interventions</p>
                    {historyOf(interventions, c.id).map((i) => (
                      <div key={i.id} className="flex items-start justify-between gap-2 rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                        <span>{formatDateFr(i.plannedDate)} · {INTERVENTION_LABELS[i.status]}{i.reportNotes && <span className="block text-slate-500">{i.reportNotes}</span>}</span>
                        {i.status === "planned" && (
                          <button aria-label={`Annuler l'intervention du ${formatDateFr(i.plannedDate)}`} onClick={() => window.confirm("Annuler cette intervention ?") && run(() => cancelIntervention(i))}><XCircle size={16} aria-hidden /></button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </Accordion>
            );
          })}
        </section>
      )}

      {editing && staff && (
        <ContractForm contract={editing === "new" ? null : editing} finance={editing === "new" ? null : finances[editing.id] ?? null}
          clients={clients} technicians={technicians} isAdmin={admin} onClose={() => setEditing(null)}
          onSave={(d, f) => (editing === "new" ? createContract(d, f, uid) : updateContract(editing, d, f))} />
      )}
      {closing && byId.get(closing.contractId) && (
        <CloseModal i={closing} c={byId.get(closing.contractId)!} onClose={() => setClosing(null)}
          onSubmit={async (notes) => {
            const next = await completeIntervention(closing, byId.get(closing.contractId)!, notes, uid);
            setNotice(next ? `Intervention clôturée. Prochaine intervention planifiée le ${formatDateFr(next)}.` : "Intervention clôturée (contrat terminé : pas de suivante).");
          }} />
      )}
    </div>
  );
}
