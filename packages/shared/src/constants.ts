import type { DefaultWallpaperCategory } from "./types";

export const APP_NAME = "Wallry";

export const WALLPAPER_CATEGORIES: DefaultWallpaperCategory[] = [
  "Nature",
  "Abstract",
  "Minimal",
  "AMOLED",
  "Architecture",
  "Space",
];

export const ALL_FILTER_CATEGORIES: string[] = [
  "All",
  ...WALLPAPER_CATEGORIES,
];
