/** Taille cible d'une photo stockée dans Firestore (la limite des règles est 400 000 caractères). */
export const MAX_PHOTO_CHARS = 380_000;
export const MAX_SIDE = 1280;

export function fitSize(w: number, h: number, maxSide = MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** Compresse une photo en JPEG (≤ ~280 Ko de base64) : on baisse la qualité puis la taille jusqu'à passer sous la limite. */
export async function compressImage(file: File, opts: { maxChars?: number; maxSide?: number } = {}): Promise<{ data: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const maxChars = opts.maxChars ?? MAX_PHOTO_CHARS;
  let side = opts.maxSide ?? MAX_SIDE;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { width, height } = fitSize(bitmap.width, bitmap.height, side);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Impossible de traiter l'image.");
    ctx.drawImage(bitmap, 0, 0, width, height);
    for (const quality of [0.75, 0.6, 0.5, 0.4]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= maxChars) return { data, width, height };
    }
    side = Math.round(side * 0.75);
  }
  throw new Error("Photo trop lourde, même après compression.");
}
