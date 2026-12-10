const CLOUDINARY_FREE_MAX_BYTES = 9.5 * 1024 * 1024;
const CLOUDINARY_FREE_MAX_PIXELS = 24_500_000;

export interface PreparedUploadImage {
  file: File;
  width: number;
  height: number;
  optimized: boolean;
}

function loadBrowserImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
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
      reject(new Error("Could not read image dimensions"));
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

/**
 * Keeps original pixels untouched whenever the file already fits Cloudinary's
 * free-tier limits (<= 9.5 MB and <= 24.5 MP, which covers standard 4K files).
 * Only re-encodes oversized 4K+ files in-browser so uploads never hit Vercel's
 * 4.5 MB proxy limit or Cloudinary's 10 MB free-tier cap.
 */
export async function prepareImageForCloudUpload(
  file: File
): Promise<PreparedUploadImage> {
  const { source, width: origW, height: origH, cleanup } =
    await loadBrowserImage(file);

  try {
    const origPixels = origW * origH;
    const isStandardType =
      file.type === "image/png" ||
      file.type === "image/jpeg" ||
      file.type === "image/webp";

    if (
      isStandardType &&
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

    let targetW = origW;
    let targetH = origH;
    if (origPixels > CLOUDINARY_FREE_MAX_PIXELS) {
      const scale = Math.sqrt(CLOUDINARY_FREE_MAX_PIXELS / origPixels);
      targetW = Math.max(1, Math.floor(origW * scale));
      targetH = Math.max(1, Math.floor(origH * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const baseName = file.name.replace(/\.[^.]+$/, "") || "wallpaper";
    const attempts: Array<{ mime: string; ext: string; quality: number }> = [
      { mime: "image/webp", ext: "webp", quality: 0.94 },
      { mime: "image/webp", ext: "webp", quality: 0.88 },
      { mime: "image/jpeg", ext: "jpg", quality: 0.92 },
      { mime: "image/jpeg", ext: "jpg", quality: 0.85 },
    ];

    for (const attempt of attempts) {
      const blob = await canvasToBlob(canvas, attempt.mime, attempt.quality);
      if (blob && blob.size <= CLOUDINARY_FREE_MAX_BYTES) {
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

    throw new Error(
      "Image is still above 9.5 MB after optimization. Please export a slightly smaller 4K JPG/WebP."
    );
  } finally {
    cleanup();
  }
}
