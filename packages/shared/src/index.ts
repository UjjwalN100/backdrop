import type {
  CategoryListResponse,
  Wallpaper,
  WallpaperFilterParams,
  WallpaperListResponse,
} from "./types";

export * from "./types";
export * from "./constants";

export function buildWallpapersQuery(params: WallpaperFilterParams): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) {
    search.set("q", params.q.trim());
  }
  if (params.category && params.category !== "All") {
    search.set("category", params.category);
  }
  if (params.drop && params.drop !== "All") {
    search.set("drop", params.drop);
  }
  if (params.orientation && params.orientation !== "all") {
    search.set("orientation", params.orientation);
  }
  if (params.sort) {
    search.set("sort", params.sort);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export function resolveImageUrl(baseUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export async function fetchWallpapers(
  baseUrl: string,
  params: WallpaperFilterParams = {}
): Promise<WallpaperListResponse> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const query = buildWallpapersQuery(params);
  const res = await fetch(`${cleanBase}/api/wallpapers${query}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch wallpapers (${res.status})`);
  }
  return (await res.json()) as WallpaperListResponse;
}

export async function fetchCategories(
  baseUrl: string
): Promise<CategoryListResponse> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${cleanBase}/api/categories`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch categories (${res.status})`);
  }
  return (await res.json()) as CategoryListResponse;
}

export async function recordWallpaperDownload(
  baseUrl: string,
  id: string
): Promise<Wallpaper | null> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${cleanBase}/api/wallpapers/${encodeURIComponent(id)}/download`, {
    method: "POST",
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as { wallpaper?: Wallpaper };
  return data.wallpaper ?? null;
}

export function formatResolution(width: number, height: number): string {
  return `${width} × ${height}`;
}

export function formatOrientationLabel(orientation: "portrait" | "landscape"): string {
  return orientation === "portrait" ? "Mobile" : "Desktop";
}
