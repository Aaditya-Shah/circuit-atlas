"use client";

import { useEffect, useState } from "react";
import { Link2, Loader2, Plus, X } from "lucide-react";
import { resolveCountryMeta } from "@/lib/countries";
import type { CircuitEvent, EventCategory, EventMode, EventSource } from "@/lib/types";
import { CATEGORY_LABELS, MODE_LABELS } from "@/lib/types";

interface AddEventModalProps {
  open: boolean;
  onClose: () => void;
  onAddEvent: (event: CircuitEvent) => void;
}

export function AddEventModal({ open, onClose, onAddEvent }: AddEventModalProps) {
  const [tab, setTab] = useState<"import" | "manual">("import");
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<EventCategory>("hackathon");
  const [mode, setMode] = useState<EventMode>("in-person");
  const [country, setCountry] = useState("United States");
  const [city, setCity] = useState("");
  const [venue, setVenue] = useState("");
  const [startDate, setStartDate] = useState("2027-02-15");
  const [endDate, setEndDate] = useState("2027-02-17");
  const [prizeUsd, setPrizeUsd] = useState("");
  const [prizeDisplay, setPrizeDisplay] = useState("");
  const [organizer, setOrganizer] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [swagInfo, setSwagInfo] = useState("");
  const [url, setUrl] = useState("");
  const [tracks, setTracks] = useState("AI, Startups");
  const [summary, setSummary] = useState("");
  const [source, setSource] = useState<EventSource>("manual");
  const [sourceLabel, setSourceLabel] = useState("Custom Entry");
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const resetForm = () => {
    setImportUrl("");
    setImportError(null);
    setImportSuccess(null);
    setTitle("");
    setCity("");
    setVenue("");
    setPrizeUsd("");
    setPrizeDisplay("");
    setOrganizer("");
    setContactEmail("");
    setSwagInfo("");
    setUrl("");
    setSummary("");
    setSource("manual");
    setSourceLabel("Custom Entry");
    setImageUrl(undefined);
    setFormError(null);
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImportSuccess(null);
    const trimmed = importUrl.trim();
    if (!trimmed) {
      setImportError("Paste a Luma, Devpost, DoraHacks, Eventbrite, or conference URL.");
      return;
    }
    setImporting(true);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as {
        error?: string;
        draft?: {
          title: string;
          summary: string;
          startDate: string;
          endDate: string;
          mode: EventMode;
          country: string;
          city: string;
          venue?: string;
          organizer: string;
          contactEmail?: string;
          source: EventSource;
          sourceLabel: string;
          url: string;
          imageUrl?: string;
        };
      };
      if (!res.ok || !data.draft) {
        setImportError(data.error || "Could not parse event details from that URL.");
        return;
      }
      const d = data.draft;
      setTitle(d.title);
      setSummary(d.summary);
      setStartDate(d.startDate);
      setEndDate(d.endDate);
      setMode(d.mode);
      setCountry(d.country);
      setCity(d.city);
      setVenue(d.venue || "");
      setOrganizer(d.organizer);
      if (d.contactEmail) setContactEmail(d.contactEmail);
      setSource(d.source);
      setSourceLabel(d.sourceLabel);
      setUrl(d.url);
      setImageUrl(d.imageUrl);
      setImportSuccess("Event metadata extracted. Review the fields below and save.");
      setTab("manual");
    } catch {
      setImportError("Network error while fetching URL. You can enter details manually.");
    } finally {
      setImporting(false);
    }
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError("Event title is required.");
      return;
    }
    if (!url.trim() || !/^https?:\/\//i.test(url.trim())) {
      setFormError("Enter a valid official URL starting with https:// or http://.");
      return;
    }
    const meta =
      mode === "virtual"
        ? { country: "Global", countryCode: "GLB", region: "Global" as const }
        : resolveCountryMeta(country);
    const numPrize = prizeUsd.trim() ? Number(prizeUsd.replace(/[^0-9.]/g, "")) : null;
    const validPrize =
      numPrize != null && Number.isFinite(numPrize) && numPrize > 0 ? Math.round(numPrize) : null;

    const newEvent: CircuitEvent = {
      id: `custom-${Date.now()}`,
      title: title.trim(),
      category,
      mode,
      region: meta.region,
      country: meta.country,
      countryCode: meta.countryCode,
      city: mode === "virtual" ? "Online" : city.trim() || "TBA",
      venue: venue.trim() || undefined,
      startDate,
      endDate: endDate || startDate,
      prizePoolUsd: validPrize,
      prizeDisplay:
        prizeDisplay.trim() ||
        (validPrize != null ? `$${validPrize.toLocaleString("en-US")}` : "TBA"),
      isFree: null,
      priceDisplay: "See official page",
      perks: [],
      swagInfo: swagInfo.trim() || "Check official event page for swag, meals, and perks.",
      organizer: organizer.trim() || "Community Organizer",
      contactEmail: contactEmail.trim() || undefined,
      organizerLinks:
        contactEmail.trim()
          ? { email: contactEmail.trim(), website: url.trim() }
          : { website: url.trim() },
      hosts: [{ name: organizer.trim() || "Community Organizer", role: "Organizer" }],
      tracks: tracks
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6),
      audience: ["Builders", "Founders"],
      source,
      sourceLabel,
      isLive: source === "luma" || source === "devpost" || source === "imported",
      url: url.trim(),
      imageUrl,
      summary: summary.trim() || "Custom event added to your Circuit tracker.",
      status: "upcoming",
      addedAt: new Date().toISOString().slice(0, 10),
    };
    onAddEvent(newEvent);
    resetForm();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-event-modal-title"
    >
      <div
        className="absolute inset-0 bg-black/45 animate-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl animate-panel">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[var(--surface)] border-b border-[var(--border)]">
          <div>
            <h2 id="add-event-modal-title" className="text-lg font-semibold text-[var(--ink)]">
              Add Event or Hackathon
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Import directly from any public URL or enter details manually. Saved locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="px-5 pt-4 flex gap-2 border-b border-[var(--border)]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "import"}
            onClick={() => setTab("import")}
            className={`inline-flex min-h-[42px] items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors ${
              tab === "import"
                ? "border-[var(--accent)] text-[var(--accent)]"
                : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink)]"
            }`}
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
            Import from URL
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "manual"}
            onClick={() => setTab("manual")}
            className={`inline-flex min-h-[42px] items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors ${
              tab === "manual"
                ? "border-[var(--accent)] text-[var(--accent)]"
                : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink)]"
            }`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Details Form
          </button>
        </div>

        <div className="p-5">
          {tab === "import" ? (
            <form onSubmit={handleImport} className="space-y-4">
              <div>
                <label
                  htmlFor="import-url-input"
                  className="block text-sm font-medium text-[var(--ink)] mb-1.5"
                >
                  Public event URL
                </label>
                <input
                  id="import-url-input"
                  type="url"
                  required
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://lu.ma/your-event or https://your-hackathon.devpost.com"
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <p className="mt-2 text-xs text-[var(--ink-muted)]">
                  Reads OpenGraph and JSON-LD Event metadata from Luma, Devpost, DoraHacks, Eventbrite, or official conference sites.
                </p>
              </div>
              {importError && (
                <p
                  role="alert"
                  className="rounded-lg border border-[var(--status-soon)]/40 bg-[var(--status-soon-bg)] px-3 py-2 text-xs text-[var(--status-soon)]"
                >
                  {importError}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTab("manual")}
                  className="min-h-[44px] rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                >
                  Enter manually
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                >
                  {importing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  {importing ? "Fetching metadata..." : "Fetch Event Details"}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveManual} className="space-y-4">
              {importSuccess && (
                <p className="rounded-lg border border-[var(--status-live)]/40 bg-[var(--status-live-bg)] px-3 py-2 text-xs text-[var(--status-live)]">
                  {importSuccess}
                </p>
              )}
              {formError && (
                <p
                  role="alert"
                  className="rounded-lg border border-[var(--status-soon)]/40 bg-[var(--status-soon-bg)] px-3 py-2 text-xs text-[var(--status-soon)]"
                >
                  {formError}
                </p>
              )}

              <div>
                <label htmlFor="ev-title" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Title *
                </label>
                <input
                  id="ev-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Event or hackathon name"
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-cat" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Category
                  </label>
                  <select
                    id="ev-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EventCategory)}
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ev-mode" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Format
                  </label>
                  <select
                    id="ev-mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as EventMode)}
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  >
                    {Object.entries(MODE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {mode !== "virtual" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ev-country" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Country
                    </label>
                    <input
                      id="ev-country"
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="Country name"
                      className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-city" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      City
                    </label>
                    <input
                      id="ev-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City name"
                      className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-start" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Start Date
                  </label>
                  <input
                    id="ev-start"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label htmlFor="ev-end" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    End Date
                  </label>
                  <input
                    id="ev-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-prize" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Prize Pool (USD, optional)
                  </label>
                  <input
                    id="ev-prize"
                    type="number"
                    min="0"
                    value={prizeUsd}
                    onChange={(e) => setPrizeUsd(e.target.value)}
                    placeholder="e.g. 25000"
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)] font-mono-num"
                  />
                </div>
                <div>
                  <label htmlFor="ev-org" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Organizer / Host
                  </label>
                  <input
                    id="ev-org"
                    type="text"
                    value={organizer}
                    onChange={(e) => setOrganizer(e.target.value)}
                    placeholder="Host organization"
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-url" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Official URL *
                </label>
                <input
                  id="ev-url"
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                />
              </div>

              <div>
                <label htmlFor="ev-tracks" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Tracks / Tags (comma-separated)
                </label>
                <input
                  id="ev-tracks"
                  type="text"
                  value={tracks}
                  onChange={(e) => setTracks(e.target.value)}
                  placeholder="AI, Web3, Fintech"
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-email" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Contact Email (optional)
                  </label>
                  <input
                    id="ev-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="team@organizer.com"
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label htmlFor="ev-swag" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Swag / Perks (optional)
                  </label>
                  <input
                    id="ev-swag"
                    type="text"
                    value={swagInfo}
                    onChange={(e) => setSwagInfo(e.target.value)}
                    placeholder="e.g. Meals, travel grants, API credits"
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-summary" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Summary
                </label>
                <textarea
                  id="ev-summary"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Short description of tracks, eligibility, or startup focus"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                >
                  Save to Tracker
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
