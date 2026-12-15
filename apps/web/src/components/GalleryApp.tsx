"use client";

import React, {
  useCallback,
  useMemo,
  useState,
  useTransition,
} from "react";
import {
  Clock,
  Crown,
  Flame,
  Heart,
  Layers,
  Monitor,
  Search,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import type {
  DropItem,
  UserProfile,
  Wallpaper,
  WallpaperCategory,
  WallpaperOrientation,
  WallpaperSort,
} from "@backdrop/shared";
import {
  WALLPAPER_CATEGORIES,
  compareWallpapers,
  getCurrentWeekKey,
  getDaysUntilNextWeek,
  getEffectiveWeeklyLikes,
} from "@backdrop/shared";
import { useFavorites } from "@/lib/favorites";
import { Navbar } from "./Navbar";
import { WallpaperCard } from "./WallpaperCard";
import { PreviewModal } from "./PreviewModal";
import { LiquidSegmentedControl } from "./LiquidSegmentedControl";
import { LiquidCategorySelect } from "./LiquidCategorySelect";
import { AuthModal } from "./AuthModal";

interface GalleryAppProps {
  initialWallpapers: Wallpaper[];
  initialCategories?: string[];
  initialDrops?: string[];
  initialDropDetails?: DropItem[];
  initialUser?: UserProfile | null;
}

export function GalleryApp({
  initialWallpapers,
  initialCategories = WALLPAPER_CATEGORIES,
  initialDrops = [],
  initialDropDetails = [],
  initialUser = null,
}: GalleryAppProps) {
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(initialWallpapers);
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [authOpen, setAuthOpen] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  // Instant UI states for 60/120fps sliding pills
  const [uiTab, setUiTab] = useState<"explore" | "favorites">("explore");
  const [uiSort, setUiSort] = useState<WallpaperSort>("featured");
  const [uiOrientation, setUiOrientation] = useState<WallpaperOrientation | "all">("all");
  const [uiCategory, setUiCategory] = useState<WallpaperCategory | "All">("All");
  const [uiDrop, setUiDrop] = useState<string | "All">("All");

  // Deferred filter states so heavy list updates never block the GPU pill glide
  const [activeTab, setActiveTab] = useState<"explore" | "favorites">("explore");
  const [sort, setSort] = useState<WallpaperSort>("featured");
  const [orientation, setOrientation] = useState<WallpaperOrientation | "all">("all");
  const [category, setCategory] = useState<WallpaperCategory | "All">("All");
  const [drop, setDrop] = useState<string | "All">("All");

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

  const handleDropChange = useCallback((next: string) => {
    setUiDrop(next);
    startTransition(() => setDrop(next));
  }, []);

  const dropsWithCounts = useMemo(() => {
    const counts = new Map<string, { name: string; count: number }>();
    for (const w of wallpapers) {
      const clean = w.drop?.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { name: clean, count: 1 });
      }
    }
    const ordered: { name: string; count: number }[] = [];
    const pushed = new Set<string>();
    for (const d of initialDrops) {
      const key = d.trim().toLowerCase();
      const entry = counts.get(key);
      if (entry && !pushed.has(key)) {
        ordered.push(entry);
        pushed.add(key);
      }
    }
    for (const [key, entry] of counts.entries()) {
      if (!pushed.has(key)) {
        ordered.push(entry);
        pushed.add(key);
      }
    }
    return ordered;
  }, [initialDrops, wallpapers]);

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

    if (drop !== "All") {
      const targetDrop = drop.toLowerCase();
      list = list.filter((w) => (w.drop ?? "").toLowerCase() === targetDrop);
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
          (w.drop ?? "").toLowerCase().includes(q) ||
          w.orientation.toLowerCase().includes(q)
      );
    }

    const currentWeek = getCurrentWeekKey();
    list.sort((a, b) => compareWallpapers(a, b, sort, currentWeek));

    return list;
  }, [wallpapers, activeTab, favoriteIds, category, drop, orientation, search, sort]);

  const daysUntilReset = useMemo(() => getDaysUntilNextWeek(), []);

  const handleToggleLikeAndSave = useCallback(
    async (id: string) => {
      const currentlyFavorite = isFavorite(id);
      const action: "like" | "unlike" = currentlyFavorite ? "unlike" : "like";
      const delta = action === "like" ? 1 : -1;
      const currentWeek = getCurrentWeekKey();

      toggleFavorite(id);

      const applyOptimistic = (w: Wallpaper): Wallpaper => ({
        ...w,
        likes: Math.max(0, (w.likes ?? 0) + delta),
        weeklyLikes: Math.max(
          0,
          getEffectiveWeeklyLikes(w, currentWeek) + delta
        ),
        weeklyLikesWeek: currentWeek,
      });

      setWallpapers((prev) =>
        prev.map((item) => (item.id === id ? applyOptimistic(item) : item))
      );
      setSelected((prev) =>
        prev && prev.id === id ? applyOptimistic(prev) : prev
      );

      try {
        const res = await fetch(
          `/api/wallpapers/${encodeURIComponent(id)}/like`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as { wallpaper?: Wallpaper };
          if (data.wallpaper) {
            setWallpapers((prev) =>
              prev.map((item) =>
                item.id === id ? data.wallpaper! : item
              )
            );
            setSelected((prev) =>
              prev && prev.id === id ? data.wallpaper! : prev
            );
          }
        }
      } catch {
        // ignore network errors; local favorite state still persists
      }
    },
    [isFavorite, toggleFavorite]
  );

  const refreshGalleryWallpapers = useCallback(async () => {
    try {
      const res = await fetch("/api/wallpapers?sort=featured", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { wallpapers?: Wallpaper[] };
      if (Array.isArray(data.wallpapers)) {
        setWallpapers(data.wallpapers);
        setSelected((prev) => {
          if (!prev) return null;
          return data.wallpapers!.find((w) => w.id === prev.id) ?? prev;
        });
      }
    } catch {
      // ignore offline refresh error
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    void refreshGalleryWallpapers();
  }, [refreshGalleryWallpapers]);

  const handleAuthenticated = useCallback(
    (nextUser: UserProfile) => {
      setUser(nextUser);
      setUnlockError(null);
      void refreshGalleryWallpapers();
    },
    [refreshGalleryWallpapers]
  );

  const handleUnlockPremium = useCallback(
    async (wallpaper: Wallpaper) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      setUnlockError(null);
      setUnlocking(true);
      try {
        const res = await fetch(
          `/api/wallpapers/${encodeURIComponent(wallpaper.id)}/unlock`,
          { method: "POST" }
        );
        const data = (await res.json().catch(() => ({}))) as {
          user?: UserProfile;
          error?: string;
        };
        if (!res.ok || !data.user) {
          setUnlockError(data.error || "Unable to unlock wallpaper.");
          return;
        }
        setUser(data.user);
        await refreshGalleryWallpapers();
      } catch {
        setUnlockError("Network error while unlocking wallpaper.");
      } finally {
        setUnlocking(false);
      }
    },
    [refreshGalleryWallpapers, user]
  );

  const handleDownload = useCallback(
    async (wallpaper: Wallpaper) => {
      const isLocked =
        Boolean(wallpaper.premium) &&
        !user?.unlockedWallpaperIds.includes(wallpaper.id);
      if (isLocked) {
        setUnlockError(null);
        setSelected(wallpaper);
        return;
      }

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
    },
    [user]
  );

  const premiumDropSet = useMemo(() => {
    const set = new Set<string>();
    for (const d of initialDropDetails) {
      if (d.premium) set.add(d.name.trim().toLowerCase());
    }
    return set;
  }, [initialDropDetails]);

  return (
    <div className="min-h-screen text-slate-900 transition-colors duration-200 dark:text-slate-100">
      <Navbar
        activeTab={uiTab}
        onTabChange={handleTabChange}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-7xl px-3 pb-14 pt-4 sm:px-6 sm:pb-16 sm:pt-6">
        {/* Liquid Glass Hero / Discovery Dock */}
        <section className="liquid-glass relative z-30 mb-4 flex flex-col gap-3.5 rounded-[22px] p-4 sm:mb-7 sm:gap-5 sm:rounded-[28px] sm:p-7">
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

          {/* Sort, Orientation & Category Dropdown */}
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

            <div className="flex flex-wrap items-center gap-2.5">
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

              <LiquidCategorySelect
                categories={filterCategories}
                value={uiCategory}
                onChange={handleCategoryChange}
              />
            </div>
          </div>

          {/* Weekly Trending Info Strip */}
          {uiSort === "trending" && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/10 pt-3 text-xs dark:border-white/10">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                Weekly Trending — top liked wallpapers rise to the top
              </span>
              <span className="liquid-pill rounded-full px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Refreshes Monday (in {daysUntilReset}d)
              </span>
            </div>
          )}

          {/* Curated Drops Strip */}
          {dropsWithCounts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-900/10 pt-3 dark:border-white/10">
              <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Layers className="h-3.5 w-3.5" />
                Curated Drops
              </span>
              <button
                type="button"
                onClick={() => handleDropChange("All")}
                className={`relative rounded-full px-3 py-1 text-xs font-semibold transition ${
                  uiDrop === "All"
                    ? "liquid-pill-active"
                    : "liquid-pill text-slate-700 hover:scale-[1.02] dark:text-slate-200"
                }`}
              >
                All Drops
              </button>
              {dropsWithCounts.map((item) => {
                const active = uiDrop.toLowerCase() === item.name.toLowerCase();
                const isDropPremium = premiumDropSet.has(
                  item.name.trim().toLowerCase()
                );
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() =>
                      handleDropChange(active ? "All" : item.name)
                    }
                    className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "liquid-pill-active"
                        : "liquid-pill text-slate-700 hover:scale-[1.02] dark:text-slate-200"
                    }`}
                  >
                    {isDropPremium && (
                      <Crown className="h-3 w-3 text-amber-400" />
                    )}
                    <span>{item.name}</span>
                    <span className="opacity-70">{item.count}</span>
                  </button>
                );
              })}
            </div>
          )}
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
                  handleDropChange("All");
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
                unlocked={
                  !wallpaper.premium ||
                  Boolean(user?.unlockedWallpaperIds.includes(wallpaper.id))
                }
                sortMode={uiSort}
                onSelect={(w) => {
                  setUnlockError(null);
                  setSelected(w);
                }}
                onToggleFavorite={handleToggleLikeAndSave}
                onDownload={handleDownload}
              />
            ))}
          </div>
        )}
      </main>

      <PreviewModal
        wallpaper={selected}
        favorite={selected ? isFavorite(selected.id) : false}
        user={user}
        unlocking={unlocking}
        unlockError={unlockError}
        onClose={() => {
          setUnlockError(null);
          setSelected(null);
        }}
        onToggleFavorite={handleToggleLikeAndSave}
        onDownload={handleDownload}
        onUnlock={handleUnlockPremium}
        onRequireAuth={() => setAuthOpen(true)}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
