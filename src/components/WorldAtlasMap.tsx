"use client";

import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { FeatureCollection, Geometry } from "geojson";
import worldAtlas from "world-atlas/countries-110m.json";
import { Globe, MapPin, Minus, Plus, RotateCcw } from "lucide-react";
import type { CircuitEvent } from "@/lib/types";
import { formatUsd } from "@/lib/format";

interface WorldAtlasMapProps {
  events: CircuitEvent[];
  selectedCountry: string;
  selectedCity: string;
  onSelectCountry: (country: string) => void;
  onSelectCity: (city: string, country: string) => void;
}

interface CountryStat {
  country: string;
  code: string;
  count: number;
  prizeUsd: number;
}

interface CityPin {
  key: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  count: number;
  prizeUsd: number;
  x: number;
  y: number;
}

const MAP_WIDTH = 960;
const MAP_HEIGHT = 480;

export function WorldAtlasMap({
  events,
  selectedCountry,
  selectedCity,
  onSelectCountry,
  onSelectCity,
}: WorldAtlasMapProps) {
  const [zoom, setZoom] = useState(1);
  const [hoveredPin, setHoveredPin] = useState<CityPin | null>(null);
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);

  const { features, projection, pathGen } = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{
      countries: GeometryCollection<{ name: string }>;
    }>;
    const fc = feature(topo, topo.objects.countries) as FeatureCollection<
      Geometry,
      { name: string }
    >;
    // Filter Antarctica to keep global event hubs large and readable
    const filtered = fc.features.filter((f) => String(f.id) !== "010");
    const proj = geoNaturalEarth1().fitExtent(
      [
        [18, 16],
        [MAP_WIDTH - 18, MAP_HEIGHT - 16],
      ],
      { type: "FeatureCollection", features: filtered }
    );
    const pg = geoPath(proj);
    return { features: filtered, projection: proj, pathGen: pg };
  }, []);

  const countryStatsByCode = useMemo(() => {
    const map = new Map<string, CountryStat>();
    for (const ev of events) {
      if (ev.countryCode === "GLB") continue;
      const cur = map.get(ev.countryCode) || {
        country: ev.country,
        code: ev.countryCode,
        count: 0,
        prizeUsd: 0,
      };
      cur.count += 1;
      if (ev.prizePoolUsd) cur.prizeUsd += ev.prizePoolUsd;
      map.set(ev.countryCode, cur);
    }
    return map;
  }, [events]);

  const maxCountryCount = useMemo(() => {
    let m = 1;
    countryStatsByCode.forEach((v) => {
      if (v.count > m) m = v.count;
    });
    return m;
  }, [countryStatsByCode]);

  const virtualCount = useMemo(
    () => events.filter((e) => e.mode === "virtual" || e.countryCode === "GLB").length,
    [events]
  );

  const pins = useMemo<CityPin[]>(() => {
    const grouped = new Map<
      string,
      { city: string; country: string; lat: number; lng: number; count: number; prizeUsd: number }
    >();
    for (const ev of events) {
      if (typeof ev.lat !== "number" || typeof ev.lng !== "number") continue;
      const key = `${ev.city}-${ev.country}`;
      const cur = grouped.get(key) || {
        city: ev.city,
        country: ev.country,
        lat: ev.lat,
        lng: ev.lng,
        count: 0,
        prizeUsd: 0,
      };
      cur.count += 1;
      if (ev.prizePoolUsd) cur.prizeUsd += ev.prizePoolUsd;
      grouped.set(key, cur);
    }
    const out: CityPin[] = [];
    grouped.forEach((g, key) => {
      const projected = projection([g.lng, g.lat]);
      if (!projected) return;
      out.push({ ...g, key, x: projected[0], y: projected[1] });
    });
    return out.sort((a, b) => a.count - b.count);
  }, [events, projection]);

  const countryRanking = useMemo(() => {
    return Array.from(countryStatsByCode.values()).sort((a, b) => b.count - a.count);
  }, [countryStatsByCode]);

  const vbW = MAP_WIDTH / zoom;
  const vbH = MAP_HEIGHT / zoom;
  const vbX = (MAP_WIDTH - vbW) / 2;
  const vbY = (MAP_HEIGHT - vbH) / 2;

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden animate-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5">
          <MapPin className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Global Event Footprint
          </h2>
          <span className="text-xs text-[var(--ink-muted)] font-mono-num">
            {countryRanking.length} countries / {pins.length} mapped cities
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCountry("Global")}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              selectedCountry === "Global"
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
            }`}
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            Virtual & Global ({virtualCount})
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
            aria-label="Zoom out map"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.35).toFixed(2))))}
            aria-label="Zoom in map"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              onSelectCountry("all");
            }}
            aria-label="Reset map zoom and country filter"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative w-full aspect-[2/1] bg-[var(--map-ocean)] overflow-hidden">
        <svg
          viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
          className="h-full w-full select-none"
          role="img"
          aria-label="Interactive world map of hackathons and startup events"
        >
          <g>
            {features.map((f, idx) => {
              const code = String(f.id ?? "").padStart(3, "0");
              const stat = countryStatsByCode.get(code);
              const d = pathGen(f) || "";
              const isSelected = Boolean(stat && selectedCountry === stat.country);
              const isHovered = Boolean(stat && hoveredCountry === stat.country);
              const opacity = stat
                ? isSelected
                  ? 0.9
                  : isHovered
                    ? 0.72
                    : 0.25 + 0.45 * (stat.count / maxCountryCount)
                : 1;

              return (
                <path
                  key={`${code}-${idx}`}
                  d={d}
                  fill={stat ? "var(--map-land-active)" : "var(--map-land)"}
                  fillOpacity={opacity}
                  stroke="var(--map-stroke)"
                  strokeWidth={0.7 / zoom}
                  className={stat ? "transition-opacity duration-150 cursor-pointer" : ""}
                  onMouseEnter={() => {
                    if (stat) setHoveredCountry(stat.country);
                  }}
                  onMouseLeave={() => setHoveredCountry(null)}
                  onClick={() => {
                    if (!stat) return;
                    onSelectCountry(selectedCountry === stat.country ? "all" : stat.country);
                  }}
                />
              );
            })}
          </g>

          <g>
            {pins.map((pin) => {
              const active = selectedCity === pin.city;
              const r = (4.5 + Math.min(pin.count * 1.4, 7)) / Math.sqrt(zoom);
              return (
                <g
                  key={pin.key}
                  transform={`translate(${pin.x}, ${pin.y})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredPin(pin)}
                  onMouseLeave={() => setHoveredPin(null)}
                  onClick={() => onSelectCity(pin.city, pin.country)}
                >
                  <circle
                    r={r + 2.5 / zoom}
                    fill="var(--surface)"
                    fillOpacity={active ? 1 : 0.85}
                  />
                  <circle
                    r={r}
                    fill={active ? "var(--ink)" : "var(--accent)"}
                    stroke="var(--surface)"
                    strokeWidth={1.2 / zoom}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {hoveredPin && (
          <div
            className="pointer-events-none absolute top-3 left-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-sm max-w-[240px]"
            role="status"
          >
            <p className="text-sm font-semibold text-[var(--ink)]">{hoveredPin.city}</p>
            <p className="text-xs text-[var(--ink-secondary)]">{hoveredPin.country}</p>
            <p className="mt-1 text-xs font-mono-num text-[var(--ink)]">
              {hoveredPin.count} {hoveredPin.count === 1 ? "event" : "events"}
              {hoveredPin.prizeUsd > 0 ? ` · ${formatUsd(hoveredPin.prizeUsd)} prizes` : ""}
            </p>
          </div>
        )}
      </div>

      {/* Keyboard-accessible country breakdown */}
      <div className="px-4 py-3 border-t border-[var(--border)] flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[var(--ink-muted)] mr-1">
          Countries:
        </span>
        <button
          type="button"
          onClick={() => onSelectCountry("all")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            selectedCountry === "all"
              ? "bg-[var(--ink)] text-[var(--bg)]"
              : "bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          }`}
        >
          All ({events.length})
        </button>
        {countryRanking.map((c) => (
          <button
            key={c.code}
            type="button"
            onClick={() =>
              onSelectCountry(selectedCountry === c.country ? "all" : c.country)
            }
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              selectedCountry === c.country
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
            }`}
          >
            {c.country} <span className="font-mono-num opacity-80">{c.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
