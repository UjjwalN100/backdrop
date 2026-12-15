"use client";

import React from "react";
import Link from "next/link";
import {
  Heart,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Upload,
  User,
} from "lucide-react";
import type { UserProfile } from "@backdrop/shared";
import { useTheme } from "./ThemeProvider";
import { LiquidSegmentedControl } from "./LiquidSegmentedControl";
import { BackdropLogo } from "./BackdropLogo";
import { WpointBadge } from "./WpointBadge";

interface NavbarProps {
  activeTab?: "explore" | "favorites" | "submit" | "admin";
  onTabChange?: (tab: "explore" | "favorites") => void;
  user?: UserProfile | null;
  onOpenAuth?: () => void;
  onLogout?: () => void;
}

export function Navbar({
  activeTab = "explore",
  onTabChange,
  user = null,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="sticky top-3 z-40 mx-auto max-w-7xl px-3 sm:px-6">
      <header className="liquid-glass flex items-center justify-between gap-3 rounded-full px-3.5 py-2 sm:px-5 sm:py-2.5">
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-slate-900 dark:text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-105">
            <BackdropLogo className="h-9 w-9 drop-shadow-sm" />
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold tracking-tight">Wallry</span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Liquid Gallery
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          {onTabChange ? (
            <LiquidSegmentedControl<"explore" | "favorites">
              value={activeTab === "favorites" ? "favorites" : "explore"}
              onChange={onTabChange}
              options={[
                { id: "explore", label: "Explore" },
                {
                  id: "favorites",
                  label: "Favorites",
                  icon: (
                    <Heart
                      className={`h-3.5 w-3.5 transition-colors duration-200 ${
                        activeTab === "favorites"
                          ? "fill-rose-500 text-rose-500"
                          : ""
                      }`}
                    />
                  ),
                },
              ]}
            />
          ) : (
            <Link
              href="/"
              className="liquid-pill rounded-full px-4 py-1.5 text-xs font-semibold text-slate-700 transition-transform duration-200 hover:scale-[1.03] dark:text-slate-200 sm:text-sm"
            >
              Back to Gallery
            </Link>
          )}

          {activeTab === "admin" && (
            <span className="liquid-pill-active relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold sm:text-sm">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </span>
          )}

          {activeTab !== "admin" && (
            <>
              <Link
                href="/submit"
                className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  activeTab === "submit"
                    ? "liquid-pill-active"
                    : "liquid-pill text-slate-700 hover:scale-[1.03] dark:text-slate-200"
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Upload</span>
              </Link>

              {user ? (
                <div className="liquid-pill flex items-center gap-1.5 rounded-full py-1 pl-2.5 pr-1.5 text-xs font-semibold text-slate-800 dark:text-white">
                  <WpointBadge size="xs" />
                  <span className="tabular-nums">{user.wpoints}</span>
                  <span className="hidden max-w-[84px] truncate text-[11px] font-medium text-slate-500 dark:text-slate-300 md:inline">
                    • {user.displayName}
                  </span>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      title="Sign out"
                      aria-label="Sign out"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900/10 hover:text-rose-500 dark:text-slate-300 dark:hover:bg-white/10"
                    >
                      <LogOut className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ) : (
                onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="liquid-pill flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:scale-[1.03] dark:text-slate-200 sm:text-sm"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Sign In</span>
                  </button>
                )
              )}
            </>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light and dark theme"
            className="liquid-pill flex h-9 w-9 items-center justify-center rounded-full text-slate-700 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-105 active:scale-90 dark:text-slate-200"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>
        </nav>
      </header>
    </div>
  );
}
