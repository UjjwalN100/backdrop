import type { NextRequest } from "next/server";
import { toggleWallpaperLike } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    action?: "like" | "unlike";
  };
  const action = body.action === "unlike" ? "unlike" : "like";

  const updated = await toggleWallpaperLike(id, action);
  if (!updated) {
    return jsonWithCors({ error: "Wallpaper not found" }, { status: 404 });
  }

  return jsonWithCors({ wallpaper: updated });
}
