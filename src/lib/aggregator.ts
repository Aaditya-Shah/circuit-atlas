import { LUMA_CITY_HUBS, resolveCountryMeta, type CityHub } from "./countries";
import { DIRECTORY_EVENTS } from "./directory-events";
import type {
  CircuitEvent,
  ContactLinks,
  EventCategory,
  EventHost,
  EventsApiResponse,
  SourceHealth,
} from "./types";

function inferCategory(text: string): EventCategory {
  const lower = text.toLowerCase();
  if (/(hackathon|hack night|buildathon|build day|makeathon|datathon)/.test(lower)) {
    return "hackathon";
  }
  if (/(demo day|pitch night|pitch competition|showcase)/.test(lower)) {
    return "demo-day";
  }
  if (/(workshop|bootcamp|hands-on|masterclass|clinic)/.test(lower)) {
    return "workshop";
  }
  if (/(founder|startup|investor|vc |venture|fundrais|seed)/.test(lower)) {
    return "startup";
  }
  if (/(summit|conference|congress|forum|expo|week)/.test(lower)) {
    return "conference";
  }
  return "meetup";
}

function inferTracks(text: string): string[] {
  const lower = text.toLowerCase();
  const candidates: [RegExp, string][] = [
    [/\b(ai|llm|gpt|agent|genai|machine learning)\b/, "AI"],
    [/\b(web3|crypto|blockchain|ethereum|solana|defi|zk)\b/, "Web3"],
    [/\b(fintech|payments|banking|defi)\b/, "Fintech"],
    [/\b(climate|energy|sustainability)\b/, "Climate"],
    [/\b(robot|hardware|iot|drone)\b/, "Hardware"],
    [/\b(founder|startup|vc|investor|pitch)\b/, "Startups"],
    [/\b(security|cyber)\b/, "Security"],
    [/\b(cloud|infra|devops|rust|systems)\b/, "Infra"],
    [/\b(bio|health|medtech)\b/, "Biotech"],
    [/\b(design|ux|product)\b/, "Product"],
  ];
  const found: string[] = [];
  for (const [re, label] of candidates) {
    if (re.test(lower) && !found.includes(label)) found.push(label);
    if (found.length >= 4) break;
  }
  return found.length > 0 ? found : ["Tech"];
}

function inferPrizeFromText(text: string): { usd: number | null; display: string } {
  const match = text.match(
    /\$\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+(?:\.[0-9]+)?\s*[kKmM])\s*(?:in\s+)?(?:prizes?|prize pool|grants?|cash|bount)/i
  );
  if (!match) return { usd: null, display: "Not listed" };
  const raw = match[1].replace(/,/g, "").trim().toLowerCase();
  let val = 0;
  if (raw.endsWith("m")) val = parseFloat(raw) * 1_000_000;
  else if (raw.endsWith("k")) val = parseFloat(raw) * 1_000;
  else val = parseFloat(raw);
  if (!Number.isFinite(val) || val <= 0) return { usd: null, display: "Not listed" };
  return { usd: Math.round(val), display: `$${Math.round(val).toLocaleString("en-US")}` };
}

function inferPerksAndSwag(
  text: string,
  isFree: boolean | null,
  source: "luma" | "devpost"
): { perks: string[]; swagInfo: string } {
  const lower = text.toLowerCase();
  const perks: string[] = [];
  if (isFree === true) perks.push("Free Entry");
  if (/\b(swag|merch|t-shirt|hoodie|sticker|kit)\b/.test(lower)) perks.push("Swag / Merch");
  if (/\b(food|dinner|lunch|breakfast|coffee|pizza|drinks|refreshment)\b/.test(lower)) {
    perks.push("Food & Drinks");
  }
  if (/\b(credit|gpu|compute|tokens|api)\b/.test(lower)) perks.push("API / Compute Credits");
  if (/\b(travel|stipend|flight|hotel|accommodation)\b/.test(lower)) {
    perks.push("Travel Stipend");
  }
  if (/\b(mentor|workshop|coaching)\b/.test(lower)) perks.push("Mentorship");
  if (/\b(investor|vc|pitch|demo)\b/.test(lower)) perks.push("Investor Access");
  if (/\b(grant|equity|funding|bounty)\b/.test(lower)) perks.push("Grants / Funding");

  const swagInfo =
    perks.length > 0 && perks.some((p) => p !== "Free Entry")
      ? `Mentioned in public listing: ${perks.filter((p) => p !== "Free Entry").join(", ")}. Confirm exact details on the official ${source === "luma" ? "Luma" : "Devpost"} page.`
      : source === "devpost"
        ? "Check the official Devpost Rules & Prizes tab for swag kits, sponsor API credits, and track perks."
        : "Swag, food, and perks are not specified in the summary feed; check the official Luma RSVP page.";
  return { perks, swagInfo };
}

