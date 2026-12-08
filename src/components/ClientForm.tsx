"use client";
import { useState, type FormEvent } from "react";
import { KIND_LABELS, emptyClient, validateClient, type ClientData, type ClientErrors, type ClientKind } from "@/lib/clients";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900";

export function ClientForm({ initial, onSubmit, onCancel }: {
  initial?: ClientData;
  onSubmit: (d: ClientData) => Promise<void>;
  onCancel: () => void;
}) {
  const [d, setD] = useState<ClientData>(initial ?? emptyClient());
  const [errors, setErrors] = useState<ClientErrors>({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(false);
  const set = <K extends keyof ClientData>(k: K, v: ClientData[K]) => setD((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFail(false);
    const errs = validateClient(d);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await onSubmit(d);
    } catch {
      setFail(true);
      setBusy(false);
    }
  }

  const field = (k: keyof ClientData, label: string, extra: { type?: string; mode?: "tel" | "email" | "text" } = {}) => (
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <input className={input} type={extra.type ?? "text"} inputMode={extra.mode} value={d[k]} onChange={(e) => set(k, e.target.value as never)} aria-invalid={!!errors[k]} />
      {errors[k] && <span role="alert" className="text-red-600 dark:text-red-400">{errors[k]}</span>}
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div role="radiogroup" aria-label="Type de client" className="flex gap-2">
        {(Object.keys(KIND_LABELS) as ClientKind[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={d.kind === k} onClick={() => set("kind", k)}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm ${d.kind === k ? "border-brand-600 bg-brand-600/10 font-medium text-brand-700 dark:text-orange-400" : "border-slate-300 dark:border-slate-700"}`}>
            {KIND_LABELS[k]}
          </button>
        ))}
      </div>
      {field("name", d.kind === "company" ? "Raison sociale *" : "Nom et prénom *")}
      {d.kind === "company" && field("contactName", "Personne à contacter")}
      <div className="grid gap-3 sm:grid-cols-2">
        {field("phone", "Téléphone", { mode: "tel", type: "tel" })}
        {field("email", "E-mail", { mode: "email", type: "email" })}
      </div>
      {field("street", "Adresse (rue)")}
      <div className="grid grid-cols-3 gap-3">
        <div>{field("zip", "Code postal")}</div>
        <div className="col-span-2">{field("city", "Ville")}</div>
      </div>
      <label className="block space-y-1 text-sm">
        <span>Notes (accès, digicode, préférences…)</span>
        <textarea className={input} rows={3} value={d.notes} onChange={(e) => set("notes", e.target.value)} />
        {errors.notes && <span role="alert" className="text-red-600 dark:text-red-400">{errors.notes}</span>}
      </label>
      {fail && <p role="alert" className="text-sm text-red-600 dark:text-red-400">Enregistrement impossible. Réessayez.</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="rounded-lg border px-4 py-2 text-sm">Annuler</button>
        <button type="submit" disabled={busy} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">Enregistrer</button>
      </div>
    </form>
  );
}
