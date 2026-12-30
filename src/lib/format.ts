import type { CircuitEvent } from "./types";

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function formatUsd(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return "TBA";
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1)}M`;
  }
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function formatEventDateRange(
  startIso: string,
  endIso?: string,
  short = false
): string {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return startIso;

  const opts: Intl.DateTimeFormatOptions = short
    ? { month: "short", day: "numeric", timeZone: "UTC" }
    : { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" };

  if (!endIso) {
    return new Intl.DateTimeFormat("en-US", opts).format(start);
  }
  const end = new Date(endIso);
  if (Number.isNaN(end.getTime())) {
    return new Intl.DateTimeFormat("en-US", opts).format(start);
  }

  const sameDay =
    start.getUTCFullYear() === end.getUTCFullYear() &&
    start.getUTCMonth() === end.getUTCMonth() &&
    start.getUTCDate() === end.getUTCDate();
  if (sameDay) {
    return new Intl.DateTimeFormat("en-US", opts).format(start);
  }
  const sameMonth =
    start.getUTCFullYear() === end.getUTCFullYear() &&
    start.getUTCMonth() === end.getUTCMonth();

  if (sameMonth) {
    const month = new Intl.DateTimeFormat("en-US", {
      month: "short",
      timeZone: "UTC",
    }).format(start);
    return short
      ? `${month} ${start.getUTCDate()}-${end.getUTCDate()}`
      : `${month} ${start.getUTCDate()}-${end.getUTCDate()}, ${start.getUTCFullYear()}`;
  }
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  if (sameYear && !short) {
    const s = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(start);
    const e = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(end);
    return `${s} to ${e}`;
  }
  const fmt = new Intl.DateTimeFormat("en-US", opts);
  return `${fmt.format(start)} to ${fmt.format(end)}`;
}

export function getCountdownLabel(
  startIso: string,
  endIso?: string,
  nowMs: number = Date.now()
): { text: string; urgency: "live" | "soon" | "upcoming" | "ended" } {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : start + 86_400_000;
  if (Number.isNaN(start)) return { text: "Date TBA", urgency: "upcoming" };

  if (nowMs >= start && nowMs <= end) {
    const daysLeft = Math.ceil((end - nowMs) / 86_400_000);
    return {
      text: daysLeft <= 1 ? "Ends today" : `Live, ${daysLeft}d left`,
      urgency: "live",
    };
  }
  if (nowMs > end) {
    return { text: "Ended", urgency: "ended" };
  }
  const diffDays = Math.ceil((start - nowMs) / 86_400_000);
  if (diffDays <= 1) return { text: "Starts tomorrow", urgency: "soon" };
  if (diffDays <= 14) return { text: `In ${diffDays} days`, urgency: "soon" };
  if (diffDays <= 60) return { text: `In ${Math.round(diffDays / 7)} weeks`, urgency: "upcoming" };
  const months = Math.round(diffDays / 30);
  return { text: `In ${months} mo`, urgency: "upcoming" };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "20270101";
  return d.toISOString().replace(/[-:]/g, "").slice(0, 8);
}

export function buildIcsContent(events: CircuitEvent[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Circuit//Global Event & Hackathon Atlas//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const ev of events) {
    const start = toIcsDate(ev.startDate);
    const endDateObj = ev.endDate ? new Date(ev.endDate) : new Date(ev.startDate);
    endDateObj.setUTCDate(endDateObj.getUTCDate() + 1);
    const end = toIcsDate(endDateObj.toISOString());
    const loc =
      ev.mode === "virtual"
        ? "Online"
        : [ev.venue, ev.city, ev.country].filter(Boolean).join(", ");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.id}@circuit-atlas`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escapeIcsText(ev.title)}`,
      `LOCATION:${escapeIcsText(loc)}`,
      `DESCRIPTION:${escapeIcsText(
        `${ev.summary}\nPrize: ${ev.prizeDisplay}\nOrganizer: ${ev.organizer}\nLink: ${ev.url}`
      )}`,
      `URL:${ev.url}`,
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildCsvContent(events: CircuitEvent[]): string {
  const headers = [
    "Title",
    "Category",
    "Mode",
    "Country",
    "City",
    "Start Date",
    "End Date",
    "Prize Display",
    "Prize USD",
    "Organizer",
    "Source",
    "Tracks",
    "URL",
  ];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = events.map((ev) =>
    [
      ev.title,
      ev.category,
      ev.mode,
      ev.country,
      ev.city,
      ev.startDate,
      ev.endDate || "",
      ev.prizeDisplay,
      ev.prizePoolUsd != null ? String(ev.prizePoolUsd) : "",
      ev.organizer,
      ev.sourceLabel,
      ev.tracks.join(" | "),
      ev.url,
    ]
      .map(esc)
      .join(",")
  );
  return [headers.map(esc).join(","), ...rows].join("\n");
}
