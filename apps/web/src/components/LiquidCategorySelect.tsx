"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";

interface LiquidCategorySelectProps {
  categories: string[];
  value: string;
  onChange: (category: string) => void;
}

export function LiquidCategorySelect({
  categories,
  value,
  onChange,
}: LiquidCategorySelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const activeLabel = value === "All" ? "All Categories" : value;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`relative inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-slate-400/50 active:scale-[0.97] sm:text-sm ${
          value !== "All"
            ? "liquid-pill-active"
            : "liquid-pill text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
        <span>{activeLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Filter by category"
          className="liquid-glass absolute left-0 top-full z-50 mt-2 max-h-64 min-w-[200px] overflow-y-auto rounded-2xl p-1.5 shadow-2xl sm:left-auto sm:right-0"
        >
          {categories.map((cat) => {
            const active = cat === value;
            const display = cat === "All" ? "All Categories" : cat;
            return (
              <button
                key={cat}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(cat);
                  setOpen(false);
                }}
                className={`relative flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors duration-150 sm:text-sm ${
                  active
                    ? "liquid-pill-active"
                    : "text-slate-700 hover:bg-slate-900/5 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                <span className="truncate">{display}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
