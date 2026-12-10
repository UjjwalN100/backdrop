const CLOUDINARY_FREE_MAX_BYTES = 9.8 * 1024 * 1024;
const CLOUDINARY_FREE_MAX_PIXELS = 24_000_000;
const MOBILE_SAFE_CANVAS_PIXELS = 16_000_000;

export interface PreparedUploadImage {
  file: File;
  width: number;
  height: number;
  optimized: boolean;
}

async function decodeImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("BROWSER_DECODE_FAILED"));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function getStandardExtension(file: File): "png" | "jpg" | "webp" | null {
  if (file.type === "image/png") return "png";
  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/webp") return "webp";
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "png") return "png";
  if (ext === "jpg" || ext === "jpeg") return "jpg";
  if (ext === "webp") return "webp";
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Prepares any high-res image for Cloudinary Free Tier (<= 10 MB, <= 25 MP):
 * - If file is <= 9.8 MB and browser cannot decode it (e.g. HEIC, CMYK JPG, TIFF),
 *   passes the untouched file straight to Cloudinary, which decodes & reports dimensions.
 * - If file is > 9.8 MB or > 24 MP, encodes in-browser to high-quality WebP/JPEG
 *   keeping 4K resolution wherever possible.
 */
export async function prepareImageForCloudUpload(
  file: File
): Promise<PreparedUploadImage> {
  let decoded: Awaited<ReturnType<typeof decodeImage>> | null = null;
  try {
    decoded = await decodeImage(file);
  } catch {
    if (file.size <= CLOUDINARY_FREE_MAX_BYTES) {
      return {
        file,
        width: 0,
        height: 0,
        optimized: false,
      };
    }
    const ext = file.name.split(".").pop()?.toUpperCase() || "image";
    throw new Error(
      `Browser could not decode this ${formatFileSize(file.size)} ${ext} file for compression. Please convert to JPG/PNG/WebP or keep under 9.8 MB.`
    );
  }

  try {
    const { source, width: origW, height: origH } = decoded;
    const origPixels = origW * origH;
    const stdExt = getStandardExtension(file);

    if (
      stdExt &&
      file.size <= CLOUDINARY_FREE_MAX_BYTES &&
      origPixels <= CLOUDINARY_FREE_MAX_PIXELS
    ) {
      return {
        file,
        width: origW,
        height: origH,
        optimized: false,
      };
    }

    const isTouchDevice =
      typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;
    const maxPixels = isTouchDevice
      ? Math.min(CLOUDINARY_FREE_MAX_PIXELS, MOBILE_SAFE_CANVAS_PIXELS)
      : CLOUDINARY_FREE_MAX_PIXELS;

    let scale = origPixels > maxPixels ? Math.sqrt(maxPixels / origPixels) : 1;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "wallpaper";

    const encodeAttempts: Array<{ mime: string; ext: string; quality: number }> = [
      { mime: "image/webp", ext: "webp", quality: 0.95 },
      { mime: "image/webp", ext: "webp", quality: 0.9 },
      { mime: "image/jpeg", ext: "jpg", quality: 0.94 },
      { mime: "image/webp", ext: "webp", quality: 0.84 },
      { mime: "image/jpeg", ext: "jpg", quality: 0.88 },
      { mime: "image/jpeg", ext: "jpg", quality: 0.82 },
    ];

    for (let pass = 0; pass < 4; pass++) {
      const targetW = Math.max(1, Math.floor(origW * scale));
      const targetH = Math.max(1, Math.floor(origH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas 2D context unavailable");
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, targetW, targetH);

      for (const attempt of encodeAttempts) {
        const blob = await canvasToBlob(canvas, attempt.mime, attempt.quality);
        if (blob && blob.size > 0 && blob.size <= CLOUDINARY_FREE_MAX_BYTES) {
          return {
            file: new File([blob], `${baseName}.${attempt.ext}`, {
              type: attempt.mime,
            }),
            width: targetW,
            height: targetH,
            optimized: true,
          };
        }
      }

      scale *= 0.8;
    }

    throw new Error(
      "Could not optimize this image below Cloudinary's 10 MB free-tier limit."
    );
  } finally {
    decoded.cleanup();
  }
}
