"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { parseReadSet, pruneRead, readStorageKey } from "@/lib/notifications";
import { useReminders } from "@/lib/useReminders";
import type { UserProfile } from "@/types/user";

const BUCKET_STYLE = { late: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300", J: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", "J-1": "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", "J-7": "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300" } as const;
const BUCKET_LABEL = { late: "En retard", J: "Aujourd'hui", "J-1": "Demain", "J-7": "Cette semaine" } as const;

/** Cloche des rappels : interventions et échéances des 7 prochains jours (et retards). « Lu » mémorisé sur cet appareil. */
export function NotificationBell({ profile }: { profile: UserProfile }) {
  const reminders = useReminders(profile);
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<Set<string>>(new Set());

  useEffect(() => {
    try { setRead(parseReadSet(window.localStorage.getItem(readStorageKey(profile.uid)))); } catch { /* stockage indisponible */ }
  }, [profile.uid]);

  function save(next: Set<string>) {
    setRead(next);
    try { window.localStorage.setItem(readStorageKey(profile.uid), JSON.stringify(pruneRead(next, reminders))); } catch { /* ignoré */ }
  }
  const unread = reminders.filter((r) => !read.has(r.key));

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={unread.length ? `Rappels : ${unread.length} non lu${unread.length > 1 ? "s" : ""}` : "Rappels"}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800">
        <Bell size={20} aria-hidden />
        {unread.length > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread.length > 9 ? "9+" : unread.length}</span>
        )}
      </button>
      {open && (
        <Modal title="Rappels" onClose={() => setOpen(false)}>
          <div className="space-y-2">
            {reminders.length === 0 && <p className="text-sm text-slate-500">Rien à signaler pour les 7 prochains jours.</p>}
            {unread.length > 0 && (
              <button onClick={() => save(new Set([...read, ...reminders.map((r) => r.key)]))} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"><CheckCheck size={14} aria-hidden /> Tout marquer comme lu</button>
            )}
            <ul className="space-y-2">
              {reminders.map((r) => (
                <li key={r.key} className={`rounded-xl border p-3 text-sm ${read.has(r.key) ? "border-slate-200 opacity-60 dark:border-slate-800" : "border-slate-300 dark:border-slate-600"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 break-words font-medium">{r.title}</p>
                    <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${BUCKET_STYLE[r.bucket]}`}>{BUCKET_LABEL[r.bucket]}</span>
                  </div>
                  <p className="mt-1 break-words text-slate-500">{r.body}</p>
                  <div className="mt-2 flex gap-3">
                    <Link href={r.href} onClick={() => { save(new Set([...read, r.key])); setOpen(false); }} className="font-medium text-brand-600">Ouvrir</Link>
                    {!read.has(r.key) && <button onClick={() => save(new Set([...read, r.key]))} className="text-slate-500">Marquer comme lu</button>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Modal>
      )}
    </>
  );
}
