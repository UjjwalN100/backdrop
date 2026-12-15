"use client";

import React, { memo } from "react";
import {
  Crown,
  Download,
  Heart,
  Monitor,
  Smartphone,
  Sparkles,
} from "lucide-react";
import type { Wallpaper, WallpaperSort } from "@backdrop/shared";
import {
  WPOINT_PREMIUM_COST,
  formatResolution,
  getEffectiveWeeklyLikes,
} from "@backdrop/shared";
import { WpointBadge } from "./WpointBadge";

interface WallpaperCardProps {
  wallpaper: Wallpaper;
  favorite: boolean;
  unlocked?: boolean;
  sortMode?: WallpaperSort;
  onSelect: (wallpaper: Wallpaper) => void;
  onToggleFavorite: (id: string) => void;
  onDownload: (wallpaper: Wallpaper) => void;
}

export const WallpaperCard = memo(function WallpaperCard({
  wallpaper,
  favorite,
  unlocked = false,
  sortMode = "featured",
  onSelect,
  onToggleFavorite,
  onDownload,
}: WallpaperCardProps) {
  const isPortrait = wallpaper.orientation === "portrait";
  const displayLikes =
    sortMode === "trending"
      ? getEffectiveWeeklyLikes(wallpaper)
      : (wallpaper.likes ?? 0);
  const clampedAspect = Math.max(
    0.66,
    Math.min(1.85, wallpaper.width / Math.max(1, wallpaper.height))
  );

  return (
    <article
      onClick={() => onSelect(wallpaper)}
      className="group relative mb-2.5 break-inside-avoid cursor-pointer overflow-hidden rounded-2xl border border-slate-900/15 bg-white/60 shadow-[0_12px_24px_-12px_rgba(15,23,42,0.2)] ring-1 ring-inset ring-white/70 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-1 active:scale-[0.985] dark:border-white/15 dark:bg-white/5 dark:shadow-[0_14px_32px_-12px_rgba(0,0,0,0.7)] dark:ring-white/15 sm:mb-4 sm:rounded-[22px]"
      style={{ willChange: "transform" }}
    >
      <div
        className="relative w-full overflow-hidden"
        style={{
          aspectRatio: `${clampedAspect}`,
        }}
      >
        <img
          src={wallpaper.thumbnailUrl || wallpaper.imageUrl}
          alt={wallpaper.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.035]"
        />

        {/* Top Badges */}
        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center justify-between sm:inset-x-3 sm:top-3">
          <div className="flex items-center gap-1">
            {wallpaper.premium && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-1 text-[9px] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] sm:px-2.5 sm:text-[10px] ${
                  unlocked
                    ? "border-emerald-300/40 bg-emerald-950/70 text-emerald-300"
                    : "border-amber-300/40 bg-slate-950/70 text-amber-300"
                }`}
              >
                <Crown className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                {!unlocked && <WpointBadge size="xs" />}
                <span>
                  {unlocked ? "Unlocked" : `${WPOINT_PREMIUM_COST}`}
                </span>
              </span>
            )}
            {wallpaper.featured && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/60 px-1.5 py-1 text-[9px] font-semibold text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] sm:px-2.5 sm:text-[10px]">
                <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                <span className="hidden sm:inline">Featured</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/55 px-1.5 py-1 text-[9px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] sm:px-2.5 sm:text-[10px]">
              {isPortrait ? (
                <Smartphone className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              ) : (
                <Monitor className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              )}
              <span className="hidden sm:inline">
                {isPortrait ? "Mobile" : "Desktop"}
              </span>
            </span>
          </div>

          <button
            type="button"
            aria-label={
              favorite
                ? "Unlike and remove from favorites"
                : "Like and save to favorites"
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(wallpaper.id);
            }}
            className={`pointer-events-auto flex h-7 items-center justify-center gap-1 rounded-full border border-white/30 bg-slate-950/55 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-110 active:scale-90 sm:h-8 ${
              displayLikes > 0 ? "px-2 sm:px-2.5" : "w-7 sm:w-8"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 transition-colors duration-150 sm:h-4 sm:w-4 ${
                favorite ? "fill-rose-500 text-rose-500" : "text-white"
              }`}
            />
            {displayLikes > 0 && (
              <span className="text-[10px] font-semibold leading-none tabular-nums sm:text-[11px]">
                {displayLikes >= 1000
                  ? `${(displayLikes / 1000).toFixed(1)}k`
                  : displayLikes}
              </span>
            )}
          </button>
        </div>

        {/* Floating Dock inside bottom of card */}
        <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1.5 rounded-xl border border-white/25 bg-slate-950/65 px-2 py-1.5 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] sm:inset-x-2.5 sm:bottom-2.5 sm:translate-y-2 sm:gap-2 sm:rounded-2xl sm:px-3 sm:py-2.5 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
          <div className="min-w-0">
            <h3 className="truncate text-xs font-semibold text-white sm:text-sm">
              {wallpaper.title}
            </h3>
            <p className="hidden text-[11px] text-white/80 sm:block">
              {wallpaper.category} • {formatResolution(wallpaper.width, wallpaper.height)}
            </p>
          </div>

          <button
            type="button"
            aria-label={`Download ${wallpaper.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onDownload(wallpaper);
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/50 bg-white/95 text-slate-900 shadow-[inset_0_1px_0_#ffffff] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-110 active:scale-90 sm:h-8 sm:w-8"
          >
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>
    </article>
  );
});
