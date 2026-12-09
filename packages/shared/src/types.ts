export type WallpaperOrientation = "portrait" | "landscape";

export type DefaultWallpaperCategory =
  | "Nature"
  | "Abstract"
  | "Minimal"
  | "AMOLED"
  | "Architecture"
  | "Space";

export type WallpaperCategory = DefaultWallpaperCategory | (string & {});

export type WallpaperSort = "featured" | "trending" | "latest";

export interface Wallpaper {
  id: string;
  title: string;
  category: WallpaperCategory;
  orientation: WallpaperOrientation;
  width: number;
  height: number;
  imageUrl: string;
  thumbnailUrl?: string;
  featured: boolean;
  downloads: number;
  createdAt: string;
  fileSizeLabel?: string;
  dominantColor?: string;
  isStarter?: boolean;
}

export interface WallpaperFilterParams {
  q?: string;
  category?: WallpaperCategory | "All";
  orientation?: WallpaperOrientation | "all";
  sort?: WallpaperSort;
}

export interface WallpaperListResponse {
  wallpapers: Wallpaper[];
  total: number;
}

export interface CategoryListResponse {
  categories: string[];
}
