"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { BarChart } from "@/components/charts/BarChart";
import { StackBar } from "@/components/charts/StackBar";
import { Accordion } from "@/components/ui/Accordion";
import { isAdminRole, isStaffRole, ROLE_LABELS } from "@/lib/auth/rbac";
import type { Contract, Intervention } from "@/lib/contracts";
import { watchContracts, watchInterventions } from "@/lib/contractsDb";
import { costBreakdown, monthlySeries, statusCounts, taskCounts, yearlySeries, yearsOf } from "@/lib/dashboard";
import { projectResult, sumResults, formatPct, type ProjectResult, type Transaction } from "@/lib/finance";
import { watchTransactions } from "@/lib/financeDb";
import { watchAllLines } from "@/lib/externalsDb";
import type { ProjectExternalLine } from "@/lib/externals";
import { totals as ledgerTotals, type LedgerEntry } from "@/lib/ledger";
import { watchLedger } from "@/lib/ledgerDb";
import { daysBetween, fmtDate } from "@/lib/notifications";
import { STATUSES, STATUS_LABELS, todayIso, type Project, type ProjectFinance } from "@/lib/projects";
import { watchFinances, watchProjects } from "@/lib/projectsDb";
import type { Task } from "@/lib/tasks";
import { watchAllTasks, watchMyTasks } from "@/lib/tasksDb";
import { countUsage, type UsageRow } from "@/lib/usageDb";
import { formatEuros } from "@/lib/users";

