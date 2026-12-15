import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";
import type {
  Wallpaper,
  WallpaperCategory,
  WallpaperFilterParams,
  WallpaperOrientation,
  WallpaperStatus,
} from "@backdrop/shared";
import {
  WALLPAPER_CATEGORIES,
  compareWallpapers,
  getCurrentWeekKey,
  getEffectiveWeeklyLikes,
} from "@backdrop/shared";

interface WallpaperRow {
  id: string;
  title: string;
  category: string;
  drop_name?: string | null;
  orientation: WallpaperOrientation;
  width: number;
  height: number;
  image_url: string;
  thumbnail_url: string | null;
  cloudinary_public_id: string | null;
  featured: boolean;
  downloads: number;
  likes?: number | null;
  weekly_likes?: number | null;
  weekly_likes_week?: string | null;
  file_size_label: string | null;
  dominant_color: string | null;
  is_starter: boolean;
  status?: WallpaperStatus | null;
  submitted_by?: string | null;
  created_at: string;
}

function getSupabaseAdmin() {
  const rawUrl = process.env.SUPABASE_URL!.trim();
  const url = /^https?:\/\//i.test(rawUrl) ? new URL(rawUrl).origin : rawUrl;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME!.trim(),
    api_key: process.env.CLOUDINARY_API_KEY!.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET!.trim(),
    secure: true,
  });
}

function rowToWallpaper(row: WallpaperRow): Wallpaper {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    drop: row.drop_name ?? undefined,
    orientation: row.orientation,
    width: row.width,
    height: row.height,
    imageUrl: row.image_url,
    thumbnailUrl: row.thumbnail_url ?? undefined,
    featured: row.featured,
    downloads: row.downloads,
    likes: row.likes ?? 0,
    weeklyLikes: row.weekly_likes ?? 0,
    weeklyLikesWeek: row.weekly_likes_week ?? undefined,
    fileSizeLabel: row.file_size_label ?? undefined,
    dominantColor: row.dominant_color ?? undefined,
    isStarter: row.is_starter,
    status: row.status ?? "approved",
    submittedBy: row.submitted_by ?? undefined,
    createdAt: row.created_at,
  };
}

function mergeUniqueCategories(lists: string[][]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const clean = raw.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(clean);
      }
    }
  }
  return result;
}

export async function cloudListCategories(): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const [{ data: catRows }, { data: wpRows }] = await Promise.all([
    supabase.from("categories").select("name").order("created_at", { ascending: true }),
    supabase.from("wallpapers").select("category"),
  ]);

  const saved = (catRows ?? []).map((r: { name: string }) => r.name);
  const used = (wpRows ?? []).map((r: { category: string }) => r.category);

  const base = saved.length > 0 ? saved : WALLPAPER_CATEGORIES;
  return mergeUniqueCategories([base, used]);
}

export async function cloudCreateCategory(name: string): Promise<{
  category: string;
  categories: string[];
}> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 32) {
    throw new Error("Category name must be between 2 and 32 characters");
  }

  const current = await cloudListCategories();
  const existing = current.find(
    (c) => c.toLowerCase() === clean.toLowerCase()
  );
  if (existing) {
    return { category: existing, categories: current };
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("categories")
    .upsert({ name: clean }, { onConflict: "name" });

  if (error) {
    throw new Error(`Supabase category error: ${error.message}`);
  }

  return {
    category: clean,
    categories: [...current, clean],
  };
}

