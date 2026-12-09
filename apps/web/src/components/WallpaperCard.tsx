"use client";

import React, { memo } from "react";
import { Download, Heart, Monitor, Smartphone, Sparkles } from "lucide-react";
import type { Wallpaper } from "@backdrop/shared";
import { formatResolution } from "@backdrop/shared";

interface WallpaperCardProps {
  wallpaper: Wallpaper;
  favorite: boolean;
  onSelect: (wallpaper: Wallpaper) => void;
  onToggleFavorite: (id: string) => void;
  onDownload: (wallpaper: Wallpaper) => void;
}

export const WallpaperCard = memo(function WallpaperCard({
  wallpaper,
  favorite,
  onSelect,
  onToggleFavorite,
  onDownload,
}: WallpaperCardProps) {
  const isPortrait = wallpaper.orientation === "portrait";

  return (
    <article
      onClick={() => onSelect(wallpaper)}
      className="group relative mb-4 break-inside-avoid cursor-pointer overflow-hidden rounded-[22px] border border-slate-900/15 bg-white/60 shadow-[0_14px_30px_-12px_rgba(15,23,42,0.22)] ring-1 ring-inset ring-white/70 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-1 active:scale-[0.985] dark:border-white/15 dark:bg-white/5 dark:shadow-[0_14px_32px_-12px_rgba(0,0,0,0.7)] dark:ring-white/15"
      style={{ willChange: "transform" }}
    >
      <div
        className="relative w-full overflow-hidden"
        style={{
          aspectRatio: `${wallpaper.width} / ${wallpaper.height}`,
        }}
      >
        <img
          src={wallpaper.thumbnailUrl || wallpaper.imageUrl}
          alt={wallpaper.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.035]"
        />

        {/* Top Badges (pure translucent fill, zero per-card backdrop-filter lag) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {wallpaper.featured && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/60 px-2.5 py-1 text-[10px] font-semibold text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                <Sparkles className="h-3 w-3" />
                Featured
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/55 px-2.5 py-1 text-[10px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
              {isPortrait ? (
                <Smartphone className="h-3 w-3" />
              ) : (
                <Monitor className="h-3 w-3" />
              )}
              {isPortrait ? "Mobile" : "Desktop"}
            </span>
          </div>

          <button
            type="button"
            aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(wallpaper.id);
            }}
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-slate-950/55 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-110 active:scale-90"
          >
            <Heart
              className={`h-4 w-4 transition-colors duration-150 ${
                favorite ? "fill-rose-500 text-rose-500" : "text-white"
              }`}
            />
          </button>
        </div>

        {/* Floating Dock inside bottom of card */}
        <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2 rounded-2xl border border-white/25 bg-slate-950/65 px-3 py-2.5 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-white">
              {wallpaper.title}
            </h3>
            <p className="text-[11px] text-white/80">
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
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/50 bg-white/95 text-slate-900 shadow-[inset_0_1px_0_#ffffff] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-110 active:scale-90"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
});