function Stat({ label, value, href, tone }: { label: string; value: ReactNode; href?: string; tone?: "bad" | "good" }) {
  const color = tone === "bad" ? "text-red-600 dark:text-red-400" : tone === "good" ? "text-emerald-700 dark:text-emerald-400" : "";
  const body = (
    <div className="h-full rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`whitespace-nowrap text-xl font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

const Money = ({ v, tone }: { v: number; tone?: boolean }) => <span className={tone ? (v < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400") : ""}>{formatEuros(v)}</span>;

export default function DashboardPage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  const role = profile?.role ?? "worker";
  const uid = profile?.uid ?? "";
  const staff = isStaffRole(role);
  const admin = isAdminRole(role);
  const superadmin = role === "superadmin";
  const today = todayIso();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [finances, setFinances] = useState<Record<string, ProjectFinance>>({});
  const [lines, setLines] = useState<ProjectExternalLine[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [mode, setMode] = useState<"month" | "year">("month");
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [usage, setUsage] = useState<UsageRow[] | null>(null);
  const [usageBusy, setUsageBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    const subs = [
      staff ? watchAllTasks(setTasks) : watchMyTasks(uid, setTasks),
      watchContracts(staff, uid, setContracts),
      watchInterventions(staff, uid, setInterventions),
    ];
    if (staff) subs.push(watchProjects(role, uid, setProjects));
    if (admin) subs.push(watchFinances(setFinances), watchAllLines(setLines), watchTransactions(setTxs), watchLedger(setLedger));
    return () => subs.forEach((u) => u());
  }, [profile, staff, admin, role, uid]);

  const tc = useMemo(() => taskCounts(tasks, today), [tasks, today]);
  const contractById = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts]);
  const planned = useMemo(
    () => interventions.filter((i) => i.status === "planned" && contractById.get(i.contractId)?.status === "active" && !contractById.get(i.contractId)?.archived)
      .sort((a, b) => a.plannedDate.localeCompare(b.plannedDate)),
    [interventions, contractById],
  );
  const lateInterv = planned.filter((i) => i.plannedDate < today).length;
  const weekInterv = planned.filter((i) => { const d = daysBetween(today, i.plannedDate); return d >= 0 && d <= 7; }).length;
  const live = projects.filter((p) => !p.archived);
  const byStatus = useMemo(() => statusCounts(projects, STATUSES), [projects]);

  const results = useMemo(() => live.map((p) => projectResult(p, finances[p.id], lines.filter((l) => l.projectId === p.id), txs.filter((t) => t.projectId === p.id))), [live, finances, lines, txs]);
  const total: ProjectResult = useMemo(() => sumResults(results), [results]);
  const years = useMemo(() => yearsOf(txs, Number(today.slice(0, 4))), [txs, today]);
  const series = useMemo(() => (mode === "month" ? monthlySeries(txs, year) : yearlySeries(txs)), [mode, txs, year]);
  const fees = useMemo(() => ledgerTotals(ledger), [ledger]);

  if (!profile) return null;

  async function loadUsage() {
    setUsageBusy(true);
    try { setUsage(await countUsage()); } finally { setUsageBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Bonjour {profile.displayName.split(" ")[0]} 👋</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{ROLE_LABELS[profile.role]} · {fmtDate(today)}</p>
      </div>

      <section aria-label="À suivre" className="space-y-2">
        <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">À suivre</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Tâches en retard" value={tc.late} href="/tasks" tone={tc.late > 0 ? "bad" : undefined} />
          <Stat label="Tâches en cours" value={tc.inProgress} href="/tasks" />
          <Stat label="Entretiens en retard" value={lateInterv} href="/maintenance" tone={lateInterv > 0 ? "bad" : undefined} />
          <Stat label="Entretiens (7 jours)" value={weekInterv} href="/maintenance" />
        </div>
        {planned.length > 0 && (
          <ul className="space-y-1 text-sm" aria-label="Prochains entretiens">
            {planned.slice(0, 3).map((i) => {
              const c = contractById.get(i.contractId)!;
              return (
                <li key={i.id} className="flex flex-wrap justify-between gap-x-2 rounded-lg bg-white px-3 py-2 dark:bg-slate-900">
                  <span className="min-w-0 break-words">{c.equipment} <span className="text-slate-500">— {c.clientName}</span></span>
                  <span className={`whitespace-nowrap tabular-nums ${i.plannedDate < today ? "text-red-600 dark:text-red-400" : "text-slate-500"}`}>{fmtDate(i.plannedDate)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {staff && (
        <section aria-label="Projets" className="space-y-2">
          <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Projets ({live.length})</h2>
          <ul className="flex flex-wrap gap-2">
            {byStatus.map(({ status, count }) => (
              <li key={status}><Link href="/projects" className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900">{STATUS_LABELS[status]} <strong className="tabular-nums">{count}</strong></Link></li>
            ))}
          </ul>
        </section>
      )}

      {admin && (
        <section aria-label="Finances" className="space-y-3">
          <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Finances (TTC, projets non archivés)</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="Chiffre d'affaires" value={<Money v={total.revenue} />} href="/finance" />
            <Stat label="Encaissé" value={<Money v={total.received} />} href="/finance" />
            <Stat label="Reste à encaisser" value={<Money v={total.outstanding} />} href="/finance" />
            <Stat label="Marge réelle" value={<Money v={total.margin} tone />} href="/finance" />
            <Stat label="Marge (%)" value={formatPct(total.marginPct)} href="/finance" />
            <Stat label="Trésorerie" value={<Money v={total.cashBalance} tone />} href="/finance" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Période du graphique" className="flex gap-2">
              {([["month", "Par mois"], ["year", "Par année"]] as const).map(([k, label]) => (
                <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)} className={`rounded-full border px-3 py-1 text-sm ${mode === k ? "border-brand-600 bg-brand-600/10 font-medium" : "border-slate-300 dark:border-slate-700"}`}>{label}</button>
              ))}
            </div>
            {mode === "month" && (
              <label className="flex items-center gap-1 text-sm"><span className="sr-only">Année</span>
                <select aria-label="Année" value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900">
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select></label>
            )}
          </div>
          <BarChart title={mode === "month" ? `Revenus et dépenses saisis, ${year}` : "Revenus et dépenses saisis, par année"} labels={series.map((p) => p.label)}
            series={[{ name: "Revenus", color: "var(--series-1)", values: series.map((p) => p.income) }, { name: "Dépenses", color: "var(--series-2)", values: series.map((p) => p.expense) }]} format={formatEuros} />
          <p className="text-xs text-slate-500">Ce graphique reprend les écritures saisies dans Finances. Le chiffre d'affaires facturé et les échéances de projets figurent dans les cartes ci-dessus.</p>
          <StackBar title="Répartition des coûts engagés" format={formatEuros}
            segments={costBreakdown(total).map((c, i) => ({ ...c, color: `var(--series-${i + 1})` }))} />

          <h2 className="pt-1 text-sm font-medium text-slate-600 dark:text-slate-400">Compte Maintenance Application</h2>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Cumulés" value={<Money v={fees.accrued} />} href="/settings" />
            <Stat label="Réglé" value={<Money v={fees.paid} />} href="/settings" />
            <Stat label="Reste dû" value={<Money v={fees.due} />} href="/settings" />
          </div>
        </section>
      )}

      {superadmin && (
        <Accordion title="Utilisation (indicatif)" subtitle="Nombre de documents par collection">
          <div className="space-y-2 text-sm">
            <p className="text-slate-500">Offre gratuite Firebase : 1 Gio de stockage, 50 000 lectures et 20 000 écritures par jour. Les chiffres exacts sont dans la console Firebase, rubrique Firestore, onglet Utilisation.</p>
            <button onClick={loadUsage} disabled={usageBusy} className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-60 dark:border-slate-700">{usageBusy ? "Calcul…" : usage ? "Actualiser" : "Calculer"}</button>
            {usage && (
              <ul className="space-y-1">
                {usage.map((u) => <li key={u.name} className="flex justify-between gap-2 rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800"><span>{u.label}</span><strong className="tabular-nums">{u.count === null ? "n/d" : u.count}</strong></li>)}
              </ul>
            )}
            {usage && <p className="text-slate-500">Total : <strong className="tabular-nums">{usage.reduce((s, u) => s + (u.count ?? 0), 0)}</strong> documents. Les photos de tâches (stockées dans les tâches) ne sont pas comptées.</p>}
          </div>
        </Accordion>
      )}
    </div>
  );
}
