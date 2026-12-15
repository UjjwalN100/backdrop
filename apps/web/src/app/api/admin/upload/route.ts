import type { NextRequest } from "next/server";
import { imageSize } from "image-size";
import type { WallpaperOrientation } from "@backdrop/shared";
import { verifyAdminPasscode } from "@/lib/admin-auth";
import { createWallpaper } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ALLOWED_EXTS = new Set(["png", "jpg", "jpeg", "webp", "avif"]);

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim();
    const drop = String(formData.get("drop") ?? "").trim() || undefined;
    const rawOrientation = String(formData.get("orientation") ?? "auto");
    const featured = String(formData.get("featured") ?? "false") === "true";
    const premium = String(formData.get("premium") ?? "false") === "true";

    if (!(file instanceof File)) {
      return jsonWithCors({ error: "Image file is required" }, { status: 400 });
    }
    if (!title) {
      return jsonWithCors({ error: "Title is required" }, { status: 400 });
    }
    if (category.length < 2 || category.length > 32) {
      return jsonWithCors(
        { error: "Category must be between 2 and 32 characters" },
        { status: 400 }
      );
    }
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return jsonWithCors(
        { error: "File must be between 1 byte and 20 MB" },
        { status: 400 }
      );
    }

    const nameExt = file.name.split(".").pop()?.toLowerCase() ?? "";
    const mimeExt = file.type.split("/").pop()?.toLowerCase() ?? "";
    const ext = ALLOWED_EXTS.has(nameExt)
      ? nameExt
      : ALLOWED_EXTS.has(mimeExt)
      ? mimeExt
      : "";

    if (!ext) {
      return jsonWithCors(
        { error: "Only PNG, JPG, JPEG, and WEBP images are supported" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const dimensions = imageSize(buffer);
    const width = dimensions.width ?? 1080;
    const height = dimensions.height ?? 1920;

    let orientation: WallpaperOrientation;
    if (rawOrientation === "portrait" || rawOrientation === "landscape") {
      orientation = rawOrientation;
    } else {
      orientation = height >= width ? "portrait" : "landscape";
    }

    const created = await createWallpaper({
      title,
      category,
      drop,
      orientation,
      width,
      height,
      featured,
      premium,
      fileBuffer: buffer,
      extension: ext === "jpeg" ? "jpg" : ext,
    });

    return jsonWithCors({ wallpaper: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return jsonWithCors({ error: message }, { status: 500 });
  }
}
