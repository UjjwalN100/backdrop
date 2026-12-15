"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Crown,
  Download,
  Heart,
  Layers,
  Loader2,
  Lock,
  Monitor,
  Smartphone,
  X,
} from "lucide-react";
import type { UserProfile, Wallpaper } from "@backdrop/shared";
import {
  WPOINT_FEATURE_REWARD,
  WPOINT_PREMIUM_COST,
  formatOrientationLabel,
  formatResolution,
  getEffectiveWeeklyLikes,
} from "@backdrop/shared";
import { WpointBadge } from "./WpointBadge";

interface PreviewModalProps {
  wallpaper: Wallpaper | null;
  favorite: boolean;
  user?: UserProfile | null;
  unlocking?: boolean;
  unlockError?: string | null;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onDownload: (wallpaper: Wallpaper) => void;
  onUnlock?: (wallpaper: Wallpaper) => void;
  onRequireAuth?: () => void;
}

export function PreviewModal({
  wallpaper,
  favorite,
  user = null,
  unlocking = false,
  unlockError = null,
  onClose,
  onToggleFavorite,
  onDownload,
  onUnlock,
  onRequireAuth,
}: PreviewModalProps) {
  useEffect(() => {
    if (!wallpaper) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [wallpaper, onClose]);

  const isPortrait = wallpaper?.orientation === "portrait";
  const totalLikes = wallpaper ? (wallpaper.likes ?? 0) : 0;
  const weeklyLikes = wallpaper ? getEffectiveWeeklyLikes(wallpaper) : 0;
  const isUnlocked = wallpaper
    ? !wallpaper.premium || Boolean(user?.unlockedWallpaperIds.includes(wallpaper.id))
    : true;
  const isLockedPremium = Boolean(wallpaper?.premium && !isUnlocked);
  const previewSrc =
    wallpaper &&
    /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(
      wallpaper.imageUrl
    ) &&
    /\.(heic|heif|tif|tiff|bmp)$/i.test(wallpaper.imageUrl)
      ? wallpaper.imageUrl.replace(
          "/image/upload/",
          "/image/upload/f_auto,q_auto:best/"
        )
      : wallpaper?.imageUrl;

  return (
    <AnimatePresence>
      {wallpaper && (
        <motion.div
          key="preview-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            key={wallpaper.id}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{
              duration: 0.28,
              ease: [0.32, 0.72, 0, 1],
            }}
            className="liquid-glass relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[32px] md:flex-row"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              aria-label="Close preview"
              className="liquid-pill absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full text-slate-800 dark:text-white"
            >
              <X className="h-4 w-4" />
            </motion.button>

            {/* Image Preview */}
            <div className="flex flex-1 items-center justify-center bg-black/5 p-4 dark:bg-black/35 sm:p-6">
              <motion.img
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                src={previewSrc}
                alt={wallpaper.title}
                className="max-h-[56vh] w-auto rounded-2xl border border-white/30 object-contain shadow-2xl md:max-h-[78vh]"
              />
            </div>

            {/* Simple Details & Actions */}
            <div className="flex w-full shrink-0 flex-col justify-between gap-6 border-t border-slate-900/10 p-6 dark:border-white/10 md:w-80 md:border-l md:border-t-0">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="liquid-pill-active relative rounded-full px-3 py-1 text-xs font-semibold">
                    {wallpaper.category}
                  </span>
                  <span className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                    {isPortrait ? (
                      <Smartphone className="h-3.5 w-3.5" />
                    ) : (
                      <Monitor className="h-3.5 w-3.5" />
                    )}
                    {formatOrientationLabel(wallpaper.orientation)}
                  </span>
                  {wallpaper.drop && (
                    <span className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <Layers className="h-3.5 w-3.5" />
                      {wallpaper.drop}
                    </span>
                  )}
                  {wallpaper.premium && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${
                        isLockedPremium
                          ? "border-amber-400/40 bg-amber-500/15 text-amber-600 dark:text-amber-300"
                          : "border-emerald-400/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                      }`}
                    >
                      <Crown className="h-3.5 w-3.5" />
                      {isLockedPremium
                        ? `Premium • ${WPOINT_PREMIUM_COST} W`
                        : "Premium Unlocked"}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {wallpaper.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {isLockedPremium
                      ? `Unlock permanently with ${WPOINT_PREMIUM_COST} Wpoints to download full resolution`
                      : wallpaper.submittedBy
                      ? `Submitted by ${wallpaper.submittedBy} • Full resolution ready`
                      : "Full-resolution download ready"}
                  </p>
                </div>

                <dl className="liquid-glass-subtle grid grid-cols-2 gap-3 rounded-2xl p-4 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Resolution</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {formatResolution(wallpaper.width, wallpaper.height)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Downloads</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {wallpaper.downloads.toLocaleString()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Likes</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {totalLikes.toLocaleString()}
                      {weeklyLikes > 0 && (
                        <span className="ml-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          ({weeklyLikes} this wk)
                        </span>
                      )}
                    </dd>
                  </div>
                  {wallpaper.fileSizeLabel && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">File Size</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {wallpaper.fileSizeLabel}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Format</dt>
                    <dd className="mt-0.5 font-semibold uppercase text-slate-900 dark:text-white">
                      {wallpaper.imageUrl.split(".").pop()?.split("?")[0] || "PNG"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-2.5">
                {unlockError && (
                  <p className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-500">
                    {unlockError}
                  </p>
                )}

                {isLockedPremium ? (
                  !user ? (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 420, damping: 25 }}
                      onClick={() => onRequireAuth?.()}
                      className="liquid-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold"
                    >
                      <Lock className="h-4 w-4" />
                      <span>Sign In to Unlock ({WPOINT_PREMIUM_COST} W)</span>
                    </motion.button>
                  ) : user.wpoints >= WPOINT_PREMIUM_COST ? (
                    <motion.button
                      type="button"
                      disabled={unlocking}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 420, damping: 25 }}
                      onClick={() => onUnlock?.(wallpaper)}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg transition disabled:opacity-60"
                    >
                      {unlocking ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <WpointBadge size="sm" />
                      )}
                      <span>
                        {unlocking
                          ? "Unlocking..."
                          : `Unlock for ${WPOINT_PREMIUM_COST} Wpoints`}
                      </span>
                    </motion.button>
                  ) : (
                    <div className="liquid-glass-subtle space-y-2 rounded-2xl p-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white">
                        <WpointBadge size="xs" />
                        <span>
                          {user.wpoints} / {WPOINT_PREMIUM_COST} Wpoints
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Need {WPOINT_PREMIUM_COST - user.wpoints} more Wpoints. Feature your uploads for +{WPOINT_FEATURE_REWARD} W each!
                      </p>
                      <Link
                        href="/submit"
                        onClick={onClose}
                        className="liquid-btn-primary inline-flex w-full items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold"
                      >
                        Upload Wallpaper to Earn Wpoints
                      </Link>
                    </div>
                  )
                ) : (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 420, damping: 25 }}
                    onClick={() => onDownload(wallpaper)}
                    className="liquid-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold"
                  >
                    <Download className="h-4 w-4" />
                    Download Wallpaper
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 25 }}
                  onClick={() => onToggleFavorite(wallpaper.id)}
                  className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                    favorite
                      ? "border border-rose-500/40 bg-rose-500/15 text-rose-600 backdrop-blur-md dark:text-rose-300"
                      : "liquid-pill text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${
                      favorite ? "fill-rose-500 text-rose-500" : ""
                    }`}
                  />
                  <span>
                    {favorite ? "Liked & Saved" : "Like & Save"}
                    {totalLikes > 0 ? ` • ${totalLikes.toLocaleString()}` : ""}
                  </span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
