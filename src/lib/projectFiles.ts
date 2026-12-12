/** Plans et documents d'un projet (images ou PDF), stockés dans Firestore en morceaux (pas de Cloud Storage gratuit). */
export const CHUNK_CHARS = 700_000; // limite d'un document Firestore : 1 Mo ; on garde de la marge
export const MAX_FILE_BYTES = 3_000_000; // PDF : 3 Mo maximum
export const MAX_CHUNKS = 8;
export const IMAGE_MAX_CHARS = 1_800_000; // plan en image, après compression
export const IMAGE_MAX_SIDE = 2400;

export type FileKind = "image" | "pdf";

export interface ProjectFile {
  id: string;
  projectId: string;
  name: string;
  kind: FileKind;
  mime: string;
  size: number; // octets d'origine
  chunks: number;
  uploadedByName: string;
  createdAt: string; // AAAA-MM-JJ
}

/** Type accepté d'après le fichier choisi (image ou PDF), sinon null. */
export function fileKind(file: { type: string; name: string }): FileKind | null {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return "pdf";
  if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name)) return "image";
  return null;
}

/** Message d'erreur si le fichier ne peut pas être ajouté, sinon null. */
export function validateUpload(file: { type: string; name: string; size: number }): string | null {
  const k = fileKind(file);
  if (!k) return "Format non accepté : choisissez une image (photo, capture) ou un PDF.";
  if (k === "pdf" && file.size > MAX_FILE_BYTES) return `PDF trop lourd (${(file.size / 1e6).toFixed(1).replace(".", ",")} Mo) : 3 Mo maximum. Compressez-le ou envoyez une photo du plan.`;
  return null;
}

export function splitChunks(data: string, size = CHUNK_CHARS): string[] {
  const out: string[] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.slice(i, i + size));
  return out.length ? out : [""];
}

export function displaySize(bytes: number): string {
  return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(bytes / 1e3))} Ko`;
}

/** Nom d'affichage : sans extension technique superflue, 120 caractères maximum. */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, " ").slice(0, 120) || "Plan";
}
