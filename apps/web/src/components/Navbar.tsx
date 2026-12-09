"use client";

import React from "react";
import Link from "next/link";
import { Heart, Layers, Moon, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

interface NavbarProps {
  activeTab?: "explore" | "favorites" | "admin";
  onTabChange?: (tab: "explore" | "favorites") => void;
  favoritesCount?: number;
}

export function Navbar({
  activeTab = "explore",
  onTabChange,
  favoritesCount = 0,
}: NavbarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-slate-900 dark:text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
            <Layers className="h-5 w-5" />
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold tracking-tight">Backdrop</span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Web & Mobile Gallery
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          {onTabChange ? (
            <div className="flex items-center rounded-full bg-slate-100 p-1 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => onTabChange("explore")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                  activeTab === "explore"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                Explore
              </button>
              <button
                type="button"
                onClick={() => onTabChange("favorites")}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                  activeTab === "favorites"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${
                    activeTab === "favorites"
                      ? "fill-rose-500 text-rose-500"
                      : ""
                  }`}
                />
                <span>Favorites</span>
                {favoritesCount > 0 && (
                  <span className="rounded-full bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                    {favoritesCount}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <Link
              href="/"
              className="rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 sm:text-sm"
            >
              Back to Gallery
            </Link>
          )}

          <Link
            href="/admin"
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
              activeTab === "admin"
                ? "border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Admin</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light and dark theme"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
