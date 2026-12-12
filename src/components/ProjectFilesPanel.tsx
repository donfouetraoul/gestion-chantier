"use client";
import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FileText, Image as ImageIcon, Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { dbErrorMessage } from "@/lib/dbErrors";
import { formatDateFr } from "@/lib/projects";
import { displaySize, type ProjectFile } from "@/lib/projectFiles";
import { deleteProjectFile, fetchProjectFileBlob, uploadProjectFile, watchProjectFiles } from "@/lib/projectFilesDb";

/** Plans du projet (images ou PDF) : ajout depuis le téléphone, consultation plus tard, même hors ligne une fois ouverts. */
export function ProjectFilesPanel({ projectId, canEdit, uid, uploaderName }: { projectId: string; canEdit: boolean; uid: string; uploaderName: string }) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<{ file: ProjectFile; url: string } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => watchProjectFiles(projectId, setFiles, (e) => setError(dbErrorMessage(e, "Lecture des plans"))), [projectId]);
  useEffect(() => () => { if (view) URL.revokeObjectURL(view.url); }, [view]);

  async function onPick(list: FileList | null) {
    const file = list?.[0];
    if (input.current) input.current.value = "";
    if (!file) return;
    setBusy(true); setError(null);
    try { await uploadProjectFile(projectId, file, uid, uploaderName); }
    catch (e) { setError(e instanceof Error && !("code" in e) ? e.message : dbErrorMessage(e, "Ajout du plan")); }
    setBusy(false);
  }
  async function open(f: ProjectFile) {
    setOpening(f.id); setError(null);
    try { setView({ file: f, url: URL.createObjectURL(await fetchProjectFileBlob(f)) }); }
    catch (e) { setError(dbErrorMessage(e, "Ouverture du plan")); }
    setOpening(null);
  }

  return (
    <div className="space-y-2 text-sm">
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {files.length === 0 && <p className="text-slate-500">Aucun plan. {canEdit ? "Ajoutez une image ou un PDF (3 Mo maximum pour un PDF)." : ""}</p>}
      <ul className="space-y-1.5">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-800">
            {f.kind === "pdf" ? <FileText size={20} aria-hidden className="shrink-0 text-red-600" /> : <ImageIcon size={20} aria-hidden className="shrink-0 text-brand-600" />}
            <button type="button" onClick={() => open(f)} className="min-w-0 flex-1 text-left" aria-label={`Consulter ${f.name}`}>
              <span className="block truncate font-medium">{f.name}</span>
              <span className="block text-xs text-slate-500">{opening === f.id ? "Ouverture…" : `${f.kind === "pdf" ? "PDF" : "Image"} · ${displaySize(f.size)} · ${formatDateFr(f.createdAt)}`}</span>
            </button>
            {canEdit && (
              <button type="button" aria-label={`Supprimer ${f.name}`} onClick={() => { if (window.confirm(`Supprimer « ${f.name} » ?`)) deleteProjectFile(f).catch((e) => setError(dbErrorMessage(e, "Suppression"))); }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"><Trash2 size={18} aria-hidden /></button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <>
          <input ref={input} type="file" accept="image/*,application/pdf" aria-label="Ajouter un plan" className="sr-only" onChange={(e) => onPick(e.target.files)} />
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 font-medium text-white disabled:opacity-60">
            <Plus size={16} aria-hidden /> {busy ? "Envoi en cours…" : "Ajouter un plan"}
          </button>
        </>
      )}
      {view && (
        <Modal title={view.file.name} onClose={() => setView(null)}>
          <div className="space-y-3">
            {view.file.kind === "image" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={view.url} alt={view.file.name} className="w-full rounded-lg" />}
            {view.file.kind === "pdf" && <p className="text-slate-500">Le PDF s'ouvre dans le lecteur de votre téléphone.</p>}
            <div className="flex flex-wrap gap-2">
              <a href={view.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-4 py-2 font-medium text-white"><ExternalLink size={16} aria-hidden /> {view.file.kind === "pdf" ? "Ouvrir le PDF" : "Ouvrir en grand"}</a>
              <a href={view.url} download={view.file.name} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 dark:border-slate-700"><Download size={16} aria-hidden /> Télécharger</a>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
