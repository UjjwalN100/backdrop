import type { NextRequest } from "next/server";
import type {
  WallpaperCategory,
  WallpaperOrientation,
  WallpaperSort,
} from "@backdrop/shared";
import { getAuthenticatedUser } from "@/lib/auth";
import { listWallpapers } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const q = searchParams.get("q") ?? undefined;
  const rawCategory = searchParams.get("category")?.trim();
  const rawDrop = searchParams.get("drop")?.trim();
  const rawOrientation = searchParams.get("orientation");
  const rawSort = searchParams.get("sort");

  const category: WallpaperCategory | "All" =
    rawCategory && rawCategory !== "All" ? rawCategory : "All";

  const drop = rawDrop && rawDrop !== "All" ? rawDrop : "All";

  const orientation =
    rawOrientation === "portrait" || rawOrientation === "landscape"
      ? (rawOrientation as WallpaperOrientation)
      : "all";

  const sort: WallpaperSort =
    rawSort === "trending" || rawSort === "latest" || rawSort === "featured"
      ? rawSort
      : "featured";

  const [wallpapers, user] = await Promise.all([
    listWallpapers({
      q,
      category,
      drop,
      orientation,
      sort,
    }),
    getAuthenticatedUser(req).catch(() => null),
  ]);

  const safeWallpapers = wallpapers.map((w) => {
    if (!w.premium || user?.unlockedWallpaperIds.includes(w.id)) {
      return w;
    }
    return {
      ...w,
      imageUrl: w.thumbnailUrl || w.imageUrl,
    };
  });

  return jsonWithCors({
    wallpapers: safeWallpapers,
    total: safeWallpapers.length,
  });
}
