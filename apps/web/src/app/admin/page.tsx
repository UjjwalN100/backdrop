"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Crown,
  HardDrive,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { DropItem, Wallpaper, WallpaperCategory } from "@backdrop/shared";
import {
  WALLPAPER_CATEGORIES,
  WPOINT_FEATURE_REWARD,
  WPOINT_PREMIUM_COST,
  formatResolution,
  getEffectiveWeeklyLikes,
} from "@backdrop/shared";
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

interface UploadQueueItem {
  id: string;
  file: File;
  previewUrl: string;
  title: string;
  width: number | null;
  height: number | null;
  status: "ready" | "uploading" | "done" | "error";
  stage?: string;
  error?: string;
}

function formatTitleFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, "");
  const cleaned = withoutExt
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Untitled Wallpaper";
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase()).slice(0, 80);
}

export default function AdminPage() {
  const [passcode, setPasscode] = useState("");
  const [unlockedCode, setUnlockedCode] = useState<string | null>(null);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [wallpapers, setWallpapers] = useState<Wallpaper[]>([]);
  const [pendingWallpapers, setPendingWallpapers] = useState<Wallpaper[]>([]);
  const [categories, setCategories] = useState<string[]>([...WALLPAPER_CATEGORIES]);
  const [drops, setDrops] = useState<string[]>([]);
  const [dropDetails, setDropDetails] = useState<DropItem[]>([]);
  const [storageStatus, setStorageStatus] = useState<StorageStatusInfo | null>(null);

  const [category, setCategory] = useState<WallpaperCategory>("Abstract");
  const [selectedDrop, setSelectedDrop] = useState<string>("");
  const [orientation, setOrientation] = useState<"auto" | "portrait" | "landscape">("auto");
  const [featured, setFeatured] = useState(true);
  const [premium, setPremium] = useState(false);
  const uploadFormRef = useRef<HTMLFormElement | null>(null);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const queueRef = useRef<UploadQueueItem[]>([]);
  queueRef.current = queue;

  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const [showDeleteCategory, setShowDeleteCategory] = useState(false);
  const [moveTargetCategory, setMoveTargetCategory] = useState("");
  const [deletingCategory, setDeletingCategory] = useState(false);
  const [deleteCategoryError, setDeleteCategoryError] = useState<string | null>(null);

  const [showNewDrop, setShowNewDrop] = useState(false);
  const [newDropName, setNewDropName] = useState("");
  const [creatingDrop, setCreatingDrop] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);

  const loadCatalog = async (code: string) => {
    const [wpRes, catRes, dropRes, healthRes] = await Promise.all([
      fetch("/api/admin/wallpapers", {
        headers: { "x-admin-passcode": code },
        cache: "no-store",
      }),
      fetch("/api/categories", { cache: "no-store" }),
      fetch("/api/drops", { cache: "no-store" }),
      fetch("/api/health", { cache: "no-store" }),
    ]);

    if (wpRes.ok) {
      const data = (await wpRes.json()) as {
        approved: Wallpaper[];
        pending?: Wallpaper[];
      };
      setWallpapers(data.approved ?? []);
      setPendingWallpapers(data.pending ?? []);
    }
    if (catRes.ok) {
      const data = (await catRes.json()) as { categories: string[] };
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
        setCategory((prev) =>
          data.categories.some((c) => c.toLowerCase() === prev.toLowerCase())
            ? prev
            : data.categories[0]
        );
      }
    }
    if (dropRes.ok) {
      const data = (await dropRes.json()) as {
        drops?: string[];
        dropDetails?: DropItem[];
      };
      if (Array.isArray(data.drops)) {
        setDrops(data.drops);
      }
      if (Array.isArray(data.dropDetails)) {
        setDropDetails(data.dropDetails);
      } else if (Array.isArray(data.drops)) {
        setDropDetails(
          data.drops.map((name) => ({ name, premium: false }))
        );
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
    return () => {
      for (const item of queueRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const addFilesToQueue = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadNotice(null);
    setUploadError(null);

    const added: UploadQueueItem[] = [];
    for (const selectedFile of Array.from(files)) {
      if (!selectedFile.type.startsWith("image/")) continue;
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const previewUrl = URL.createObjectURL(selectedFile);
      added.push({
        id,
        file: selectedFile,
        previewUrl,
        title: formatTitleFromFilename(selectedFile.name),
        width: null,
        height: null,
        status: "ready",
      });

      const img = new window.Image();
      img.onload = () => {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === id
              ? { ...q, width: img.naturalWidth, height: img.naturalHeight }
              : q
          )
        );
      };
      img.src = previewUrl;
    }

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
    }
  };

  const updateQueueItem = (
    id: string,
    patch: Partial<UploadQueueItem>
  ) => {
    setQueue((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...patch } : q))
    );
  };

  const removeQueueItem = (id: string) => {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  };

  const clearQueue = (onlyDone: boolean) => {
    setQueue((prev) => {
      const kept: UploadQueueItem[] = [];
      for (const item of prev) {
        if (onlyDone && item.status !== "done") {
          kept.push(item);
        } else {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
      return kept;
    });
  };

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

  const handleDeleteCategory = async () => {
    if (!unlockedCode) return;
    const otherCategories = categories.filter(
      (c) => c.toLowerCase() !== category.toLowerCase()
    );
    if (otherCategories.length === 0) {
      setDeleteCategoryError("Cannot delete the last remaining category.");
      return;
    }

    const targetMove =
      otherCategories.find(
        (c) => c.toLowerCase() === moveTargetCategory.toLowerCase()
      ) ?? otherCategories[0];

    setDeleteCategoryError(null);
    setDeletingCategory(true);

    try {
      const res = await fetch("/api/admin/categories", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": unlockedCode,
        },
        body: JSON.stringify({ name: category, moveTo: targetMove }),
      });
      const data = (await res.json()) as {
        deleted?: string;
        movedTo?: string;
        movedCount?: number;
        categories?: string[];
        error?: string;
      };
      if (!res.ok || !data.categories || !data.movedTo || !data.deleted) {
        setDeleteCategoryError(data.error ?? "Could not delete category.");
        return;
      }

      const deletedLower = data.deleted.toLowerCase();
      setCategories(data.categories);
      setCategory(data.movedTo);
      setWallpapers((prev) =>
        prev.map((w) =>
          w.category.toLowerCase() === deletedLower
            ? { ...w, category: data.movedTo! }
            : w
        )
      );
      setShowDeleteCategory(false);
      setUploadNotice(
        `Deleted category "${data.deleted}"${
          data.movedCount && data.movedCount > 0
            ? ` and moved ${data.movedCount} wallpaper${
                data.movedCount === 1 ? "" : "s"
              } to "${data.movedTo}"`
            : ""
        }.`
      );
    } catch {
      setDeleteCategoryError("Network error while deleting category.");
    } finally {
      setDeletingCategory(false);
    }
  };

  const handleCreateDrop = async () => {
    if (!unlockedCode) return;
    const clean = newDropName.trim();
    if (clean.length < 2) {
      setDropError("Enter at least 2 characters.");
      return;
    }
    setDropError(null);
    setCreatingDrop(true);

    try {
      const res = await fetch("/api/admin/drops", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": unlockedCode,
        },
        body: JSON.stringify({ name: clean }),
      });
      const data = (await res.json()) as {
        drop?: string;
        drops?: string[];
        dropDetails?: DropItem[];
        error?: string;
      };
      if (!res.ok || !data.drop || !data.drops) {
        setDropError(data.error ?? "Could not create drop.");
        return;
      }

      setDrops(data.drops);
      if (Array.isArray(data.dropDetails)) {
        setDropDetails(data.dropDetails);
      } else {
        setDropDetails((prev) =>
          prev.some((d) => d.name.toLowerCase() === data.drop!.toLowerCase())
            ? prev
            : [{ name: data.drop!, premium: false }, ...prev]
        );
      }
      setSelectedDrop(data.drop);
      setNewDropName("");
      setShowNewDrop(false);
    } catch {
      setDropError("Network error while creating drop.");
    } finally {
      setCreatingDrop(false);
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

  const uploadSingleItem = async (
    item: UploadQueueItem,
    code: string
  ): Promise<{ ok: boolean; optimized: boolean }> => {
    const itemTitle = item.title.trim() || formatTitleFromFilename(item.file.name);
    const dropValue = selectedDrop.trim() || undefined;
    updateQueueItem(item.id, {
      status: "uploading",
      stage: "Preparing...",
      error: undefined,
    });

    try {
      const sigRes = await fetch("/api/admin/upload-signature", {
        method: "POST",
        headers: { "x-admin-passcode": code },
      });
      if (!sigRes.ok) {
        updateQueueItem(item.id, {
          status: "error",
          stage: undefined,
          error: await readErrorMessage(sigRes, "Unable to start upload"),
        });
        return { ok: false, optimized: false };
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
        updateQueueItem(item.id, { stage: "Optimizing 4K..." });
        const prepared = await prepareImageForCloudUpload(item.file);
        wasOptimized = prepared.optimized;

        updateQueueItem(item.id, { stage: "Uploading..." });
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
          updateQueueItem(item.id, {
            status: "error",
            stage: undefined,
            error:
              cloudJson.error?.message ||
              `Cloudinary upload failed (${cloudRes.status})`,
          });
          return { ok: false, optimized: false };
        }

        updateQueueItem(item.id, { stage: "Saving..." });
        const regRes = await fetch("/api/admin/wallpapers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-admin-passcode": code,
          },
          body: JSON.stringify({
            id: sig.wallpaperId,
            title: itemTitle,
            category,
            drop: dropValue,
            orientation,
            width: cloudJson.width ?? prepared.width,
            height: cloudJson.height ?? prepared.height,
            featured,
            premium,
            secureUrl: cloudJson.secure_url,
            publicId: cloudJson.public_id,
            bytes: cloudJson.bytes ?? prepared.file.size,
          }),
        });

        if (!regRes.ok) {
          updateQueueItem(item.id, {
            status: "error",
            stage: undefined,
            error: await readErrorMessage(regRes, "Failed to save wallpaper"),
          });
          return { ok: false, optimized: false };
        }
        const regData = (await regRes.json()) as { wallpaper?: Wallpaper };
        publishedWallpaper = regData.wallpaper ?? null;
      } else {
        updateQueueItem(item.id, { stage: "Saving locally..." });
        const formData = new FormData();
        formData.append("file", item.file);
        formData.append("title", itemTitle);
        formData.append("category", category);
        if (dropValue) formData.append("drop", dropValue);
        formData.append("orientation", orientation);
        formData.append("featured", String(featured));
        formData.append("premium", String(premium));

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          headers: { "x-admin-passcode": code },
          body: formData,
        });

        if (!res.ok) {
          updateQueueItem(item.id, {
            status: "error",
            stage: undefined,
            error: await readErrorMessage(res, "Upload failed"),
          });
          return { ok: false, optimized: false };
        }
        const data = (await res.json()) as { wallpaper?: Wallpaper };
        publishedWallpaper = data.wallpaper ?? null;
      }

      if (!publishedWallpaper) {
        updateQueueItem(item.id, {
          status: "error",
          stage: undefined,
          error: "Upload succeeded without catalog response.",
        });
        return { ok: false, optimized: false };
      }

      setWallpapers((prev) => [publishedWallpaper!, ...prev]);
      if (!categories.includes(publishedWallpaper.category)) {
        setCategories((prev) => [...prev, publishedWallpaper!.category]);
      }
      if (publishedWallpaper.drop && !drops.includes(publishedWallpaper.drop)) {
        setDrops((prev) => [...prev, publishedWallpaper!.drop!]);
        setDropDetails((prev) => [
          {
            name: publishedWallpaper!.drop!,
            premium: Boolean(publishedWallpaper!.premium),
          },
          ...prev,
        ]);
      }
      updateQueueItem(item.id, {
        status: "done",
        stage: "Published",
        error: undefined,
      });
      return { ok: true, optimized: wasOptimized };
    } catch (err) {
      updateQueueItem(item.id, {
        status: "error",
        stage: undefined,
        error: err instanceof Error ? err.message : "Upload failed.",
      });
      return { ok: false, optimized: false };
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedCode) return;

    const pendingItems = queue.filter(
      (item) => item.status === "ready" || item.status === "error"
    );
    if (pendingItems.length === 0) return;

    setUploadError(null);
    setUploadNotice(null);
    setUploading(true);

    let successCount = 0;
    let optimizedCount = 0;
    let failureCount = 0;
    let cursor = 0;
    const workerCount = Math.min(3, pendingItems.length);

    const runWorker = async () => {
      while (cursor < pendingItems.length) {
        const current = pendingItems[cursor];
        cursor += 1;
        if (!current) break;
        const result = await uploadSingleItem(current, unlockedCode);
        if (result.ok) {
          successCount += 1;
          if (result.optimized) optimizedCount += 1;
        } else {
          failureCount += 1;
        }
      }
    };

    try {
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

      const dropSuffix = selectedDrop ? ` in "${selectedDrop}"` : "";
      const optSuffix =
        optimizedCount > 0 ? ` (${optimizedCount} auto-optimized at 4K)` : "";

      if (successCount > 0 && failureCount === 0) {
        setUploadNotice(
          `Published ${successCount} wallpaper${successCount === 1 ? "" : "s"}${dropSuffix}${optSuffix}.`
        );
      } else if (successCount > 0 && failureCount > 0) {
        setUploadNotice(
          `Published ${successCount} of ${pendingItems.length} wallpapers${dropSuffix}${optSuffix}.`
        );
        setUploadError(
          `${failureCount} upload${failureCount === 1 ? "" : "s"} failed — review the error in the queue and retry.`
        );
      } else {
        setUploadError(
          `Could not publish ${failureCount} item${failureCount === 1 ? "" : "s"} — check queue errors.`
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAssignDrop = async (item: Wallpaper, nextDrop: string) => {
    if (!unlockedCode) return;
    const res = await fetch(`/api/admin/wallpapers/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-passcode": unlockedCode,
      },
      body: JSON.stringify({ drop: nextDrop }),
    });
    if (res.ok) {
      const data = (await res.json()) as { wallpaper: Wallpaper };
      setWallpapers((prev) =>
        prev.map((w) => (w.id === item.id ? data.wallpaper : w))
      );
    }
  };

  const handleToggleFeatured = async (item: Wallpaper) => {
    if (!unlockedCode) return;
    const wasAwarded = Boolean(item.wpointAwarded);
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
      if (!wasAwarded && data.wallpaper.wpointAwarded && item.submittedBy) {
        setUploadNotice(
          `Featured "${item.title}" — +${WPOINT_FEATURE_REWARD} Wpoints awarded to ${item.submittedBy}!`
        );
      }
    }
  };

  const handleTogglePremium = async (item: Wallpaper) => {
    if (!unlockedCode) return;
    const res = await fetch(`/api/admin/wallpapers/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-passcode": unlockedCode,
      },
      body: JSON.stringify({ premium: !item.premium }),
    });
    if (res.ok) {
      const data = (await res.json()) as { wallpaper: Wallpaper };
      setWallpapers((prev) =>
        prev.map((w) => (w.id === item.id ? data.wallpaper : w))
      );
    }
  };

  const handleToggleDropPremium = async (dropItem: DropItem) => {
    if (!unlockedCode) return;
    const nextPremium = !dropItem.premium;
    const res = await fetch("/api/admin/drops", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-passcode": unlockedCode,
      },
      body: JSON.stringify({ name: dropItem.name, premium: nextPremium }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        dropDetails?: DropItem[];
        updatedCount?: number;
      };
      if (Array.isArray(data.dropDetails)) {
        setDropDetails(data.dropDetails);
      }
      const targetLower = dropItem.name.toLowerCase();
      setWallpapers((prev) =>
        prev.map((w) =>
          (w.drop ?? "").trim().toLowerCase() === targetLower
            ? { ...w, premium: nextPremium }
            : w
        )
      );
      if (selectedDrop.trim().toLowerCase() === targetLower) {
        setPremium(nextPremium);
      }
      setUploadNotice(
        `Drop "${dropItem.name}" is now ${
          nextPremium ? `Premium (${WPOINT_PREMIUM_COST} W unlock)` : "Free"
        } (${data.updatedCount ?? 0} wallpapers updated).`
      );
    }
  };

  const handleQuickAddToDrop = (dropItem: DropItem) => {
    setSelectedDrop(dropItem.name);
    setPremium(dropItem.premium);
    uploadFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleApproveSubmission = async (
    item: Wallpaper,
    featureAndReward: boolean
  ) => {
    if (!unlockedCode) return;
    const res = await fetch(`/api/admin/wallpapers/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-passcode": unlockedCode,
      },
      body: JSON.stringify({
        status: "approved",
        featured: featureAndReward,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { wallpaper: Wallpaper };
      setPendingWallpapers((prev) => prev.filter((w) => w.id !== item.id));
      setWallpapers((prev) => [data.wallpaper, ...prev]);
      setUploadNotice(
        featureAndReward && item.submittedBy
          ? `Approved & featured "${item.title}"! +${WPOINT_FEATURE_REWARD} Wpoints awarded to ${item.submittedBy}.`
          : `Approved "${item.title}" into the public catalog.`
      );
    }
  };

  const handleRejectSubmission = async (item: Wallpaper) => {
    if (!unlockedCode) return;
    const res = await fetch(`/api/admin/wallpapers/${encodeURIComponent(item.id)}`, {
      method: "DELETE",
      headers: { "x-admin-passcode": unlockedCode },
    });
    if (res.ok) {
      setPendingWallpapers((prev) => prev.filter((w) => w.id !== item.id));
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
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <Navbar activeTab="admin" />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!unlockedCode ? (
          <div className="liquid-glass mx-auto mt-12 max-w-md rounded-[28px] p-8">
            <div className="liquid-btn-primary mb-4 flex h-12 w-12 items-center justify-center rounded-2xl">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold">Wallry Admin Studio</h1>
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
                  Wallry Admin Studio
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
              ref={uploadFormRef}
              onSubmit={handleUpload}
              className="liquid-glass grid gap-6 rounded-[28px] p-6 md:grid-cols-2"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <Upload className="h-5 w-5 text-slate-700 dark:text-white" />
                    Bulk Upload &amp; Curated Drops
                  </h2>
                  {queue.length > 0 && (
                    <span className="liquid-pill rounded-full px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {queue.length} queued
                    </span>
                  )}
                </div>

                {/* Curated Drop Selector + Plus Button */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <Layers className="h-3.5 w-3.5" />
                    Curated Drop (Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedDrop}
                      onChange={(e) => {
                        const nextDrop = e.target.value;
                        setSelectedDrop(nextDrop);
                        const matched = dropDetails.find(
                          (d) =>
                            d.name.toLowerCase() === nextDrop.toLowerCase()
                        );
                        if (matched) setPremium(matched.premium);
                        else if (!nextDrop) setPremium(false);
                      }}
                      className="liquid-glass-subtle min-w-0 flex-1 rounded-2xl px-3 py-2.5 text-sm outline-none focus:border-slate-400 dark:bg-slate-950/60 dark:focus:border-white/40"
                    >
                      <option value="">None (Standalone wallpaper)</option>
                      {drops.map((d) => {
                        const isDropPrem = dropDetails.find(
                          (dd) => dd.name.toLowerCase() === d.toLowerCase()
                        )?.premium;
                        return (
                          <option key={d} value={d}>
                            {d}
                            {isDropPrem ? " (Premium)" : ""}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewDrop((prev) => !prev);
                        setDropError(null);
                      }}
                      title="Create new Curated Drop"
                      aria-label="Create new Curated Drop"
                      className={`relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl transition ${
                        showNewDrop
                          ? "liquid-pill-active"
                          : "liquid-pill text-slate-700 hover:scale-105 dark:text-slate-200"
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Inline New Curated Drop Creator */}
                <AnimatePresence>
                  {showNewDrop && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -6 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -6 }}
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="overflow-hidden"
                    >
                      <div className="liquid-glass-subtle space-y-2 rounded-2xl p-3">
                        <label className="block text-xs font-semibold text-slate-800 dark:text-white">
                          New Curated Drop Name
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newDropName}
                            onChange={(e) => setNewDropName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleCreateDrop();
                              }
                            }}
                            placeholder="e.g. Liquid Obsidian, Kyoto Dusk..."
                            autoFocus
                            className="liquid-glass-subtle min-w-0 flex-1 rounded-xl px-3 py-2 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                          />
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => void handleCreateDrop()}
                            disabled={creatingDrop}
                            className="liquid-btn-primary inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {creatingDrop ? "Adding..." : "Add"}
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => {
                              setShowNewDrop(false);
                              setNewDropName("");
                              setDropError(null);
                            }}
                            aria-label="Cancel new drop"
                            className="liquid-pill flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300"
                          >
                            <X className="h-4 w-4" />
                          </motion.button>
                        </div>
                        {dropError && (
                          <p className="text-xs font-medium text-rose-500">
                            {dropError}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Category
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={category}
                        onChange={(e) => {
                          const nextCat = e.target.value;
                          setCategory(nextCat);
                          const fallback = categories.find(
                            (c) => c.toLowerCase() !== nextCat.toLowerCase()
                          );
                          if (
                            moveTargetCategory.toLowerCase() ===
                              nextCat.toLowerCase() &&
                            fallback
                          ) {
                            setMoveTargetCategory(fallback);
                          }
                        }}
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
                          setShowDeleteCategory(false);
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
                      <button
                        type="button"
                        disabled={categories.length <= 1}
                        onClick={() => {
                          const nextOpen = !showDeleteCategory;
                          setShowDeleteCategory(nextOpen);
                          setShowNewCategory(false);
                          setDeleteCategoryError(null);
                          if (nextOpen) {
                            const fallback = categories.find(
                              (c) => c.toLowerCase() !== category.toLowerCase()
                            );
                            if (fallback) setMoveTargetCategory(fallback);
                          }
                        }}
                        title="Delete selected category"
                        aria-label={`Delete ${category} category`}
                        className={`relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl transition disabled:opacity-40 ${
                          showDeleteCategory
                            ? "border border-rose-400/50 bg-rose-500/20 text-rose-600 dark:text-rose-300"
                            : "liquid-pill text-rose-500 hover:scale-105 dark:text-rose-300"
                        }`}
                      >
                        <Trash2 className="h-4 w-4" />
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

                {/* Inline Delete Category Panel */}
                <AnimatePresence>
                  {showDeleteCategory && categories.length > 1 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -6 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -6 }}
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="overflow-hidden"
                    >
                      {(() => {
                        const affectedCount = wallpapers.filter(
                          (w) =>
                            w.category.toLowerCase() === category.toLowerCase()
                        ).length;
                        const targetOptions = categories.filter(
                          (c) => c.toLowerCase() !== category.toLowerCase()
                        );
                        return (
                          <div className="liquid-glass-subtle space-y-2.5 rounded-2xl border border-rose-400/25 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-800 dark:text-white">
                                Delete &ldquo;{category}&rdquo; ({affectedCount}{" "}
                                {affectedCount === 1
                                  ? "wallpaper"
                                  : "wallpapers"}
                                )
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowDeleteCategory(false);
                                  setDeleteCategoryError(null);
                                }}
                                aria-label="Cancel delete category"
                                className="liquid-pill flex h-7 w-7 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {affectedCount > 0 && (
                              <div>
                                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                  Move {affectedCount} wallpaper
                                  {affectedCount === 1 ? "" : "s"} into:
                                </label>
                                <select
                                  value={
                                    targetOptions.find(
                                      (c) =>
                                        c.toLowerCase() ===
                                        moveTargetCategory.toLowerCase()
                                    ) ?? targetOptions[0]
                                  }
                                  onChange={(e) =>
                                    setMoveTargetCategory(e.target.value)
                                  }
                                  className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-xs font-medium outline-none dark:bg-slate-950/60"
                                >
                                  {targetOptions.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingCategory}
                                onClick={() => void handleDeleteCategory()}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/30 disabled:opacity-50 dark:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {deletingCategory
                                  ? "Deleting..."
                                  : affectedCount > 0
                                    ? "Move & Delete Category"
                                    : "Delete Category"}
                              </button>
                            </div>

                            {deleteCategoryError && (
                              <p className="text-xs font-medium text-rose-500">
                                {deleteCategoryError}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="liquid-glass-subtle flex cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                      className="h-4 w-4 rounded accent-slate-900 dark:accent-white"
                    />
                    <span>Mark as Featured</span>
                  </label>

                  <label className="liquid-glass-subtle flex cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={premium}
                      onChange={(e) => setPremium(e.target.checked)}
                      className="h-4 w-4 rounded accent-amber-500"
                    />
                    <span className="inline-flex items-center gap-1.5">
                      <Crown className="h-3.5 w-3.5 text-amber-500" />
                      Premium ({WPOINT_PREMIUM_COST} W)
                    </span>
                  </label>
                </div>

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
                  disabled={
                    uploading ||
                    queue.filter((q) => q.status === "ready" || q.status === "error")
                      .length === 0
                  }
                  className="liquid-btn-primary w-full rounded-2xl px-4 py-3 text-sm font-semibold transition disabled:opacity-50"
                >
                  {uploading
                    ? `Publishing ${
                        queue.filter((q) => q.status === "uploading").length
                      } active...`
                    : (() => {
                        const readyCount = queue.filter(
                          (q) => q.status === "ready" || q.status === "error"
                        ).length;
                        if (readyCount <= 1) return "Publish Wallpaper";
                        return `Publish ${readyCount} Wallpapers`;
                      })()}
                </button>
              </div>

              {/* Bulk Dropzone & Upload Queue */}
              <div className="flex flex-col gap-3">
                <label className="liquid-glass-subtle flex min-h-[150px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[22px] border-2 border-dashed border-slate-300/80 p-4 text-center transition hover:border-slate-500 dark:border-white/20 dark:hover:border-white/45">
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp,image/avif,image/*"
                    className="hidden"
                    onChange={(e) => {
                      addFilesToQueue(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <div className="flex flex-col items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <ImagePlus className="h-9 w-9 text-slate-700 dark:text-white" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Select one or multiple 4K wallpapers
                    </span>
                    <span className="text-xs">
                      PNG, JPG, WebP supported — filenames auto-convert to titles &amp; files over 9.5 MB auto-optimize at 4K
                    </span>
                  </div>
                </label>

                {queue.length > 0 && (
                  <div className="liquid-glass-subtle flex flex-col gap-2 rounded-[22px] p-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Upload Queue ({queue.filter((q) => q.status === "done").length}/{queue.length} done)
                      </span>
                      <div className="flex items-center gap-1.5">
                        {queue.some((q) => q.status === "done") && (
                          <button
                            type="button"
                            onClick={() => clearQueue(true)}
                            disabled={uploading}
                            className="liquid-pill rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-50 dark:text-slate-300 dark:hover:text-white"
                          >
                            Clear Done
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => clearQueue(false)}
                          disabled={uploading}
                          className="liquid-pill rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 disabled:opacity-50 dark:text-rose-300"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {queue.map((item) => (
                        <div
                          key={item.id}
                          className="liquid-glass flex items-center gap-2.5 rounded-2xl p-2"
                        >
                          <img
                            src={item.previewUrl}
                            alt={item.title}
                            className="h-12 w-10 shrink-0 rounded-xl object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <input
                              type="text"
                              value={item.title}
                              disabled={item.status === "uploading" || item.status === "done"}
                              onChange={(e) =>
                                updateQueueItem(item.id, { title: e.target.value })
                              }
                              placeholder="Wallpaper title..."
                              className="w-full rounded-lg bg-black/5 px-2 py-1 text-xs font-semibold text-slate-900 outline-none focus:ring-1 focus:ring-slate-400 disabled:opacity-75 dark:bg-white/10 dark:text-white"
                            />
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>
                                {item.width && item.height
                                  ? formatResolution(item.width, item.height)
                                  : "Reading..."}
                              </span>
                              <span>•</span>
                              <span>{formatFileSize(item.file.size)}</span>
                              {item.status === "uploading" && (
                                <span className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-300">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  {item.stage || "Uploading..."}
                                </span>
                              )}
                              {item.status === "done" && (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-300">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Published
                                </span>
                              )}
                              {item.status === "error" && (
                                <span className="inline-flex items-center gap-1 font-semibold text-rose-500">
                                  <AlertCircle className="h-3 w-3" />
                                  {item.error || "Failed"}
                                </span>
                              )}
                            </div>
                          </div>
                          {item.status !== "uploading" && (
                            <button
                              type="button"
                              onClick={() => removeQueueItem(item.id)}
                              aria-label={`Remove ${item.title}`}
                              className="liquid-pill flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:text-rose-500 dark:text-slate-300"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </form>

            {/* Curated Drops & Premium Controls */}
            {dropDetails.length > 0 && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <Layers className="h-5 w-5" />
                    Curated Drops ({dropDetails.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Quickly insert multiple images into an existing Drop or toggle a whole Drop as Premium ({WPOINT_PREMIUM_COST} Wpoints).
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {dropDetails.map((dropItem) => {
                    const count = wallpapers.filter(
                      (w) =>
                        (w.drop ?? "").trim().toLowerCase() ===
                        dropItem.name.toLowerCase()
                    ).length;
                    return (
                      <div
                        key={dropItem.name}
                        className="liquid-glass flex items-center justify-between gap-2 rounded-2xl p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="truncate text-sm font-semibold">
                              {dropItem.name}
                            </h3>
                            {dropItem.premium && (
                              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {count} {count === 1 ? "wallpaper" : "wallpapers"}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleQuickAddToDrop(dropItem)}
                            className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:scale-105 dark:text-slate-200"
                          >
                            <Plus className="h-3 w-3" />
                            Add Images
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleDropPremium(dropItem)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                              dropItem.premium
                                ? "border border-amber-400/50 bg-amber-500/20 text-amber-600 dark:text-amber-300"
                                : "liquid-pill text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            <Crown className="h-3 w-3" />
                            {dropItem.premium ? "Premium" : "Make Premium"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Community Submissions Queue */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Clock className="h-5 w-5" />
                  User Submissions Queue ({pendingWallpapers.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Approving with &ldquo;Approve &amp; Feature&rdquo; rewards the uploader +{WPOINT_FEATURE_REWARD} Wpoints.
                </p>
              </div>
              {pendingWallpapers.length === 0 ? (
                <div className="liquid-glass rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  No pending user uploads right now. Users can submit wallpapers at /submit.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pendingWallpapers.map((item) => (
                    <div
                      key={item.id}
                      className="liquid-glass flex items-center gap-3.5 rounded-2xl p-3"
                    >
                      <img
                        src={item.thumbnailUrl || item.imageUrl}
                        alt={item.title}
                        className="h-24 w-16 shrink-0 rounded-xl object-cover shadow"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300/80">
                          {item.category} • {formatResolution(item.width, item.height)}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          By {item.submittedBy || "Creator"}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleApproveSubmission(item, true)}
                            className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-600 transition hover:bg-amber-500/30 dark:text-amber-300"
                          >
                            <Sparkles className="h-3 w-3" />
                            Feature (+{WPOINT_FEATURE_REWARD} W)
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleApproveSubmission(item, false)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 transition hover:bg-emerald-500/25 dark:text-emerald-300"
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRejectSubmission(item)}
                            aria-label={`Reject ${item.title}`}
                            className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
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
                        {item.downloads} downloads • {item.likes ?? 0} likes ({getEffectiveWeeklyLikes(item)} this wk)
                        {item.submittedBy ? ` • By ${item.submittedBy}` : ""}
                        {item.wpointAwarded ? ` (+${WPOINT_FEATURE_REWARD} W)` : ""}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <Layers className="h-3 w-3 shrink-0 text-slate-500 dark:text-slate-400" />
                        <select
                          aria-label={`Curated Drop for ${item.title}`}
                          value={item.drop ?? ""}
                          onChange={(e) =>
                            void handleAssignDrop(item, e.target.value)
                          }
                          className="liquid-glass-subtle min-w-0 flex-1 rounded-xl px-2 py-1 text-[11px] font-medium outline-none dark:bg-slate-950/60"
                        >
                          <option value="">No Drop</option>
                          {drops.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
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
                          onClick={() => handleTogglePremium(item)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            item.premium
                              ? "border border-amber-400/50 bg-amber-500/20 text-amber-600 dark:text-amber-300"
                              : "liquid-pill text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <Crown className="h-3 w-3" />
                          {item.premium ? "Premium" : "Free"}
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
