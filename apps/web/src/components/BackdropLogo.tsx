"use client";

import React, { useId } from "react";

interface BackdropLogoProps {
  className?: string;
}

export function BackdropLogo({ className = "h-9 w-9" }: BackdropLogoProps) {
  const uid = useId().replace(/:/g, "");
  const backId = `${uid}-back`;
  const midId = `${uid}-mid`;
  const frontId = `${uid}-front`;

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={backId}
          x1="48"
          y1="12"
          x2="96"
          y2="86"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3B0764" />
          <stop offset="100%" stopColor="#6B21A8" />
        </linearGradient>
        <linearGradient
          id={midId}
          x1="34"
          y1="22"
          x2="82"
          y2="96"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FB7185" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#A855F7" stopOpacity="0.86" />
          <stop offset="100%" stopColor="#581C87" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient
          id={frontId}
          x1="20"
          y1="34"
          x2="68"
          y2="108"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.88" />
          <stop offset="52%" stopColor="#9333EA" stopOpacity="0.84" />
          <stop offset="100%" stopColor="#3B0764" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      <g transform="translate(52 12) skewY(26)">
        <rect x="0" y="0" width="44" height="62" rx="10" fill={`url(#${backId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="42.5"
          height="60.5"
          rx="9.25"
          stroke="white"
          strokeOpacity="0.24"
          strokeWidth="1.5"
        />
      </g>

      <g transform="translate(38 22) skewY(26)">
        <rect x="0" y="0" width="44" height="62" rx="10" fill={`url(#${midId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="42.5"
          height="60.5"
          rx="9.25"
          stroke="white"
          strokeOpacity="0.38"
          strokeWidth="1.5"
        />
      </g>

      <g transform="translate(24 32) skewY(26)">
        <rect x="0" y="0" width="44" height="62" rx="10" fill={`url(#${frontId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="42.5"
          height="60.5"
          rx="9.25"
          stroke="white"
          strokeOpacity="0.48"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  );
}
