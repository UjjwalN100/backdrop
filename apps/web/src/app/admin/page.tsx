"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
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

interface StorageStatusInfo {
  mode: "cloud" | "local";
  cloudEnabled: boolean;
  cloudinaryConfigured: boolean;
  supabaseConfigured: boolean;
}

const SESSION_KEY = "backdrop_admin_passcode";

export default function AdminPage() {
  const [passcode, setPasscode] = useState("");
  const [unlockedCode, setUnlockedCode] = useState<string | null>(null);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [wallpapers, setWallpapers] = useState<Wallpaper[]>([]);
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
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const loadCatalog = async () => {
    const [wpRes, catRes, healthRes] = await Promise.all([
      fetch("/api/wallpapers?sort=latest", { cache: "no-store" }),
      fetch("/api/categories", { cache: "no-store" }),
      fetch("/api/health", { cache: "no-store" }),
    ]);

    if (wpRes.ok) {
      const data = (await wpRes.json()) as { wallpapers: Wallpaper[] };
      setWallpapers(data.wallpapers);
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
      void loadCatalog();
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
      await loadCatalog();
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

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedCode || !file) return;
    setUploadError(null);
    setUploadNotice(null);
    setUploading(true);

    try {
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

      const data = (await res.json()) as {
        wallpaper?: Wallpaper;
        error?: string;
      };

      if (!res.ok || !data.wallpaper) {
        setUploadError(data.error ?? "Upload failed");
        return;
      }

      setWallpapers((prev) => [data.wallpaper!, ...prev]);
      if (!categories.includes(data.wallpaper.category)) {
        setCategories((prev) => [...prev, data.wallpaper!.category]);
      }
      setTitle("");
      setFile(null);
      setUploadNotice(
        `Uploaded "${data.wallpaper.title}" (${formatResolution(
          data.wallpaper.width,
          data.wallpaper.height
        )}) in ${data.wallpaper.category}`
      );
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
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
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar activeTab="admin" />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!unlockedCode ? (
          <div className="mx-auto mt-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-zinc-900">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold">Backdrop Admin Studio</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Enter your owner passcode to upload and manage wallpapers.
            </p>

            <form onSubmit={handleUnlock} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                  Admin Passcode
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-zinc-950"
                />
              </div>

              {authError && (
                <p className="text-xs font-medium text-rose-500">{authError}</p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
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
                <p className="text-sm text-slate-500 dark:text-zinc-400">
                  Upload wallpapers once — they appear instantly on both Web and Mobile.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLock}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock Studio
              </button>
            </div>

            {/* Storage Mode Status Banner */}
            {storageStatus && (
              <div
                className={`flex flex-col gap-2 rounded-2xl border p-4 text-xs sm:flex-row sm:items-center sm:justify-between ${
                  storageStatus.cloudEnabled
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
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
                  <span className="rounded-full bg-black/10 px-2.5 py-1 dark:bg-white/10">
                    Cloudinary: {storageStatus.cloudinaryConfigured ? "Ready" : "Pending"}
                  </span>
                  <span className="rounded-full bg-black/10 px-2.5 py-1 dark:bg-white/10">
                    Supabase: {storageStatus.supabaseConfigured ? "Ready" : "Pending"}
                  </span>
                </div>
              </div>
            )}

            {/* Upload Form */}
            <form
              onSubmit={handleUpload}
              className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-zinc-900 md:grid-cols-2"
            >
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Upload className="h-5 w-5 text-indigo-500" />
                  Upload New Wallpaper
                </h2>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Wallpaper Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Midnight Ridge"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-zinc-950"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                      Category
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-zinc-950"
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
                        className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border transition ${
                          showNewCategory
                            ? "border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                      Screen Orientation
                    </label>
                    <select
                      value={orientation}
                      onChange={(e) =>
                        setOrientation(e.target.value as "auto" | "portrait" | "landscape")
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-zinc-950"
                    >
                      <option value="auto">Auto-detect from image</option>
                      <option value="portrait">Mobile (Portrait)</option>
                      <option value="landscape">Desktop (Landscape)</option>
                    </select>
                  </div>
                </div>

                {/* Inline New Category Creator */}
                {showNewCategory && (
                  <div className="space-y-2 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-3">
                    <label className="block text-xs font-semibold text-indigo-700 dark:text-indigo-300">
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
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCreateCategory()}
                        disabled={creatingCategory}
                        className="inline-flex h-9 items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {creatingCategory ? "Adding..." : "Add"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewCategory(false);
                          setNewCategoryName("");
                          setCategoryError(null);
                        }}
                        aria-label="Cancel new category"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-400"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {categoryError && (
                      <p className="text-xs font-medium text-rose-500">
                        {categoryError}
                      </p>
                    )}
                  </div>
                )}

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-white/10 dark:bg-zinc-950">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="h-4 w-4 rounded accent-indigo-600"
                  />
                  <span>Mark as Featured on Explore</span>
                </label>

                {uploadNotice && (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {uploadNotice}
                  </div>
                )}

                {uploadError && (
                  <div className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-500">
                    {uploadError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading || !file}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  {uploading ? "Uploading..." : "Publish Wallpaper"}
                </button>
              </div>

              {/* Dropzone / Image Picker */}
              <label className="flex min-h-[260px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-indigo-500 dark:border-white/15 dark:bg-zinc-950/60">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                {previewUrl ? (
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={previewUrl}
                      alt="Selected preview"
                      className="max-h-56 rounded-xl object-contain shadow-md"
                    />
                    <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                      {file?.name}
                      {previewDimensions
                        ? ` (${formatResolution(
                            previewDimensions.width,
                            previewDimensions.height
                          )})`
                        : ""}{" "}
                      — click to replace
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-zinc-400">
                    <ImagePlus className="h-10 w-10 text-indigo-500" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                      Choose PNG, JPG, or WebP wallpaper
                    </span>
                    <span className="text-xs">
                      Dimensions & orientation are detected automatically (max 20 MB)
                    </span>
                  </div>
                )}
              </label>
            </form>

            {/* Catalog List */}
            <section className="space-y-4">
              <h2 className="text-lg font-semibold">
                Published Catalog ({wallpapers.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {wallpapers.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-zinc-900"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-20 w-16 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        {item.category} • {formatResolution(item.width, item.height)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500">
                        {item.downloads} downloads
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(item)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            item.featured
                              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                              : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400"
                          }`}
                        >
                          <Sparkles className="h-3 w-3" />
                          {item.featured ? "Featured" : "Feature"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          aria-label={`Delete ${item.title}`}
                          className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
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