export async function cloudDeleteCategory(
  name: string,
  moveTo?: string
): Promise<{
  deleted: string;
  movedTo: string;
  movedCount: number;
  categories: string[];
}> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean) {
    throw new Error("Category name is required");
  }

  const current = await cloudListCategories();
  const targetExisting = current.find(
    (c) => c.toLowerCase() === clean.toLowerCase()
  );
  if (!targetExisting) {
    throw new Error(`Category "${clean}" not found`);
  }

  const remaining = current.filter(
    (c) => c.toLowerCase() !== clean.toLowerCase()
  );
  if (remaining.length === 0 && !moveTo?.trim()) {
    throw new Error("Cannot delete the last remaining category");
  }

  let targetMove = moveTo?.trim().replace(/\s+/g, " ") || remaining[0];
  if (targetMove.toLowerCase() === clean.toLowerCase()) {
    throw new Error("Target category must be different from the deleted category");
  }

  const createdTarget = await cloudCreateCategory(targetMove);
  targetMove = createdTarget.category;

  const supabase = getSupabaseAdmin();

  const { data: wpRows, error: wpFetchError } = await supabase
    .from("wallpapers")
    .select("id, category");

  if (wpFetchError) {
    throw new Error(`Supabase query error: ${wpFetchError.message}`);
  }

  const matchingIds = (wpRows ?? [])
    .filter(
      (r: { id: string; category: string }) =>
        r.category.trim().toLowerCase() === clean.toLowerCase()
    )
    .map((r: { id: string }) => r.id);

  if (matchingIds.length > 0) {
    const { error: moveError } = await supabase
      .from("wallpapers")
      .update({ category: targetMove })
      .in("id", matchingIds);

    if (moveError) {
      throw new Error(`Supabase wallpaper move error: ${moveError.message}`);
    }
  }

  const { data: catRows } = await supabase.from("categories").select("name");
  const matchingCatNames = (catRows ?? [])
    .map((r: { name: string }) => r.name)
    .filter((n: string) => n.trim().toLowerCase() === clean.toLowerCase());

  if (matchingCatNames.length > 0) {
    const { error: delError } = await supabase
      .from("categories")
      .delete()
      .in("name", matchingCatNames);

    if (delError) {
      throw new Error(`Supabase category delete error: ${delError.message}`);
    }
  }

  const categories = await cloudListCategories();
  return {
    deleted: targetExisting,
    movedTo: targetMove,
    movedCount: matchingIds.length,
    categories,
  };
}

export async function cloudListDrops(): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const [dropsRes, wpRes] = await Promise.all([
    supabase.from("drops").select("name").order("created_at", { ascending: false }),
    supabase.from("wallpapers").select("drop_name"),
  ]);

  const saved = dropsRes.error
    ? []
    : (dropsRes.data ?? []).map((r: { name: string }) => r.name);
  const used = wpRes.error
    ? []
    : (wpRes.data ?? [])
        .map((r: { drop_name?: string | null }) => r.drop_name ?? "")
        .filter(Boolean);

  return mergeUniqueCategories([saved, used]);
}

export async function cloudCreateDrop(name: string): Promise<{
  drop: string;
  drops: string[];
}> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 40) {
    throw new Error("Drop name must be between 2 and 40 characters");
  }

  const current = await cloudListDrops();
  const existing = current.find(
    (d) => d.toLowerCase() === clean.toLowerCase()
  );
  if (existing) {
    return { drop: existing, drops: current };
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("drops")
    .upsert({ name: clean }, { onConflict: "name" });

  if (error) {
    throw new Error(`Supabase drop error: ${error.message}`);
  }

  return {
    drop: clean,
    drops: [clean, ...current],
  };
}

