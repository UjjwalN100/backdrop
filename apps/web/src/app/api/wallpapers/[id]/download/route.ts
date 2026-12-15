import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getWallpaperById, incrementWallpaperDownload } from "@/lib/catalog";
import {
  CORS_HEADERS,
  corsPreflightResponse,
  jsonWithCors,
} from "@/lib/cors";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const wallpaper = await getWallpaperById(id);
  if (!wallpaper) {
    return jsonWithCors({ error: "Wallpaper not found" }, { status: 404 });
  }
  if (wallpaper.premium) {
    const user = await getAuthenticatedUser(req);
    if (!user || !user.unlockedWallpaperIds.includes(id)) {
      return jsonWithCors(
        { error: "Unlock this Premium wallpaper with 40 Wpoints first." },
        { status: 403 }
      );
    }
  }
  const updated = await incrementWallpaperDownload(id);
  if (!updated) {
    return jsonWithCors({ error: "Wallpaper not found" }, { status: 404 });
  }
  return jsonWithCors({ wallpaper: updated });
}

export async function GET(req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const wallpaper = await getWallpaperById(id);
  if (!wallpaper) {
    return jsonWithCors({ error: "Wallpaper not found" }, { status: 404 });
  }

  if (wallpaper.premium) {
    const user = await getAuthenticatedUser(req);
    if (!user || !user.unlockedWallpaperIds.includes(id)) {
      return jsonWithCors(
        { error: "Unlock this Premium wallpaper with 40 Wpoints first." },
        { status: 403 }
      );
    }
  }

  const safeName =
    wallpaper.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || wallpaper.id;

  // Cloudinary-hosted image: redirect directly with fl_attachment so 4K+ files
  // bypass Vercel's 4.5 MB serverless response cap and stream straight from CDN.
  if (/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(wallpaper.imageUrl)) {
    const attachmentUrl = wallpaper.imageUrl.replace(
      "/image/upload/",
      `/image/upload/fl_attachment:${safeName}/`
    );
    return NextResponse.redirect(attachmentUrl, { status: 302 });
  }

  // Other remote URLs
  if (/^https?:\/\//i.test(wallpaper.imageUrl)) {
    try {
      const upstream = await fetch(wallpaper.imageUrl);
      if (!upstream.ok || !upstream.body) {
        return jsonWithCors(
          { error: "Unable to fetch cloud wallpaper" },
          { status: 502 }
        );
      }

      const contentType =
        upstream.headers.get("content-type") || "image/png";
      const ext = contentType.includes("jpeg")
        ? ".jpg"
        : contentType.includes("webp")
        ? ".webp"
        : ".png";

      return new NextResponse(upstream.body, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": contentType,
          "Content-Disposition": `attachment; filename="${safeName || wallpaper.id}${ext}"`,
          "Cache-Control": "public, max-age=3600",
        },
      });
    } catch {
      return jsonWithCors(
        { error: "Cloud download failed" },
        { status: 502 }
      );
    }
  }

  // Local image fallback
  const relativePath = wallpaper.imageUrl.replace(/^\/+/, "");
  const filePath = path.join(process.cwd(), "public", relativePath);

  try {
    const fileBytes = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase() || ".png";
    const downloadFilename = `${safeName || wallpaper.id}${ext}`;
    const mime =
      ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".webp"
        ? "image/webp"
        : "image/png";

    return new NextResponse(fileBytes, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": mime,
        "Content-Disposition": `attachment; filename="${downloadFilename}"`,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return jsonWithCors({ error: "Wallpaper file missing" }, { status: 404 });
  }
}
