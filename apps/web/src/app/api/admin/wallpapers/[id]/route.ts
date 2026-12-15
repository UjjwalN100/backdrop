import type { NextRequest } from "next/server";
import type {
  WallpaperCategory,
  WallpaperOrientation,
  WallpaperStatus,
} from "@backdrop/shared";
import { verifyAdminPasscode } from "@/lib/admin-auth";
import { deleteWallpaper, updateWallpaper } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    title?: string;
    category?: WallpaperCategory;
    drop?: string;
    featured?: boolean;
    premium?: boolean;
    orientation?: WallpaperOrientation;
    status?: WallpaperStatus;
  };

  if (
    body.status !== undefined &&
    body.status !== "approved" &&
    body.status !== "pending"
  ) {
    return jsonWithCors({ error: "Invalid status" }, { status: 400 });
  }

  if (body.category !== undefined) {
    const clean = body.category.trim();
    if (clean.length < 2 || clean.length > 32) {
      return jsonWithCors(
        { error: "Category must be between 2 and 32 characters" },
        { status: 400 }
      );
    }
  }

  const updated = await updateWallpaper(id, body);
  if (!updated) {
    return jsonWithCors({ error: "Wallpaper not found" }, { status: 404 });
  }

  return jsonWithCors({ wallpaper: updated });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await deleteWallpaper(id);
  if (!deleted) {
    return jsonWithCors({ error: "Wallpaper not found" }, { status: 404 });
  }

  return jsonWithCors({ ok: true });
}
