"use client";

import React, { useMemo, useState } from "react";
import {
  Flame,
  Heart,
  Monitor,
  Search,
  Smartphone,
  Sparkles,
  Clock,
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

interface GalleryAppProps {
  initialWallpapers: Wallpaper[];
  initialCategories?: string[];
}

export function GalleryApp({
  initialWallpapers,
  initialCategories = WALLPAPER_CATEGORIES,
}: GalleryAppProps) {
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(initialWallpapers);
  const [activeTab, setActiveTab] = useState<"explore" | "favorites">("explore");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<WallpaperCategory | "All">("All");
  const [orientation, setOrientation] = useState<WallpaperOrientation | "all">("all");
  const [sort, setSort] = useState<WallpaperSort>("featured");
  const [selected, setSelected] = useState<Wallpaper | null>(null);

  const { favoriteIds, isFavorite, toggleFavorite } = useFavorites();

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

  const handleDownload = async (wallpaper: Wallpaper) => {
    // Trigger browser file download cleanly via attachment endpoint
    const link = document.createElement("a");
    link.href = `/api/wallpapers/${encodeURIComponent(wallpaper.id)}/download`;
    link.download = "";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Increment server download counter and sync UI state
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
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        favoritesCount={favoriteIds.length}
      />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
        {/* Hero / Search Header */}
        <section className="mb-6 flex flex-col gap-5 rounded-3xl border border-slate-200/80 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-zinc-900/60 sm:p-7">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {activeTab === "favorites"
                  ? "Your Saved Favorites"
                  : "Curated Wallpapers for Every Screen"}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                {activeTab === "favorites"
                  ? "Stored locally on this device — instant access without an account."
                  : "Browse crisp mobile and desktop wallpapers. Tap any piece to preview and download."}
              </p>
            </div>

            {/* Search bar */}
            <div className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or style..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-white/10 dark:bg-zinc-950 dark:text-white dark:placeholder-zinc-500 dark:focus:border-indigo-400"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Sort & Orientation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/10">
            {/* Featured / Trending / Latest */}
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "featured", label: "Featured", icon: Sparkles },
                  { id: "trending", label: "Trending", icon: Flame },
                  { id: "latest", label: "Latest", icon: Clock },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSort(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    sort === id
                      ? "bg-slate-900 text-white dark:bg-white dark:text-zinc-950"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {/* Orientation filter */}
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All Screens", icon: null },
                  { id: "portrait", label: "Mobile", icon: Smartphone },
                  { id: "landscape", label: "Desktop", icon: Monitor },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOrientation(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    orientation === id
                      ? "border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  }`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Categories */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {filterCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Results Grid */}
        {filteredWallpapers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-20 text-center dark:border-white/15 dark:bg-zinc-900/30">
            {activeTab === "favorites" ? (
              <Heart className="mb-3 h-10 w-10 text-slate-400 dark:text-zinc-500" />
            ) : (
              <Search className="mb-3 h-10 w-10 text-slate-400 dark:text-zinc-500" />
            )}
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {activeTab === "favorites"
                ? "No favorites saved yet"
                : "No wallpapers match your filters"}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-zinc-400">
              {activeTab === "favorites"
                ? "Tap the heart icon on any wallpaper in Explore to keep it handy here."
                : "Try clearing your search or switching back to All categories."}
            </p>
            {activeTab === "favorites" ? (
              <button
                type="button"
                onClick={() => setActiveTab("explore")}
                className="mt-5 rounded-full bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                Browse Wallpapers
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategory("All");
                  setOrientation("all");
                }}
                className="mt-5 rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-zinc-950"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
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
