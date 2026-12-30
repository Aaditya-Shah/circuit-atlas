"use client";

import { useEffect, useState } from "react";
import {
  Bookmark,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Gift,
  GitCompareArrows,
  Globe,
  ImageDown,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type {
  CircuitEvent,
  ContactLinks,
  TrackedChecklist,
  TrackedRecord,
  TrackerStage,
} from "@/lib/types";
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
  onEnrichEvent: (eventId: string, patch: Partial<CircuitEvent>) => void;
}

const CHECKLIST_ITEMS: { key: keyof TrackedChecklist; label: string }[] = [
  { key: "registered", label: "Submitted registration / RSVP" },
  { key: "travel", label: "Travel, visa, or timezone verified" },
  { key: "team", label: "Team & roles confirmed" },
  { key: "pitch", label: "Prototype, demo, or deck ready" },
  { key: "submitted", label: "Final submission confirmed" },
];

function ContactButtons({
  links,
  emailSubject,
  compact = false,
}: {
  links?: ContactLinks;
  emailSubject: string;
  compact?: boolean;
}) {
  if (!links) return null;
  const btnCls = compact
    ? "inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]"
    : "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]";

  return (
    <div className="flex flex-wrap gap-1.5">
      {links.email && (
        <a
          href={`mailto:${links.email}?subject=${encodeURIComponent(emailSubject)}`}
          className={btnCls}
          title={links.email}
        >
          <Mail className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
          Email
        </a>
      )}
      {links.linkedin && isSafeHttpUrl(links.linkedin) && (
        <a href={links.linkedin} target="_blank" rel="noopener noreferrer" className={btnCls}>
          LinkedIn
        </a>
      )}
      {links.twitter && isSafeHttpUrl(links.twitter) && (
        <a href={links.twitter} target="_blank" rel="noopener noreferrer" className={btnCls}>
          X / DM
        </a>
      )}
      {links.lumaProfile && isSafeHttpUrl(links.lumaProfile) && (
        <a href={links.lumaProfile} target="_blank" rel="noopener noreferrer" className={btnCls}>
          Luma Profile
        </a>
      )}
      {links.calendarUrl && isSafeHttpUrl(links.calendarUrl) && (
        <a href={links.calendarUrl} target="_blank" rel="noopener noreferrer" className={btnCls}>
          Calendar
        </a>
      )}
      {links.instagram && isSafeHttpUrl(links.instagram) && (
        <a href={links.instagram} target="_blank" rel="noopener noreferrer" className={btnCls}>
          Instagram
        </a>
      )}
      {links.website && isSafeHttpUrl(links.website) && (
        <a href={links.website} target="_blank" rel="noopener noreferrer" className={btnCls}>
          Website
        </a>
      )}
    </div>
  );
}

