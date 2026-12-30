"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Search, Users } from "lucide-react";
import type { CircuitEvent } from "@/lib/types";
import { formatEventDateRange, formatUsd } from "@/lib/format";

interface PeopleDirectoryProps {
  events: CircuitEvent[];
  onSelectEvent: (event: CircuitEvent) => void;
}

interface OrgProfile {
  name: string;
  roles: string[];
  cities: string[];
  countries: string[];
  prizeUsd: number;
  events: CircuitEvent[];
}

export function PeopleDirectory({ events, onSelectEvent }: PeopleDirectoryProps) {
  const [search, setSearch] = useState("");

  const profiles = useMemo<OrgProfile[]>(() => {
    const map = new Map<string, OrgProfile>();
    for (const ev of events) {
      const names = new Set<string>([ev.organizer]);
      for (const h of ev.hosts) names.add(h.name);
      names.forEach((name) => {
        const clean = name.trim();
        if (!clean) return;
        const cur = map.get(clean) || {
          name: clean,
          roles: [],
          cities: [],
          countries: [],
          prizeUsd: 0,
          events: [],
        };
        const hostRole = ev.hosts.find((h) => h.name === clean)?.role || "Organizer";
        if (!cur.roles.includes(hostRole)) cur.roles.push(hostRole);
        if (!cur.cities.includes(ev.city)) cur.cities.push(ev.city);
        if (!cur.countries.includes(ev.country)) cur.countries.push(ev.country);
        if (ev.prizePoolUsd) cur.prizeUsd += ev.prizePoolUsd;
        if (!cur.events.some((e) => e.id === ev.id)) cur.events.push(ev);
        map.set(clean, cur);
      });
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((p) =>
        q
          ? `${p.name} ${p.roles.join(" ")} ${p.cities.join(" ")} ${p.countries.join(" ")}`
              .toLowerCase()
              .includes(q)
          : true
      )
      .sort((a, b) => b.events.length - a.events.length || b.prizeUsd - a.prizeUsd);
  }, [events, search]);

  return (
    <section className="space-y-5 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--ink)]">
            People, Hosts & Organizations
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Real organizers, startup ecosystems, venture hosts, and Luma community leads derived directly from indexed events.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter organizations or hosts..."
            aria-label="Filter organizations or hosts"
            className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />
        </div>
      </div>

      {profiles.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Users className="mx-auto w-6 h-6 text-[var(--ink-muted)] mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-[var(--ink)]">No matching hosts or organizations</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Clear your search to see all {events.length} event organizers and communities.
          </p>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-4 min-h-[40px] rounded-lg border border-[var(--border)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            Reset search
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {profiles.map((p) => (
            <article
              key={p.name}
              className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--ink)]">{p.name}</h3>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">{p.roles.join(" · ")}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-mono-num text-[var(--ink)]">
                    {p.events.length} {p.events.length === 1 ? "event" : "events"}
                  </span>
                </div>

                <p className="mt-3 text-xs text-[var(--ink-secondary)]">
                  {p.cities.slice(0, 4).join(", ")}
                  {p.cities.length > 4 ? ` +${p.cities.length - 4} more` : ""}
                </p>

                {p.prizeUsd > 0 && (
                  <p className="mt-1.5 text-xs font-mono-num font-medium text-[var(--accent)]">
                    {formatUsd(p.prizeUsd)} listed prize pool
                  </p>
                )}

                <ul className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-3">
                  {p.events.slice(0, 3).map((ev) => (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="w-full flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-[var(--surface-subtle)]"
                      >
                        <span className="truncate text-[var(--ink)] font-medium">{ev.title}</span>
                        <span className="shrink-0 inline-flex items-center gap-1 font-mono-num text-[var(--ink-muted)]">
                          {formatEventDateRange(ev.startDate, undefined, true)}
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  ))}
                  {p.events.length > 3 && (
                    <li className="px-1.5 text-[11px] text-[var(--ink-muted)]">
                      +{p.events.length - 3} more listed events
                    </li>
                  )}
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
