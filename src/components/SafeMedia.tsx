"use client";

import { useState } from "react";
import type { EventCategory } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";

export function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "EV"
  );
}

export function SafeAvatar({
  src,
  alt,
  size = 36,
  rounded = "full",
  className = "",
}: {
  src?: string;
  alt: string;
  size?: number;
  rounded?: "full" | "md";
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const radiusClass = rounded === "full" ? "rounded-full" : "rounded-md";

  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center ${radiusClass} border border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] font-semibold text-[var(--ink)] select-none ${className}`}
      >
        {getInitials(alt)}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
      className={`shrink-0 ${radiusClass} border border-[var(--border)] bg-[var(--surface)] object-cover ${className}`}
    />
  );
}

export function EventThumbnail({
  imageUrl,
  organizerLogoUrl,
  title,
  organizer,
  city,
  country,
  category,
  priority = false,
  className = "",
}: {
  imageUrl?: string;
  organizerLogoUrl?: string;
  title: string;
  organizer: string;
  city: string;
  country: string;
  category: EventCategory;
  priority?: boolean;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showRealImg = Boolean(imageUrl && !imgFailed);

  return (
    <div
      className={`relative w-full aspect-[16/9] overflow-hidden bg-[var(--surface-subtle)] border-b border-[var(--border)] ${className}`}
    >
      {showRealImg ? (
        <img
          src={imageUrl}
          alt={title}
          width={640}
          height={360}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="h-full w-full flex flex-col justify-between p-4 bg-[var(--surface-subtle)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              {CATEGORY_LABELS[category]}
            </span>
            <span className="text-[11px] font-mono-num text-[var(--ink-muted)] truncate">
              {city}
              {country !== "Global" ? `, ${country}` : ""}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <SafeAvatar src={organizerLogoUrl} alt={organizer} size={32} rounded="md" />
            <span className="text-xs font-medium text-[var(--ink-secondary)] truncate">
              {organizer}
            </span>
          </div>
        </div>
      )}

      {/* Organizer logo chip anchored bottom-left when a real cover image is shown */}
      {showRealImg && (
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-lg bg-[var(--surface)]/95 border border-[var(--border)] pl-1 pr-2 py-1 shadow-sm max-w-[85%]">
          <SafeAvatar src={organizerLogoUrl} alt={organizer} size={22} rounded="md" />
          <span className="truncate text-[11px] font-medium text-[var(--ink)]">
            {organizer}
          </span>
        </div>
      )}
    </div>
  );
}
