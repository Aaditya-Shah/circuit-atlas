"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Calendar,
  Compass,
  ExternalLink,
  Filter,
  GitCompareArrows,
  Globe,
  ImageDown,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
  Table2,
  Users,
  X,
} from "lucide-react";
import type {
  ActiveView,
  AtlasDisplayMode,
  CircuitEvent,
  EventCategory,
  EventMode,
  EventsApiResponse,
  EventSource,
  SourceHealth,
  TrackedChecklist,
  TrackedRecord,
  TrackerStage,
} from "@/lib/types";
import {
  CATEGORY_LABELS,
  MODE_LABELS,
  SOURCE_LABELS,
  STAGE_LABELS,
} from "@/lib/types";
import {
  buildIcsContent,
  downloadFile,
  formatEventDateRange,
  formatUsd,
  getCountdownLabel,
  isSafeHttpUrl,
} from "@/lib/format";
import { LUMA_CITY_HUBS } from "@/lib/countries";
import { EventThumbnail, SafeAvatar } from "./SafeMedia";
import { WorldAtlasMap } from "./WorldAtlasMap";
import { EventDetailDrawer } from "./EventDetailDrawer";
import { AddEventModal } from "./AddEventModal";
import { CommandPalette } from "./CommandPalette";
import { PeopleDirectory } from "./PeopleDirectory";
import { TrackerPipeline } from "./TrackerPipeline";
import { CalendarTimeline } from "./CalendarTimeline";

const STORAGE_TRACKED = "circuit-tracked-v1";
const STORAGE_CUSTOM = "circuit-custom-events-v1";
const STORAGE_THEME = "circuit-theme";

const DEFAULT_CHECKLIST: TrackedChecklist = {
  registered: false,
  travel: false,
  team: false,
  pitch: false,
  submitted: false,
};

interface CircuitAppProps {
  initialData: EventsApiResponse;
}

type SortKey =
  | "soonest"
  | "prize"
  | "deadline"
  | "contacts"
  | "images"
  | "city"
  | "title";

type TimeWindow = "all" | "open" | "30d" | "q1-2027" | "q2-2027" | "h2-2027";
type ContactScope = "all" | "any-social" | "email";

