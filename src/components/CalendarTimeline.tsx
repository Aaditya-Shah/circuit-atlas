"use client";

import { useMemo, useState } from "react";
import { Calendar as CalIcon, ChevronLeft, ChevronRight } from "lucide-react";
import type { CircuitEvent } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { buildIcsContent, downloadFile, formatEventDateRange } from "@/lib/format";

interface CalendarTimelineProps {
  events: CircuitEvent[];
  onSelectEvent: (event: CircuitEvent) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarTimeline({ events, onSelectEvent }: CalendarTimelineProps) {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(0); // Jan 2027 default where major 2027 circuit begins

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month, 1));

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  };

  const monthEvents = useMemo(() => {
    const mStart = new Date(year, month, 1).getTime();
    const mEnd = new Date(year, month + 1, 0, 23, 59, 59).getTime();
    return events.filter((ev) => {
      const s = new Date(ev.startDate).getTime();
      const e = ev.endDate ? new Date(ev.endDate).getTime() : s;
      if (Number.isNaN(s)) return false;
      return s <= mEnd && e >= mStart;
    });
  }, [events, year, month]);

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const out: { day: number | null; items: CircuitEvent[] }[] = [];
    for (let i = 0; i < firstDay; i++) out.push({ day: null, items: [] });
    for (let d = 1; d <= daysInMonth; d++) {
      const dayStart = new Date(year, month, d).getTime();
      const dayEnd = new Date(year, month, d, 23, 59, 59).getTime();
      const items = monthEvents.filter((ev) => {
        const s = new Date(ev.startDate).getTime();
        const e = ev.endDate ? new Date(ev.endDate).getTime() : s;
        return s <= dayEnd && e >= dayStart;
      });
      out.push({ day: d, items });
    }
    return out;
  }, [year, month, monthEvents]);

  const handleExportMonth = () => {
    if (monthEvents.length === 0) return;
    downloadFile(
      `circuit-${year}-${String(month + 1).padStart(2, "0")}.ics`,
      buildIcsContent(monthEvents),
      "text/calendar;charset=utf-8"
    );
  };

  return (
    <section className="space-y-5 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--ink)]">{monthLabel}</h2>
          <p className="text-sm text-[var(--ink-secondary)]">
            {monthEvents.length} active or starting {monthEvents.length === 1 ? "event" : "events"} this month.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={monthEvents.length === 0}
            onClick={handleExportMonth}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <CalIcon className="w-3.5 h-3.5" aria-hidden="true" />
            Export month .ics
          </button>
          <div className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="inline-flex h-10 w-10 items-center justify-center hover:bg-[var(--surface-subtle)]"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setYear(2027);
                setMonth(0);
              }}
              className="h-10 px-3 text-xs font-medium border-x border-[var(--border)] hover:bg-[var(--surface-subtle)]"
            >
              Jan 2027
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="inline-flex h-10 w-10 items-center justify-center hover:bg-[var(--surface-subtle)]"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Desktop / tablet month grid */}
      <div className="hidden md:block rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-subtle)]/60">
          {WEEKDAYS.map((w) => (
            <div
              key={w}
              className="px-2 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
            >
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border)]">
          {cells.map((cell, idx) => (
            <div key={idx} className="min-h-[112px] p-1.5 bg-[var(--surface)]">
              {cell.day != null && (
                <>
                  <span className="inline-block px-1 text-xs font-mono-num text-[var(--ink-muted)] mb-1">
                    {cell.day}
                  </span>
                  <div className="space-y-1">
                    {cell.items.slice(0, 3).map((ev) => (
                      <button
                        key={`${ev.id}-${cell.day}`}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium transition-colors"
                        style={{
                          backgroundColor:
                            ev.category === "hackathon"
                              ? "var(--accent-soft)"
                              : "var(--surface-subtle)",
                          color:
                            ev.category === "hackathon"
                              ? "var(--accent)"
                              : "var(--ink)",
                        }}
                        title={ev.title}
                      >
                        {ev.title}
                      </button>
                    ))}
                    {cell.items.length > 3 && (
                      <p className="px-1 text-[10px] font-mono-num text-[var(--ink-muted)]">
                        +{cell.items.length - 3} more
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Mobile agenda list */}
      <div className="space-y-2.5 md:hidden">
        {monthEvents.length === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--ink-muted)]">
            No events scheduled in {monthLabel}. Step to another month.
          </div>
        ) : (
          monthEvents.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => onSelectEvent(ev)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[var(--accent)]">
                  {CATEGORY_LABELS[ev.category]}
                </span>
                <span className="font-mono-num text-[var(--ink-muted)]">
                  {formatEventDateRange(ev.startDate, ev.endDate, true)}
                </span>
              </div>
              <p className="text-sm font-semibold text-[var(--ink)]">{ev.title}</p>
              <p className="text-xs text-[var(--ink-secondary)]">
                {ev.city}
                {ev.country !== "Global" ? `, ${ev.country}` : ""}
              </p>
            </button>
          ))
        )}
      </div>
    </section>
  );
}
