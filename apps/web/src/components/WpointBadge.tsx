"use client";

import React from "react";

interface WpointBadgeProps {
  size?: "xs" | "sm" | "md";
  className?: string;
}

/**
 * Placeholder Liquid-Glass "W" emblem for Wallry Wpoints.
 * Designed as a single drop-in component so a custom Wpoint logo asset can swap in cleanly.
 */
export function WpointBadge({ size = "sm", className = "" }: WpointBadgeProps) {
  const dims =
    size === "xs"
      ? "h-3.5 w-3.5 text-[9px]"
      : size === "md"
      ? "h-6 w-6 text-xs"
      : "h-4 w-4 text-[10px]";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 font-black leading-none text-slate-950 shadow-[0_2px_8px_rgba(245,158,11,0.45),inset_0_1px_1px_rgba(255,255,255,0.85)] ${dims} ${className}`}
    >
      W
    </span>
  );
}
