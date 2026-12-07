// Making images small before they are uploaded. Photos straight from a phone are many times larger
// than the app ever shows them, and PNG is a poor format for photos.

/** Encoders by preference; browsers that can't make one (Safari: WebP) silently give PNG instead. */
const PHOTO_FORMATS = [
  { type: "image/webp", quality: 0.8 },
  { type: "image/jpeg", quality: 0.82 },
] as const;

/** Like PHOTO_FORMATS, for images that may be transparent (icons): no JPEG. */
const TRANSPARENT_FORMATS = [
  { type: "image/webp", quality: 0.85 },
  { type: "image/png", quality: undefined },
] as const;

/** Background behind transparent parts of a photo, as a JPEG can't keep them: the card's colour. */
const PHOTO_BACKGROUND = "#030712";

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

/** The first format the browser can actually produce. */
async function encode(
  canvas: HTMLCanvasElement,
  formats: readonly { type: string; quality: number | undefined }[],
): Promise<Blob> {
  for (const { type, quality } of formats) {
    const blob = await toBlob(canvas, type, quality);
    if (blob && blob.type === type) return blob;
  }
  const png = await toBlob(canvas, "image/png");
  if (!png) throw new Error("Could not encode the image");
  return png;
}

/** Scale so the longer side is at most `maxSide`; never enlarges. */
export function fitWithin(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

interface Region { x: number; y: number; width: number; height: number }

function draw(source: CanvasImageSource, region: Region, maxSide: number, background?: string) {
  const { width, height } = fitWithin(region.width, region.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the image");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, region.x, region.y, region.width, region.height, 0, 0, width, height);
  return canvas;
}

/** Largest side of a saved task background: a phone-wide card at 3x is about 1150 px. */
export const BACKGROUND_MAX_SIDE = 1200;
/** Largest side of a saved genre icon: shown at 40 px, i.e. 120 px at 3x. */
export const ICON_MAX_SIDE = 128;

/** A region of a photo, scaled down and compressed for a task background. */
export function encodeBackground(source: CanvasImageSource, region: Region): Promise<Blob> {
  return encode(draw(source, region, BACKGROUND_MAX_SIDE, PHOTO_BACKGROUND), PHOTO_FORMATS);
}

/** An icon file, scaled down and compressed, keeping transparency. SVG and ICO are kept as they are. */
export async function encodeIcon(file: File): Promise<File> {
  if (/\.(svg|ico)$/i.test(file.name)) return file;

  const bitmap = await createImageBitmap(file);
  try {
    const region = { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
    const blob = await encode(draw(bitmap, region, ICON_MAX_SIDE), TRANSPARENT_FORMATS);
    // Keep the original if re-encoding didn't help (already a small, tight file).
    if (blob.size >= file.size && Math.max(bitmap.width, bitmap.height) <= ICON_MAX_SIDE) return file;
    const extension = blob.type === "image/webp" ? "webp" : "png";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + `.${extension}`, { type: blob.type });
  } finally {
    bitmap.close();
  }
}

/** Size in bytes of the file inside a base64 data: URL. */
export function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/** `86 KB`, `1.4 MB`. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** A Blob as a data: URL, which the cropper previews and hands to the save. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
