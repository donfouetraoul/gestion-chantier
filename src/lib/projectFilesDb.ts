import { collection, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, where, writeBatch, type Unsubscribe } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { compressImage } from "@/lib/image";
import { IMAGE_MAX_CHARS, IMAGE_MAX_SIDE, cleanName, fileKind, splitChunks, validateUpload, type FileKind, type ProjectFile } from "@/lib/projectFiles";

const toDate = (v: unknown): string => {
  const d = v && typeof (v as { toDate?: () => Date }).toDate === "function" ? (v as { toDate: () => Date }).toDate() : new Date();
  return d.toISOString().slice(0, 10);
};

export function watchProjectFiles(projectId: string, cb: (f: ProjectFile[]) => void, onError?: (e: unknown) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "projectFiles"), where("projectId", "==", projectId));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({
    id: d.id, projectId, name: String(d.get("name") ?? ""), kind: (d.get("kind") === "pdf" ? "pdf" : "image") as FileKind,
    mime: String(d.get("mime") ?? ""), size: Number(d.get("size")) || 0, chunks: Number(d.get("chunks")) || 1,
    uploadedByName: String(d.get("uploadedByName") ?? ""), createdAt: toDate(d.get("createdAt")),
  })).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name))), (e) => onError?.(e));
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Lecture du fichier impossible."));
    r.readAsDataURL(file);
  });
}

/** Ajoute un plan : image compressée en JPEG ou PDF tel quel, découpé en morceaux, écrit en un seul lot. */
export async function uploadProjectFile(projectId: string, file: File, uid: string, uploaderName: string): Promise<void> {
  const bad = validateUpload(file);
  if (bad) throw new Error(bad);
  const kind = fileKind(file) as FileKind;
  let data: string; let mime: string;
  if (kind === "image") {
    data = (await compressImage(file, { maxChars: IMAGE_MAX_CHARS, maxSide: IMAGE_MAX_SIDE })).data;
    mime = "image/jpeg";
  } else { data = await readAsDataUrl(file); mime = "application/pdf"; }
  const base64 = data.slice(data.indexOf(",") + 1);
  const parts = splitChunks(base64);
  const db = getFirebase().db;
  const ref = doc(collection(db, "projectFiles"));
  const batch = writeBatch(db);
  batch.set(ref, { projectId, name: cleanName(file.name), kind, mime, size: kind === "pdf" ? file.size : Math.round((base64.length * 3) / 4), chunks: parts.length, uploadedBy: uid, uploadedByName: uploaderName, createdAt: serverTimestamp() });
  parts.forEach((p, i) => batch.set(doc(db, "projectFiles", ref.id, "chunks", String(i)), { i, data: p }));
  await batch.commit();
}

/** Relit le fichier (tous ses morceaux) et le renvoie sous forme de Blob prêt à afficher ou télécharger. */
export async function fetchProjectFileBlob(f: ProjectFile): Promise<Blob> {
  const s = await getDocs(query(collection(getFirebase().db, "projectFiles", f.id, "chunks"), orderBy("i", "asc")));
  const b64 = s.docs.map((d) => String(d.get("data") ?? "")).join("");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: f.mime });
}

export async function deleteProjectFile(f: ProjectFile): Promise<void> {
  const db = getFirebase().db;
  const batch = writeBatch(db);
  for (let i = 0; i < f.chunks; i++) batch.delete(doc(db, "projectFiles", f.id, "chunks", String(i)));
  batch.delete(doc(db, "projectFiles", f.id));
  await batch.commit();
}
