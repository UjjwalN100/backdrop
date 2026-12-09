"use client";

import React from "react";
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

export function WallpaperCard({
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
      className="group relative mb-4 break-inside-avoid cursor-pointer overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl dark:border-white/10 dark:bg-zinc-900"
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
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />

        {/* Top badges */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {wallpaper.featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-amber-300 backdrop-blur-md">
                <Sparkles className="h-3 w-3" />
                Featured
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-md">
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
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:scale-110 hover:bg-black/65"
          >
            <Heart
              className={`h-4 w-4 transition ${
                favorite ? "fill-rose-500 text-rose-500" : "text-white"
              }`}
            />
          </button>
        </div>

        {/* Bottom gradient overlay */}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3.5 pt-10 opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-white">
              {wallpaper.title}
            </h3>
            <p className="text-[11px] text-zinc-300">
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
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 shadow-md transition hover:scale-105 hover:bg-indigo-50"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
