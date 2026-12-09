/** Barre unique empilée (répartition) : segments séparés de 2 px, légende avec valeurs en texte. */
export interface Segment { label: string; value: number; color: string }

export function StackBar({ title, segments, format }: { title: string; segments: Segment[]; format: (v: number) => string }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  return (
    <figure className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      {total === 0 ? <p className="py-2 text-sm text-slate-500">Aucun coût enregistré.</p> : (
        <div role="img" aria-label={`${title} : ${segments.map((s) => `${s.label} ${format(s.value)}`).join(", ")}`} className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full">
          {segments.filter((s) => s.value > 0).map((s) => <div key={s.label} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />)}
        </div>
      )}
      <ul className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-3">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5"><span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />{s.label}</span>
            <span className="whitespace-nowrap tabular-nums">{format(s.value)}{total > 0 && <span className="text-slate-500"> · {Math.round((s.value / total) * 100)} %</span>}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
