import type { NextRequest } from "next/server";
import type { WallpaperOrientation } from "@backdrop/shared";
import { verifyAdminPasscode } from "@/lib/admin-auth";
import { listWallpapers } from "@/lib/catalog";
import { getStorageStatus } from "@/lib/cloud-config";
import { registerCloudWallpaper } from "@/lib/cloud-catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET(req: NextRequest) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  const [approved, pending] = await Promise.all([
    listWallpapers({ sort: "latest", status: "approved" }),
    listWallpapers({ sort: "latest", status: "pending" }),
  ]);

  return jsonWithCors({ approved, pending });
}

export async function POST(req: NextRequest) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  if (!getStorageStatus().cloudEnabled) {
    return jsonWithCors(
      { error: "Cloud storage is not enabled" },
      { status: 400 }
    );
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      title?: string;
      category?: string;
      drop?: string;
      orientation?: string;
      width?: number;
      height?: number;
      featured?: boolean;
      premium?: boolean;
      secureUrl?: string;
      publicId?: string;
      bytes?: number;
    };

    const id = String(body.id ?? "").trim();
    const title = String(body.title ?? "").trim();
    const category = String(body.category ?? "").trim();
    const drop = String(body.drop ?? "").trim() || undefined;
    const secureUrl = String(body.secureUrl ?? "").trim();
    const publicId = String(body.publicId ?? "").trim();
    const width = Number(body.width ?? 0);
    const height = Number(body.height ?? 0);
    const bytes = Number(body.bytes ?? 0);
    const featured = Boolean(body.featured);
    const premium = Boolean(body.premium);

    if (!id || !title || !publicId || !/^https:\/\/res\.cloudinary\.com\//i.test(secureUrl)) {
      return jsonWithCors({ error: "Invalid wallpaper metadata" }, { status: 400 });
    }
    if (category.length < 2 || category.length > 32) {
      return jsonWithCors(
        { error: "Category must be between 2 and 32 characters" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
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
      category,
      drop,
      orientation,
      width: Math.round(width),
      height: Math.round(height),
      featured,
      premium,
      secureUrl,
      publicId,
      bytes: Number.isFinite(bytes) && bytes > 0 ? bytes : 0,
    });

    return jsonWithCors({ wallpaper }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save wallpaper";
    return jsonWithCors({ error: message }, { status: 500 });
  }
}
