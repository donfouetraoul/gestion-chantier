"use client";
import { useState } from "react";
import { compactEuros, niceMax } from "@/lib/dashboard";

export interface BarSeries { name: string; color: string; values: number[] }

/**
 * Histogramme groupé en SVG (aucune bibliothèque). Montants en centimes.
 * Accessible : légende, détail au toucher / survol / clavier, et « Voir en tableau ».
 */
export function BarChart({ title, labels, series, format }: { title: string; labels: string[]; series: BarSeries[]; format: (cents: number) => string }) {
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const W = 340, H = 170, L = 38, R = 6, T = 8, B = 22;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const n = labels.length;
  const slot = (W - L - R) / Math.max(n, 1);
  const group = Math.min(slot * 0.8, 14 * series.length);
  const bw = Math.max(2, group / series.length - 2);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, 0.5, 1].map((f) => max * f);
  const empty = series.every((s) => s.values.every((v) => v === 0));

  return (
    <figure className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <figcaption className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        <button onClick={() => setTable((t) => !t)} aria-pressed={table} className="shrink-0 text-xs text-slate-500 underline">{table ? "Voir le graphique" : "Voir en tableau"}</button>
      </figcaption>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Légende">
        {series.map((s) => (
          <li key={s.name} className="flex items-center gap-1"><span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</li>
        ))}
      </ul>
      {empty && !table && <p className="py-6 text-center text-sm text-slate-500">Aucune donnée pour cette période.</p>}
      {!table && !empty && (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="w-full">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
              <text x={L - 4} y={y(t) + 3} textAnchor="end" fontSize={9} fill="var(--chart-text)">{compactEuros(t)}</text>
            </g>
          ))}
          {labels.map((lab, i) => {
            const x0 = L + slot * i + (slot - group) / 2;
            return (
              <g key={lab}>
                {series.map((s, k) => {
                  const h = Math.max(0, (H - T - B) * (s.values[i] / max));
                  const x = x0 + k * (bw + 2);
                  return h > 0 ? <rect key={s.name} x={x} y={y(s.values[i])} width={bw} height={h} rx={Math.min(3, bw / 2)} fill={s.color} opacity={active === null || active === i ? 1 : 0.45} /> : null;
                })}
                {(n <= 6 || i % 2 === 0) && <text x={L + slot * i + slot / 2} y={H - 7} textAnchor="middle" fontSize={9} fill="var(--chart-text)">{lab}</text>}
                <rect x={L + slot * i} y={T} width={slot} height={H - T - B} fill="transparent" tabIndex={0} role="button"
                  aria-label={`${lab} : ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(", ")}`}
                  onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                  onClick={() => setActive((a) => (a === i ? null : i))} />
              </g>
            );
          })}
        </svg>
      )}
      {!table && !empty && (
        <p className="min-h-5 text-xs text-slate-600 dark:text-slate-300" aria-live="polite">
          {active === null ? "Touchez une colonne pour le détail." : <><strong>{labels[active]}</strong> : {series.map((s) => `${s.name} ${format(s.values[active])}`).join(" · ")}</>}
        </p>
      )}
      {table && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr><th className="py-1 pr-2 font-medium"> </th>{series.map((s) => <th key={s.name} className="py-1 pr-2 text-right font-medium">{s.name}</th>)}</tr></thead>
            <tbody>
              {labels.map((lab, i) => (
                <tr key={lab} className="border-t border-slate-100 dark:border-slate-800">
                  <th scope="row" className="py-1 pr-2 font-normal">{lab}</th>
                  {series.map((s) => <td key={s.name} className="whitespace-nowrap py-1 pr-2 text-right tabular-nums">{format(s.values[i])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
