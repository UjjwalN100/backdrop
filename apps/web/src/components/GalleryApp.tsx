"use client";

import React, { useCallback, useMemo, useState, useTransition } from "react";
import {
  Clock,
  Flame,
  Heart,
  Monitor,
  Search,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import type {
  Wallpaper,
  WallpaperCategory,
  WallpaperOrientation,
  WallpaperSort,
} from "@backdrop/shared";
import { WALLPAPER_CATEGORIES } from "@backdrop/shared";
import { useFavorites } from "@/lib/favorites";
import { Navbar } from "./Navbar";
import { WallpaperCard } from "./WallpaperCard";
import { PreviewModal } from "./PreviewModal";
import { LiquidSegmentedControl } from "./LiquidSegmentedControl";

interface GalleryAppProps {
  initialWallpapers: Wallpaper[];
  initialCategories?: string[];
}

export function GalleryApp({
  initialWallpapers,
  initialCategories = WALLPAPER_CATEGORIES,
}: GalleryAppProps) {
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(initialWallpapers);

  // Instant UI states for 60/120fps sliding pills
  const [uiTab, setUiTab] = useState<"explore" | "favorites">("explore");
  const [uiSort, setUiSort] = useState<WallpaperSort>("featured");
  const [uiOrientation, setUiOrientation] = useState<WallpaperOrientation | "all">("all");
  const [uiCategory, setUiCategory] = useState<WallpaperCategory | "All">("All");

  // Deferred filter states so heavy list updates never block the GPU pill glide
  const [activeTab, setActiveTab] = useState<"explore" | "favorites">("explore");
  const [sort, setSort] = useState<WallpaperSort>("featured");
  const [orientation, setOrientation] = useState<WallpaperOrientation | "all">("all");
  const [category, setCategory] = useState<WallpaperCategory | "All">("All");

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Wallpaper | null>(null);
  const [, startTransition] = useTransition();

  const { favoriteIds, isFavorite, toggleFavorite } = useFavorites();

  const handleTabChange = useCallback((next: "explore" | "favorites") => {
    setUiTab(next);
    startTransition(() => setActiveTab(next));
  }, []);

  const handleSortChange = useCallback((next: WallpaperSort) => {
    setUiSort(next);
    startTransition(() => setSort(next));
  }, []);

  const handleOrientationChange = useCallback(
    (next: WallpaperOrientation | "all") => {
      setUiOrientation(next);
      startTransition(() => setOrientation(next));
    },
    []
  );

  const handleCategoryChange = useCallback((next: string) => {
    setUiCategory(next);
    startTransition(() => setCategory(next));
  }, []);

  const filterCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = ["All"];
    for (const c of [...initialCategories, ...wallpapers.map((w) => w.category)]) {
      const clean = c.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    }
    return list;
  }, [initialCategories, wallpapers]);

  const categoryOptions = useMemo(
    () => filterCategories.map((cat) => ({ id: cat, label: cat })),
    [filterCategories]
  );

  const filteredWallpapers = useMemo(() => {
    let list = [...wallpapers];

    if (activeTab === "favorites") {
      list = list.filter((w) => favoriteIds.includes(w.id));
    }

    if (category !== "All") {
      const target = category.toLowerCase();
      list = list.filter((w) => w.category.toLowerCase() === target);
    }

    if (orientation !== "all") {
      list = list.filter((w) => w.orientation === orientation);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (w) =>
          w.title.toLowerCase().includes(q) ||
          w.category.toLowerCase().includes(q) ||
          w.orientation.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sort === "featured") {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sort === "trending") {
        return b.downloads - a.downloads;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return list;
  }, [wallpapers, activeTab, favoriteIds, category, orientation, search, sort]);

  const handleDownload = useCallback(async (wallpaper: Wallpaper) => {
    const link = document.createElement("a");
    link.href = `/api/wallpapers/${encodeURIComponent(wallpaper.id)}/download`;
    link.download = "";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    try {
      const res = await fetch(
        `/api/wallpapers/${encodeURIComponent(wallpaper.id)}/download`,
        { method: "POST" }
      );
      if (res.ok) {
        const data = (await res.json()) as { wallpaper?: Wallpaper };
        if (data.wallpaper) {
          setWallpapers((prev) =>
            prev.map((item) =>
              item.id === wallpaper.id ? data.wallpaper! : item
            )
          );
          setSelected((prev) =>
            prev && prev.id === wallpaper.id ? data.wallpaper! : prev
          );
        }
      }
    } catch {
      // ignore counter error if offline
    }
  }, []);

  return (
    <div className="min-h-screen text-slate-900 transition-colors duration-200 dark:text-slate-100">
      <Navbar
        activeTab={uiTab}
        onTabChange={handleTabChange}
        favoritesCount={favoriteIds.length}
      />

      <main className="mx-auto max-w-7xl px-3 pb-14 pt-4 sm:px-6 sm:pb-16 sm:pt-6">
        {/* Liquid Glass Hero / Discovery Dock */}
        <section className="liquid-glass mb-4 flex flex-col gap-3.5 rounded-[22px] p-4 sm:mb-7 sm:gap-5 sm:rounded-[28px] sm:p-7">
          <div className="flex flex-col justify-between gap-3 sm:gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {uiTab === "favorites"
                  ? "Your Saved Favorites"
                  : "Curated Wallpapers for Every Screen"}
              </h1>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300/80 sm:text-sm">
                {uiTab === "favorites"
                  ? "Stored locally on this device — instant access without an account."
                  : "Browse crisp mobile and desktop wallpapers. Tap any piece to preview and download."}
              </p>
            </div>

            {/* Search capsule */}
            <div className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or style..."
                className="liquid-glass-subtle w-full rounded-full py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder-slate-500 outline-none transition-colors duration-150 focus:border-slate-400 dark:text-white dark:placeholder-slate-400 dark:focus:border-white/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Sort & Orientation Controls — Pure GPU translate3d Segmented Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-900/10 pt-3 dark:border-white/10 sm:gap-3 sm:pt-4">
            <LiquidSegmentedControl<WallpaperSort>
              value={uiSort}
              onChange={handleSortChange}
              options={[
                {
                  id: "featured",
                  label: "Featured",
                  icon: <Sparkles className="h-3.5 w-3.5" />,
                },
                {
                  id: "trending",
                  label: "Trending",
                  icon: <Flame className="h-3.5 w-3.5" />,
                },
                {
                  id: "latest",
                  label: "Latest",
                  icon: <Clock className="h-3.5 w-3.5" />,
                },
              ]}
            />

            <LiquidSegmentedControl<WallpaperOrientation | "all">
              value={uiOrientation}
              onChange={handleOrientationChange}
              options={[
                { id: "all", label: "All Screens" },
                {
                  id: "portrait",
                  label: "Mobile",
                  icon: <Smartphone className="h-3.5 w-3.5" />,
                },
                {
                  id: "landscape",
                  label: "Desktop",
                  icon: <Monitor className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>

          {/* Categories — Pure GPU translate3d Scrollable Pill Rail */}
          <LiquidSegmentedControl<string>
            value={uiCategory}
            onChange={handleCategoryChange}
            options={categoryOptions}
            scrollable
            className="w-fit max-w-full"
          />
        </section>

        {/* Results Grid */}
        {filteredWallpapers.length === 0 ? (
          <div className="liquid-glass flex flex-col items-center justify-center rounded-[28px] px-6 py-20 text-center">
            {activeTab === "favorites" ? (
              <Heart className="mb-3 h-10 w-10 text-slate-400 dark:text-slate-400" />
            ) : (
              <Search className="mb-3 h-10 w-10 text-slate-400 dark:text-slate-400" />
            )}
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {activeTab === "favorites"
                ? "No favorites saved yet"
                : "No wallpapers match your filters"}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-300/80">
              {activeTab === "favorites"
                ? "Tap the heart icon on any wallpaper in Explore to keep it handy here."
                : "Try clearing your search or switching back to All categories."}
            </p>
            {activeTab === "favorites" ? (
              <button
                type="button"
                onClick={() => handleTabChange("explore")}
                className="liquid-btn-primary mt-5 rounded-full px-5 py-2.5 text-sm font-semibold transition-transform active:scale-95"
              >
                Browse Wallpapers
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  handleCategoryChange("All");
                  handleOrientationChange("all");
                }}
                className="liquid-btn-primary mt-5 rounded-full px-5 py-2.5 text-sm font-semibold transition-transform active:scale-95"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="columns-2 gap-2.5 sm:gap-4 md:columns-3 lg:columns-4 xl:columns-5">
            {filteredWallpapers.map((wallpaper) => (
              <WallpaperCard
                key={wallpaper.id}
                wallpaper={wallpaper}
                favorite={isFavorite(wallpaper.id)}
                onSelect={setSelected}
                onToggleFavorite={toggleFavorite}
                onDownload={handleDownload}
              />
            ))}
          </div>
        )}
      </main>

      <PreviewModal
        wallpaper={selected}
        favorite={selected ? isFavorite(selected.id) : false}
        onClose={() => setSelected(null)}
        onToggleFavorite={toggleFavorite}
        onDownload={handleDownload}
      />
    </div>
  );
}