export async function cloudListWallpapers(
  filters: WallpaperFilterParams = {}
): Promise<Wallpaper[]> {
  const supabase = getSupabaseAdmin();
  let query = supabase.from("wallpapers").select("*");

  if (filters.orientation && filters.orientation !== "all") {
    query = query.eq("orientation", filters.orientation);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Supabase query error: ${error.message}`);
  }

  let items = ((data ?? []) as WallpaperRow[]).map(rowToWallpaper);

  const targetStatus = filters.status ?? "approved";
  if (targetStatus !== "all") {
    items = items.filter((w) => (w.status ?? "approved") === targetStatus);
  }

  if (filters.category && filters.category !== "All") {
    const target = filters.category.toLowerCase();
    items = items.filter((w) => w.category.toLowerCase() === target);
  }

  if (filters.drop && filters.drop !== "All") {
    const targetDrop = filters.drop.toLowerCase();
    items = items.filter((w) => (w.drop ?? "").toLowerCase() === targetDrop);
  }

  if (filters.q && filters.q.trim()) {
    const needle = filters.q.trim().toLowerCase();
    items = items.filter(
      (w) =>
        w.title.toLowerCase().includes(needle) ||
        w.category.toLowerCase().includes(needle) ||
        (w.drop ?? "").toLowerCase().includes(needle) ||
        w.orientation.toLowerCase().includes(needle)
    );
  }

  const sort = filters.sort ?? "featured";
  const currentWeek = getCurrentWeekKey();
  items.sort((a, b) => compareWallpapers(a, b, sort, currentWeek));

  return items;
}

export async function cloudGetWallpaperById(
  id: string
): Promise<Wallpaper | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("wallpapers")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return rowToWallpaper(data as WallpaperRow);
}

export async function cloudIncrementWallpaperDownload(
  id: string
): Promise<Wallpaper | null> {
  const supabase = getSupabaseAdmin();

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "increment_wallpaper_download",
    { wp_id: id }
  );

  if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
    return rowToWallpaper(rpcData[0] as WallpaperRow);
  }

  // Fallback if RPC isn't present
  const existing = await cloudGetWallpaperById(id);
  if (!existing) return null;

  const { data, error } = await supabase
    .from("wallpapers")
    .update({ downloads: existing.downloads + 1 })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) return null;
  return rowToWallpaper(data as WallpaperRow);
}

export async function cloudToggleWallpaperLike(
  id: string,
  action: "like" | "unlike"
): Promise<Wallpaper | null> {
  const supabase = getSupabaseAdmin();
  const delta = action === "like" ? 1 : -1;
  const currentWeek = getCurrentWeekKey();

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "toggle_wallpaper_like",
    { wp_id: id, delta, week_key: currentWeek }
  );

  if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
    return rowToWallpaper(rpcData[0] as WallpaperRow);
  }

  const existing = await cloudGetWallpaperById(id);
  if (!existing) return null;

  const nextLikes = Math.max(0, (existing.likes ?? 0) + delta);
  const nextWeeklyLikes = Math.max(
    0,
    getEffectiveWeeklyLikes(existing, currentWeek) + delta
  );

  const { data, error } = await supabase
    .from("wallpapers")
    .update({
      likes: nextLikes,
      weekly_likes: nextWeeklyLikes,
      weekly_likes_week: currentWeek,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      ...existing,
      likes: nextLikes,
      weeklyLikes: nextWeeklyLikes,
      weeklyLikesWeek: currentWeek,
    };
  }
  return rowToWallpaper(data as WallpaperRow);
}

export interface CloudCreateWallpaperInput {
  title: string;
  category: WallpaperCategory;
  drop?: string;
  orientation: WallpaperOrientation;
  width: number;
  height: number;
  featured: boolean;
  fileBuffer: Buffer;
  status?: WallpaperStatus;
  submittedBy?: string;
}

export interface CloudRegisterWallpaperInput {
  id: string;
  title: string;
  category: WallpaperCategory;
  drop?: string;
  orientation: WallpaperOrientation;
  width: number;
  height: number;
  featured: boolean;
  secureUrl: string;
  publicId: string;
  bytes: number;
  status?: WallpaperStatus;
  submittedBy?: string;
}

export function createCloudinaryUploadSignature(
  folder: "backdrop/wallpapers" | "backdrop/pending" = "backdrop/wallpapers"
) {
  configureCloudinary();
  const wallpaperId = `wp-${crypto.randomBytes(5).toString("hex")}`;
  const timestamp = Math.round(Date.now() / 1000);
  const paramsToSign = {
    folder,
    public_id: wallpaperId,
    timestamp,
  };
  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET!.trim()
  );

  return {
    mode: "cloud" as const,
    wallpaperId,
    folder,
    publicId: wallpaperId,
    timestamp,
    signature,
    apiKey: process.env.CLOUDINARY_API_KEY!.trim(),
    cloudName: process.env.CLOUDINARY_CLOUD_NAME!.trim(),
  };
}

export async function registerCloudWallpaper(
  input: CloudRegisterWallpaperInput
): Promise<Wallpaper> {
  configureCloudinary();

  const { category: canonicalCategory } = await cloudCreateCategory(
    input.category
  );

  let canonicalDrop: string | undefined;
  if (input.drop && input.drop.trim()) {
    const res = await cloudCreateDrop(input.drop).catch(() => ({
      drop: input.drop!.trim(),
    }));
    canonicalDrop = res.drop;
  }

  const thumbnailUrl = cloudinary.url(input.publicId, {
    secure: true,
    fetch_format: "auto",
    quality: "auto",
    width: 800,
    crop: "limit",
  });

  const sizeKb = Math.max(1, Math.round(input.bytes / 1024));
  const fileSizeLabel =
    sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;

  const rowToInsert: WallpaperRow = {
    id: input.id,
    title: input.title.trim(),
    category: canonicalCategory,
    orientation: input.orientation,
    width: input.width,
    height: input.height,
    image_url: input.secureUrl,
    thumbnail_url: thumbnailUrl,
    cloudinary_public_id: input.publicId,
    featured: input.featured,
    downloads: 0,
    file_size_label: fileSizeLabel,
    dominant_color: null,
    is_starter: false,
    status: input.status ?? "approved",
    submitted_by: input.submittedBy?.trim() || null,
    ...(canonicalDrop ? { drop_name: canonicalDrop } : {}),
    created_at: new Date().toISOString(),
  };

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("wallpapers")
    .insert(rowToInsert)
    .select("*")
    .single();

  if (error || !data) {
    await cloudinary.uploader.destroy(input.publicId).catch(() => undefined);
    throw new Error(`Supabase insert error: ${error?.message ?? "Unknown error"}`);
  }

  return rowToWallpaper(data as WallpaperRow);
}

export async function cloudCreateWallpaper(
  input: CloudCreateWallpaperInput
): Promise<Wallpaper> {
  configureCloudinary();

  const id = `wp-${crypto.randomBytes(5).toString("hex")}`;

  const uploadResult = await new Promise<{
    secure_url: string;
    public_id: string;
    width: number;
    height: number;
    bytes: number;
  }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "backdrop/wallpapers",
        public_id: id,
        resource_type: "image",
        overwrite: true,
      },
      (err, result) => {
        if (err || !result) {
          reject(err ?? new Error("Cloudinary upload failed"));
          return;
        }
        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id,
          width: result.width || input.width,
          height: result.height || input.height,
          bytes: result.bytes || input.fileBuffer.length,
        });
      }
    );
    stream.end(input.fileBuffer);
  });

  return registerCloudWallpaper({
    id,
    title: input.title,
    category: input.category,
    drop: input.drop,
    orientation: input.orientation,
    width: uploadResult.width,
    height: uploadResult.height,
    featured: input.featured,
    secureUrl: uploadResult.secure_url,
    publicId: uploadResult.public_id,
    bytes: uploadResult.bytes,
    status: input.status,
    submittedBy: input.submittedBy,
  });
}

export async function cloudUpdateWallpaper(
  id: string,
  patch: Partial<
    Pick<
      Wallpaper,
      "title" | "category" | "drop" | "featured" | "orientation" | "status"
    >
  >
): Promise<Wallpaper | null> {
  const supabase = getSupabaseAdmin();
  const updateFields: Record<string, unknown> = {};

  if (patch.title !== undefined) updateFields.title = patch.title.trim();
  if (patch.featured !== undefined) updateFields.featured = patch.featured;
  if (patch.orientation !== undefined) updateFields.orientation = patch.orientation;
  if (patch.status !== undefined) updateFields.status = patch.status;
  if (patch.category !== undefined) {
    const res = await cloudCreateCategory(patch.category);
    updateFields.category = res.category;
  }
  if (patch.drop !== undefined) {
    const cleanDrop = patch.drop.trim();
    if (!cleanDrop) {
      updateFields.drop_name = null;
    } else {
      const res = await cloudCreateDrop(cleanDrop);
      updateFields.drop_name = res.drop;
    }
  }

  const { data, error } = await supabase
    .from("wallpapers")
    .update(updateFields)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error || !data) return null;
  return rowToWallpaper(data as WallpaperRow);
}

export async function cloudDeleteWallpaper(id: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("wallpapers")
    .select("id, cloudinary_public_id")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return false;

  const { error: deleteError } = await supabase
    .from("wallpapers")
    .delete()
    .eq("id", id);

  if (deleteError) return false;

  const publicId = (data as { cloudinary_public_id: string | null })
    .cloudinary_public_id;
  if (publicId) {
    configureCloudinary();
    await cloudinary.uploader.destroy(publicId).catch(() => undefined);
  }

  return true;
}