import { EventThumbnail, SafeAvatar } from "./SafeMedia";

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
  onEnrichEvent,
}: EventDetailDrawerProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);

  useEffect(() => {
    setExtractStatus(null);
  }, [event?.id]);

  const handleExtractLive = async () => {
    if (!event) return;
    setExtracting(true);
    setExtractStatus(null);
    try {
      const res = await fetch(`/api/extract?url=${encodeURIComponent(event.url)}`);
      const data = (await res.json()) as {
        imageUrl?: string | null;
        logoUrl?: string | null;
        email?: string | null;
        twitter?: string | null;
        description?: string | null;
        perks?: string[];
        error?: string;
      };
      const patch: Partial<CircuitEvent> = {};
      if (data.imageUrl) patch.imageUrl = data.imageUrl;
      if (data.logoUrl) patch.organizerLogoUrl = data.logoUrl;
      if (data.email && !event.contactEmail) patch.contactEmail = data.email;
      if (data.twitter && !event.organizerLinks?.twitter) {
        patch.organizerLinks = { ...(event.organizerLinks || {}), twitter: data.twitter };
      }
      if (data.perks && data.perks.length > 0) {
        patch.perks = Array.from(new Set([...event.perks, ...data.perks]));
        patch.swagInfo = `Extracted from official page: ${data.perks.join(", ")}.`;
      }
      if (Object.keys(patch).length > 0) {
        onEnrichEvent(event.id, patch);
        setExtractStatus(
          `Extracted: ${[
            data.imageUrl ? "cover image" : null,
            data.logoUrl ? "logo" : null,
            data.email ? "email" : null,
            data.twitter ? "X handle" : null,
            data.perks?.length ? `${data.perks.length} perk signals` : null,
          ]
            .filter(Boolean)
            .join(", ")}.`
        );
      } else {
        setExtractStatus(data.error || "No additional metadata found on that page.");
      }
    } catch {
      setExtractStatus("Could not reach extractor right now.");
    } finally {
      setExtracting(false);
    }
  };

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
  const emailSubject = `Question about ${event.title}`;
  const outreachTemplate = `Hi ${event.organizer} team,\n\nI saw ${event.title} (${formatEventDateRange(
    event.startDate,
    event.endDate
  )}) on Circuit and would love to connect regarding participation, perks/swag, or collaboration.\n\nBest,`;

  const mergedOrgLinks: ContactLinks = {
    ...(event.organizerLinks || {}),
    email: event.contactEmail || event.organizerLinks?.email,
  };
  const hasOrgLinks = Object.values(mergedOrgLinks).some(Boolean);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(event.url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyOutreach = async () => {
    try {
      await navigator.clipboard.writeText(outreachTemplate);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore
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

        <div className="p-5 sm:p-6 space-y-6 flex-1">
          <div className="-mx-5 -mt-5 sm:-mx-6 sm:-mt-6">
            <EventThumbnail
              imageUrl={event.imageUrl}
              organizerLogoUrl={event.organizerLogoUrl}
              title={event.title}
              organizer={event.organizer}
              city={event.city}
              country={event.country}
              category={event.category}
              priority
            />
          </div>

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
                  color:
                    event.mode === "virtual"
                      ? "var(--status-virtual)"
                      : "var(--ink-secondary)",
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
              {event.requireApproval === true && (
                <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs text-[var(--status-soon)] bg-[var(--status-soon-bg)]">
                  Approval required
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

          {/* Primary actions */}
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
              {copiedUrl ? (
                <Check className="w-4 h-4 text-[var(--status-live)]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              {copiedUrl ? "Copied" : "Copy URL"}
            </button>
            <button
              type="button"
              disabled={extracting}
              onClick={handleExtractLive}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border)] px-3.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
            >
              {extracting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ImageDown className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              )}
              {extracting ? "Extracting..." : "Extract image & info"}
            </button>
          </div>
          {extractStatus && (
            <p className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
              {extractStatus}
            </p>
          )}

          {/* 1-Click Organizer Outreach */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <MessageSquare className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                1-Click Message & Organizer Links
              </h3>
              <button
                type="button"
                onClick={handleCopyOutreach}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                {copiedMsg ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Message copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy intro note
                  </>
                )}
              </button>
            </div>
            {mergedOrgLinks.email ? (
              <p className="text-xs font-mono-num text-[var(--ink)]">
                Public email: <strong>{mergedOrgLinks.email}</strong>
              </p>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                No direct public email listed by source. Use LinkedIn, X DM, Luma Profile, or copy the intro note for the official page.
              </p>
            )}
            {hasOrgLinks && (
              <ContactButtons links={mergedOrgLinks} emailSubject={emailSubject} />
            )}
          </section>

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
                {event.fullAddress ||
                  `${event.venue ? `${event.venue}, ` : ""}${event.city}${
                    event.country !== "Global" ? `, ${event.country}` : ""
                  }`}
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
            {event.eligibility && (
              <div className="py-3 flex items-start justify-between gap-4">
                <dt className="text-[var(--ink-muted)] shrink-0">Eligibility</dt>
                <dd className="text-right text-[var(--ink)]">{event.eligibility}</dd>
              </div>
            )}
            {event.teamSize && (
              <div className="py-3 flex items-start justify-between gap-4">
                <dt className="text-[var(--ink-muted)] shrink-0">Team Size</dt>
                <dd className="text-right text-[var(--ink)]">{event.teamSize}</dd>
              </div>
            )}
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

          {/* Swag, Perks & Grants */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/40 p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              <Gift className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              Swag, Perks & Support
            </h3>
            {event.perks.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {event.perks.map((perk) => (
                  <span
                    key={perk}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink)]"
                  >
                    {perk}
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">{event.swagInfo}</p>
          </section>

          {/* Hosts & People with 1-click profiles */}
          {event.hosts.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                People, Hosts & Communities ({event.hosts.length})
              </h3>
              <ul className="space-y-2.5">
                {event.hosts.map((host, i) => (
                  <li
                    key={`${host.name}-${i}`}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <SafeAvatar src={host.avatarUrl} alt={host.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--ink)] truncate">{host.name}</p>
                        <p className="text-xs text-[var(--ink-muted)] truncate">
                          {host.bio || host.role}
                        </p>
                      </div>
                    </div>
                    {host.links && (
                      <ContactButtons
                        links={host.links}
                        emailSubject={emailSubject}
                        compact
                      />
                    )}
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
