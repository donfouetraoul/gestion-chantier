"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { compressImage } from "@/lib/image";
import { addComment, addPhoto, deleteComment, deletePhoto, watchComments, watchPhotos, type TaskComment, type TaskPhoto } from "@/lib/tasksDb";

const MAX_PHOTOS = 20;

/** Commentaires et photos d'une tâche. Monté seulement quand la tâche est dépliée (lecture à la demande). */
export function TaskExtras({ taskId, uid, displayName, isStaff }: { taskId: string; uid: string; displayName: string; isStaff: boolean }) {
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [photos, setPhotos] = useState<TaskPhoto[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => watchComments(taskId, setComments), [taskId]);
  useEffect(() => watchPhotos(taskId, setPhotos), [taskId]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setError(null);
    try { await addComment(taskId, uid, displayName, t); setText(""); } catch { setError("Commentaire refusé ou impossible."); }
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (photos.length >= MAX_PHOTOS) return setError(`${MAX_PHOTOS} photos maximum par tâche.`);
    setError(null);
    setBusy(true);
    try { await addPhoto(taskId, uid, displayName, await compressImage(file)); } catch (err) { setError(err instanceof Error ? err.message : "Ajout de la photo impossible."); }
    setBusy(false);
  }

  return (
    <div className="space-y-3 text-sm">
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      <div className="space-y-1">
        <p className="font-medium">Photos ({photos.length})</p>
        <div className="flex flex-wrap gap-2">
          {photos.map((p) => (
            <div key={p.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.data} alt={`Photo de ${p.uploadedByName}`} className="h-24 w-24 rounded-lg object-cover" />
              {(isStaff || p.uploadedBy === uid) && (
                <button aria-label="Supprimer la photo" onClick={() => window.confirm("Supprimer cette photo ?") && deletePhoto(taskId, p.id).catch(() => setError("Suppression impossible."))}
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><Trash2 size={14} aria-hidden /></button>
              )}
            </div>
          ))}
        </div>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden aria-label="Choisir une photo" onChange={pick} />
        <button disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700">
          <Camera size={16} aria-hidden /> {busy ? "Compression…" : "Ajouter une photo"}
        </button>
      </div>
      <div className="space-y-1">
        <p className="font-medium">Commentaires ({comments.length})</p>
        <ul className="space-y-1">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
              <span><strong>{c.authorName}</strong> : <span className="whitespace-pre-wrap">{c.text}</span></span>
              {(isStaff || c.authorId === uid) && (
                <button aria-label="Supprimer le commentaire" onClick={() => deleteComment(taskId, c.id).catch(() => setError("Suppression impossible."))}><Trash2 size={14} aria-hidden /></button>
              )}
            </li>
          ))}
        </ul>
        <form onSubmit={send} className="flex gap-2">
          <input aria-label="Nouveau commentaire" className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Écrire un commentaire" />
          <button className="rounded-lg bg-brand-600 px-3 py-2 text-white">Envoyer</button>
        </form>
      </div>
    </div>
  );
}
