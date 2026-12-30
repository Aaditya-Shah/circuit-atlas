"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Check, Copy, Mail, Search, Users } from "lucide-react";
import type { CircuitEvent, ContactLinks } from "@/lib/types";
import { formatEventDateRange, formatUsd, isSafeHttpUrl } from "@/lib/format";

interface PeopleDirectoryProps {
  events: CircuitEvent[];
  onSelectEvent: (event: CircuitEvent) => void;
}

interface OrgProfile {
  name: string;
  roles: string[];
  bios: string[];
  avatarUrl?: string;
  links: ContactLinks;
  cities: string[];
  countries: string[];
  prizeUsd: number;
  events: CircuitEvent[];
}

type ContactFilter = "all" | "email" | "linkedin" | "twitter" | "website";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function PeopleDirectory({ events, onSelectEvent }: PeopleDirectoryProps) {
  const [search, setSearch] = useState("");
  const [contactFilter, setContactFilter] = useState<ContactFilter>("all");
  const [copiedName, setCopiedName] = useState<string | null>(null);

  const profiles = useMemo<OrgProfile[]>(() => {
    const map = new Map<string, OrgProfile>();

    const upsert = (
      nameRaw: string,
      role: string,
      ev: CircuitEvent,
      links?: ContactLinks,
      bio?: string,
      avatarUrl?: string
    ) => {
      const name = nameRaw.trim();
      if (!name || name.toLowerCase() === "personal") return;
      const cur = map.get(name) || {
        name,
        roles: [],
        bios: [],
        avatarUrl: undefined,
        links: {},
        cities: [],
        countries: [],
        prizeUsd: 0,
        events: [],
      };
      if (role && !cur.roles.includes(role)) cur.roles.push(role);
      if (bio && !cur.bios.includes(bio)) cur.bios.push(bio);
      if (avatarUrl && !cur.avatarUrl) cur.avatarUrl = avatarUrl;
      if (links) {
        cur.links = {
          email: cur.links.email || links.email,
          website: cur.links.website || links.website,
          twitter: cur.links.twitter || links.twitter,
          linkedin: cur.links.linkedin || links.linkedin,
          instagram: cur.links.instagram || links.instagram,
          youtube: cur.links.youtube || links.youtube,
          lumaProfile: cur.links.lumaProfile || links.lumaProfile,
          calendarUrl: cur.links.calendarUrl || links.calendarUrl,
        };
      }
      if (!cur.cities.includes(ev.city)) cur.cities.push(ev.city);
      if (!cur.countries.includes(ev.country)) cur.countries.push(ev.country);
      if (!cur.events.some((e) => e.id === ev.id)) {
        cur.events.push(ev);
        if (ev.prizePoolUsd) cur.prizeUsd += ev.prizePoolUsd;
      }
      map.set(name, cur);
    };

    for (const ev of events) {
      upsert(ev.organizer, "Organizer", ev, {
        ...(ev.organizerLinks || {}),
        email: ev.contactEmail || ev.organizerLinks?.email,
      });
      for (const h of ev.hosts) {
        upsert(h.name, h.role || "Host", ev, h.links, h.bio, h.avatarUrl);
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((p) => {
        if (contactFilter === "email" && !p.links.email) return false;
        if (contactFilter === "linkedin" && !p.links.linkedin) return false;
        if (contactFilter === "twitter" && !p.links.twitter) return false;
        if (contactFilter === "website" && !p.links.website) return false;
        if (!q) return true;
        return `${p.name} ${p.roles.join(" ")} ${p.bios.join(" ")} ${p.cities.join(" ")} ${p.countries.join(" ")}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const aScore = Object.values(a.links).filter(Boolean).length;
        const bScore = Object.values(b.links).filter(Boolean).length;
        return b.events.length - a.events.length || bScore - aScore || b.prizeUsd - a.prizeUsd;
      });
  }, [events, search, contactFilter]);

  const handleCopyMessage = async (p: OrgProfile) => {
    const firstEv = p.events[0]?.title || "your upcoming event";
    const msg = `Hi ${p.name}, I found ${firstEv} on Circuit and would love to connect about attending, collaborating, or learning more about perks/swags.`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedName(p.name);
      setTimeout(() => setCopiedName((cur) => (cur === p.name ? null : cur)), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <section className="space-y-5 animate-panel">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--ink)]">
            People, Hosts & Organizations
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Direct 1-click profiles, public emails, LinkedIn, X/Twitter, and outreach notes extracted strictly from verified live event feeds.
          </p>
        </div>
        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search people, city, org, or bio..."
            aria-label="Filter organizations or hosts"
            className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />
        </div>
      </div>

      {/* Contact capability filter chips */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "all", label: "All contacts" },
            { id: "email", label: "Has public email" },
            { id: "linkedin", label: "Has LinkedIn" },
            { id: "twitter", label: "Has X / Twitter" },
            { id: "website", label: "Has Website" },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setContactFilter(c.id)}
            className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium transition-colors ${
              contactFilter === c.id
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
            }`}
          >
            {c.label}
          </button>
        ))}
        <span className="ml-auto text-xs font-mono-num text-[var(--ink-muted)]">
          {profiles.length} profiles
        </span>
      </div>

      {profiles.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Users className="mx-auto w-6 h-6 text-[var(--ink-muted)] mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-[var(--ink)]">No matching hosts or organizations</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Try clearing the search or switching the contact filter back to All.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setContactFilter("all");
            }}
            className="mt-4 min-h-[40px] rounded-lg border border-[var(--border)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {profiles.slice(0, 60).map((p) => {
            const firstEv = p.events[0];
            return (
              <article
                key={p.name}
                className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        width={40}
                        height={40}
                        className="h-10 w-10 rounded-full object-cover border border-[var(--border)] shrink-0"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] text-xs font-semibold text-[var(--ink)] shrink-0"
                      >
                        {getInitials(p.name)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[var(--ink)] truncate">{p.name}</h3>
                      <p className="text-xs text-[var(--ink-muted)] line-clamp-1">
                        {p.bios[0] || p.roles.join(" · ")}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-mono-num text-[var(--ink)]">
                      {p.events.length}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--ink-secondary)]">
                    {p.cities.slice(0, 3).join(", ")}
                    {p.cities.length > 3 ? ` +${p.cities.length - 3}` : ""}
                    {p.prizeUsd > 0 && (
                      <span className="ml-2 font-mono-num font-medium text-[var(--accent)]">
                        {formatUsd(p.prizeUsd)} prizes
                      </span>
                    )}
                  </p>

                  {/* 1-click contact & profile row */}
                  <div className="flex flex-wrap gap-1.5">
                    {p.links.email && (
                      <a
                        href={`mailto:${p.links.email}?subject=${encodeURIComponent(
                          `Connecting via ${firstEv?.title || "Circuit"}`
                        )}`}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 text-[11px] font-medium text-[var(--accent)]"
                        title={p.links.email}
                      >
                        <Mail className="w-3 h-3" aria-hidden="true" />
                        Email
                      </a>
                    )}
                    {p.links.linkedin && isSafeHttpUrl(p.links.linkedin) && (
                      <a
                        href={p.links.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center rounded-md border border-[var(--border)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      >
                        LinkedIn
                      </a>
                    )}
                    {p.links.twitter && isSafeHttpUrl(p.links.twitter) && (
                      <a
                        href={p.links.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center rounded-md border border-[var(--border)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      >
                        X / DM
                      </a>
                    )}
                    {p.links.lumaProfile && isSafeHttpUrl(p.links.lumaProfile) && (
                      <a
                        href={p.links.lumaProfile}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center rounded-md border border-[var(--border)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      >
                        Luma
                      </a>
                    )}
                    {p.links.website && isSafeHttpUrl(p.links.website) && (
                      <a
                        href={p.links.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center rounded-md border border-[var(--border)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      >
                        Site
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(p)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    >
                      {copiedName === p.name ? (
                        <>
                          <Check className="w-3 h-3 text-[var(--status-live)]" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          Message
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <ul className="space-y-1 border-t border-[var(--border)] pt-2.5">
                  {p.events.slice(0, 2).map((ev) => (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="w-full flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-[var(--surface-subtle)]"
                      >
                        <span className="truncate text-[var(--ink)] font-medium">{ev.title}</span>
                        <span className="shrink-0 inline-flex items-center gap-0.5 font-mono-num text-[var(--ink-muted)]">
                          {formatEventDateRange(ev.startDate, undefined, true)}
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