function normalizeHandleUrl(handle: string | null | undefined, base: string): string | undefined {
  if (!handle) return undefined;
  const h = handle.trim();
  if (!h) return undefined;
  if (/^https?:\/\//i.test(h)) return h;
  return `${base}${h.replace(/^[@/]+/, "")}`;
}

function normalizeLinkedinUrl(handle: string | null | undefined): string | undefined {
  if (!handle) return undefined;
  const h = handle.trim();
  if (!h) return undefined;
  if (/^https?:\/\//i.test(h)) return h;
  const cleaned = h.startsWith("/") ? h : `/${h}`;
  return `https://www.linkedin.com${cleaned}`;
}

function extractPublicEmail(text?: string | null): string | undefined {
  if (!text) return undefined;
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (!match) return undefined;
  const e = match[0].toLowerCase();
  if (e.endsWith(".png") || e.endsWith(".jpg") || e.includes("example.com")) return undefined;
  return e;
}

function normalizeWebsite(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const w = raw.trim();
  if (!w) return undefined;
  if (/^https?:\/\//i.test(w)) return w;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(w)) return `https://${w}`;
  return undefined;
}

interface LumaHostRaw {
  name?: string;
  username?: string | null;
  avatar_url?: string | null;
  bio_short?: string | null;
  twitter_handle?: string | null;
  linkedin_handle?: string | null;
  instagram_handle?: string | null;
  youtube_handle?: string | null;
  website?: string | null;
}

interface LumaEntry {
  api_id?: string;
  event?: {
    api_id?: string;
    name?: string;
    url?: string;
    start_at?: string;
    end_at?: string;
    timezone?: string;
    cover_url?: string;
    location_type?: string;
    waitlist_enabled?: boolean;
    geo_address_info?: {
      city?: string;
      country?: string;
      full_address?: string;
      address?: string;
    };
    coordinate?: {
      latitude?: number;
      longitude?: number;
    };
  };
  hosts?: LumaHostRaw[];
  calendar?: {
    name?: string;
    slug?: string;
    avatar_url?: string | null;
    cover_image_url?: string | null;
    website?: string | null;
    twitter_handle?: string | null;
    instagram_handle?: string | null;
    linkedin_handle?: string | null;
    youtube_handle?: string | null;
    description_short?: string | null;
  };
  featured_city?: {
    name?: string;
    slug?: string;
  };
  ticket_info?: {
    is_free?: boolean;
    require_approval?: boolean;
    price?: { cents?: number; currency?: string };
  };
  name?: string;
  url?: string;
  slug?: string;
  start_at?: string;
  end_at?: string;
  timezone?: string;
  cover_url?: string;
  is_free?: boolean;
  location?: {
    location_type?: string;
    city?: string;
    country?: string;
    full_address?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  };
  calendar_name?: string;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "CircuitEventAtlas/1.0 (+https://circuit-atlas-drab.vercel.app)",
      },
      next: { revalidate: 900 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function mapLumaEntry(raw: LumaEntry, hub: CityHub, checkedAt: string): CircuitEvent | null {
  const ev = raw.event || raw;
  const apiId = ev.api_id || raw.api_id;
  const name = (ev.name || raw.name || "").trim();
  const startAt = ev.start_at || raw.start_at;
  if (!name || !startAt) return null;

  const rawUrl = ev.url || raw.url || raw.slug || "";
  const fullUrl = rawUrl.startsWith("http")
    ? rawUrl
    : rawUrl
      ? `https://luma.com/${rawUrl.replace(/^\//, "")}`
      : `https://luma.com/${hub.slug}`;

  const loc = raw.location;
  const geo = raw.event?.geo_address_info;
  const locType = (loc?.location_type || raw.event?.location_type || "offline").toLowerCase();
  const isVirtual = locType === "online" || locType === "virtual";
  const cityName = isVirtual
    ? "Online"
    : geo?.city || raw.featured_city?.name || loc?.city || hub.city;
  const countryMeta = isVirtual
    ? { country: "Global", countryCode: "GLB", region: "Global" as const }
    : resolveCountryMeta(geo?.country || loc?.country || hub.country);

  const lat = isVirtual
    ? undefined
    : raw.event?.coordinate?.latitude ?? loc?.latitude ?? hub.lat;
  const lng = isVirtual
    ? undefined
    : raw.event?.coordinate?.longitude ?? loc?.longitude ?? hub.lng;

  const cal = raw.calendar;
  const calName = cal?.name || raw.calendar_name || "";
  const calDesc = cal?.description_short || "";
  const textBlob = `${name} ${calName} ${calDesc}`;
  const prize = inferPrizeFromText(textBlob);

  const isFree =
    typeof raw.ticket_info?.is_free === "boolean"
      ? raw.ticket_info.is_free
      : typeof raw.is_free === "boolean"
        ? raw.is_free
        : null;
  const cents = raw.ticket_info?.price?.cents;
  const currency = (raw.ticket_info?.price?.currency || "USD").toUpperCase();
  const priceDisplay = isFree
    ? "Free"
    : typeof cents === "number" && cents > 0
      ? `${currency} ${(cents / 100).toFixed(0)}`
      : "See Luma";

  const calEmail = extractPublicEmail(calDesc);
  const organizerLinks: ContactLinks = {
    email: calEmail,
    website: normalizeWebsite(cal?.website),
    twitter: normalizeHandleUrl(cal?.twitter_handle, "https://x.com/"),
    linkedin: normalizeLinkedinUrl(cal?.linkedin_handle),
    instagram: normalizeHandleUrl(cal?.instagram_handle, "https://instagram.com/"),
    youtube: normalizeHandleUrl(cal?.youtube_handle, "https://youtube.com/@"),
    calendarUrl: cal?.slug ? `https://luma.com/${cal.slug}` : undefined,
  };

  const hosts: EventHost[] = Array.isArray(raw.hosts) && raw.hosts.length > 0
    ? raw.hosts
        .filter((h) => Boolean(h?.name))
        .slice(0, 6)
        .map((h) => {
          const bio = h.bio_short?.trim() || undefined;
          const hLinks: ContactLinks = {
            email: extractPublicEmail(bio),
            website: normalizeWebsite(h.website),
            twitter: normalizeHandleUrl(h.twitter_handle, "https://x.com/"),
            linkedin: normalizeLinkedinUrl(h.linkedin_handle),
            instagram: normalizeHandleUrl(h.instagram_handle, "https://instagram.com/"),
            youtube: normalizeHandleUrl(h.youtube_handle, "https://youtube.com/@"),
            lumaProfile: h.username ? `https://luma.com/user/${h.username}` : undefined,
          };
          return {
            name: (h.name as string).trim(),
            role: bio ? bio.slice(0, 56) : "Host",
            bio,
            avatarUrl: h.avatar_url || undefined,
            links: Object.values(hLinks).some(Boolean) ? hLinks : undefined,
          };
        })
    : [
        {
          name: calName || `${hub.city} Community`,
          role: "Host",
          links: Object.values(organizerLinks).some(Boolean) ? organizerLinks : undefined,
        },
      ];

  const firstHostEmail = hosts.find((h) => h.links?.email)?.links?.email;
  const perksInfo = inferPerksAndSwag(textBlob, isFree, "luma");

  return {
    id: `luma-${apiId || `${hub.slug}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}`}`,
    title: name,
    category: inferCategory(textBlob),
    mode: isVirtual ? "virtual" : "in-person",
    region: countryMeta.region,
    country: countryMeta.country,
    countryCode: countryMeta.countryCode,
    city: cityName,
    venue: geo?.address || loc?.address || undefined,
    fullAddress: geo?.full_address || loc?.full_address || undefined,
    lat,
    lng,
    startDate: startAt,
    endDate: ev.end_at || raw.end_at || undefined,
    timezone: ev.timezone || raw.timezone || undefined,
    prizePoolUsd: prize.usd,
    prizeDisplay: prize.display,
    isFree,
    priceDisplay,
    requireApproval: raw.ticket_info?.require_approval ?? raw.event?.waitlist_enabled ?? undefined,
    perks: perksInfo.perks,
    swagInfo: perksInfo.swagInfo,
    organizer: calName || hosts[0]?.name || "Luma Host",
    organizerLinks: Object.values(organizerLinks).some(Boolean) ? organizerLinks : undefined,
    contactEmail: calEmail || firstHostEmail || undefined,
    hosts,
    tracks: inferTracks(textBlob),
    audience: ["Builders", "Founders"],
    source: "luma",
    sourceLabel: "Live: Luma",
    isLive: true,
    url: fullUrl,
    imageUrl: ev.cover_url || raw.cover_url || cal?.cover_image_url || undefined,
    organizerLogoUrl: cal?.avatar_url || hosts[0]?.avatarUrl || undefined,
    summary: calDesc
      ? `${calDesc.slice(0, 260)}${calDesc.length > 260 ? "..." : ""}`
      : `Live public Luma event in ${cityName}${
          isVirtual ? "" : `, ${countryMeta.country}`
        }${calName ? ` hosted by ${calName}` : ""}. Use the profile and official page links for RSVP details.`,
    status: "upcoming",
    addedAt: checkedAt.slice(0, 10),
  };
}

export async function fetchSingleLumaHub(slug: string, limit = 12): Promise<CircuitEvent[]> {
  const hub = LUMA_CITY_HUBS.find((h) => h.slug === slug || h.lumaSlug === slug);
  if (!hub) return [];
  const checkedAt = new Date().toISOString();
  const url = `https://api.luma.com/discover/get-paginated-events?slug=${encodeURIComponent(
    hub.lumaSlug || hub.slug
  )}&latitude=${hub.lat}&longitude=${hub.lng}&pagination_limit=${limit}`;
  const data = (await fetchJsonWithTimeout(url, 5000)) as {
    entries?: LumaEntry[];
    items?: LumaEntry[];
  };
  const rawEntries = Array.isArray(data?.entries)
    ? data.entries
    : Array.isArray(data?.items)
      ? data.items
      : [];
  return rawEntries
    .map((raw) => mapLumaEntry(raw, hub, checkedAt))
    .filter((ev): ev is CircuitEvent => ev !== null);
}

async function fetchLumaEvents(): Promise<{ events: CircuitEvent[]; health: SourceHealth }> {
  const checkedAt = new Date().toISOString();
  const hubs = LUMA_CITY_HUBS.filter((h) => h.defaultFetch);
  const results = await Promise.allSettled(
    hubs.map(async (hub) => {
      const url = `https://api.luma.com/discover/get-paginated-events?slug=${encodeURIComponent(
        hub.lumaSlug || hub.slug
      )}&latitude=${hub.lat}&longitude=${hub.lng}&pagination_limit=6`;
      const data = (await fetchJsonWithTimeout(url, 4500)) as {
        entries?: LumaEntry[];
        items?: LumaEntry[];
      };
      const rawEntries = Array.isArray(data?.entries)
        ? data.entries
        : Array.isArray(data?.items)
          ? data.items
          : [];
      return rawEntries
        .map((raw) => mapLumaEntry(raw, hub, checkedAt))
        .filter((ev): ev is CircuitEvent => ev !== null);
    })
  );

  const events: CircuitEvent[] = [];
  let succeededHubs = 0;
  for (const r of results) {
    if (r.status === "fulfilled") {
      succeededHubs += 1;
      events.push(...r.value);
    }
  }

  return {
    events,
    health: {
      source: "luma",
      label: "Luma Discover",
      status:
        succeededHubs === hubs.length
          ? "ok"
          : succeededHubs > 0
            ? "partial"
            : "fallback",
      count: events.length,
      message:
        succeededHubs > 0
          ? `Fetched ${events.length} live events across ${succeededHubs}/${hubs.length} default hubs (${LUMA_CITY_HUBS.length} loadable on-demand).`
          : "Upstream Luma feed unavailable. Use Load Live City or URL Importer.",
      checkedAt,
    },
  };
}

interface DevpostHackathon {
  id?: number | string;
  title?: string;
  url?: string;
  prize_amount?: string;
  displayed_location?: { location?: string };
  submission_period_dates?: string;
  open_state?: string;
  organization_name?: string;
  themes?: { name?: string }[];
  thumbnail_url?: string;
}

function parseDevpostPrize(raw?: string): { usd: number | null; display: string } {
  if (!raw) return { usd: null, display: "See Devpost" };
  const cleaned = raw.replace(/<[^>]+>/g, "").trim();
  const numMatch = cleaned.match(/([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (!numMatch) return { usd: null, display: cleaned || "See Devpost" };
  const val = parseFloat(numMatch[1].replace(/,/g, ""));
  if (!Number.isFinite(val) || val <= 0) {
    return { usd: null, display: "Non-cash / swag" };
  }
  if (cleaned.includes("$")) {
    return { usd: Math.round(val), display: `$${Math.round(val).toLocaleString("en-US")}` };
  }
  return { usd: null, display: cleaned };
}

function parseDevpostStartDate(period?: string): { start: string; end?: string } {
  if (!period) return { start: new Date().toISOString().slice(0, 10) };
  const parts = period.split(/\s*[-–]\s*/).map((p) => p.trim());
  if (parts.length === 2) {
    const startMonthMatch = parts[0].match(/^([A-Za-z]+)/);
    let endRaw = parts[1];
    if (/^\d{1,2}\s*,\s*\d{4}$/.test(endRaw) && startMonthMatch) {
      endRaw = `${startMonthMatch[1]} ${endRaw}`;
    } else if (/^\d{1,2}$/.test(endRaw) && startMonthMatch) {
      endRaw = `${startMonthMatch[1]} ${endRaw}, ${new Date().getUTCFullYear()}`;
    }
    const endParsed = new Date(`${endRaw} UTC`);
    const endYear = !Number.isNaN(endParsed.getTime())
      ? endParsed.getUTCFullYear()
      : new Date().getUTCFullYear();
    const endMonth = !Number.isNaN(endParsed.getTime()) ? endParsed.getUTCMonth() : 0;

    let startRaw = parts[0];
    if (!/\b\d{4}\b/.test(startRaw)) {
      const tentative = new Date(`${startRaw}, ${endYear} UTC`);
      if (!Number.isNaN(tentative.getTime())) {
        const year = tentative.getUTCMonth() > endMonth ? endYear - 1 : endYear;
        startRaw = `${startRaw}, ${year}`;
      } else {
        startRaw = `${startRaw}, ${endYear}`;
      }
    }

    const startParsed = new Date(`${startRaw} UTC`);
    if (!Number.isNaN(startParsed.getTime())) {
      return {
        start: startParsed.toISOString().slice(0, 10),
        end: !Number.isNaN(endParsed.getTime())
          ? endParsed.toISOString().slice(0, 10)
          : undefined,
      };
    }
  }
  const single = new Date(period);
  if (!Number.isNaN(single.getTime()) && single.getUTCFullYear() >= 2024) {
    return { start: single.toISOString().slice(0, 10) };
  }
  return { start: new Date().toISOString().slice(0, 10) };
}

async function fetchDevpostEvents(): Promise<{ events: CircuitEvent[]; health: SourceHealth }> {
  const checkedAt = new Date().toISOString();
  try {
    const data = (await fetchJsonWithTimeout(
      "https://devpost.com/api/hackathons?page=1&per_page=30&status[]=upcoming&status[]=open",
      5000
    )) as { hackathons?: DevpostHackathon[] };
    const list = Array.isArray(data?.hackathons) ? data.hackathons : [];
    const events: CircuitEvent[] = list
      .filter((h) => Boolean(h?.title && h?.url))
      .map((h) => {
        const locStr = h.displayed_location?.location || "Online";
        const isVirtual = /online|virtual/i.test(locStr);
        const parts = locStr.split(",").map((p) => p.trim());
        const city = isVirtual ? "Online" : parts[0] || "TBA";
        const countryMeta = isVirtual
          ? { country: "Global", countryCode: "GLB", region: "Global" as const }
          : resolveCountryMeta(parts[parts.length - 1]);
        const prize = parseDevpostPrize(h.prize_amount);
        const dates = parseDevpostStartDate(h.submission_period_dates);
        const org =
          h.organization_name && h.organization_name.toLowerCase() !== "nill"
            ? h.organization_name.trim()
            : "Devpost Community";
        const themes = Array.isArray(h.themes)
          ? h.themes
              .map((t) => t?.name)
              .filter((x): x is string => Boolean(x))
              .slice(0, 4)
          : [];
        const img = h.thumbnail_url
          ? h.thumbnail_url.startsWith("//")
            ? `https:${h.thumbnail_url}`
            : h.thumbnail_url.startsWith("http")
              ? h.thumbnail_url
              : undefined
          : undefined;
        let organizerLogoUrl: string | undefined;
        try {
          const u = new URL(h.url as string);
          organizerLogoUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(u.hostname)}&sz=128`;
        } catch {
          organizerLogoUrl = undefined;
        }
        const perksInfo = inferPerksAndSwag(
          `${h.title || ""} ${themes.join(" ")}`,
          true,
          "devpost"
        );
        return {
          id: `devpost-${h.id || (h.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          title: (h.title || "").trim(),
          category: "hackathon",
          mode: isVirtual ? "virtual" : "in-person",
          region: countryMeta.region,
          country: countryMeta.country,
          countryCode: countryMeta.countryCode,
          city,
          startDate: dates.start,
          endDate: dates.end,
          registrationDeadline: dates.end,
          prizePoolUsd: prize.usd,
          prizeDisplay: prize.display,
          isFree: true,
          priceDisplay: "Free",
          perks: perksInfo.perks,
          swagInfo: perksInfo.swagInfo,
          organizer: org,
          organizerLinks: {
            website: h.url as string,
          },
          hosts: [
            { name: org, role: "Organizer", org, links: { website: h.url as string } },
            {
              name: "Devpost",
              role: "Submission Platform",
              org: "Devpost",
              links: { website: "https://devpost.com/hackathons", twitter: "https://x.com/devpost" },
            },
          ],
          tracks: themes.length > 0 ? themes : inferTracks(h.title || ""),
          audience: ["Developers", "Builders", "Students"],
          source: "devpost",
          sourceLabel: "Live: Devpost",
          isLive: true,
          url: h.url as string,
          imageUrl: img,
          organizerLogoUrl,
          summary: `Live hackathon indexed from Devpost (${h.submission_period_dates || "Dates on site"}). Organized by ${org}.`,
          status: h.open_state === "open" ? "open" : "upcoming",
          addedAt: checkedAt.slice(0, 10),
        };
      });

    return {
      events,
      health: {
        source: "devpost",
        label: "Devpost",
        status: events.length > 0 ? "ok" : "fallback",
        count: events.length,
        message:
          events.length > 0
            ? `Fetched ${events.length} live open & upcoming hackathons.`
            : "Devpost returned no listings; showing verified directory entries.",
        checkedAt,
      },
    };
  } catch {
    return {
      events: [],
      health: {
        source: "devpost",
        label: "Devpost",
        status: "fallback",
        count: 0,
        message:
          "Devpost endpoint rate-limited or unreachable. Showing verified directory records.",
        checkedAt,
      },
    };
  }
}

export async function aggregateEvents(): Promise<EventsApiResponse> {
  const syncedAt = new Date().toISOString();
  const [lumaResult, devpostResult] = await Promise.all([
    fetchLumaEvents(),
    fetchDevpostEvents(),
  ]);

  const seen = new Set<string>();
  const combined: CircuitEvent[] = [];
  for (const ev of [...lumaResult.events, ...devpostResult.events, ...DIRECTORY_EVENTS]) {
    const key = ev.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    combined.push(ev);
  }

  combined.sort((a, b) => {
    const ta = new Date(a.startDate).getTime();
    const tb = new Date(b.startDate).getTime();
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
    if (Number.isNaN(ta)) return 1;
    if (Number.isNaN(tb)) return -1;
    return ta - tb;
  });

  const directoryHealth: SourceHealth = {
    source: "directory",
    label: "Verified 2027 Directory",
    status: "ok",
    count: DIRECTORY_EVENTS.length,
    message:
      "Curated global events including China (Shanghai, Beijing, Shenzhen, HK), Europe, US, India, Nepal, Africa & LatAm.",
    checkedAt: syncedAt,
  };

  return {
    events: combined,
    sources: [lumaResult.health, devpostResult.health, directoryHealth],
    syncedAt,
    liveCount: lumaResult.events.length + devpostResult.events.length,
    directoryCount: DIRECTORY_EVENTS.length,
  };
}
