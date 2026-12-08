"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Mail, Search, UserCheck, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import {
  approveRequest, createInvitation, deleteInvitation, rejectRequest, setHourlyRate, updateUserAccess,
  updateUserDetails, watchAccessRequests, watchInvitations, watchRates, watchUsers,
  type AccessRequest, type Invitation,
} from "@/lib/access";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import { centsToInput, eurosToCents, filterUsers, formatEuros, isValidEmail, isValidPhone, type UserFilter } from "@/lib/users";
import { ROLES, type Role, type UserProfile } from "@/types/user";

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";

function RoleSelect({ value, onChange, label, disabled }: { value: Role; onChange: (r: Role) => void; label: string; disabled?: boolean }) {
  const { state } = useAuth();
  const isSuper = state.status === "ready" && state.profile.role === "superadmin";
  const roles = ROLES.filter((r) => r !== "superadmin" || isSuper || value === "superadmin");
  return (
    <select aria-label={label} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value as Role)} className={input + " w-auto"}>
      {roles.map((r) => (
        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
      ))}
    </select>
  );
}

function RequestRow({ req }: { req: AccessRequest }) {
  const [role, setRole] = useState<Role>("worker");
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{req.displayName}</p>
        <p className="truncate text-sm text-slate-500">{req.email}</p>
      </div>
      <RoleSelect value={role} onChange={setRole} label={`Rôle pour ${req.displayName}`} />
      <button disabled={busy} onClick={async () => { setBusy(true); try { await approveRequest(req, role); } finally { setBusy(false); } }}
        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm text-white disabled:opacity-60">
        <Check size={16} aria-hidden /> Autoriser
      </button>
      <button disabled={busy} onClick={() => rejectRequest(req.uid)} aria-label={`Refuser ${req.displayName}`}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border text-slate-500">
        <X size={16} aria-hidden />
      </button>
    </li>
  );
}

