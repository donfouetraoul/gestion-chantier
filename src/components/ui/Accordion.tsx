"use client";
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface AccordionProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Zone à droite du titre (ex : <KebabMenu />). */
  actions?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Bloc repliable/dépliable utilisé pour projets, pièces, tâches, contrats, alertes. */
export function Accordion({ title, subtitle, actions, defaultOpen = false, children }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-1 pr-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-14 flex-1 items-center gap-3 px-4 py-3 text-left"
        >
          <ChevronDown
            size={18}
            aria-hidden
            className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
          <span className="min-w-0">
            <span className="block truncate font-medium">{title}</span>
            {subtitle && <span className="block truncate text-sm text-slate-500 dark:text-slate-400">{subtitle}</span>}
          </span>
        </button>
        {actions}
      </div>
      {open && (
        <div id={panelId} role="region" className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
          {children}
        </div>
      )}
    </section>
  );
}
