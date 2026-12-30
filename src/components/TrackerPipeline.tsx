"use client";

import { useRef } from "react";
import { Calendar, Download, FileSpreadsheet, GitCompareArrows, Trash2, Upload } from "lucide-react";
import type { CircuitEvent, TrackedRecord, TrackerStage } from "@/lib/types";
import { MODE_LABELS, STAGE_LABELS, STAGE_ORDER } from "@/lib/types";
import {
  buildCsvContent,
  buildIcsContent,
  downloadFile,
  formatEventDateRange,
  formatUsd,
  getCountdownLabel,
} from "@/lib/format";

interface TrackerPipelineProps {
  events: CircuitEvent[];
  tracked: Record<string, TrackedRecord>;
  compareIds: string[];
  onSelectEvent: (event: CircuitEvent) => void;
  onUpdateStage: (eventId: string, stage: TrackerStage | null) => void;
  onToggleCompare: (eventId: string) => void;
  onBrowseAtlas: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

export function TrackerPipeline({
  events,
  tracked,
  compareIds,
  onSelectEvent,
  onUpdateStage,
  onToggleCompare,
  onBrowseAtlas,
  onExportJson,
  onImportJson,
}: TrackerPipelineProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const trackedEntries = events
    .filter((ev) => Boolean(tracked[ev.id]))
    .map((ev) => ({ event: ev, record: tracked[ev.id] }));

  const compareEvents = events.filter((ev) => compareIds.includes(ev.id));

  const trackedPrizeSum = trackedEntries.reduce(
    (sum, item) => sum + (item.event.prizePoolUsd || 0),
    0
  );

  const handleExportIcs = () => {
    if (trackedEntries.length === 0) return;
    downloadFile(
      "circuit-my-events.ics",
      buildIcsContent(trackedEntries.map((x) => x.event)),
      "text/calendar;charset=utf-8"
    );
  };

  const handleExportCsv = () => {
    if (trackedEntries.length === 0) return;
    downloadFile(
      "circuit-my-events.csv",
      buildCsvContent(trackedEntries.map((x) => x.event)),
      "text/csv;charset=utf-8"
    );
  };

  return (
    <section className="space-y-6 animate-panel">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--ink)]">My Event Pipeline</h2>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {trackedEntries.length} tracked {trackedEntries.length === 1 ? "event" : "events"} stored in this browser
            {trackedPrizeSum > 0
              ? ` · ${formatUsd(trackedPrizeSum)} combined published prize pools`
              : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={trackedEntries.length === 0}
            onClick={handleExportIcs}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            Export .ics
          </button>
          <button
            type="button"
            disabled={trackedEntries.length === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Backup JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Restore
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJson(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Compare matrix */}
      {compareEvents.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
              <GitCompareArrows className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              Side-by-Side Comparison ({compareEvents.length}/3)
            </h3>
            <button
              type="button"
              onClick={() => compareEvents.forEach((e) => onToggleCompare(e.id))}
              className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] underline"
            >
              Clear compare
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/50">
                  <th className="py-2.5 px-4 text-xs font-medium text-[var(--ink-muted)] w-32">Field</th>
                  {compareEvents.map((ev) => (
                    <th key={ev.id} className="py-2.5 px-4 font-semibold text-[var(--ink)] min-w-[200px]">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          className="text-left hover:text-[var(--accent)]"
                        >
                          {ev.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleCompare(ev.id)}
                          aria-label={`Remove ${ev.title} from comparison`}
                          className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                <tr>
                  <td className="py-2.5 px-4 text-xs text-[var(--ink-muted)]">Dates</td>
                  {compareEvents.map((ev) => (
                    <td key={ev.id} className="py-2.5 px-4 font-mono-num text-xs text-[var(--ink)]">
                      {formatEventDateRange(ev.startDate, ev.endDate)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-xs text-[var(--ink-muted)]">Location</td>
                  {compareEvents.map((ev) => (
                    <td key={ev.id} className="py-2.5 px-4 text-xs text-[var(--ink)]">
                      {ev.city}
                      {ev.country !== "Global" ? `, ${ev.country}` : ""} ({MODE_LABELS[ev.mode]})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-xs text-[var(--ink-muted)]">Prize Pool</td>
                  {compareEvents.map((ev) => (
                    <td key={ev.id} className="py-2.5 px-4 font-mono-num text-xs font-medium text-[var(--accent)]">
                      {ev.prizeDisplay}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-xs text-[var(--ink-muted)]">Organizer</td>
                  {compareEvents.map((ev) => (
                    <td key={ev.id} className="py-2.5 px-4 text-xs text-[var(--ink)]">
                      {ev.organizer}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-xs text-[var(--ink-muted)]">Tracks</td>
                  {compareEvents.map((ev) => (
                    <td key={ev.id} className="py-2.5 px-4 text-xs text-[var(--ink-secondary)]">
                      {ev.tracks.join(", ")}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {trackedEntries.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
          <p className="text-base font-semibold text-[var(--ink)]">No events tracked yet</p>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)] max-w-md mx-auto">
            Open any hackathon, summit, or meetup in the Atlas and pick a stage (Watching, Registered, Team Forming, Submitted) to track deadlines, notes, and preparation checklists here.
          </p>
          <button
            type="button"
            onClick={onBrowseAtlas}
            className="mt-5 min-h-[44px] rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            Browse Global Atlas
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {STAGE_ORDER.map((stage) => {
            const items = trackedEntries.filter((x) => x.record.stage === stage);
            return (
              <div
                key={stage}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/40 p-3 flex flex-col gap-2.5 min-h-[220px]"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                    {STAGE_LABELS[stage]}
                  </h3>
                  <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="px-1 py-4 text-xs text-[var(--ink-muted)]">None in this stage.</p>
                ) : (
                  items.map(({ event, record }) => {
                    const cd = getCountdownLabel(event.startDate, event.endDate);
                    const doneChecks = Object.values(record.checklist).filter(Boolean).length;
                    return (
                      <article
                        key={event.id}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectEvent(event)}
                          className="text-left text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)] leading-snug block w-full"
                        >
                          {event.title}
                        </button>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {event.city} · {cd.text}
                        </p>
                        {event.prizeDisplay && event.prizePoolUsd && (
                          <p className="text-xs font-mono-num font-medium text-[var(--accent)]">
                            {event.prizeDisplay}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border)]">
                          <span className="text-[11px] font-mono-num text-[var(--ink-muted)]">
                            {doneChecks}/5 checks
                          </span>
                          <select
                            aria-label={`Change stage for ${event.title}`}
                            value={record.stage}
                            onChange={(e) => {
                              const val = e.target.value;
                              onUpdateStage(event.id, val === "remove" ? null : (val as TrackerStage));
                            }}
                            className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-[11px] text-[var(--ink)]"
                          >
                            {STAGE_ORDER.map((s) => (
                              <option key={s} value={s}>
                                {STAGE_LABELS[s]}
                              </option>
                            ))}
                            <option value="remove">Untrack</option>
                          </select>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
