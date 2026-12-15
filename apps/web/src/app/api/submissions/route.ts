import type { NextRequest } from "next/server";
import { imageSize } from "image-size";
import type { WallpaperOrientation } from "@backdrop/shared";
import { getAuthenticatedUser } from "@/lib/auth";
import { createWallpaper, listCategories, listUserSubmissions } from "@/lib/catalog";
import { getStorageStatus } from "@/lib/cloud-config";
import { registerCloudWallpaper } from "@/lib/cloud-catalog";
import {
  checkSubmissionRateLimit,
  getRequestIp,
  recordSubmissionHit,
} from "@/lib/community-limit";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTS = new Set(["png", "jpg", "jpeg", "webp"]);

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return jsonWithCors({ submissions: [] });
  }

  const submissions = await listUserSubmissions(user.id);
  return jsonWithCors({ submissions });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return jsonWithCors(
      { error: "Please sign in with Email or Google to upload wallpapers and earn Wpoints." },
      { status: 401 }
    );
  }

  const ip = getRequestIp(req);
  const limit = checkSubmissionRateLimit(ip);
  if (!limit.allowed) {
    return jsonWithCors(
      { error: "Submission limit reached (8 per hour). Please try again later." },
      { status: 429 }
    );
  }

  try {
    const allowedCategories = await listCategories();
    const contentType = req.headers.get("content-type") || "";
    const creatorLabel = user.displayName || user.email || "Creator";

    if (contentType.includes("application/json")) {
      if (!getStorageStatus().cloudEnabled) {
        return jsonWithCors(
          { error: "Cloud storage is not enabled" },
          { status: 400 }
        );
      }

      const body = (await req.json()) as {
        id?: string;
        title?: string;
        category?: string;
        orientation?: string;
        width?: number;
        height?: number;
        secureUrl?: string;
        publicId?: string;
        bytes?: number;
      };

      const id = String(body.id ?? "").trim();
      const title = String(body.title ?? "").trim();
      const rawCategory = String(body.category ?? "").trim();
      const secureUrl = String(body.secureUrl ?? "").trim();
      const publicId = String(body.publicId ?? "").trim();
      const width = Number(body.width ?? 0);
      const height = Number(body.height ?? 0);
      const bytes = Number(body.bytes ?? 0);

      const matchedCategory = allowedCategories.find(
        (c) => c.toLowerCase() === rawCategory.toLowerCase()
      );
      if (!matchedCategory) {
        return jsonWithCors(
          { error: "Please choose an existing category" },
          { status: 400 }
        );
      }
      if (title.length < 2 || title.length > 80) {
        return jsonWithCors(
          { error: "Title must be between 2 and 80 characters" },
          { status: 400 }
        );
      }
      if (
        !id ||
        !publicId.startsWith("backdrop/pending/") ||
        !/^https:\/\/res\.cloudinary\.com\//i.test(secureUrl)
      ) {
        return jsonWithCors(
          { error: "Invalid submission upload metadata" },
          { status: 400 }
        );
      }
      if (
        !Number.isFinite(width) ||
        width <= 0 ||
        !Number.isFinite(height) ||
        height <= 0
      ) {
        return jsonWithCors({ error: "Invalid image dimensions" }, { status: 400 });
      }

      const orientation: WallpaperOrientation =
        body.orientation === "portrait" || body.orientation === "landscape"
          ? body.orientation
          : height >= width
          ? "portrait"
          : "landscape";

      const wallpaper = await registerCloudWallpaper({
        id,
        title,
        category: matchedCategory,
        orientation,
        width: Math.round(width),
        height: Math.round(height),
        featured: false,
        premium: false,
        secureUrl,
        publicId,
        bytes: Number.isFinite(bytes) && bytes > 0 ? bytes : 0,
        status: "pending",
        submittedBy: creatorLabel,
        submittedByUserId: user.id,
      });

      recordSubmissionHit(ip);
      return jsonWithCors({ wallpaper }, { status: 201 });
    }

    // Local storage mode fallback (multipart/form-data)
    const formData = await req.formData();
    const file = formData.get("file");
    const title = String(formData.get("title") ?? "").trim();
    const rawCategory = String(formData.get("category") ?? "").trim();
    const rawOrientation = String(formData.get("orientation") ?? "auto");

    const matchedCategory = allowedCategories.find(
      (c) => c.toLowerCase() === rawCategory.toLowerCase()
    );
    if (!matchedCategory) {
      return jsonWithCors(
        { error: "Please choose an existing category" },
        { status: 400 }
      );
    }
    if (!(file instanceof File)) {
      return jsonWithCors({ error: "Image file is required" }, { status: 400 });
    }
    if (title.length < 2 || title.length > 80) {
      return jsonWithCors(
        { error: "Title must be between 2 and 80 characters" },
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

    const orientation: WallpaperOrientation =
      rawOrientation === "portrait" || rawOrientation === "landscape"
        ? rawOrientation
        : height >= width
        ? "portrait"
        : "landscape";

    const wallpaper = await createWallpaper({
      title,
      category: matchedCategory,
      orientation,
      width,
      height,
      featured: false,
      premium: false,
      fileBuffer: buffer,
      extension: ext === "jpeg" ? "jpg" : ext,
      status: "pending",
      submittedBy: creatorLabel,
      submittedByUserId: user.id,
    });

    recordSubmissionHit(ip);
    return jsonWithCors({ wallpaper }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Submission failed";
    return jsonWithCors({ error: message }, { status: 500 });
  }
}
