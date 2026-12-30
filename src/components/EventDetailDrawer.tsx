"use client";

import { useEffect, useState } from "react";
import {
  Bookmark,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  GitCompareArrows,
  Globe,
  MapPin,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { CircuitEvent, TrackedChecklist, TrackedRecord, TrackerStage } from "@/lib/types";
import {
  CATEGORY_LABELS,
  MODE_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
} from "@/lib/types";
import {
  buildIcsContent,
  downloadFile,
  formatEventDateRange,
  getCountdownLabel,
  isSafeHttpUrl,
} from "@/lib/format";

interface EventDetailDrawerProps {
  event: CircuitEvent | null;
  tracked?: TrackedRecord;
  isCompared: boolean;
  onClose: () => void;
  onUpdateStage: (eventId: string, stage: TrackerStage | null) => void;
  onUpdateNotes: (eventId: string, notes: string) => void;
  onToggleChecklist: (eventId: string, key: keyof TrackedChecklist) => void;
  onToggleCompare: (eventId: string) => void;
  onFilterOrganizer: (org: string) => void;
}

const CHECKLIST_ITEMS: { key: keyof TrackedChecklist; label: string }[] = [
  { key: "registered", label: "Submitted registration / RSVP" },
  { key: "travel", label: "Travel, visa, or timezone verified" },
  { key: "team", label: "Team & roles confirmed" },
  { key: "pitch", label: "Prototype, demo, or deck ready" },
  { key: "submitted", label: "Final submission confirmed" },
];

export function EventDetailDrawer({
  event,
  tracked,
  isCompared,
  onClose,
  onUpdateStage,
  onUpdateNotes,
  onToggleChecklist,
  onToggleCompare,
  onFilterOrganizer,
}: EventDetailDrawerProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  const countdown = getCountdownLabel(event.startDate, event.endDate);
  const safeUrl = isSafeHttpUrl(event.url) ? event.url : "#";

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(event.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDownloadIcs = () => {
    const ics = buildIcsContent([event]);
    const slug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
    downloadFile(`${slug}.ics`, ics, "text/calendar;charset=utf-8");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-event-title"
    >
      <div
        className="absolute inset-0 bg-black/40 animate-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-xl bg-[var(--surface)] border-l border-[var(--border)] h-full overflow-y-auto animate-drawer flex flex-col">
        {/* Sticky header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[var(--surface)] border-b border-[var(--border)]">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium uppercase tracking-wide text-[var(--accent)]">
              {CATEGORY_LABELS[event.category]}
            </span>
            <span className="text-[var(--ink-muted)]">/</span>
            <span className="text-[var(--ink-secondary)]">{event.sourceLabel}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-6 flex-1">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span
                className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium"
                style={{
                  color:
                    countdown.urgency === "live"
                      ? "var(--status-live)"
                      : countdown.urgency === "soon"
                        ? "var(--status-soon)"
                        : "var(--ink-secondary)",
                  backgroundColor:
                    countdown.urgency === "live"
                      ? "var(--status-live-bg)"
                      : countdown.urgency === "soon"
                        ? "var(--status-soon-bg)"
                        : "var(--surface-subtle)",
                }}
              >
                {countdown.text}
              </span>
              <span
                className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium"
                style={{
                  color: event.mode === "virtual" ? "var(--status-virtual)" : "var(--ink-secondary)",
                  backgroundColor:
                    event.mode === "virtual"
                      ? "var(--status-virtual-bg)"
                      : "var(--surface-subtle)",
                }}
              >
                {MODE_LABELS[event.mode]}
              </span>
              {event.priceDisplay && (
                <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs text-[var(--ink-secondary)] bg-[var(--surface-subtle)]">
                  {event.priceDisplay}
                </span>
              )}
            </div>

            <h2
              id="drawer-event-title"
              className="text-2xl sm:text-[28px] leading-tight font-semibold text-[var(--ink)]"
            >
              {event.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {event.summary}
            </p>
          </div>

          {/* Action bar */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              Open official page
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleDownloadIcs}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border)] px-3.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              Save .ics
            </button>
            <button
              type="button"
              onClick={() => onToggleCompare(event.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                isCompared
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
              }`}
            >
              <GitCompareArrows className="w-4 h-4" aria-hidden="true" />
              {isCompared ? "In compare" : "Compare"}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border)] px-3.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[var(--status-live)]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy URL"}
            </button>
          </div>

          {/* Core metadata list */}
          <dl className="divide-y divide-[var(--border)] border-y border-[var(--border)] text-sm">
            <div className="py-3 flex items-start justify-between gap-4">
              <dt className="flex items-center gap-2 text-[var(--ink-muted)] shrink-0">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                Dates
              </dt>
              <dd className="text-right font-mono-num text-[var(--ink)]">
                {formatEventDateRange(event.startDate, event.endDate)}
                {event.timezone ? (
                  <span className="block text-xs text-[var(--ink-muted)]">{event.timezone}</span>
                ) : null}
              </dd>
            </div>
            {event.registrationDeadline && (
              <div className="py-3 flex items-start justify-between gap-4">
                <dt className="text-[var(--ink-muted)] shrink-0">Submission / Deadline</dt>
                <dd className="text-right font-mono-num text-[var(--status-soon)]">
                  {formatEventDateRange(event.registrationDeadline)}
                </dd>
              </div>
            )}
            <div className="py-3 flex items-start justify-between gap-4">
              <dt className="flex items-center gap-2 text-[var(--ink-muted)] shrink-0">
                {event.mode === "virtual" ? (
                  <Globe className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                )}
                Location
              </dt>
              <dd className="text-right text-[var(--ink)]">
                {event.venue ? `${event.venue}, ` : ""}
                {event.city}
                {event.country !== "Global" ? `, ${event.country}` : ""}
                <span className="block text-xs text-[var(--ink-muted)]">{event.region}</span>
              </dd>
            </div>
            <div className="py-3 flex items-start justify-between gap-4">
              <dt className="flex items-center gap-2 text-[var(--ink-muted)] shrink-0">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                Prize Pool
              </dt>
              <dd className="text-right font-mono-num font-medium text-[var(--ink)]">
                {event.prizeDisplay}
              </dd>
            </div>
            <div className="py-3 flex items-start justify-between gap-4">
              <dt className="flex items-center gap-2 text-[var(--ink-muted)] shrink-0">
                <Users className="w-4 h-4" aria-hidden="true" />
                Organizer
              </dt>
              <dd className="text-right">
                <button
                  type="button"
                  onClick={() => {
                    onFilterOrganizer(event.organizer);
                    onClose();
                  }}
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  {event.organizer}
                </button>
              </dd>
            </div>
          </dl>

          {/* Hosts & People */}
          {event.hosts.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                Hosts, Organizations & Communities
              </h3>
              <ul className="space-y-2">
                {event.hosts.map((host, i) => (
                  <li
                    key={`${host.name}-${i}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-[var(--ink)]">{host.name}</span>
                    <span className="text-xs text-[var(--ink-muted)]">{host.role}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Tracks & Audience */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                Focus Tracks
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {event.tracks.map((t) => (
                  <span
                    key={t}
                    className="rounded-md border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--ink-secondary)]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                Built For
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {event.audience.map((a) => (
                  <span
                    key={a}
                    className="rounded-md bg-[var(--surface-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)]"
                  >
                    {a}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Personal Tracker Controls */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                <Bookmark className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                Personal Tracker (Saved in browser)
              </h3>
              {tracked && (
                <button
                  type="button"
                  onClick={() => onUpdateStage(event.id, null)}
                  className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] underline"
                >
                  Untrack
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tracking stage">
              {STAGE_ORDER.map((stage) => {
                const active = tracked?.stage === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => onUpdateStage(event.id, stage)}
                    className={`min-h-[38px] rounded-md border px-3 text-xs font-medium transition-colors ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {STAGE_LABELS[stage]}
                  </button>
                );
              })}
            </div>

            {tracked && (
              <>
                <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">Preparation checklist</p>
                  {CHECKLIST_ITEMS.map((item) => {
                    const checked = Boolean(tracked.checklist[item.key]);
                    return (
                      <label
                        key={item.key}
                        className="flex items-center gap-2.5 text-sm text-[var(--ink)] py-1"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleChecklist(event.id, item.key)}
                          className="h-4 w-4 accent-[var(--accent)] rounded"
                        />
                        <span className={checked ? "line-through text-[var(--ink-muted)]" : ""}>
                          {item.label}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor="tracker-notes"
                    className="block text-xs font-medium text-[var(--ink-muted)] mb-1.5"
                  >
                    Notes (team ideas, sponsor contacts, visa steps)
                  </label>
                  <textarea
                    id="tracker-notes"
                    rows={3}
                    value={tracked.notes}
                    onChange={(e) => onUpdateNotes(event.id, e.target.value)}
                    placeholder="Write your plan for this event..."
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
