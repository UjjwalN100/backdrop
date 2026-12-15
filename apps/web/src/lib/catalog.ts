import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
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
import { getStorageStatus } from "./cloud-config";
import {
  cloudCreateCategory,
  cloudCreateDrop,
  cloudCreateWallpaper,
  cloudDeleteCategory,
  cloudDeleteWallpaper,
  cloudGetWallpaperById,
  cloudIncrementWallpaperDownload,
  cloudListCategories,
  cloudListDrops,
  cloudListWallpapers,
  cloudToggleWallpaperLike,
  cloudUpdateWallpaper,
} from "./cloud-catalog";

const DATA_FILE = path.join(process.cwd(), "data", "wallpapers.json");
const CATEGORIES_FILE = path.join(process.cwd(), "data", "categories.json");
const DROPS_FILE = path.join(process.cwd(), "data", "drops.json");
const CUSTOM_UPLOADS_DIR = path.join(process.cwd(), "public", "uploads", "custom");

async function readAllWallpapers(): Promise<Wallpaper[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Wallpaper[]) : [];
  } catch {
    return [];
  }
}

async function writeAllWallpapers(wallpapers: Wallpaper[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(wallpapers, null, 2), "utf-8");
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

export async function listCategories(): Promise<string[]> {
  if (getStorageStatus().cloudEnabled) {
    return cloudListCategories();
  }

  let stored: string[] = [];
  let hasStoredFile = false;
  try {
    const raw = await fs.readFile(CATEGORIES_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      stored = parsed.filter((c): c is string => typeof c === "string");
      hasStoredFile = true;
    }
  } catch {
    // categories.json may not exist yet
  }

  const wallpapers = await readAllWallpapers();
  const used = wallpapers.map((w) => w.category);

  const base = hasStoredFile && stored.length > 0 ? stored : WALLPAPER_CATEGORIES;
  return mergeUniqueCategories([base, stored, used]);
}

export async function createCategory(name: string): Promise<{
  category: string;
  categories: string[];
}> {
  if (getStorageStatus().cloudEnabled) {
    return cloudCreateCategory(name);
  }

  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 32) {
    throw new Error("Category name must be between 2 and 32 characters");
  }

  const current = await listCategories();
  const existing = current.find(
    (c) => c.toLowerCase() === clean.toLowerCase()
  );
  if (existing) {
    return { category: existing, categories: current };
  }

  const next = [...current, clean];
  await fs.mkdir(path.dirname(CATEGORIES_FILE), { recursive: true });
  await fs.writeFile(CATEGORIES_FILE, JSON.stringify(next, null, 2), "utf-8");

  return { category: clean, categories: next };
}

export async function deleteCategory(
  name: string,
  moveTo?: string
): Promise<{
  deleted: string;
  movedTo: string;
  movedCount: number;
  categories: string[];
}> {
  if (getStorageStatus().cloudEnabled) {
    return cloudDeleteCategory(name, moveTo);
  }

  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean) {
    throw new Error("Category name is required");
  }

  const current = await listCategories();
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

  const createdTarget = await createCategory(targetMove);
  targetMove = createdTarget.category;

  const items = await readAllWallpapers();
  let movedCount = 0;
  const nextWallpapers = items.map((w) => {
    if (w.category.trim().toLowerCase() === clean.toLowerCase()) {
      movedCount += 1;
      return { ...w, category: targetMove };
    }
    return w;
  });

  if (movedCount > 0) {
    await writeAllWallpapers(nextWallpapers);
  }

  const nextCategories = mergeUniqueCategories([
    remaining,
    [targetMove],
  ]);
  await fs.mkdir(path.dirname(CATEGORIES_FILE), { recursive: true });
  await fs.writeFile(
    CATEGORIES_FILE,
    JSON.stringify(nextCategories, null, 2),
    "utf-8"
  );

  return {
    deleted: targetExisting,
    movedTo: targetMove,
    movedCount,
    categories: nextCategories,
  };
}

