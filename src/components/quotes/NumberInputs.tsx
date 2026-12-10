"use client";
import { useState } from "react";
import { centsToInput } from "@/lib/users";
import { parseAmountCents } from "@/lib/money";
import { formatQty, parseQty } from "@/lib/quotes";

const base = "w-full rounded-lg border bg-white px-2 py-1.5 text-base dark:bg-slate-900";

/** Champ montant en euros : garde le texte tapé, remonte les centimes quand il est valide. */
export function MoneyInput({ value, onChange, label, allowZero = true }: { value: number; onChange: (cents: number) => void; label: string; allowZero?: boolean }) {
  const [text, setText] = useState(value === 0 ? "" : centsToInput(value));
  const [bad, setBad] = useState(false);
  // Valeur modifiée de l'extérieur (ex. quantité +1 depuis le catalogue) : le texte suit.
  const parsed = text.trim() === "" ? 0 : parseAmountCents(text);
  if (parsed !== null && parsed !== value) setText(value === 0 ? "" : centsToInput(value));
  return (
    <input
      aria-label={label} inputMode="decimal" placeholder="0,00" value={text} aria-invalid={bad}
      className={`${base} text-right ${bad ? "border-red-500" : "border-slate-300 dark:border-slate-700"}`}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (t.trim() === "") { setBad(false); onChange(0); return; }
        const c = parseAmountCents(t);
        setBad(c === null || (!allowZero && c === 0));
        if (c !== null) onChange(c);
      }}
    />
  );
}

/** Champ quantité (décimales acceptées : 12,5 m). */
export function QtyInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const [text, setText] = useState(formatQty(value));
  const [bad, setBad] = useState(false);
  const parsed = parseQty(text);
  if (parsed !== null && parsed !== value) setText(formatQty(value));
  return (
    <input
      aria-label={label} inputMode="decimal" value={text} aria-invalid={bad}
      className={`${base} text-right ${bad ? "border-red-500" : "border-slate-300 dark:border-slate-700"}`}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        const n = parseQty(t);
        setBad(n === null);
        if (n !== null) onChange(n);
      }}
    />
  );
}

const FREE_UNITS = ["mètre", "m²", "heure"];

/** Quantité : liste 1 à 10 pour les pièces/lots, saisie libre (décimales) pour mètres, m², heures ou « Autre quantité ». */
export function QtyField({ value, unit, onChange, label }: { value: number; unit: string; onChange: (n: number) => void; label: string }) {
  const [custom, setCustom] = useState(false);
  const free = custom || FREE_UNITS.includes(unit) || !Number.isInteger(value) || value > 10;
  if (free) return <QtyInput value={value} onChange={onChange} label={label} />;
  return (
    <select
      aria-label={label} value={String(value)}
      className={`${base} border-slate-300 dark:border-slate-700`}
      onChange={(e) => { if (e.target.value === "other") setCustom(true); else onChange(Number(e.target.value)); }}
    >
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
      <option value="other">Autre…</option>
    </select>
  );
}
