"use client";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { BackupPanel } from "@/components/BackupPanel";
import { APP_VERSION } from "@/lib/version";
import { updateUserDetails } from "@/lib/access";
import { isAdminRole, ROLE_LABELS } from "@/lib/auth/rbac";
import { isValidPhone } from "@/lib/users";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900";

export default function ProfilePage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  const [name, setName] = useState(profile?.displayName ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!profile) return null;

  async function save() {
    setMsg(null);
    if (!name.trim()) return setMsg({ kind: "err", text: "Le nom est obligatoire." });
    if (!isValidPhone(phone)) return setMsg({ kind: "err", text: "Téléphone invalide." });
    setBusy(true);
    try {
      await updateUserDetails(profile!.uid, { displayName: name, phone });
      setMsg({ kind: "ok", text: "Profil enregistré." });
    } catch {
      setMsg({ kind: "err", text: "Enregistrement impossible." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-xl font-semibold">Mon profil</h1>
      <label className="block space-y-1 text-sm"><span>Nom</span><input className={input} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="block space-y-1 text-sm"><span>Téléphone</span><input className={input} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <label className="block space-y-1 text-sm"><span>E-mail Google</span><input className={input} value={profile.email} readOnly disabled /></label>
      <p className="text-sm text-slate-500">Rôle : <strong>{ROLE_LABELS[profile.role]}</strong> (modifiable uniquement par l'administrateur)</p>
      <button disabled={busy} onClick={save} className="rounded-lg bg-brand-600 px-4 py-2 text-white disabled:opacity-60">Enregistrer</button>
      {isAdminRole(profile.role) && <BackupPanel who={profile.email} />}
      <p className="text-xs text-slate-500">Version de l'application : {APP_VERSION}</p>
      {msg && <p role={msg.kind === "err" ? "alert" : "status"} className={`text-sm ${msg.kind === "err" ? "text-red-600" : "text-emerald-700 dark:text-emerald-400"}`}>{msg.text}</p>}
    </div>
  );
}
