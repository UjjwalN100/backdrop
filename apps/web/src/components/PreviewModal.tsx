"use client";

import React, { useEffect } from "react";
import { Download, Heart, Monitor, Smartphone, X } from "lucide-react";
import type { Wallpaper } from "@backdrop/shared";
import { formatOrientationLabel, formatResolution } from "@backdrop/shared";

interface PreviewModalProps {
  wallpaper: Wallpaper | null;
  favorite: boolean;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onDownload: (wallpaper: Wallpaper) => void;
}

export function PreviewModal({
  wallpaper,
  favorite,
  onClose,
  onToggleFavorite,
  onDownload,
}: PreviewModalProps) {
  useEffect(() => {
    if (!wallpaper) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [wallpaper, onClose]);

  if (!wallpaper) return null;

  const isPortrait = wallpaper.orientation === "portrait";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl dark:border-white/10 dark:bg-zinc-950 md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition hover:bg-black/75"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image Preview */}
        <div className="flex flex-1 items-center justify-center bg-slate-100 p-4 dark:bg-zinc-900 sm:p-6">
          <img
            src={wallpaper.imageUrl}
            alt={wallpaper.title}
            className="max-h-[56vh] w-auto rounded-2xl object-contain shadow-lg md:max-h-[78vh]"
          />
        </div>

        {/* Simple Details & Actions */}
        <div className="flex w-full shrink-0 flex-col justify-between gap-6 border-t border-slate-200 p-6 dark:border-white/10 md:w-80 md:border-l md:border-t-0">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {wallpaper.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                {isPortrait ? (
                  <Smartphone className="h-3.5 w-3.5" />
                ) : (
                  <Monitor className="h-3.5 w-3.5" />
                )}
                {formatOrientationLabel(wallpaper.orientation)}
              </span>
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {wallpaper.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Ready for instant high-resolution download
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs dark:border-white/10 dark:bg-zinc-900/80">
              <div>
                <dt className="text-slate-500 dark:text-zinc-400">Resolution</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {formatResolution(wallpaper.width, wallpaper.height)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-zinc-400">Downloads</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                  {wallpaper.downloads.toLocaleString()}
                </dd>
              </div>
              {wallpaper.fileSizeLabel && (
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">File Size</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                    {wallpaper.fileSizeLabel}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-slate-500 dark:text-zinc-400">Format</dt>
                <dd className="mt-0.5 font-semibold uppercase text-slate-900 dark:text-white">
                  {wallpaper.imageUrl.split(".").pop() || "PNG"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onDownload(wallpaper)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 active:scale-[0.99]"
            >
              <Download className="h-4 w-4" />
              Download Wallpaper
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(wallpaper.id)}
              className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                favorite
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              <Heart className={`h-4 w-4 ${favorite ? "fill-rose-500 text-rose-500" : ""}`} />
              {favorite ? "Saved in Favorites" : "Save to Favorites"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
