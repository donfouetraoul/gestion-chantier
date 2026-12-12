"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, RotateCcw } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { DEFAULT_COMPANY, formatSiret, validateCompany, type Company, type CompanyErrors } from "@/lib/company";
import { saveCompany, watchCompany } from "@/lib/companyDb";
import { dbErrorMessage } from "@/lib/dbErrors";
import { prepareLogo } from "@/lib/logoImage";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900";

/** Fiche de l'entreprise (nom, SIRET, coordonnées, conditions de paiement, logo) : administrateur et super administrateur. */
export function CompanyPanel() {
  const [c, setC] = useState<Company>(DEFAULT_COMPANY);
  const [errors, setErrors] = useState<CompanyErrors>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      return watchCompany((x) => { if (!loaded.current) { loaded.current = true; setC({ ...DEFAULT_COMPANY, ...x, siret: formatSiret(x.siret) }); } });
    } catch { return undefined; }
  }, []);

  const set = <K extends keyof Company>(k: K, v: Company[K]) => setC((p) => ({ ...p, [k]: v }));

  async function pickLogo(f: File | undefined) {
    if (!f) return;
    setMsg(null);
    try { set("logo", await prepareLogo(f)); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Logo illisible." }); }
    if (file.current) file.current.value = "";
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const errs = validateCompany(c);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { await saveCompany(c); setMsg({ ok: true, text: "Informations de l'entreprise enregistrées." }); }
    catch (err) { setMsg({ ok: false, text: dbErrorMessage(err, "Enregistrement") }); }
    finally { setBusy(false); }
  }

  const field = (k: Exclude<keyof Company, "defaultDepositPercent">, label: string, extra: { mode?: "tel" | "email"; type?: string; placeholder?: string } = {}) => (
    <label className="block space-y-1 text-sm"><span>{label}</span>
      <input className={input} inputMode={extra.mode} type={extra.type ?? "text"} placeholder={extra.placeholder} value={c[k] as string} aria-invalid={!!errors[k]} onChange={(e) => set(k, e.target.value as never)} />
      {errors[k] && <span role="alert" className="text-red-600 dark:text-red-400">{errors[k]}</span>}</label>
  );

  return (
    <form onSubmit={save} aria-label="Entreprise" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-medium">Entreprise</h2>
      <p className="text-sm text-slate-500">Ces informations apparaissent sur les devis (PDF) : en-tête, modes de paiement, pied de page légal. Le logo s'affiche aussi dans l'application.</p>

      <div className="flex items-center gap-3">
        <CompanyLogo logo={c.logo} name={c.name} size={72} />
        <div className="flex flex-wrap gap-2">
          <input ref={file} type="file" accept="image/*" aria-label="Importer un logo" className="sr-only" onChange={(e) => pickLogo(e.target.files?.[0])} />
          <button type="button" onClick={() => file.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"><ImagePlus size={16} aria-hidden /> Importer un logo</button>
          {c.logo && <button type="button" onClick={() => set("logo", "")} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"><RotateCcw size={16} aria-hidden /> Logo d'origine</button>}
        </div>
      </div>
      {errors.logo && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errors.logo}</p>}

      {field("name", "Raison sociale *")}
      {field("siret", "SIRET (14 chiffres)", { mode: "tel", placeholder: "897 881 066 00020" })}
      <div className="grid gap-3 sm:grid-cols-2">
        {field("phone", "Téléphone", { mode: "tel", type: "tel" })}
        {field("email", "E-mail", { mode: "email", type: "email" })}
      </div>
      {field("address", "Adresse (rue, puis code postal et ville)")}
      {field("legalName", "Nom légal (pied de page des devis)", { placeholder: "DJINCE ELEC EI" })}
      <label className="block space-y-1 text-sm"><span>Assurance (pied de page des devis)</span>
        <textarea className={input} rows={2} value={c.insurance} onChange={(e) => set("insurance", e.target.value)} placeholder="RCP et décennale : assureur, n° de contrat, adresse" />
        {errors.insurance && <span role="alert" className="text-red-600 dark:text-red-400">{errors.insurance}</span>}</label>
      <div className="grid gap-3 sm:grid-cols-2">
        {field("iban", "IBAN (virement)", { placeholder: "FR76 …" })}
        {field("bic", "BIC")}
      </div>
      {field("vatNote", "Mention TVA (vide = devis avec TVA)", { placeholder: "TVA non applicable, art. 293 B du CGI" })}
      <label className="block space-y-1 text-sm"><span>Acompte proposé par défaut sur les nouveaux devis (%)</span>
        <input className={input} inputMode="decimal" value={c.defaultDepositPercent || ""} placeholder="aucun" aria-invalid={!!errors.defaultDepositPercent}
          onChange={(e) => { const n = parseFloat(e.target.value.replace(",", ".")); set("defaultDepositPercent", Number.isFinite(n) ? n : 0); }} />
        {errors.defaultDepositPercent && <span role="alert" className="text-red-600 dark:text-red-400">{errors.defaultDepositPercent}</span>}</label>
      <label className="block space-y-1 text-sm"><span>Introduction par défaut des nouveaux devis (facultatif)</span>
        <textarea className={input} rows={2} value={c.defaultIntro} onChange={(e) => set("defaultIntro", e.target.value)} />
        {errors.defaultIntro && <span role="alert" className="text-red-600 dark:text-red-400">{errors.defaultIntro}</span>}</label>
      <label className="block space-y-1 text-sm"><span>Conditions de paiement (affichées sur les devis)</span>
        <textarea className={input} rows={3} value={c.paymentTerms} onChange={(e) => set("paymentTerms", e.target.value)} placeholder="Ex. : acompte à la commande, solde à la fin des travaux…" />
        {errors.paymentTerms && <span role="alert" className="text-red-600 dark:text-red-400">{errors.paymentTerms}</span>}</label>

      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{msg.text}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">Enregistrer l'entreprise</button>
    </form>
  );
}
