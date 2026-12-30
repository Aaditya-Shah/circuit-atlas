import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveCountryMeta } from "@/lib/countries";
import type { EventSource } from "@/lib/types";

const requestSchema = z.object({
  url: z.string().url().max(600),
});

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "169.254.169.254" ||
    h === "metadata.google.internal"
  ) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  if (/^(fc|fd|fe80):/i.test(h)) return true;
  return false;
}

function detectSource(hostname: string): { source: EventSource; label: string } {
  const h = hostname.toLowerCase();
  if (h.includes("lu.ma") || h.includes("luma.com")) return { source: "luma", label: "Imported: Luma" };
  if (h.includes("devpost.com")) return { source: "devpost", label: "Imported: Devpost" };
  if (h.includes("ethglobal.com")) return { source: "ethglobal", label: "Imported: ETHGlobal" };
  if (h.includes("dorahacks.io")) return { source: "dorahacks", label: "Imported: DoraHacks" };
  if (h.includes("mlh.io") || h.includes("mlh.com")) return { source: "mlh", label: "Imported: MLH" };
  return { source: "imported", label: "Imported URL" };
}

function extractMeta(html: string, key: string): string | undefined {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeEntities(m[1].trim());
  }
  return undefined;
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractJsonLdEvent(html: string): Record<string, unknown> | null {
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const item of items) {
        const type = String(item?.["@type"] || "").toLowerCase();
        if (type.includes("event")) return item as Record<string, unknown>;
      }
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }
  return null;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid http or https event URL." },
      { status: 400 }
    );
  }

  const target = new URL(parsed.data.url);
  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return NextResponse.json({ error: "Only http and https URLs are allowed." }, { status: 400 });
  }
  if (isBlockedHostname(target.hostname)) {
    return NextResponse.json({ error: "Private or local URLs cannot be fetched." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(target.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "CircuitEventAtlas/1.0 (+https://circuit-atlas.vercel.app)",
      },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Site returned HTTP ${res.status}. You can still add the details manually.` },
        { status: 502 }
      );
    }

    const finalHost = new URL(res.url).hostname;
    if (isBlockedHostname(finalHost)) {
      return NextResponse.json({ error: "Redirect target blocked." }, { status: 400 });
    }

    const html = (await res.text()).slice(0, 1_000_000);
    const ld = extractJsonLdEvent(html);

    const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const title =
      (typeof ld?.name === "string" && ld.name) ||
      extractMeta(html, "og:title") ||
      (titleTag ? decodeEntities(titleTag.trim()) : target.hostname);

    const summary =
      (typeof ld?.description === "string" && ld.description.slice(0, 420)) ||
      extractMeta(html, "og:description") ||
      extractMeta(html, "description") ||
      "Imported event page. Review date and prize details before saving.";

    const startDate =
      typeof ld?.startDate === "string"
        ? ld.startDate.slice(0, 10)
        : new Date().toISOString().slice(0, 10);
    const endDate =
      typeof ld?.endDate === "string" ? ld.endDate.slice(0, 10) : startDate;

    const locationObj = (ld?.location || {}) as Record<string, unknown>;
    const addrObj = (locationObj?.address || {}) as Record<string, unknown>;
    const locType = String(locationObj?.["@type"] || "").toLowerCase();
    const isVirtual =
      locType.includes("virtual") ||
      /online|virtual/i.test(`${title} ${locationObj?.name || ""}`);

    const countryRaw =
      typeof addrObj?.addressCountry === "string"
        ? addrObj.addressCountry
        : typeof addrObj?.addressCountry === "object" && addrObj.addressCountry
          ? String((addrObj.addressCountry as Record<string, unknown>).name || "")
          : "";
    const meta = isVirtual
      ? { country: "Global", countryCode: "GLB", region: "Global" as const }
      : resolveCountryMeta(countryRaw || undefined);

    const city = isVirtual
      ? "Online"
      : typeof addrObj?.addressLocality === "string"
        ? addrObj.addressLocality
        : "TBA";

    const orgObj = (ld?.organizer || {}) as Record<string, unknown>;
    const organizer =
      typeof orgObj?.name === "string"
        ? orgObj.name
        : extractMeta(html, "og:site_name") || target.hostname.replace(/^www\./, "");

    const src = detectSource(target.hostname);
    const imageUrl = extractMeta(html, "og:image");
    const mailtoMatch = html.match(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
    const contactEmail = mailtoMatch?.[1]?.toLowerCase();
    const twitterCreator = extractMeta(html, "twitter:creator");
    const twitter = twitterCreator
      ? `https://x.com/${twitterCreator.replace(/^@/, "")}`
      : undefined;

    return NextResponse.json({
      draft: {
        title: title.slice(0, 180),
        summary: summary.slice(0, 420),
        startDate,
        endDate,
        mode: isVirtual ? "virtual" : "in-person",
        country: meta.country,
        countryCode: meta.countryCode,
        region: meta.region,
        city,
        venue: typeof locationObj?.name === "string" ? locationObj.name : undefined,
        organizer,
        contactEmail,
        organizerLinks:
          contactEmail || twitter ? { email: contactEmail, twitter, website: target.toString() } : undefined,
        source: src.source,
        sourceLabel: src.label,
        url: target.toString(),
        imageUrl,
      },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Could not fetch that page right now (timeout or blocked by site). Use the Manual tab to save it.",
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
