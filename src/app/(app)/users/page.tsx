"use client";
import { useEffect, useState } from "react";
import { Check, UserCheck, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import {
  approveRequest, rejectRequest, updateUserAccess, watchAccessRequests, watchUsers, type AccessRequest,
} from "@/lib/access";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import { ROLES, type Role, type UserProfile } from "@/types/user";

function RoleSelect({ value, onChange, label, disabled }: { value: Role; onChange: (r: Role) => void; label: string; disabled?: boolean }) {
  return (
    <select
      aria-label={label}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value as Role)}
      className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
    >
      {ROLES.map((r) => (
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
      <button
        disabled={busy}
        onClick={async () => { setBusy(true); try { await approveRequest(req, role); } finally { setBusy(false); } }}
        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm text-white disabled:opacity-60"
      >
        <Check size={16} aria-hidden /> Autoriser
      </button>
      <button
        disabled={busy}
        onClick={async () => { setBusy(true); try { await rejectRequest(req.uid); } finally { setBusy(false); } }}
        aria-label={`Refuser ${req.displayName}`}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border text-slate-500"
      >
        <X size={16} aria-hidden />
      </button>
    </li>
  );
}

export default function UsersPage() {
  const { state } = useAuth();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (state.status !== "ready") return;
    const a = watchAccessRequests(setRequests);
    const b = watchUsers(setUsers);
    return () => { a(); b(); };
  }, [state.status]);

  if (state.status !== "ready") return null;
  const myUid = state.profile.uid;

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">Accès et utilisateurs</h1>

      <Accordion
        defaultOpen
        title={<span className="inline-flex items-center gap-2"><UserCheck size={18} aria-hidden /> Demandes d'accès ({requests.length})</span>}
        subtitle="Personnes connectées avec Google, en attente de validation"
      >
        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune demande en attente.</p>
        ) : (
          <ul className="space-y-2">{requests.map((r) => <RequestRow key={r.uid} req={r} />)}</ul>
        )}
      </Accordion>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-slate-500">Utilisateurs ({users.length})</h2>
        {users.map((u) => {
          const isMe = u.uid === myUid;
          return (
            <Accordion
              key={u.uid}
              title={u.displayName + (isMe ? " (vous)" : "")}
              subtitle={`${ROLE_LABELS[u.role]} · ${u.active ? "actif" : "désactivé"} · ${u.email}`}
              actions={
                isMe ? undefined : (
                  <KebabMenu
                    actions={[
                      u.active
                        ? { label: "Désactiver l'accès", danger: true, onSelect: () => updateUserAccess(u.uid, { active: false }) }
                        : { label: "Réactiver l'accès", onSelect: () => updateUserAccess(u.uid, { active: true }) },
                    ]}
                  />
                )
              }
            >
              <label className="flex items-center gap-3 text-sm">
                <span>Rôle</span>
                <RoleSelect
                  label={`Rôle de ${u.displayName}`}
                  value={u.role}
                  disabled={isMe}
                  onChange={(r) => updateUserAccess(u.uid, { role: r })}
                />
                {isMe && <span className="text-slate-500">(modifiable par un autre administrateur)</span>}
              </label>
            </Accordion>
          );
        })}
      </section>
    </div>
  );
}
