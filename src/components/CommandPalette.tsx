"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Compass, Plus, RefreshCw, Search, SunMoon, Users, Bookmark } from "lucide-react";
import type { ActiveView, CircuitEvent } from "@/lib/types";
import { formatEventDateRange } from "@/lib/format";

interface CommandPaletteProps {
  open: boolean;
  events: CircuitEvent[];
  onClose: () => void;
  onSelectEvent: (event: CircuitEvent) => void;
  onSwitchView: (view: ActiveView) => void;
  onOpenAdd: () => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
}

export function CommandPalette({
  open,
  events,
  onClose,
  onSelectEvent,
  onSwitchView,
  onOpenAdd,
  onToggleTheme,
  onRefresh,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setTimeout(() => inputRef.current?.focus(), 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return events.slice(0, 6);
    return events
      .filter((e) =>
        `${e.title} ${e.city} ${e.country} ${e.organizer} ${e.tracks.join(" ")}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 8);
  }, [events, query]);

  if (!open) return null;

  const actions = [
    {
      label: "Open Atlas view",
      icon: Compass,
      run: () => {
        onSwitchView("atlas");
        onClose();
      },
    },
    {
      label: "Open People & Organizations",
      icon: Users,
      run: () => {
        onSwitchView("people");
        onClose();
      },
    },
    {
      label: "Open My Tracker pipeline",
      icon: Bookmark,
      run: () => {
        onSwitchView("tracker");
        onClose();
      },
    },
    {
      label: "Open Calendar timeline",
      icon: Calendar,
      run: () => {
        onSwitchView("calendar");
        onClose();
      },
    },
    {
      label: "Import or add event",
      icon: Plus,
      run: () => {
        onClose();
        onOpenAdd();
      },
    },
    {
      label: "Sync live event feeds",
      icon: RefreshCw,
      run: () => {
        onRefresh();
        onClose();
      },
    },
    {
      label: "Toggle light / dark theme",
      icon: SunMoon,
      run: () => {
        onToggleTheme();
        onClose();
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
    >
      <div
        className="absolute inset-0 bg-black/45 animate-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl overflow-hidden animate-panel">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)]">
          <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, cities, organizers, or tracks..."
            className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px] font-mono-num text-[var(--ink-muted)]"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          <div>
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Events ({matches.length})
            </p>
            {matches.length === 0 ? (
              <p className="px-2 py-3 text-xs text-[var(--ink-muted)]">
                No events matched "{query}". Try a city, country, or track name.
              </p>
            ) : (
              <ul>
                {matches.map((ev) => (
                  <li key={ev.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectEvent(ev);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--surface-subtle)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--ink)]">{ev.title}</p>
                        <p className="truncate text-xs text-[var(--ink-muted)]">
                          {ev.city}
                          {ev.country !== "Global" ? `, ${ev.country}` : ""} · {ev.organizer}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-mono-num text-[var(--ink-secondary)]">
                        {formatEventDateRange(ev.startDate, undefined, true)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-[var(--border)] pt-2">
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Quick Actions
            </p>
            <ul>
              {actions.map((act) => {
                const Icon = act.icon;
                return (
                  <li key={act.label}>
                    <button
                      type="button"
                      onClick={act.run}
                      className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                    >
                      <Icon className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
                      {act.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
