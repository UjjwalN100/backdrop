import type { NextRequest } from "next/server";
import { WPOINT_PREMIUM_COST } from "@backdrop/shared";
import {
  getAuthenticatedUser,
  unlockPremiumWallpaperForUser,
} from "@/lib/auth";
import { getWallpaperById } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest, context: RouteContext) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return jsonWithCors(
      { error: "Please sign in with Email or Google to unlock Premium wallpapers." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const wallpaper = await getWallpaperById(id);
  if (!wallpaper) {
    return jsonWithCors({ error: "Wallpaper not found" }, { status: 404 });
  }
  if (!wallpaper.premium) {
    return jsonWithCors({
      user,
      alreadyUnlocked: true,
      wallpaperId: id,
    });
  }

  try {
    const result = await unlockPremiumWallpaperForUser(
      user.id,
      id,
      WPOINT_PREMIUM_COST
    );
    return jsonWithCors({
      user: result.user,
      alreadyUnlocked: result.alreadyUnlocked,
      wallpaperId: id,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not unlock wallpaper";
    return jsonWithCors({ error: message }, { status: 400 });
  }
}
