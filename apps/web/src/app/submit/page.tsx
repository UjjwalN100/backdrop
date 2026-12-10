"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ImagePlus,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import type { Wallpaper } from "@backdrop/shared";
import { WALLPAPER_CATEGORIES, formatResolution } from "@backdrop/shared";
import { Navbar } from "@/components/Navbar";
import {
  formatFileSize,
  prepareImageForCloudUpload,
} from "@/lib/image-optimize";

export default function SubmitWallpaperPage() {
  const [categories, setCategories] = useState<string[]>([...WALLPAPER_CATEGORIES]);
  const [title, setTitle] = useState("");
  const [submittedBy, setSubmittedBy] = useState("");
  const [category, setCategory] = useState<string>(WALLPAPER_CATEGORIES[0]);
  const [orientation, setOrientation] = useState<"auto" | "portrait" | "landscape">("auto");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDimensions, setPreviewDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittedItem, setSubmittedItem] = useState<Wallpaper | null>(null);

  useEffect(() => {
    fetch("/api/categories", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { categories?: string[] } | null) => {
        if (data?.categories && data.categories.length > 0) {
          setCategories(data.categories);
          setCategory(data.categories[0]);
        }
      })
      .catch(() => undefined);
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

  const readErrorMessage = async (res: Response, fallback: string) => {
    const text = await res.text().catch(() => "");
    try {
      const parsed = JSON.parse(text) as { error?: string };
      return parsed.error || fallback;
    } catch {
      return text.trim().slice(0, 140) || `${fallback} (HTTP ${res.status})`;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setSubmitting(true);
    setStage("Checking upload slot...");

    try {
      const sigRes = await fetch("/api/submissions/signature", {
        method: "POST",
      });
      if (!sigRes.ok) {
        setError(await readErrorMessage(sigRes, "Unable to start submission"));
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

      let created: Wallpaper | null = null;

      if (sig.mode === "cloud") {
        setStage("Preparing 4K image...");
        const prepared = await prepareImageForCloudUpload(file);

        setStage("Uploading image...");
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

        setStage("Sending for review...");
        const saveRes = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: sig.wallpaperId,
            title: title.trim(),
            submittedBy: submittedBy.trim(),
            category,
            orientation,
            width: cloudJson.width ?? prepared.width,
            height: cloudJson.height ?? prepared.height,
            secureUrl: cloudJson.secure_url,
            publicId: cloudJson.public_id,
            bytes: cloudJson.bytes ?? prepared.file.size,
          }),
        });

        if (!saveRes.ok) {
          setError(await readErrorMessage(saveRes, "Could not save submission"));
          return;
        }
        const saved = (await saveRes.json()) as { wallpaper?: Wallpaper };
        created = saved.wallpaper ?? null;
      } else {
        setStage("Submitting wallpaper...");
        const formData = new FormData();
        formData.append("file", file);
        formData.append("title", title.trim());
        formData.append("submittedBy", submittedBy.trim());
        formData.append("category", category);
        formData.append("orientation", orientation);

        const res = await fetch("/api/submissions", {
          method: "POST",
          body: formData,
        });
        if (!res.ok) {
          setError(await readErrorMessage(res, "Submission failed"));
          return;
        }
        const data = (await res.json()) as { wallpaper?: Wallpaper };
        created = data.wallpaper ?? null;
      }

      if (!created) {
        setError("Submission failed. Please try again.");
        return;
      }

      setSubmittedItem(created);
      setTitle("");
      setFile(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Submission failed. Please try again."
      );
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  };

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <Navbar activeTab="submit" />

      <main className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6">
        <div className="liquid-glass mb-6 rounded-[28px] p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Sparkles className="h-3.5 w-3.5" />
                Community Submissions
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Share a Wallpaper with Backdrop
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300/80">
                Upload crisp mobile or desktop wallpapers (4K supported). Submissions appear in the gallery once approved by an admin.
              </p>
            </div>
          </div>
        </div>

        {submittedItem ? (
          <div className="liquid-glass flex flex-col items-center rounded-[28px] p-8 text-center">
            <div className="liquid-btn-primary mb-4 flex h-12 w-12 items-center justify-center rounded-full">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-300" />
            </div>
            <h2 className="text-xl font-bold">Submitted for Review!</h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-300/80">
              &ldquo;{submittedItem.title}&rdquo; ({formatResolution(submittedItem.width, submittedItem.height)}) is in the review queue. Once approved, everyone can view and download it.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setSubmittedItem(null)}
                className="liquid-btn-primary rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                Submit Another
              </button>
              <Link
                href="/"
                className="liquid-pill rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Back to Gallery
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="liquid-glass grid gap-6 rounded-[28px] p-5 sm:p-7 md:grid-cols-2"
          >
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Wallpaper Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Alpine Dusk"
                  className="liquid-glass-subtle w-full rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Your Name or Handle (optional)
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                  <input
                    type="text"
                    maxLength={32}
                    value={submittedBy}
                    onChange={(e) => setSubmittedBy(e.target.value)}
                    placeholder="e.g. @alex"
                    className="liquid-glass-subtle w-full rounded-2xl py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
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

              {error && (
                <div className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-500">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !file}
                className="liquid-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? stage || "Submitting..." : "Submit for Approval"}
              </button>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Please only upload high-quality wallpapers you created or have permission to share (limit: 6 submissions/hour).
              </p>
            </div>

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
                    alt="Submission preview"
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
                    Choose 4K PNG, JPG, or WebP
                  </span>
                  <span className="text-xs">
                    Dimensions & orientation are detected automatically
                  </span>
                </div>
              )}
            </label>
          </form>
        )}
      </main>
    </div>
  );
}