export async function listDrops(): Promise<string[]> {
  if (getStorageStatus().cloudEnabled) {
    return cloudListDrops();
  }

  let stored: string[] = [];
  try {
    const raw = await fs.readFile(DROPS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      stored = parsed.filter((d): d is string => typeof d === "string");
    }
  } catch {
    // drops.json may not exist yet
  }

  const wallpapers = await readAllWallpapers();
  const used = wallpapers
    .map((w) => w.drop ?? "")
    .filter((d) => d.trim().length > 0);

  return mergeUniqueCategories([stored, used]);
}

export async function createDrop(name: string): Promise<{
  drop: string;
  drops: string[];
}> {
  if (getStorageStatus().cloudEnabled) {
    return cloudCreateDrop(name);
  }

  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 40) {
    throw new Error("Drop name must be between 2 and 40 characters");
  }

  const current = await listDrops();
  const existing = current.find(
    (d) => d.toLowerCase() === clean.toLowerCase()
  );
  if (existing) {
    return { drop: existing, drops: current };
  }

  const next = [clean, ...current];
  await fs.mkdir(path.dirname(DROPS_FILE), { recursive: true });
  await fs.writeFile(DROPS_FILE, JSON.stringify(next, null, 2), "utf-8");

  return { drop: clean, drops: next };
}

