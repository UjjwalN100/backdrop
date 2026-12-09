"use client";

import React, { useCallback, useLayoutEffect, useRef, useState } from "react";

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

interface LiquidSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  className?: string;
}

/**
 * Apple / One UI style segmented control:
 * Animates a single persistent pill strictly on GPU transform/width using
 * iOS's fluid deceleration curve (cubic-bezier(0.32, 0.72, 0, 1)) without
 * JS layout-thrashing per frame.
 */
export function LiquidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  scrollable = false,
  className = "",
}: LiquidSegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    ready: boolean;
  }>({ left: 0, top: 0, width: 0, height: 0, ready: false });

  const measure = useCallback(() => {
    const activeEl = itemRefs.current.get(value);
    if (!activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [measure, options]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measure())
        : null;
    ro?.observe(container);
    window.addEventListener("resize", measure);
    if (typeof document !== "undefined" && "fonts" in document) {
      void document.fonts.ready.then(measure);
    }
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const handleSelect = (optId: T) => {
    const el = itemRefs.current.get(optId);
    if (el && scrollable) {
      el.scrollIntoView({
        behavior: "smooth",
        inline: "nearest",
        block: "nearest",
      });
    }
    onChange(optId);
  };

  return (
    <div
      ref={containerRef}
      style={{ position: "relative" }}
      className={`liquid-pill relative flex items-center gap-1 rounded-full p-1 ${
        scrollable ? "overflow-x-auto no-scrollbar" : "flex-wrap"
      } ${className}`}
    >
      {/* Single persistent GPU-accelerated sliding liquid indicator */}
      <span
        aria-hidden="true"
        className="liquid-pill-active pointer-events-none absolute left-0 top-0 rounded-full"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: `${indicator.width}px`,
          height: `${indicator.height}px`,
          opacity: indicator.ready ? 1 : 0,
          transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          willChange: "transform, width, height",
          transition: indicator.ready
            ? "transform 340ms cubic-bezier(0.32, 0.72, 0, 1), width 340ms cubic-bezier(0.32, 0.72, 0, 1), height 340ms cubic-bezier(0.32, 0.72, 0, 1), opacity 160ms ease"
            : "none",
        }}
      />

      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(node) => {
              if (node) itemRefs.current.set(opt.id, node);
              else itemRefs.current.delete(opt.id);
            }}
            type="button"
            onClick={() => handleSelect(opt.id)}
            className={`relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-slate-400/50 active:scale-[0.97] sm:text-sm ${
              active
                ? "text-slate-950 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.badge !== undefined && opt.badge > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold transition-colors duration-200 ${
                  active
                    ? "bg-slate-900/10 text-slate-900 dark:bg-white/25 dark:text-white"
                    : "bg-slate-900/10 text-slate-700 dark:bg-white/10 dark:text-slate-300"
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
