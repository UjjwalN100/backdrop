"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Crown,
  ImagePlus,
  Loader2,
  LogIn,
  Sparkles,
  Upload,
} from "lucide-react";
import type {
  UserProfile,
  Wallpaper,
  WallpaperCategory,
} from "@backdrop/shared";
import {
  WALLPAPER_CATEGORIES,
  WPOINT_FEATURE_REWARD,
  WPOINT_PREMIUM_COST,
  formatResolution,
} from "@backdrop/shared";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { WpointBadge } from "@/components/WpointBadge";
import {
  formatFileSize,
  prepareImageForCloudUpload,
} from "@/lib/image-optimize";

export default function SubmitWallpaperPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  const [categories, setCategories] = useState<string[]>([...WALLPAPER_CATEGORIES]);
  const [submissions, setSubmissions] = useState<Wallpaper[]>([]);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<WallpaperCategory>("Abstract");
  const [orientation, setOrientation] = useState<"auto" | "portrait" | "landscape">("auto");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAccountAndSubmissions = useCallback(async () => {
    setAuthLoading(true);
    try {
      const [sessionRes, catRes, subRes] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/submissions", { cache: "no-store" }),
      ]);

      if (sessionRes.ok) {
        const data = (await sessionRes.json()) as { user?: UserProfile | null };
        setUser(data.user ?? null);
      }
      if (catRes.ok) {
        const data = (await catRes.json()) as { categories?: string[] };
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
          setCategory((prev) =>
            data.categories!.some((c) => c.toLowerCase() === prev.toLowerCase())
              ? prev
              : data.categories![0]
          );
        }
      }
      if (subRes.ok) {
        const data = (await subRes.json()) as { submissions?: Wallpaper[] };
        setSubmissions(data.submissions ?? []);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccountAndSubmissions();
  }, [loadAccountAndSubmissions]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setDimensions(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const img = new window.Image();
    img.onload = () => {
      setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = url;

    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    setSubmissions([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!file) return;

    setError(null);
    setNotice(null);
    setSubmitting(true);
    setStage("Preparing upload...");

    try {
      const sigRes = await fetch("/api/submissions/signature", {
        method: "POST",
      });
      if (!sigRes.ok) {
        const data = (await sigRes.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Unable to start upload.");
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

      let submitted: Wallpaper | null = null;

      if (sig.mode === "cloud") {
        setStage("Preparing 4K image...");
        const prepared = await prepareImageForCloudUpload(file);

        setStage("Uploading to Cloudinary...");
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
          setError(
            cloudJson.error?.message || `Upload failed (${cloudRes.status})`
          );
          return;
        }

        setStage("Submitting for Admin review...");
        const regRes = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: sig.wallpaperId,
            title: title.trim(),
            category,
            orientation,
            width: cloudJson.width ?? prepared.width,
            height: cloudJson.height ?? prepared.height,
            secureUrl: cloudJson.secure_url,
            publicId: cloudJson.public_id,
            bytes: cloudJson.bytes ?? prepared.file.size,
          }),
        });

        const regData = (await regRes.json().catch(() => ({}))) as {
          wallpaper?: Wallpaper;
          error?: string;
        };
        if (!regRes.ok || !regData.wallpaper) {
          setError(regData.error || "Failed to save submission.");
          return;
        }
        submitted = regData.wallpaper;
      } else {
        setStage("Submitting wallpaper...");
        const formData = new FormData();
        formData.append("file", file);
        formData.append("title", title.trim());
        formData.append("category", category);
        formData.append("orientation", orientation);

        const res = await fetch("/api/submissions", {
          method: "POST",
          body: formData,
        });
        const data = (await res.json().catch(() => ({}))) as {
          wallpaper?: Wallpaper;
          error?: string;
        };
        if (!res.ok || !data.wallpaper) {
          setError(data.error || "Submission failed.");
          return;
        }
        submitted = data.wallpaper;
      }

      setSubmissions((prev) => [submitted!, ...prev]);
      setTitle("");
      setFile(null);
      setNotice(
        `Submitted "${submitted.title}"! If Admin selects & features it in Featured Wallpapers, your account earns +${WPOINT_FEATURE_REWARD} Wpoints.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed. Please try again."
      );
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  };

  const progressToNextUnlock = user
    ? Math.min(100, Math.round((user.wpoints / WPOINT_PREMIUM_COST) * 100))
    : 0;

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <Navbar
        activeTab="submit"
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6">
        {/* Hero / Wpoints Overview */}
        <section className="liquid-glass rounded-[28px] p-6 sm:p-7">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <WpointBadge size="xs" />
                <span>Creator Rewards Program</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Share Your Wallpapers, Earn Wpoints
              </h1>
              <p className="max-w-2xl text-xs text-slate-600 dark:text-slate-300/85 sm:text-sm">
                Upload high-resolution wallpapers for review. Whenever Admin selects and features your upload for the week, you automatically receive{" "}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  +{WPOINT_FEATURE_REWARD} Wpoints
                </strong>
                . Reach{" "}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {WPOINT_PREMIUM_COST} Wpoints
                </strong>{" "}
                to unlock any Premium wallpaper!
              </p>
            </div>

            {user && (
              <div className="liquid-glass-subtle min-w-[210px] rounded-2xl p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Your Balance
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
                    <WpointBadge size="sm" />
                    {user.wpoints} W
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                    style={{ width: `${progressToNextUnlock}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {user.wpoints >= WPOINT_PREMIUM_COST
                    ? "Ready to unlock a Premium wallpaper!"
                    : `${WPOINT_PREMIUM_COST - user.wpoints} W more for your next Premium unlock`}
                </p>
              </div>
            )}
          </div>
        </section>

        {authLoading ? (
          <div className="liquid-glass flex items-center justify-center gap-2 rounded-[28px] py-16 text-sm font-medium text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            Checking your creator session...
          </div>
        ) : !user ? (
          <section className="liquid-glass flex flex-col items-center justify-center rounded-[28px] px-6 py-14 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15">
              <WpointBadge size="md" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Sign in to upload &amp; collect Wpoints
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-300/80">
              Sign in with Google or Email so any +{WPOINT_FEATURE_REWARD} Wpoints you earn from featured wallpapers are safely credited to your account.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="liquid-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                <LogIn className="h-4 w-4" />
                Sign In / Create Account
              </button>
              <Link
                href="/"
                className="liquid-pill rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Back to Gallery
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Submission Form */}
            <form
              onSubmit={handleSubmit}
              className="liquid-glass grid gap-6 rounded-[28px] p-6 md:grid-cols-2"
            >
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Upload className="h-5 w-5" />
                  Submit Wallpaper ({user.displayName})
                </h2>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Wallpaper Title
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Emerald Mist"
                    className="liquid-glass-subtle w-full rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="liquid-glass-subtle w-full rounded-2xl px-3 py-2.5 text-sm outline-none focus:border-slate-400 dark:bg-slate-950/60 dark:focus:border-white/40"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Orientation
                    </label>
                    <select
                      value={orientation}
                      onChange={(e) =>
                        setOrientation(
                          e.target.value as "auto" | "portrait" | "landscape"
                        )
                      }
                      className="liquid-glass-subtle w-full rounded-2xl px-3 py-2.5 text-sm outline-none focus:border-slate-400 dark:bg-slate-950/60 dark:focus:border-white/40"
                    >
                      <option value="auto">Auto-detect</option>
                      <option value="portrait">Mobile (Portrait)</option>
                      <option value="landscape">Desktop (Landscape)</option>
                    </select>
                  </div>
                </div>

                {notice && (
                  <div className="flex items-start gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{notice}</span>
                  </div>
                )}

                {error && (
                  <div className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-500">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !file}
                  className="liquid-btn-primary w-full rounded-2xl px-4 py-3 text-sm font-semibold transition disabled:opacity-50"
                >
                  {submitting ? stage || "Uploading..." : "Submit for Review"}
                </button>
              </div>

              <label className="liquid-glass-subtle flex min-h-[250px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[22px] border-2 border-dashed border-slate-300/80 p-4 text-center transition hover:border-slate-500 dark:border-white/20 dark:hover:border-white/45">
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
                      className="max-h-52 rounded-2xl object-contain shadow-lg"
                    />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {file?.name}
                      {dimensions
                        ? ` (${formatResolution(dimensions.width, dimensions.height)})`
                        : ""}
                      {file ? ` • ${formatFileSize(file.size)}` : ""} — click to change
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                    <ImagePlus className="h-10 w-10 text-slate-700 dark:text-white" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Choose 4K PNG, JPG, or WebP wallpaper
                    </span>
                    <span className="text-xs">
                      Submitted wallpapers wait for Admin review; featured picks earn +{WPOINT_FEATURE_REWARD} Wpoints
                    </span>
                  </div>
                )}
              </label>
            </form>

            {/* User's Submission History */}
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">
                Your Submissions ({submissions.length})
              </h2>
              {submissions.length === 0 ? (
                <div className="liquid-glass rounded-2xl p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  You haven&apos;t uploaded any wallpapers yet. Submit one above to get started!
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {submissions.map((item) => (
                    <div
                      key={item.id}
                      className="liquid-glass flex items-center gap-3 rounded-2xl p-3"
                    >
                      <img
                        src={item.thumbnailUrl || item.imageUrl}
                        alt={item.title}
                        className="h-16 w-14 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.category} • {formatResolution(item.width, item.height)}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {item.status === "pending" ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-400/30 bg-slate-500/15 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                              <Clock className="h-3 w-3" />
                              Pending Review
                            </span>
                          ) : item.featured ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                              <Sparkles className="h-3 w-3" />
                              Featured (+{WPOINT_FEATURE_REWARD} W)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" />
                              Published
                            </span>
                          )}
                          {item.premium && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                              <Crown className="h-3 w-3" />
                              Premium
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        nextPath="/submit"
        onAuthenticated={(u) => {
          setUser(u);
          void loadAccountAndSubmissions();
        }}
      />
    </div>
  );
}