export function CircuitApp({ initialData }: CircuitAppProps) {
  const [serverEvents, setServerEvents] = useState<CircuitEvent[]>(initialData.events);
  const [customEvents, setCustomEvents] = useState<CircuitEvent[]>([]);
  const [sources, setSources] = useState<SourceHealth[]>(initialData.sources);
  const [syncedAt, setSyncedAt] = useState<string>(initialData.syncedAt);
  const [syncing, setSyncing] = useState(false);
  const [loadingCitySlug, setLoadingCitySlug] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showSources, setShowSources] = useState(false);

  const [view, setView] = useState<ActiveView>("atlas");
  const [displayMode, setDisplayMode] = useState<AtlasDisplayMode>("feed");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Filter state
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<EventCategory | "all">("all");
  const [mode, setMode] = useState<EventMode | "all">("all");
  const [region, setRegion] = useState("all");
  const [country, setCountry] = useState("all");
  const [city, setCity] = useState("all");
  const [sourceFilter, setSourceFilter] = useState<EventSource | "all">("all");
  const [organizerFilter, setOrganizerFilter] = useState("all");
  const [hasPrizeOnly, setHasPrizeOnly] = useState(false);
  const [minPrize, setMinPrize] = useState(0);
  const [freeOnly, setFreeOnly] = useState(false);
  const [hasImageOnly, setHasImageOnly] = useState(false);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>("all");
  const [perkFilter, setPerkFilter] = useState("all");
  const [contactScope, setContactScope] = useState<ContactScope>("all");
  const [sortBy, setSortBy] = useState<SortKey>("soonest");
  const [enrichingBatch, setEnrichingBatch] = useState(false);

  // Interactive selections
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [tracked, setTracked] = useState<Record<string, TrackedRecord>>({});
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => new Date(initialData.syncedAt).getTime());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Hydrate persisted state from localStorage
  useEffect(() => {
    setNowMs(Date.now());
    try {
      const savedTracked = localStorage.getItem(STORAGE_TRACKED);
      if (savedTracked) setTracked(JSON.parse(savedTracked));
      const savedCustom = localStorage.getItem(STORAGE_CUSTOM);
      if (savedCustom) setCustomEvents(JSON.parse(savedCustom));
      setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, []);

  // Persist tracked + custom events
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TRACKED, JSON.stringify(tracked));
    } catch {
      // ignore quota errors
    }
  }, [tracked]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(customEvents));
    } catch {
      // ignore quota errors
    }
  }, [customEvents]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const typing = tag === "input" || tag === "textarea" || tag === "select";
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "/" && !typing && !addModalOpen && !selectedEventId) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addModalOpen, selectedEventId]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem(STORAGE_THEME, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const refreshLiveFeeds = useCallback(async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch("/api/events", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as EventsApiResponse;
      setServerEvents(data.events);
      setSources(data.sources);
      setSyncedAt(data.syncedAt);
      showToast(
        data.liveCount > 0
          ? `Synced ${data.liveCount} live + ${data.directoryCount} verified events.`
          : "Refreshed verified directory (live feeds limited)."
      );
    } catch {
      setSyncError("Could not reach /api/events right now. Showing last loaded schedule.");
    } finally {
      setSyncing(false);
    }
  }, [showToast]);

  const handleLoadLiveCity = useCallback(
    async (slug: string) => {
      if (!slug) return;
      const hub = LUMA_CITY_HUBS.find((h) => h.slug === slug);
      if (!hub) return;
      setLoadingCitySlug(slug);
      try {
        const res = await fetch(`/api/city?slug=${encodeURIComponent(slug)}`);
        const data = (await res.json()) as { events?: CircuitEvent[]; error?: string };
        if (!res.ok || !Array.isArray(data.events)) {
          showToast(data.error || `Could not load ${hub.city} live feed.`);
          return;
        }
        setServerEvents((prev) => {
          const seen = new Set(prev.map((e) => e.id));
          const merged = [...prev];
          for (const ev of data.events || []) {
            if (!seen.has(ev.id)) {
              seen.add(ev.id);
              merged.push(ev);
            }
          }
          return merged;
        });
        setRegion(hub.region);
        setCountry(hub.country);
        setCity(hub.city);
        showToast(`Loaded ${data.events.length} live events in ${hub.city}.`);
      } catch {
        showToast(`Network error loading ${hub.city}.`);
      } finally {
        setLoadingCitySlug(null);
      }
    },
    [showToast]
  );

  const allEvents = useMemo(() => {
    const seen = new Set<string>();
    const out: CircuitEvent[] = [];
    for (const ev of [...customEvents, ...serverEvents]) {
      if (seen.has(ev.id)) continue;
      seen.add(ev.id);
      out.push(ev);
    }
    return out;
  }, [customEvents, serverEvents]);

  // Derived filter options strictly from real dataset
  const regionOptions = useMemo(() => {
    const s = new Set<string>();
    allEvents.forEach((e) => s.add(e.region));
    return Array.from(s).sort();
  }, [allEvents]);

  const countryOptions = useMemo(() => {
    const s = new Set<string>();
    allEvents.forEach((e) => {
      if (region === "all" || e.region === region) s.add(e.country);
    });
    return Array.from(s).sort();
  }, [allEvents, region]);

  const cityOptions = useMemo(() => {
    const s = new Set<string>();
    allEvents.forEach((e) => {
      if (
        (region === "all" || e.region === region) &&
        (country === "all" || e.country === country)
      ) {
        s.add(e.city);
      }
    });
    return Array.from(s).sort();
  }, [allEvents, region, country]);

  const sourceOptions = useMemo(() => {
    const s = new Set<EventSource>();
    allEvents.forEach((e) => s.add(e.source));
    return Array.from(s);
  }, [allEvents]);

  const perkOptions = useMemo(() => {
    const s = new Set<string>();
    allEvents.forEach((e) => e.perks.forEach((p) => s.add(p)));
    return Array.from(s).sort();
  }, [allEvents]);

  const countContacts = (ev: CircuitEvent): number => {
    let n = 0;
    if (ev.contactEmail || ev.organizerLinks?.email) n += 2;
    if (ev.organizerLinks?.linkedin || ev.hosts.some((h) => h.links?.linkedin)) n += 1;
    if (ev.organizerLinks?.twitter || ev.hosts.some((h) => h.links?.twitter)) n += 1;
    if (ev.organizerLinks?.website) n += 1;
    return n;
  };

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allEvents.filter((ev) => {
      if (category !== "all" && ev.category !== category) return false;
      if (mode !== "all" && ev.mode !== mode) return false;
      if (region !== "all" && ev.region !== region) return false;
      if (country !== "all" && ev.country !== country) return false;
      if (city !== "all" && ev.city !== city) return false;
      if (sourceFilter !== "all" && ev.source !== sourceFilter) return false;
      if (organizerFilter !== "all" && ev.organizer !== organizerFilter) return false;
      if (hasPrizeOnly && !(ev.prizePoolUsd && ev.prizePoolUsd > 0)) return false;
      if (minPrize > 0 && (ev.prizePoolUsd || 0) < minPrize) return false;
      if (freeOnly && ev.isFree !== true) return false;
      if (hasImageOnly && !ev.imageUrl) return false;
      if (perkFilter !== "all" && !ev.perks.includes(perkFilter)) return false;
      if (contactScope === "email" && !(ev.contactEmail || ev.organizerLinks?.email)) return false;
      if (contactScope === "any-social" && countContacts(ev) === 0) return false;
      if (timeWindow !== "all") {
        const s = new Date(ev.startDate).getTime();
        const e = ev.endDate ? new Date(ev.endDate).getTime() : s;
        if (timeWindow === "open") {
          const cd = getCountdownLabel(ev.startDate, ev.endDate, nowMs);
          if (ev.status !== "open" && cd.urgency !== "live" && cd.urgency !== "soon") return false;
        } else if (timeWindow === "30d") {
          if (s > nowMs + 30 * 86_400_000 || e < nowMs) return false;
        } else if (timeWindow === "q1-2027") {
          if (s < Date.UTC(2027, 0, 1) || s > Date.UTC(2027, 2, 31, 23, 59)) return false;
        } else if (timeWindow === "q2-2027") {
          if (s < Date.UTC(2027, 3, 1) || s > Date.UTC(2027, 5, 30, 23, 59)) return false;
        } else if (timeWindow === "h2-2027") {
          if (s < Date.UTC(2027, 6, 1) || s > Date.UTC(2027, 11, 31, 23, 59)) return false;
        }
      }
      if (q) {
        const hay = `${ev.title} ${ev.city} ${ev.country} ${ev.region} ${ev.organizer} ${ev.summary} ${ev.perks.join(" ")} ${ev.tracks.join(" ")} ${ev.hosts.map((h) => h.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "prize") return (b.prizePoolUsd || 0) - (a.prizePoolUsd || 0);
      if (sortBy === "contacts") return countContacts(b) - countContacts(a);
      if (sortBy === "images") return (b.imageUrl ? 1 : 0) - (a.imageUrl ? 1 : 0);
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "city") return a.city.localeCompare(b.city);
      if (sortBy === "deadline") {
        const da = new Date(a.registrationDeadline || a.endDate || a.startDate).getTime();
        const db = new Date(b.registrationDeadline || b.endDate || b.startDate).getTime();
        return da - db;
      }
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    });
    return sorted;
  }, [
    allEvents,
    search,
    category,
    mode,
    region,
    country,
    city,
    sourceFilter,
    organizerFilter,
    hasPrizeOnly,
    minPrize,
    freeOnly,
    hasImageOnly,
    timeWindow,
    perkFilter,
    contactScope,
    sortBy,
    nowMs,
  ]);

  // Honest real-time summary computed strictly from actual records
  const summaryStats = useMemo(() => {
    const countries = new Set<string>();
    const cities = new Set<string>();
    let prizeTotal = 0;
    for (const ev of allEvents) {
      if (ev.country !== "Global") countries.add(ev.country);
      if (ev.mode !== "virtual" && ev.city !== "Online") cities.add(ev.city);
      if (ev.prizePoolUsd) prizeTotal += ev.prizePoolUsd;
    }
    return {
      total: allEvents.length,
      countries: countries.size,
      cities: cities.size,
      prizeTotal,
      liveCount: allEvents.filter((e) => e.isLive).length,
    };
  }, [allEvents]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (category !== "all") n++;
    if (mode !== "all") n++;
    if (region !== "all") n++;
    if (country !== "all") n++;
    if (city !== "all") n++;
    if (sourceFilter !== "all") n++;
    if (organizerFilter !== "all") n++;
    if (hasPrizeOnly) n++;
    if (minPrize > 0) n++;
    if (freeOnly) n++;
    if (hasImageOnly) n++;
    if (timeWindow !== "all") n++;
    if (perkFilter !== "all") n++;
    if (contactScope !== "all") n++;
    return n;
  }, [
    category,
    mode,
    region,
    country,
    city,
    sourceFilter,
    organizerFilter,
    hasPrizeOnly,
    minPrize,
    freeOnly,
    hasImageOnly,
    timeWindow,
    perkFilter,
    contactScope,
  ]);

  const resetFilters = () => {
    setSearch("");
    setCategory("all");
    setMode("all");
    setRegion("all");
    setCountry("all");
    setCity("all");
    setSourceFilter("all");
    setOrganizerFilter("all");
    setHasPrizeOnly(false);
    setMinPrize(0);
    setFreeOnly(false);
    setHasImageOnly(false);
    setTimeWindow("all");
    setPerkFilter("all");
    setContactScope("all");
    setSortBy("soonest");
  };

  const handleEnrichEvent = useCallback((eventId: string, patch: Partial<CircuitEvent>) => {
    setServerEvents((prev) =>
      prev.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev))
    );
    setCustomEvents((prev) =>
      prev.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev))
    );
  }, []);

  const handleExtractMissingCovers = useCallback(async () => {
    const missing = filteredEvents.filter((e) => !e.imageUrl).slice(0, 8);
    if (missing.length === 0) {
      showToast("All visible events already have cover thumbnails.");
      return;
    }
    setEnrichingBatch(true);
    let updated = 0;
    try {
      const results = await Promise.allSettled(
        missing.map(async (ev) => {
          const res = await fetch(`/api/extract?url=${encodeURIComponent(ev.url)}`);
          const data = (await res.json()) as {
            imageUrl?: string | null;
            logoUrl?: string | null;
            email?: string | null;
            perks?: string[];
          };
          const patch: Partial<CircuitEvent> = {};
          if (data.imageUrl) patch.imageUrl = data.imageUrl;
          if (data.logoUrl && !ev.organizerLogoUrl) patch.organizerLogoUrl = data.logoUrl;
          if (data.email && !ev.contactEmail) patch.contactEmail = data.email;
          if (data.perks && data.perks.length > 0) {
            patch.perks = Array.from(new Set([...ev.perks, ...data.perks]));
          }
          if (Object.keys(patch).length > 0) {
            handleEnrichEvent(ev.id, patch);
            if (data.imageUrl) updated += 1;
          }
        })
      );
      void results;
      showToast(
        updated > 0
          ? `Extracted ${updated} live cover image${updated === 1 ? "" : "s"} & logos.`
          : "Checked visible sites; some blocked automated image extraction."
      );
    } finally {
      setEnrichingBatch(false);
    }
  }, [filteredEvents, handleEnrichEvent, showToast]);

  // Featured flagship + closing-soon strip (breaks uniform card grid!)
  const showSpotlight =
    view === "atlas" &&
    displayMode === "feed" &&
    !search.trim() &&
    activeFilterCount === 0 &&
    filteredEvents.length >= 4;

  const spotlightEvent = useMemo(() => {
    if (!showSpotlight) return null;
    return [...filteredEvents].sort(
      (a, b) => (b.prizePoolUsd || 0) - (a.prizePoolUsd || 0)
    )[0];
  }, [filteredEvents, showSpotlight]);

  const spotlightSide = useMemo(() => {
    if (!showSpotlight || !spotlightEvent) return [];
    return [...filteredEvents]
      .filter(
        (e) =>
          e.id !== spotlightEvent.id &&
          e.status === "open" &&
          getCountdownLabel(e.startDate, e.endDate, nowMs).urgency !== "ended" &&
          (e.prizePoolUsd || 0) > 0
      )
      .sort((a, b) => (b.prizePoolUsd || 0) - (a.prizePoolUsd || 0))
      .slice(0, 2);
  }, [filteredEvents, spotlightEvent, showSpotlight, nowMs]);

  const mainFeedEvents = useMemo(() => {
    if (!showSpotlight || !spotlightEvent) return filteredEvents;
    const skip = new Set([spotlightEvent.id, ...spotlightSide.map((s) => s.id)]);
    return filteredEvents.filter((e) => !skip.has(e.id));
  }, [filteredEvents, showSpotlight, spotlightEvent, spotlightSide]);

  const selectedEvent = useMemo(
    () => allEvents.find((e) => e.id === selectedEventId) || null,
    [allEvents, selectedEventId]
  );

  // Tracker actions
  const handleUpdateStage = useCallback(
    (eventId: string, stage: TrackerStage | null) => {
      setTracked((prev) => {
        const next = { ...prev };
        if (stage === null) {
          delete next[eventId];
          showToast("Removed from My Tracker.");
        } else {
          const existing = next[eventId];
          next[eventId] = {
            eventId,
            stage,
            notes: existing?.notes || "",
            checklist: existing?.checklist || { ...DEFAULT_CHECKLIST },
            updatedAt: new Date().toISOString(),
          };
          showToast(`Marked as ${STAGE_LABELS[stage]}.`);
        }
        return next;
      });
    },
    [showToast]
  );

  const handleUpdateNotes = useCallback((eventId: string, notes: string) => {
    setTracked((prev) => {
      const existing = prev[eventId];
      if (!existing) return prev;
      return {
        ...prev,
        [eventId]: { ...existing, notes, updatedAt: new Date().toISOString() },
      };
    });
  }, []);

  const handleToggleChecklist = useCallback(
    (eventId: string, key: keyof TrackedChecklist) => {
      setTracked((prev) => {
        const existing = prev[eventId];
        if (!existing) return prev;
        return {
          ...prev,
          [eventId]: {
            ...existing,
            checklist: { ...existing.checklist, [key]: !existing.checklist[key] },
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const handleToggleCompare = useCallback(
    (eventId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(eventId)) return prev.filter((id) => id !== eventId);
        if (prev.length >= 3) {
          showToast("Compare supports up to 3 events at once.");
          return prev;
        }
        return [...prev, eventId];
      });
    },
    [showToast]
  );

  const handleAddEvent = useCallback(
    (ev: CircuitEvent) => {
      setCustomEvents((prev) => [ev, ...prev]);
      setTracked((prev) => ({
        ...prev,
        [ev.id]: {
          eventId: ev.id,
          stage: "watching",
          notes: "",
          checklist: { ...DEFAULT_CHECKLIST },
          updatedAt: new Date().toISOString(),
        },
      }));
      showToast(`Added "${ev.title}" to Atlas & Tracker.`);
    },
    [showToast]
  );

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      tracked,
      customEvents,
    };
    downloadFile(
      "circuit-tracker-backup.json",
      JSON.stringify(payload, null, 2),
      "application/json"
    );
    showToast("Backup downloaded.");
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        tracked?: Record<string, TrackedRecord>;
        customEvents?: CircuitEvent[];
      };
      if (parsed.tracked && typeof parsed.tracked === "object") {
        setTracked((prev) => ({ ...prev, ...parsed.tracked }));
      }
      if (Array.isArray(parsed.customEvents)) {
        setCustomEvents((prev) => {
          const ids = new Set(prev.map((x) => x.id));
          const merged = [...prev];
          for (const ev of parsed.customEvents || []) {
            if (ev?.id && !ids.has(ev.id)) merged.push(ev);
          }
          return merged;
        });
      }
      showToast("Tracker backup restored.");
    } catch {
      showToast("Invalid backup JSON file.");
    }
  };

  const trackedCount = Object.keys(tracked).length;

  const filterPanelContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          Filters
        </span>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs text-[var(--accent)] hover:underline"
          >
            Reset ({activeFilterCount})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
        <div>
          <label htmlFor="filter-region" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Region
          </label>
          <select
            id="filter-region"
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setCountry("all");
              setCity("all");
            }}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="all">All regions</option>
            {regionOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-country" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Country
          </label>
          <select
            id="filter-country"
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setCity("all");
            }}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="all">All countries</option>
            {countryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-city" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            City
          </label>
          <select
            id="filter-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="all">All cities</option>
            {cityOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-source" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Platform Source
          </label>
          <select
            id="filter-source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as EventSource | "all")}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="all">All sources</option>
            {sourceOptions.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-time" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Time Window
          </label>
          <select
            id="filter-time"
            value={timeWindow}
            onChange={(e) => setTimeWindow(e.target.value as TimeWindow)}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="all">All dates</option>
            <option value="open">Open / Soon</option>
            <option value="30d">Next 30 days</option>
            <option value="q1-2027">Q1 2027 (Jan-Mar)</option>
            <option value="q2-2027">Q2 2027 (Apr-Jun)</option>
            <option value="h2-2027">H2 2027 (Jul-Dec)</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-prize" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Minimum Prize
          </label>
          <select
            id="filter-prize"
            value={minPrize}
            onChange={(e) => setMinPrize(Number(e.target.value))}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value={0}>Any prize</option>
            <option value={5000}>$5,000+</option>
            <option value={15000}>$15,000+</option>
            <option value={50000}>$50,000+</option>
            <option value={100000}>$100,000+</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-perk" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Perks & Swag
          </label>
          <select
            id="filter-perk"
            value={perkFilter}
            onChange={(e) => setPerkFilter(e.target.value)}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="all">All perks</option>
            {perkOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-contact" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Organizer Contact
          </label>
          <select
            id="filter-contact"
            value={contactScope}
            onChange={(e) => setContactScope(e.target.value as ContactScope)}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="all">Any contact</option>
            <option value="any-social">Has Email / LinkedIn / X</option>
            <option value="email">Has public email</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-sort" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
            Sort By
          </label>
          <select
            id="filter-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)]"
          >
            <option value="soonest">Soonest first</option>
            <option value="prize">Highest prize pool</option>
            <option value="deadline">Closing deadline</option>
            <option value="contacts">Most contacts / DM links</option>
            <option value="images">Has cover image first</option>
            <option value="city">City (A to Z)</option>
            <option value="title">Title (A to Z)</option>
          </select>
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-[var(--border)]">
        <label className="flex items-center gap-2.5 text-sm text-[var(--ink)] py-1">
          <input
            type="checkbox"
            checked={hasPrizeOnly}
            onChange={(e) => setHasPrizeOnly(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          Published cash prizes only
        </label>
        <label className="flex items-center gap-2.5 text-sm text-[var(--ink)] py-1">
          <input
            type="checkbox"
            checked={freeOnly}
            onChange={(e) => setFreeOnly(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          Free entry only
        </label>
        <label className="flex items-center gap-2.5 text-sm text-[var(--ink)] py-1">
          <input
            type="checkbox"
            checked={hasImageOnly}
            onChange={(e) => setHasImageOnly(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          Has cover image only
        </label>
      </div>

      <div className="pt-3 border-t border-[var(--border)]">
        <label htmlFor="live-city-loader" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
          Load live Luma city (38 hubs)
        </label>
        <select
          id="live-city-loader"
          value={loadingCitySlug || ""}
          disabled={Boolean(loadingCitySlug)}
          onChange={(e) => handleLoadLiveCity(e.target.value)}
          className="w-full min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--ink)]"
        >
          <option value="">
            {loadingCitySlug ? "Loading live feed..." : "Pick any global city..."}
          </option>
          {LUMA_CITY_HUBS.map((h) => (
            <option key={h.slug} value={h.slug}>
              {h.city}, {h.country}
            </option>
          ))}
        </select>
      </div>

      {organizerFilter !== "all" && (
        <div className="flex items-center justify-between rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs">
          <span className="truncate font-medium text-[var(--accent)]">
            Org: {organizerFilter}
          </span>
          <button
            type="button"
            onClick={() => setOrganizerFilter("all")}
            aria-label="Clear organizer filter"
            className="text-[var(--accent)]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top sticky masthead (solid surface, zero glass stacking) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setView("atlas");
                resetFilters();
              }}
              className="flex items-center gap-2.5 text-[var(--ink)] shrink-0"
              aria-label="Circuit home"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.75" />
                <ellipse cx="12" cy="12" rx="4.5" ry="9.5" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="18.2" cy="6.8" r="2.6" fill="var(--accent)" />
              </svg>
              <span className="font-display text-lg font-bold tracking-tight">Circuit</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSources((v) => !v)}
              className="hidden xl:inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-mono-num text-[var(--ink-secondary)] hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
              title="Inspect live source sync status"
            >
              {summaryStats.liveCount > 0 ? "Live + Directory" : "Verified Directory"}
            </button>
          </div>

          {/* Primary Nav (desktop) */}
          <nav className="hidden lg:flex items-center gap-1 shrink-0" aria-label="Main views">
            {(
              [
                { id: "atlas", label: "Atlas", icon: Compass },
                { id: "people", label: "People & Orgs", icon: Users },
                { id: "tracker", label: "My Tracker", icon: Bookmark, badge: trackedCount },
                { id: "calendar", label: "Calendar", icon: Calendar },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  {item.label}
                  {"badge" in item && item.badge > 0 && (
                    <span
                      className={`font-mono-num text-[11px] rounded px-1.5 py-0.5 ${
                        active ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "bg-[var(--surface-subtle)] text-[var(--ink)]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command search (Ctrl+K)"
              className="hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)] whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Quick jump</span>
              <span className="font-mono-num text-[10px] border border-[var(--border)] rounded px-1 py-0.5">
                /
              </span>
            </button>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-sm font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Add Event</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile/tablet view nav strip */}
        <nav
          className="lg:hidden flex items-center gap-1.5 overflow-x-auto px-4 pb-2.5"
          aria-label="Mobile navigation"
        >
          {(
            [
              { id: "atlas", label: "Atlas" },
              { id: "people", label: "People" },
              { id: "tracker", label: trackedCount > 0 ? `Tracker (${trackedCount})` : "Tracker" },
              { id: "calendar", label: "Calendar" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`shrink-0 min-h-[38px] rounded-md px-3 text-xs font-medium transition-colors ${
                view === item.id
                  ? "bg-[var(--ink)] text-[var(--bg)]"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Source health collapsible drawer */}
        {showSources && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] animate-panel">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                {sources.map((s) => (
                  <div
                    key={s.source}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--ink)]">{s.label}</span>
                      <span
                        className="font-mono-num font-medium"
                        style={{
                          color:
                            s.status === "ok"
                              ? "var(--status-live)"
                              : s.status === "partial"
                                ? "var(--status-soon)"
                                : "var(--ink-muted)",
                        }}
                      >
                        {s.status.toUpperCase()} ({s.count})
                      </span>
                    </div>
                    <p className="mt-0.5 text-[var(--ink-muted)]">{s.message}</p>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono-num text-[var(--ink-muted)]" suppressHydrationWarning>
                  Checked {new Date(syncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={refreshLiveFeeds}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
                  {syncing ? "Syncing..." : "Sync live"}
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1360px] px-4 sm:px-6 py-6 sm:py-8">
        {syncError && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-[var(--status-soon)]/40 bg-[var(--status-soon-bg)] px-4 py-2.5 text-xs text-[var(--status-soon)]"
          >
            <span>{syncError}</span>
            <button type="button" onClick={refreshLiveFeeds} className="font-semibold underline shrink-0">
              Retry
            </button>
          </div>
        )}

        {view === "atlas" && (
          <div className="space-y-6">
            {/* Editorial intro + inline computed facts */}
            <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[var(--border)]">
              <div className="max-w-2xl">
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.08] text-[var(--ink)]">
                  Global hackathons, startup summits, and builder nights.
                </h1>
                <p className="mt-2.5 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
                  Filter by city, country, virtual format, prize money, and organizer across Luma, Devpost, ETHGlobal, MLH, DoraHacks, and verified 2027 schedules.
                </p>
              </div>

              <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm shrink-0">
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">Indexed</dt>
                  <dd className="font-mono-num text-lg font-semibold text-[var(--ink)]">
                    {summaryStats.total}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">Countries</dt>
                  <dd className="font-mono-num text-lg font-semibold text-[var(--ink)]">
                    {summaryStats.countries}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">Cities</dt>
                  <dd className="font-mono-num text-lg font-semibold text-[var(--ink)]">
                    {summaryStats.cities}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">Published Prizes</dt>
                  <dd className="font-mono-num text-lg font-semibold text-[var(--accent)]">
                    {formatUsd(summaryStats.prizeTotal)}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Search + quick chips + display mode */}
            <section className="space-y-3">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search events, cities, countries, prizes, tracks, or startup orgs..."
                    aria-label="Search events"
                    className="w-full min-h-[46px] rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    className="lg:hidden inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)]"
                  >
                    <Filter className="w-4 h-4" aria-hidden="true" />
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  </button>
                  <div
                    className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
                    role="group"
                    aria-label="Display layout"
                  >
                    {(
                      [
                        { id: "feed", label: "Feed", icon: LayoutGrid },
                        { id: "table", label: "Table", icon: Table2 },
                        { id: "map", label: "Map", icon: MapIcon },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const active = displayMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setDisplayMode(m.id)}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                            active
                              ? "bg-[var(--ink)] text-[var(--bg)]"
                              : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Quick scope pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(
                  [
                    { label: "All", active: category === "all" && mode === "all" && !hasPrizeOnly, click: resetFilters },
                    { label: "Hackathons", active: category === "hackathon", click: () => setCategory(category === "hackathon" ? "all" : "hackathon") },
                    { label: "Startup & VC", active: category === "startup", click: () => setCategory(category === "startup" ? "all" : "startup") },
                    { label: "Conferences", active: category === "conference", click: () => setCategory(category === "conference" ? "all" : "conference") },
                    { label: "Meetups", active: category === "meetup", click: () => setCategory(category === "meetup" ? "all" : "meetup") },
                    { label: "In-person", active: mode === "in-person", click: () => setMode(mode === "in-person" ? "all" : "in-person") },
                    { label: "Virtual", active: mode === "virtual", click: () => setMode(mode === "virtual" ? "all" : "virtual") },
                    { label: "Hybrid", active: mode === "hybrid", click: () => setMode(mode === "hybrid" ? "all" : "hybrid") },
                    { label: "Has Prizes", active: hasPrizeOnly, click: () => setHasPrizeOnly((v) => !v) },
                  ]
                ).map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.click}
                    className={`shrink-0 min-h-[38px] rounded-lg border px-3.5 text-xs font-medium transition-colors ${
                      chip.active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Body Grid: desktop filter rail + content */}
            <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
              <aside className="hidden lg:block sticky top-20 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                {filterPanelContent}
                <div className="mt-4 pt-3 border-t border-[var(--border)] space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadFile(
                        "circuit-filtered-events.ics",
                        buildIcsContent(filteredEvents),
                        "text/calendar;charset=utf-8"
                      );
                      showToast(`Exported ${filteredEvents.length} events to .ics`);
                    }}
                    disabled={filteredEvents.length === 0}
                    className="w-full min-h-[40px] rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                  >
                    Export filtered (.ics)
                  </button>
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={refreshLiveFeeds}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
                    {syncing ? "Syncing..." : "Refresh live feeds"}
                  </button>
                </div>
              </aside>

              {/* Main Atlas Surface */}
              <div className="space-y-6 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span>
                    Showing <strong className="font-mono-num text-[var(--ink)]">{filteredEvents.length}</strong> of{" "}
                    <span className="font-mono-num">{allEvents.length}</span> events
                    {compareIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setView("tracker")}
                        className="ml-3 inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                      >
                        <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                        Compare {compareIds.length}
                      </button>
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={enrichingBatch}
                      onClick={handleExtractMissingCovers}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      title="Extract cover images, logos, emails, and perk signals from visible event websites"
                    >
                      <ImageDown className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                      {enrichingBatch ? "Extracting..." : "Extract covers"}
                    </button>
                    <label className="inline-flex items-center gap-1.5">
                      <span className="sr-only">Sort events</span>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortKey)}
                        className="min-h-[34px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--ink)]"
                      >
                        <option value="soonest">Sort: Soonest</option>
                        <option value="prize">Sort: Highest Prize</option>
                        <option value="deadline">Sort: Deadline</option>
                        <option value="contacts">Sort: Most Contacts</option>
                        <option value="images">Sort: Has Image</option>
                        <option value="city">Sort: City</option>
                        <option value="title">Sort: Title</option>
                      </select>
                    </label>
                  </div>
                </div>

                {/* Active filter chips bar */}
                {activeFilterCount > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {category !== "all" && (
                      <button type="button" onClick={() => setCategory("all")} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {CATEGORY_LABELS[category]} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {mode !== "all" && (
                      <button type="button" onClick={() => setMode("all")} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {MODE_LABELS[mode]} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {region !== "all" && (
                      <button type="button" onClick={() => { setRegion("all"); setCountry("all"); setCity("all"); }} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {region} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {country !== "all" && (
                      <button type="button" onClick={() => { setCountry("all"); setCity("all"); }} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {country} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {city !== "all" && (
                      <button type="button" onClick={() => setCity("all")} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {city} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {timeWindow !== "all" && (
                      <button type="button" onClick={() => setTimeWindow("all")} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {timeWindow} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {minPrize > 0 && (
                      <button type="button" onClick={() => setMinPrize(0)} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {formatUsd(minPrize)}+ <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {perkFilter !== "all" && (
                      <button type="button" onClick={() => setPerkFilter("all")} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {perkFilter} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {contactScope !== "all" && (
                      <button type="button" onClick={() => setContactScope("all")} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {contactScope === "email" ? "Has email" : "Has contact"} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {hasImageOnly && (
                      <button type="button" onClick={() => setHasImageOnly(false)} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        Has image <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {sourceFilter !== "all" && (
                      <button type="button" onClick={() => setSourceFilter("all")} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        {SOURCE_LABELS[sourceFilter]} <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    {freeOnly && (
                      <button type="button" onClick={() => setFreeOnly(false)} className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
                        Free only <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    <button type="button" onClick={resetFilters} className="ml-1 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] underline">
                      Clear all
                    </button>
                  </div>
                )}

                {displayMode === "map" && (
                  <WorldAtlasMap
                    events={allEvents}
                    selectedCountry={country}
                    selectedCity={city}
                    onSelectCountry={(c) => {
                      setCountry(c);
                      setCity("all");
                    }}
                    onSelectCity={(ci, co) => {
                      setCity(ci);
                      setCountry(co);
                    }}
                  />
                )}

                {filteredEvents.length === 0 ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
                    <p className="text-base font-semibold text-[var(--ink)]">
                      No events match your current filters
                    </p>
                    <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                      Widen the region, country, or prize criteria, or import a specific Luma or Devpost URL.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="min-h-[44px] rounded-lg bg-[var(--ink)] px-4 text-sm font-medium text-[var(--bg)]"
                      >
                        Reset filters
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddModalOpen(true)}
                        className="min-h-[44px] rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                      >
                        Import URL
                      </button>
                    </div>
                  </div>
                ) : displayMode === "table" ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden animate-panel">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] lg:min-w-0 lg:table-fixed text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/50 text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                            <th className="py-3 px-4 font-semibold lg:w-[36%]">Event</th>
                            <th className="py-3 px-3 font-semibold lg:w-[17%]">Prize</th>
                            <th className="py-3 px-3 font-semibold lg:w-[19%]">Location</th>
                            <th className="py-3 px-3 font-semibold lg:w-[16%]">Dates</th>
                            <th className="py-3 px-3 font-semibold text-right lg:w-[12%]">Track</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {filteredEvents.map((ev) => {
                            const isSaved = Boolean(tracked[ev.id]);
                            return (
                              <tr
                                key={ev.id}
                                className="hover:bg-[var(--surface-subtle)]/40 transition-colors"
                              >
                                <td className="py-3 px-4 min-w-0">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <SafeAvatar
                                      src={ev.organizerLogoUrl || ev.imageUrl}
                                      alt={ev.organizer}
                                      size={30}
                                      rounded="md"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedEventId(ev.id)}
                                        className="text-left font-semibold text-[var(--ink)] hover:text-[var(--accent)] leading-snug line-clamp-1 block w-full"
                                        title={ev.title}
                                      >
                                        {ev.title}
                                      </button>
                                      <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                                        {CATEGORY_LABELS[ev.category]} · {ev.organizer} · {ev.sourceLabel}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td
                                  className="py-3 px-3 font-mono-num text-xs font-medium text-[var(--ink)] truncate"
                                  title={ev.prizeDisplay}
                                >
                                  {ev.prizePoolUsd ? (
                                    <span className="text-[var(--accent)]">{ev.prizeDisplay}</span>
                                  ) : (
                                    <span className="text-[var(--ink-muted)]">{ev.prizeDisplay}</span>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-xs text-[var(--ink-secondary)] min-w-0">
                                  <span className="block truncate" title={`${ev.city}${ev.country !== "Global" ? `, ${ev.country}` : ""}`}>
                                    {ev.city}
                                    {ev.country !== "Global" ? `, ${ev.country}` : ""}
                                  </span>
                                  <span className="block text-[11px] text-[var(--ink-muted)]">
                                    {MODE_LABELS[ev.mode]}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-mono-num text-xs text-[var(--ink-secondary)] truncate">
                                  {formatEventDateRange(ev.startDate, ev.endDate, true)}
                                </td>
                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateStage(ev.id, isSaved ? null : "watching")
                                    }
                                    aria-label={
                                      isSaved ? `Untrack ${ev.title}` : `Track ${ev.title}`
                                    }
                                    className={`inline-flex h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-medium ${
                                      isSaved
                                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                                        : "border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                                    }`}
                                  >
                                    <Bookmark
                                      className="w-3.5 h-3.5"
                                      fill={isSaved ? "currentColor" : "none"}
                                      aria-hidden="true"
                                    />
                                    {isSaved ? STAGE_LABELS[tracked[ev.id].stage] : "Save"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6 animate-panel">
                    {/* Asymmetric flagship spotlight */}
                    {spotlightEvent && (
                      <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-4">
                        <article className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 flex flex-col justify-between">
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-semibold uppercase tracking-wider text-[var(--accent)]">
                                Flagship Prize Pool · {CATEGORY_LABELS[spotlightEvent.category]}
                              </span>
                              <span className="font-mono-num text-[var(--ink-muted)]">
                                {spotlightEvent.sourceLabel}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedEventId(spotlightEvent.id)}
                              className="mt-3 text-left block"
                            >
                              <h2 className="text-2xl sm:text-3xl font-bold text-[var(--ink)] hover:text-[var(--accent)] transition-colors leading-tight">
                                {spotlightEvent.title}
                              </h2>
                            </button>
                            <p className="mt-3 text-sm text-[var(--ink-secondary)] leading-relaxed max-w-xl">
                              {spotlightEvent.summary}
                            </p>
                          </div>

                          <div className="mt-6 pt-4 border-t border-[var(--border)] flex flex-wrap items-end justify-between gap-4">
                            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
                              <div>
                                <span className="block text-[var(--ink-muted)]">Prize Pool</span>
                                <span className="font-mono-num text-xl font-semibold text-[var(--accent)]">
                                  {spotlightEvent.prizeDisplay}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[var(--ink-muted)]">Location</span>
                                <span className="font-medium text-[var(--ink)] text-sm">
                                  {spotlightEvent.city}, {spotlightEvent.country}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[var(--ink-muted)]">Dates</span>
                                <span className="font-mono-num text-sm text-[var(--ink)]">
                                  {formatEventDateRange(spotlightEvent.startDate, spotlightEvent.endDate)}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedEventId(spotlightEvent.id)}
                                className="min-h-[42px] rounded-lg bg-[var(--ink)] px-4 text-xs font-medium text-[var(--bg)] hover:opacity-90"
                              >
                                View brief
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateStage(
                                    spotlightEvent.id,
                                    tracked[spotlightEvent.id] ? null : "watching"
                                  )
                                }
                                className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                                aria-label="Save flagship event"
                              >
                                <Bookmark
                                  className="w-4 h-4"
                                  fill={tracked[spotlightEvent.id] ? "currentColor" : "none"}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                        </article>

                        {spotlightSide.length > 0 && (
                          <div className="flex flex-col gap-4">
                            {spotlightSide.map((ev) => {
                              const cd = getCountdownLabel(ev.startDate, ev.endDate, nowMs);
                              return (
                                <article
                                  key={ev.id}
                                  className="flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col justify-between"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                      <span
                                        className="font-medium"
                                        style={{ color: "var(--status-live)" }}
                                      >
                                        Open now · {cd.text}
                                      </span>
                                      <span className="font-mono-num font-semibold text-[var(--accent)]">
                                        {ev.prizeDisplay}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedEventId(ev.id)}
                                      className="mt-2 text-left block w-full"
                                    >
                                      <h3 className="text-base font-semibold text-[var(--ink)] hover:text-[var(--accent)] transition-colors leading-snug">
                                        {ev.title}
                                      </h3>
                                    </button>
                                    <p className="mt-1.5 text-xs text-[var(--ink-secondary)] line-clamp-2">
                                      {ev.summary}
                                    </p>
                                  </div>
                                  <div className="mt-3 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                                    <span>
                                      {MODE_LABELS[ev.mode]} · {ev.organizer}
                                    </span>
                                    <span className="font-mono-num">
                                      Due {formatEventDateRange(ev.registrationDeadline || ev.endDate || ev.startDate, undefined, true)}
                                    </span>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clean editorial event grid with real thumbnails & organizer logos */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {mainFeedEvents.map((ev, idx) => {
                        const cd = getCountdownLabel(ev.startDate, ev.endDate, nowMs);
                        const saved = tracked[ev.id];
                        const safeUrl = isSafeHttpUrl(ev.url) ? ev.url : "#";
                        return (
                          <article
                            key={ev.id}
                            className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col justify-between hover:border-[var(--border-strong)] transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedEventId(ev.id)}
                              className="block w-full text-left"
                              aria-label={`Open details for ${ev.title}`}
                            >
                              <EventThumbnail
                                imageUrl={ev.imageUrl}
                                organizerLogoUrl={ev.organizerLogoUrl}
                                title={ev.title}
                                organizer={ev.organizer}
                                city={ev.city}
                                country={ev.country}
                                category={ev.category}
                                priority={idx < 2}
                              />
                            </button>

                            <div className="p-4 flex flex-col flex-1 justify-between">
                              <div>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="font-medium text-[var(--accent)]">
                                      {CATEGORY_LABELS[ev.category]}
                                    </span>
                                    <span className="text-[var(--ink-muted)]">/</span>
                                    <span
                                      style={{
                                        color:
                                          cd.urgency === "live"
                                            ? "var(--status-live)"
                                            : cd.urgency === "soon"
                                              ? "var(--status-soon)"
                                              : "var(--ink-muted)",
                                      }}
                                    >
                                      {cd.text}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateStage(ev.id, saved ? null : "watching")
                                    }
                                    aria-label={saved ? `Untrack ${ev.title}` : `Save ${ev.title}`}
                                    className={`shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                                      saved
                                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                                        : "border-transparent text-[var(--ink-muted)] hover:border-[var(--border)] hover:text-[var(--ink)]"
                                    }`}
                                  >
                                    <Bookmark
                                      className="w-4 h-4"
                                      fill={saved ? "currentColor" : "none"}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setSelectedEventId(ev.id)}
                                  className="mt-1.5 text-left block w-full"
                                >
                                  <h3 className="text-base font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug line-clamp-2">
                                    {ev.title}
                                  </h3>
                                </button>

                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
                                  <span className="inline-flex items-center gap-1">
                                    {ev.mode === "virtual" ? (
                                      <Globe className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                                    ) : (
                                      <MapPin className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                                    )}
                                    {ev.city}
                                    {ev.country !== "Global" ? `, ${ev.country}` : ""} ({MODE_LABELS[ev.mode]})
                                  </span>
                                  <span className="font-mono-num">
                                    {formatEventDateRange(ev.startDate, ev.endDate)}
                                  </span>
                                </div>

                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {ev.tracks.slice(0, 3).map((t) => (
                                    <span
                                      key={t}
                                      className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]"
                                    >
                                      {t}
                                    </span>
                                  ))}
                                  {ev.perks
                                    .filter((p) => p !== "Free Entry")
                                    .slice(0, 1)
                                    .map((p) => (
                                      <span
                                        key={p}
                                        className="rounded-md border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                                      >
                                        {p}
                                      </span>
                                    ))}
                                </div>
                              </div>

                              <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                                    {ev.sourceLabel}
                                  </span>
                                  <span className="font-mono-num text-xs font-semibold text-[var(--ink)]">
                                    {ev.prizePoolUsd ? (
                                      <span className="text-[var(--accent)]">{ev.prizeDisplay}</span>
                                    ) : (
                                      ev.prizeDisplay
                                    )}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <a
                                    href={safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Open official page for ${ev.title}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedEventId(ev.id)}
                                    className="min-h-[36px] rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
                                  >
                                    Details
                                  </button>
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {view === "people" && (
          <PeopleDirectory
            events={allEvents}
            onSelectEvent={(ev) => setSelectedEventId(ev.id)}
          />
        )}

        {view === "tracker" && (
          <TrackerPipeline
            events={allEvents}
            tracked={tracked}
            compareIds={compareIds}
            onSelectEvent={(ev) => setSelectedEventId(ev.id)}
            onUpdateStage={handleUpdateStage}
            onToggleCompare={handleToggleCompare}
            onBrowseAtlas={() => setView("atlas")}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
          />
        )}

        {view === "calendar" && (
          <CalendarTimeline
            events={allEvents}
            onSelectEvent={(ev) => setSelectedEventId(ev.id)}
          />
        )}
      </main>

      {/* Purposeful minimal footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg)] mt-12">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <p>
            <strong className="text-[var(--ink)]">Circuit</strong> aggregates live public feeds from Luma and Devpost alongside verified 2027 event schedules. Personal tracking saves locally in your browser.
          </p>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <button type="button" onClick={() => setShowSources(true)} className="hover:text-[var(--ink)]">
              Source status
            </button>
            <button type="button" onClick={() => setAddModalOpen(true)} className="hover:text-[var(--ink)]">
              Import URL
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  "circuit-all-events.ics",
                  buildIcsContent(allEvents),
                  "text/calendar;charset=utf-8"
                )
              }
              className="hover:text-[var(--ink)]"
            >
              Export all (.ics)
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter events"
        >
          <div
            className="absolute inset-0 bg-black/45 animate-backdrop"
            onClick={() => setMobileFiltersOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-xs h-full bg-[var(--surface)] border-l border-[var(--border)] p-5 overflow-y-auto animate-drawer">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[var(--border)]">
              <h2 className="text-base font-semibold text-[var(--ink)]">Filter Events</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border)]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {filterPanelContent}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 w-full min-h-[44px] rounded-lg bg-[var(--accent)] text-sm font-medium text-[var(--accent-ink)]"
            >
              Show {filteredEvents.length} events
            </button>
          </div>
        </div>
      )}

      <EventDetailDrawer
        event={selectedEvent}
        tracked={selectedEvent ? tracked[selectedEvent.id] : undefined}
        isCompared={selectedEvent ? compareIds.includes(selectedEvent.id) : false}
        onClose={() => setSelectedEventId(null)}
        onUpdateStage={handleUpdateStage}
        onUpdateNotes={handleUpdateNotes}
        onToggleChecklist={handleToggleChecklist}
        onToggleCompare={handleToggleCompare}
        onFilterOrganizer={(org) => {
          setView("atlas");
          setOrganizerFilter(org);
        }}
        onEnrichEvent={handleEnrichEvent}
      />

      <AddEventModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAddEvent={handleAddEvent}
      />

      <CommandPalette
        open={paletteOpen}
        events={allEvents}
        onClose={() => setPaletteOpen(false)}
        onSelectEvent={(ev) => setSelectedEventId(ev.id)}
        onSwitchView={setView}
        onOpenAdd={() => setAddModalOpen(true)}
        onToggleTheme={toggleTheme}
        onRefresh={refreshLiveFeeds}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 rounded-lg border border-[var(--border)] bg-[var(--ink)] px-4 py-2.5 text-xs font-medium text-[var(--bg)] shadow-lg animate-panel"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
