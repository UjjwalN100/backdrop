"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  HardDrive,
  ImagePlus,
  Lock,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Wallpaper, WallpaperCategory } from "@backdrop/shared";
import { WALLPAPER_CATEGORIES, formatResolution } from "@backdrop/shared";
import { Navbar } from "@/components/Navbar";
import {
  formatFileSize,
  prepareImageForCloudUpload,
} from "@/lib/image-optimize";

const SESSION_KEY = "backdrop_admin_passcode";

interface StorageStatusInfo {
  mode: "cloud" | "local";
  cloudEnabled: boolean;
  cloudinaryConfigured: boolean;
  supabaseConfigured: boolean;
}

export default function AdminPage() {
  const [passcode, setPasscode] = useState("");
  const [unlockedCode, setUnlockedCode] = useState<string | null>(null);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [wallpapers, setWallpapers] = useState<Wallpaper[]>([]);
  const [pendingWallpapers, setPendingWallpapers] = useState<Wallpaper[]>([]);
  const [categories, setCategories] = useState<string[]>([...WALLPAPER_CATEGORIES]);
  const [storageStatus, setStorageStatus] = useState<StorageStatusInfo | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<WallpaperCategory>("Abstract");
  const [orientation, setOrientation] = useState<"auto" | "portrait" | "landscape">("auto");
  const [featured, setFeatured] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDimensions, setPreviewDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const loadCatalog = async (code: string) => {
    const [wpRes, catRes, healthRes] = await Promise.all([
      fetch("/api/admin/wallpapers", {
        headers: { "x-admin-passcode": code },
        cache: "no-store",
      }),
      fetch("/api/categories", { cache: "no-store" }),
      fetch("/api/health", { cache: "no-store" }),
    ]);

    if (wpRes.ok) {
      const data = (await wpRes.json()) as {
        approved: Wallpaper[];
        pending: Wallpaper[];
      };
      setWallpapers(data.approved ?? []);
      setPendingWallpapers(data.pending ?? []);
    }
    if (catRes.ok) {
      const data = (await catRes.json()) as { categories: string[] };
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
      }
    }
    if (healthRes.ok) {
      const data = (await healthRes.json()) as { storage?: StorageStatusInfo };
      if (data.storage) {
        setStorageStatus(data.storage);
      }
    }
  };

  useEffect(() => {
    const saved = window.sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      setUnlockedCode(saved);
      void loadCatalog(saved);
    }
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setPreviewDimensions(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const img = new window.Image();
    img.onload = () => {
      setPreviewDimensions({
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    img.src = url;

    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAuthError(data.error || "Incorrect passcode.");
        return;
      }
      window.sessionStorage.setItem(SESSION_KEY, passcode);
      setUnlockedCode(passcode);
      await loadCatalog(passcode);
    } catch {
      setAuthError("Unable to reach server.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLock = () => {
    window.sessionStorage.removeItem(SESSION_KEY);
    setUnlockedCode(null);
    setPasscode("");
  };

  const handleCreateCategory = async () => {
    if (!unlockedCode) return;
    const clean = newCategoryName.trim();
    if (clean.length < 2) {
      setCategoryError("Enter at least 2 characters.");
      return;
    }
    setCategoryError(null);
    setCreatingCategory(true);

    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": unlockedCode,
        },
        body: JSON.stringify({ name: clean }),
      });
      const data = (await res.json()) as {
        category?: string;
        categories?: string[];
        error?: string;
      };
      if (!res.ok || !data.category || !data.categories) {
        setCategoryError(data.error ?? "Could not create category.");
        return;
      }

      setCategories(data.categories);
      setCategory(data.category);
      setNewCategoryName("");
      setShowNewCategory(false);
    } catch {
      setCategoryError("Network error while creating category.");
    } finally {
      setCreatingCategory(false);
    }
  };

  const readErrorMessage = async (res: Response, fallback: string) => {
    const text = await res.text().catch(() => "");
    try {
      const parsed = JSON.parse(text) as { error?: string };
      return parsed.error || fallback;
    } catch {
      return text.trim().slice(0, 140) || `${fallback} (HTTP ${res.status})`;
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedCode || !file) return;
    setUploadError(null);
    setUploadNotice(null);
    setUploading(true);
    setUploadStage("Checking storage mode...");

    try {
      const sigRes = await fetch("/api/admin/upload-signature", {
        method: "POST",
        headers: { "x-admin-passcode": unlockedCode },
      });
      if (!sigRes.ok) {
        setUploadError(await readErrorMessage(sigRes, "Unable to start upload"));
        return;
      }

      const sig = (await sigRes.json()) as
        | { mode: "local" }
        | {
            mode: "cloud";
            wallpaperId: string;
            folder: string;
            publicId: string;
            timestamp: number;
            signature: string;
            apiKey: string;
            cloudName: string;
          };

      let publishedWallpaper: Wallpaper | null = null;
      let wasOptimized = false;

      if (sig.mode === "cloud") {
        setUploadStage("Preparing 4K image...");
        const prepared = await prepareImageForCloudUpload(file);
        wasOptimized = prepared.optimized;

        setUploadStage("Uploading directly to Cloudinary...");
        const cloudForm = new FormData();
        cloudForm.append("file", prepared.file);
        cloudForm.append("api_key", sig.apiKey);
        cloudForm.append("timestamp", String(sig.timestamp));
        cloudForm.append("signature", sig.signature);
        cloudForm.append("folder", sig.folder);
        cloudForm.append("public_id", sig.publicId);

        const cloudRes = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/image/upload`,
          { method: "POST", body: cloudForm }
        );

        const cloudJson = (await cloudRes.json().catch(() => ({}))) as {
          secure_url?: string;
          public_id?: string;
          width?: number;
          height?: number;
          bytes?: number;
          error?: { message?: string };
        };

        if (!cloudRes.ok || !cloudJson.secure_url || !cloudJson.public_id) {
          setUploadError(
            cloudJson.error?.message || `Cloudinary upload failed (${cloudRes.status})`
          );
          return;
        }

        setUploadStage("Saving to catalog...");
        const regRes = await fetch("/api/admin/wallpapers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-admin-passcode": unlockedCode,
          },
          body: JSON.stringify({
            id: sig.wallpaperId,
            title: title.trim(),
            category,
            orientation,
            width: cloudJson.width ?? prepared.width,
            height: cloudJson.height ?? prepared.height,
            featured,
            secureUrl: cloudJson.secure_url,
            publicId: cloudJson.public_id,
            bytes: cloudJson.bytes ?? prepared.file.size,
          }),
        });

        if (!regRes.ok) {
          setUploadError(await readErrorMessage(regRes, "Failed to save wallpaper"));
          return;
        }
        const regData = (await regRes.json()) as { wallpaper?: Wallpaper };
        publishedWallpaper = regData.wallpaper ?? null;
      } else {
        setUploadStage("Uploading to local catalog...");
        const formData = new FormData();
        formData.append("file", file);
        formData.append("title", title.trim());
        formData.append("category", category);
        formData.append("orientation", orientation);
        formData.append("featured", String(featured));

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          headers: { "x-admin-passcode": unlockedCode },
          body: formData,
        });

        if (!res.ok) {
          setUploadError(await readErrorMessage(res, "Upload failed"));
          return;
        }
        const data = (await res.json()) as { wallpaper?: Wallpaper };
        publishedWallpaper = data.wallpaper ?? null;
      }

      if (!publishedWallpaper) {
        setUploadError("Upload failed");
        return;
      }

      setWallpapers((prev) => [publishedWallpaper!, ...prev]);
      if (!categories.includes(publishedWallpaper.category)) {
        setCategories((prev) => [...prev, publishedWallpaper!.category]);
      }
      setTitle("");
      setFile(null);
      setUploadNotice(
        `Uploaded "${publishedWallpaper.title}" (${formatResolution(
          publishedWallpaper.width,
          publishedWallpaper.height
        )}) in ${publishedWallpaper.category}${
          wasOptimized ? " — 4K auto-optimized for cloud CDN" : ""
        }`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
      setUploadStage(null);
    }
  };

  const handleToggleFeatured = async (item: Wallpaper) => {
    if (!unlockedCode) return;
    const res = await fetch(`/api/admin/wallpapers/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-passcode": unlockedCode,
      },
      body: JSON.stringify({ featured: !item.featured }),
    });
    if (res.ok) {
      const data = (await res.json()) as { wallpaper: Wallpaper };
      setWallpapers((prev) =>
        prev.map((w) => (w.id === item.id ? data.wallpaper : w))
      );
    }
  };

  const handleDelete = async (item: Wallpaper) => {
    if (!unlockedCode) return;
    const res = await fetch(`/api/admin/wallpapers/${encodeURIComponent(item.id)}`, {
      method: "DELETE",
      headers: { "x-admin-passcode": unlockedCode },
    });
    if (res.ok) {
      setWallpapers((prev) => prev.filter((w) => w.id !== item.id));
      setPendingWallpapers((prev) => prev.filter((w) => w.id !== item.id));
    }
  };

  const handleApprovePending = async (item: Wallpaper) => {
    if (!unlockedCode) return;
    const res = await fetch(`/api/admin/wallpapers/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-passcode": unlockedCode,
      },
      body: JSON.stringify({ status: "approved" }),
    });
    if (res.ok) {
      const data = (await res.json()) as { wallpaper: Wallpaper };
      setPendingWallpapers((prev) => prev.filter((w) => w.id !== item.id));
      setWallpapers((prev) => [data.wallpaper, ...prev]);
    }
  };

  const handleRejectPending = async (item: Wallpaper) => {
    await handleDelete(item);
  };

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <Navbar activeTab="admin" />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!unlockedCode ? (
          <div className="liquid-glass mx-auto mt-12 max-w-md rounded-[28px] p-8">
            <div className="liquid-btn-primary mb-4 flex h-12 w-12 items-center justify-center rounded-2xl">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold">Backdrop Admin Studio</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300/80">
              Enter your owner passcode to upload and manage wallpapers.
            </p>

            <form onSubmit={handleUnlock} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Admin Passcode
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode..."
                  className="liquid-glass-subtle w-full rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                />
              </div>

              {authError && (
                <p className="text-xs font-medium text-rose-500">{authError}</p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="liquid-btn-primary w-full rounded-2xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60"
              >
                {authLoading ? "Verifying..." : "Unlock Studio"}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  Backdrop Admin Studio
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300/80">
                  Upload wallpapers once — they appear instantly on both Web and Mobile.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLock}
                className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-700 transition hover:scale-[1.02] dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock Studio
              </button>
            </div>

            {/* Storage Mode Status Banner */}
            {storageStatus && (
              <div
                className={`liquid-glass flex flex-col gap-2 rounded-2xl p-4 text-xs sm:flex-row sm:items-center sm:justify-between ${
                  storageStatus.cloudEnabled
                    ? "border-emerald-400/40 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-400/40 text-amber-800 dark:text-amber-200"
                }`}
              >
                <div className="flex items-start gap-2.5 sm:items-center">
                  {storageStatus.cloudEnabled ? (
                    <Cloud className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
                  ) : (
                    <HardDrive className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
                  )}
                  <div>
                    <p className="font-semibold">
                      {storageStatus.cloudEnabled
                        ? "Cloud Storage Active (Cloudinary + Supabase)"
                        : "Local Storage Mode — Cloud keys not added yet"}
                    </p>
                    <p className="opacity-85">
                      {storageStatus.cloudEnabled
                        ? "All uploaded wallpapers are saved directly to Cloudinary CDN and Supabase Postgres (0 MB used on your PC)."
                        : "Add your free Cloudinary & Supabase keys to apps/web/.env.local and restart the server to save uploads in the cloud instead of your PC."}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 font-semibold">
                  <span className="liquid-pill rounded-full px-2.5 py-1">
                    Cloudinary: {storageStatus.cloudinaryConfigured ? "Ready" : "Pending"}
                  </span>
                  <span className="liquid-pill rounded-full px-2.5 py-1">
                    Supabase: {storageStatus.supabaseConfigured ? "Ready" : "Pending"}
                  </span>
                </div>
              </div>
            )}

            {/* Upload Form */}
            <form
              onSubmit={handleUpload}
              className="liquid-glass grid gap-6 rounded-[28px] p-6 md:grid-cols-2"
            >
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Upload className="h-5 w-5 text-slate-700 dark:text-white" />
                  Upload New Wallpaper
                </h2>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Wallpaper Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Midnight Ridge"
                    className="liquid-glass-subtle w-full rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Category
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="liquid-glass-subtle min-w-0 flex-1 rounded-2xl px-3 py-2.5 text-sm outline-none focus:border-slate-400 dark:bg-slate-950/60 dark:focus:border-white/40"
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewCategory((prev) => !prev);
                          setCategoryError(null);
                        }}
                        title="Create new category"
                        aria-label="Create new category"
                        className={`relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl transition ${
                          showNewCategory
                            ? "liquid-pill-active"
                            : "liquid-pill text-slate-700 hover:scale-105 dark:text-slate-200"
                        }`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Screen Orientation
                    </label>
                    <select
                      value={orientation}
                      onChange={(e) =>
                        setOrientation(e.target.value as "auto" | "portrait" | "landscape")
                      }
                      className="liquid-glass-subtle w-full rounded-2xl px-3 py-2.5 text-sm outline-none focus:border-slate-400 dark:bg-slate-950/60 dark:focus:border-white/40"
                    >
                      <option value="auto">Auto-detect from image</option>
                      <option value="portrait">Mobile (Portrait)</option>
                      <option value="landscape">Desktop (Landscape)</option>
                    </select>
                  </div>
                </div>

                {/* Inline New Category Creator */}
                <AnimatePresence>
                  {showNewCategory && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -6 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -6 }}
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="overflow-hidden"
                    >
                      <div className="liquid-glass-subtle space-y-2 rounded-2xl p-3">
                        <label className="block text-xs font-semibold text-slate-800 dark:text-white">
                          New Category Name
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleCreateCategory();
                              }
                            }}
                            placeholder="e.g. Cyberpunk, Cars, Anime..."
                            autoFocus
                            className="liquid-glass-subtle min-w-0 flex-1 rounded-xl px-3 py-2 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                          />
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => void handleCreateCategory()}
                            disabled={creatingCategory}
                            className="liquid-btn-primary inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {creatingCategory ? "Adding..." : "Add"}
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => {
                              setShowNewCategory(false);
                              setNewCategoryName("");
                              setCategoryError(null);
                            }}
                            aria-label="Cancel new category"
                            className="liquid-pill flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300"
                          >
                            <X className="h-4 w-4" />
                          </motion.button>
                        </div>
                        {categoryError && (
                          <p className="text-xs font-medium text-rose-500">
                            {categoryError}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <label className="liquid-glass-subtle flex cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="h-4 w-4 rounded accent-slate-900 dark:accent-white"
                  />
                  <span>Mark as Featured on Explore</span>
                </label>

                {uploadNotice && (
                  <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {uploadNotice}
                  </div>
                )}

                {uploadError && (
                  <div className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-500">
                    {uploadError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading || !file}
                  className="liquid-btn-primary w-full rounded-2xl px-4 py-3 text-sm font-semibold transition disabled:opacity-50"
                >
                  {uploading ? uploadStage || "Uploading..." : "Publish Wallpaper"}
                </button>
              </div>

              {/* Dropzone / Image Picker */}
              <label className="liquid-glass-subtle flex min-h-[260px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[22px] border-2 border-dashed border-slate-300/80 p-4 text-center transition hover:border-slate-500 dark:border-white/20 dark:hover:border-white/45">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif,image/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                {previewUrl ? (
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={previewUrl}
                      alt="Selected preview"
                      className="max-h-56 rounded-2xl object-contain shadow-lg"
                    />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {file?.name}
                      {previewDimensions
                        ? ` (${formatResolution(
                            previewDimensions.width,
                            previewDimensions.height
                          )})`
                        : ""}
                      {file ? ` • ${formatFileSize(file.size)}` : ""} — click to replace
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                    <ImagePlus className="h-10 w-10 text-slate-700 dark:text-white" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Choose 4K PNG, JPG, or WebP wallpaper
                    </span>
                    <span className="text-xs">
                      Direct cloud upload — files over 9.5 MB are auto-optimized at full 4K resolution
                    </span>
                  </div>
                )}
              </label>
            </form>

            {/* Pending Community Review Queue */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Clock className="h-5 w-5 text-amber-500" />
                  Pending Review ({pendingWallpapers.length})
                </h2>
              </div>

              {pendingWallpapers.length === 0 ? (
                <div className="liquid-glass-subtle rounded-2xl px-4 py-3 text-xs text-slate-600 dark:text-slate-300/80">
                  No pending community submissions right now. Users can submit wallpapers at{" "}
                  <span className="font-semibold">/submit</span>.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pendingWallpapers.map((item) => (
                    <div
                      key={item.id}
                      className="liquid-glass flex items-center gap-3.5 rounded-2xl border-amber-400/35 p-3"
                    >
                      <a
                        href={item.imageUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Open full image in new tab"
                        className="shrink-0"
                      >
                        <img
                          src={item.thumbnailUrl || item.imageUrl}
                          alt={item.title}
                          className="h-24 w-16 rounded-xl object-cover shadow transition hover:scale-105"
                        />
                      </a>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300/80">
                          {item.category} • {formatResolution(item.width, item.height)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          by {item.submittedBy || "Community"}
                        </p>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleApprovePending(item)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-500/30 dark:text-emerald-300"
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRejectPending(item)}
                            className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-300"
                          >
                            <X className="h-3 w-3" />
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Catalog List */}
            <section className="space-y-4">
              <h2 className="text-lg font-semibold">
                Published Catalog ({wallpapers.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {wallpapers.map((item) => (
                  <div
                    key={item.id}
                    className="liquid-glass flex items-center gap-3.5 rounded-2xl p-3"
                  >
                    <img
                      src={item.thumbnailUrl || item.imageUrl}
                      alt={item.title}
                      className="h-20 w-16 shrink-0 rounded-xl object-cover shadow"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300/80">
                        {item.category} • {formatResolution(item.width, item.height)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {item.downloads} downloads
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(item)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            item.featured
                              ? "border border-amber-400/40 bg-amber-500/20 text-amber-600 dark:text-amber-300"
                              : "liquid-pill text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <Sparkles className="h-3 w-3" />
                          {item.featured ? "Featured" : "Feature"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          aria-label={`Delete ${item.title}`}
                          className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
