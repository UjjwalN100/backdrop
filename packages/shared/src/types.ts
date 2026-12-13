export type WallpaperOrientation = "portrait" | "landscape";

export type WallpaperStatus = "approved" | "pending";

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
  drop?: string;
  orientation: WallpaperOrientation;
  width: number;
  height: number;
  imageUrl: string;
  thumbnailUrl?: string;
  featured: boolean;
  downloads: number;
  likes?: number;
  weeklyLikes?: number;
  weeklyLikesWeek?: string;
  createdAt: string;
  fileSizeLabel?: string;
  dominantColor?: string;
  isStarter?: boolean;
  status?: WallpaperStatus;
  submittedBy?: string;
}

export interface WallpaperFilterParams {
  q?: string;
  category?: WallpaperCategory | "All";
  drop?: string | "All";
  orientation?: WallpaperOrientation | "all";
  sort?: WallpaperSort;
  status?: WallpaperStatus | "all";
}

export interface WallpaperListResponse {
  wallpapers: Wallpaper[];
  total: number;
}

export interface CategoryListResponse {
  categories: string[];
}

export interface DropListResponse {
  drops: string[];
}