function InviteForm({ users, invitedBy }: { users: UserProfile[]; invitedBy: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("worker");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    const clean = email.trim().toLowerCase();
    if (!isValidEmail(clean)) return setError("Adresse e-mail invalide.");
    if (users.some((u) => u.email.toLowerCase() === clean)) return setError("Cette personne a déjà un accès.");
    try {
      await createInvitation(clean, role, invitedBy);
      setOk(`${clean} pourra entrer dès sa connexion Google.`);
      setEmail("");
    } catch {
      setError("Invitation impossible. Réessayez.");
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <p className="text-sm text-slate-500">Autorisez une adresse Google à l'avance : pas de validation à faire ensuite.</p>
      <div className="flex flex-wrap gap-2">
        <input aria-label="E-mail Google à inviter" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="prenom.nom@gmail.com" className={input + " min-w-48 flex-1"} />
        <RoleSelect value={role} onChange={setRole} label="Rôle de la personne invitée" />
        <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm text-white">
          <Mail size={16} aria-hidden /> Inviter
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {ok && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{ok}</p>}
    </form>
  );
}

function UserCard({ u, isMe, rate }: { u: UserProfile; isMe: boolean; rate: number | undefined }) {
  const { state } = useAuth();
  const locked = u.role === "superadmin" && !(state.status === "ready" && state.profile.role === "superadmin");
  const [name, setName] = useState(u.displayName);
  const [phone, setPhone] = useState(u.phone ?? "");
  const [role, setRole] = useState<Role>(u.role);
  const [rateStr, setRateStr] = useState(rate === undefined ? "" : centsToInput(rate));
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setRateStr(rate === undefined ? "" : centsToInput(rate)); }, [rate]);

  async function save() {
    setMsg(null);
    if (!name.trim()) return setMsg({ kind: "err", text: "Le nom est obligatoire." });
    if (!isValidPhone(phone)) return setMsg({ kind: "err", text: "Téléphone invalide." });
    const cents = rateStr.trim() === "" ? null : eurosToCents(rateStr);
    if (rateStr.trim() !== "" && cents === null) return setMsg({ kind: "err", text: "Taux horaire invalide (ex : 35 ou 35,50)." });
    setBusy(true);
    try {
      if (name.trim() !== u.displayName || phone.trim() !== (u.phone ?? "")) await updateUserDetails(u.uid, { displayName: name, phone });
      if (!isMe && role !== u.role) await updateUserAccess(u.uid, { role });
      if (cents !== (rate ?? null)) await setHourlyRate(u.uid, cents);
      setMsg({ kind: "ok", text: "Enregistré." });
    } catch {
      setMsg({ kind: "err", text: "Enregistrement refusé ou impossible." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Accordion
      title={u.displayName + (isMe ? " (vous)" : "")}
      subtitle={`${ROLE_LABELS[u.role]} · ${u.active ? "actif" : "désactivé"}${rate !== undefined ? ` · ${formatEuros(rate)}/h` : ""}`}
      actions={isMe || locked ? undefined : (
        <KebabMenu actions={[
          u.active
            ? { label: "Désactiver l'accès", danger: true, onSelect: () => updateUserAccess(u.uid, { active: false }) }
            : { label: "Réactiver l'accès", onSelect: () => updateUserAccess(u.uid, { active: true }) },
        ]} />
      )}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm"><span>Nom</span><input className={input} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="space-y-1 text-sm"><span>Téléphone</span><input className={input} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="space-y-1 text-sm"><span>E-mail Google</span><input className={input} value={u.email} readOnly disabled /></label>
        <label className="space-y-1 text-sm"><span>Rôle</span>
          <RoleSelect label={`Rôle de ${u.displayName}`} value={role} onChange={setRole} disabled={isMe || locked} />
        </label>
        <label className="space-y-1 text-sm"><span>Taux horaire (€/h) — visible par l'administrateur seul</span>
          <input className={input} inputMode="decimal" value={rateStr} onChange={(e) => setRateStr(e.target.value)} placeholder="ex : 35,00" />
        </label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button disabled={busy} onClick={save} className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white disabled:opacity-60">Enregistrer</button>
        {msg && <p role={msg.kind === "err" ? "alert" : "status"} className={`text-sm ${msg.kind === "err" ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}>{msg.text}</p>}
      </div>
    </Accordion>
  );
}

export default function UsersPage() {
  const { state } = useAuth();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rates, setRates] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<UserFilter>({ query: "", role: "all", status: "all" });

  useEffect(() => {
    if (state.status !== "ready") return;
    const subs = [watchAccessRequests(setRequests), watchInvitations(setInvitations), watchUsers(setUsers), watchRates(setRates)];
    return () => subs.forEach((u) => u());
  }, [state.status]);

  const shown = useMemo(() => filterUsers(users, filter), [users, filter]);
  if (state.status !== "ready") return null;
  const me = state.profile;

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">Accès et utilisateurs</h1>

      <Accordion defaultOpen title={<span className="inline-flex items-center gap-2"><UserCheck size={18} aria-hidden /> Demandes d'accès ({requests.length})</span>}
        subtitle="Personnes connectées avec Google, en attente de validation">
        {requests.length === 0 ? <p className="text-sm text-slate-500">Aucune demande en attente.</p>
          : <ul className="space-y-2">{requests.map((r) => <RequestRow key={r.uid} req={r} />)}</ul>}
      </Accordion>

      <Accordion title={<span className="inline-flex items-center gap-2"><Mail size={18} aria-hidden /> Inviter une personne ({invitations.length} en attente)</span>}
        subtitle="Autorisation à l'avance par adresse Google">
        <InviteForm users={users} invitedBy={me.uid} />
        {invitations.length > 0 && (
          <ul className="mt-3 space-y-2">
            {invitations.map((i) => (
              <li key={i.email} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 pl-3 text-sm dark:border-slate-800">
                <span className="min-w-0 flex-1 truncate">{i.email} · {ROLE_LABELS[i.role]}</span>
                <KebabMenu label={`Actions pour ${i.email}`} actions={[{ label: "Retirer l'invitation", danger: true, onSelect: () => deleteInvitation(i.email) }]} />
              </li>
            ))}
          </ul>
        )}
      </Accordion>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">Utilisateurs ({shown.length}/{users.length})</h2>
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-48 flex-1">
            <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Rechercher un utilisateur" value={filter.query} onChange={(e) => setFilter({ ...filter, query: e.target.value })}
              placeholder="Rechercher…" className={input + " pl-9"} />
          </label>
          <select aria-label="Filtrer par rôle" value={filter.role} onChange={(e) => setFilter({ ...filter, role: e.target.value as UserFilter["role"] })} className={input + " w-auto"}>
            <option value="all">Tous les rôles</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
          <select aria-label="Filtrer par statut" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value as UserFilter["status"] })} className={input + " w-auto"}>
            <option value="all">Tous</option><option value="active">Actifs</option><option value="inactive">Désactivés</option>
          </select>
        </div>
        {shown.map((u) => <UserCard key={u.uid} u={u} isMe={u.uid === me.uid} rate={rates[u.uid]} />)}
        {shown.length === 0 && <p className="text-sm text-slate-500">Aucun résultat.</p>}
      </section>
    </div>
  );
}
