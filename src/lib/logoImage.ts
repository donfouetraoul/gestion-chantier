import { DEFAULT_LOGO_DATA_URL, MAX_LOGO_CHARS } from "@/lib/company";
import { fitSize } from "@/lib/image";

export interface JpegImage { bytes: Uint8Array; width: number; height: number }

/** Data URL « data:image/jpeg;base64,… » → octets. */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function draw(img: CanvasImageSource, w: number, h: number, maxSide: number): { dataUrl: string; width: number; height: number } {
  const { width, height } = fitSize(w, h, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Impossible de traiter l'image.");
  ctx.fillStyle = "#ffffff"; // JPEG sans transparence : fond blanc
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.88), width, height };
}

/** Logo importé : redimensionné (400 px max) et converti en JPEG léger pour Firestore. */
export async function prepareLogo(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image.");
  const bitmap = await createImageBitmap(file);
  for (const side of [400, 300, 220, 160]) {
    const { dataUrl } = draw(bitmap, bitmap.width, bitmap.height, side);
    if (dataUrl.length <= MAX_LOGO_CHARS) return dataUrl;
  }
  throw new Error("Logo trop lourd, même réduit.");
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Logo illisible."));
    img.src = src;
  });
}

/** Logo (importé ou proposé par défaut) en JPEG pour le PDF ; null si le navigateur ne sait pas le faire. */
export async function logoForPdf(logo: string): Promise<JpegImage | null> {
  try {
    const src = logo || DEFAULT_LOGO_DATA_URL;
    const img = await loadImage(src);
    const w = img.naturalWidth || 240;
    const h = img.naturalHeight || 240;
    const { dataUrl, width, height } = draw(img, w, h, 300);
    return { bytes: dataUrlToBytes(dataUrl), width, height };
  } catch {
    return null;
  }
}