export async function listWallpapers(
  filters: WallpaperFilterParams = {}
): Promise<Wallpaper[]> {
  if (getStorageStatus().cloudEnabled) {
    return cloudListWallpapers(filters);
  }

  let items = await readAllWallpapers();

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

  if (filters.orientation && filters.orientation !== "all") {
    items = items.filter((w) => w.orientation === filters.orientation);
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

export async function getWallpaperById(id: string): Promise<Wallpaper | null> {
  if (getStorageStatus().cloudEnabled) {
    return cloudGetWallpaperById(id);
  }
  const items = await readAllWallpapers();
  return items.find((w) => w.id === id) ?? null;
}

export async function incrementWallpaperDownload(
  id: string
): Promise<Wallpaper | null> {
  if (getStorageStatus().cloudEnabled) {
    return cloudIncrementWallpaperDownload(id);
  }

  const items = await readAllWallpapers();
  const idx = items.findIndex((w) => w.id === id);
  if (idx === -1) return null;

  const updated: Wallpaper = {
    ...items[idx],
    downloads: items[idx].downloads + 1,
  };
  items[idx] = updated;
  await writeAllWallpapers(items);
  return updated;
}

export interface CreateWallpaperInput {
  title: string;
  category: WallpaperCategory;
  drop?: string;
  orientation: WallpaperOrientation;
  width: number;
  height: number;
  featured: boolean;
  fileBuffer: Buffer;
  extension: string;
  status?: WallpaperStatus;
  submittedBy?: string;
}

export async function createWallpaper(
  input: CreateWallpaperInput
): Promise<Wallpaper> {
  const cleanCategory = input.category.trim().replace(/\s+/g, " ");
  if (cleanCategory.length < 2 || cleanCategory.length > 32) {
    throw new Error("Category must be between 2 and 32 characters");
  }

  const cleanDrop = input.drop?.trim().replace(/\s+/g, " ") || undefined;

  if (getStorageStatus().cloudEnabled) {
    return cloudCreateWallpaper({
      title: input.title,
      category: cleanCategory,
      drop: cleanDrop,
      orientation: input.orientation,
      width: input.width,
      height: input.height,
      featured: input.featured,
      fileBuffer: input.fileBuffer,
      status: input.status,
      submittedBy: input.submittedBy,
    });
  }

  const { category: canonicalCategory } = await createCategory(cleanCategory);
  let canonicalDrop: string | undefined;
  if (cleanDrop) {
    const dropRes = await createDrop(cleanDrop);
    canonicalDrop = dropRes.drop;
  }

  await fs.mkdir(CUSTOM_UPLOADS_DIR, { recursive: true });
  const id = `wp-${crypto.randomBytes(5).toString("hex")}`;
  const safeExt = input.extension.replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
  const filename = `${id}.${safeExt}`;
  const destPath = path.join(CUSTOM_UPLOADS_DIR, filename);

  await fs.writeFile(destPath, input.fileBuffer);

  const sizeKb = Math.max(1, Math.round(input.fileBuffer.length / 1024));
  const fileSizeLabel =
    sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;

  const created: Wallpaper = {
    id,
    title: input.title.trim(),
    category: canonicalCategory,
    ...(canonicalDrop ? { drop: canonicalDrop } : {}),
    orientation: input.orientation,
    width: input.width,
    height: input.height,
    imageUrl: `/uploads/custom/${filename}`,
    featured: input.featured,
    downloads: 0,
    likes: 0,
    weeklyLikes: 0,
    weeklyLikesWeek: getCurrentWeekKey(),
    createdAt: new Date().toISOString(),
    fileSizeLabel,
    isStarter: false,
    status: input.status ?? "approved",
    submittedBy: input.submittedBy?.trim() || undefined,
  };

  const items = await readAllWallpapers();
  items.unshift(created);
  await writeAllWallpapers(items);

  return created;
}

export async function updateWallpaper(
  id: string,
  patch: Partial<
    Pick<
      Wallpaper,
      "title" | "category" | "drop" | "featured" | "orientation" | "status"
    >
  >
): Promise<Wallpaper | null> {
  if (getStorageStatus().cloudEnabled) {
    return cloudUpdateWallpaper(id, patch);
  }

  const items = await readAllWallpapers();
  const idx = items.findIndex((w) => w.id === id);
  if (idx === -1) return null;

  let nextCategory = items[idx].category;
  if (patch.category !== undefined) {
    const result = await createCategory(patch.category);
    nextCategory = result.category;
  }

  let nextDrop = items[idx].drop;
  if (patch.drop !== undefined) {
    const cleanDrop = patch.drop.trim();
    if (!cleanDrop) {
      nextDrop = undefined;
    } else {
      const result = await createDrop(cleanDrop);
      nextDrop = result.drop;
    }
  }

  const current = items[idx];
  const updated: Wallpaper = {
    ...current,
    ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
    ...(patch.category !== undefined ? { category: nextCategory } : {}),
    ...(patch.drop !== undefined ? { drop: nextDrop } : {}),
    ...(patch.featured !== undefined ? { featured: patch.featured } : {}),
    ...(patch.orientation !== undefined ? { orientation: patch.orientation } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
  };

  items[idx] = updated;
  await writeAllWallpapers(items);
  return updated;
}

export async function toggleWallpaperLike(
  id: string,
  action: "like" | "unlike"
): Promise<Wallpaper | null> {
  if (getStorageStatus().cloudEnabled) {
    return cloudToggleWallpaperLike(id, action);
  }

  const items = await readAllWallpapers();
  const idx = items.findIndex((w) => w.id === id);
  if (idx === -1) return null;

  const delta = action === "like" ? 1 : -1;
  const currentWeek = getCurrentWeekKey();
  const current = items[idx];
  const updated: Wallpaper = {
    ...current,
    likes: Math.max(0, (current.likes ?? 0) + delta),
    weeklyLikes: Math.max(
      0,
      getEffectiveWeeklyLikes(current, currentWeek) + delta
    ),
    weeklyLikesWeek: currentWeek,
  };
  items[idx] = updated;
  await writeAllWallpapers(items);
  return updated;
}

export async function deleteWallpaper(id: string): Promise<boolean> {
  if (getStorageStatus().cloudEnabled) {
    return cloudDeleteWallpaper(id);
  }

  const items = await readAllWallpapers();
  const target = items.find((w) => w.id === id);
  if (!target) return false;

  const remaining = items.filter((w) => w.id !== id);
  await writeAllWallpapers(remaining);

  if (target.imageUrl.startsWith("/uploads/custom/")) {
    const filePath = path.join(
      process.cwd(),
      "public",
      target.imageUrl.replace(/^\/+/, "")
    );
    await fs.unlink(filePath).catch(() => undefined);
  }

  return true;
}
