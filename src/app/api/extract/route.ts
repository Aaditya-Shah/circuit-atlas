import { NextResponse } from "next/server";

export const revalidate = 3600;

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

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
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

function resolveAbsUrl(raw: string | undefined, base: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.startsWith("data:")) return undefined;
  try {
    const u = new URL(cleaned, base);
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawUrl = (searchParams.get("url") || "").trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url parameter." }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid URL." }, { status: 400 });
  }
  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return NextResponse.json({ error: "Only http/https allowed." }, { status: 400 });
  }
  if (isBlockedHostname(target.hostname)) {
    return NextResponse.json({ error: "Blocked host." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  const fallbackLogo = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
    target.hostname
  )}&sz=128`;

  try {
    const res = await fetch(target.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "CircuitEventAtlas/1.0 (+https://circuit-atlas-drab.vercel.app)",
      },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return NextResponse.json(
        {
          url: target.toString(),
          imageUrl: null,
          logoUrl: fallbackLogo,
          email: null,
          twitter: null,
          perks: [],
          status: res.status,
        },
        {
          headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
        }
      );
    }

    const finalUrl = new URL(res.url);
    if (isBlockedHostname(finalUrl.hostname)) {
      return NextResponse.json({ error: "Redirect target blocked." }, { status: 400 });
    }

    const html = (await res.text()).slice(0, 750_000);
    const rawOgImage =
      extractMeta(html, "og:image:secure_url") ||
      extractMeta(html, "og:image") ||
      extractMeta(html, "twitter:image:src") ||
      extractMeta(html, "twitter:image");
    const imageUrl = resolveAbsUrl(rawOgImage, finalUrl.toString()) || null;

    const iconMatch =
      html.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ||
      html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i);
    const logoUrl = resolveAbsUrl(iconMatch?.[1], finalUrl.toString()) || fallbackLogo;

    const mailtoMatch = html.match(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
    const email = mailtoMatch?.[1]?.toLowerCase() || null;

    const tw = extractMeta(html, "twitter:creator") || extractMeta(html, "twitter:site");
    const twitter = tw ? `https://x.com/${tw.replace(/^@/, "")}` : null;

    const description =
      extractMeta(html, "og:description") || extractMeta(html, "description") || null;

    // Extract real perk/swag signals from page text
    const plain = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .toLowerCase();
    const perks: string[] = [];
    if (/\b(swag|merch|t-shirt|hoodie|sticker pack)\b/.test(plain)) perks.push("Swag / Merch");
    if (/\b(travel stipend|travel grant|flight reimbursement)\b/.test(plain)) {
      perks.push("Travel Stipend");
    }
    if (/\b(free meals|free food|meals provided|lunch and dinner|catered)\b/.test(plain)) {
      perks.push("Food & Drinks");
    }
    if (/\b(api credits|cloud credits|gpu credits|free credits)\b/.test(plain)) {
      perks.push("API / Compute Credits");
    }
    if (/\b(mentors|mentorship)\b/.test(plain)) perks.push("Mentorship");
    if (/\b(accommodation|hotel provided|lodging)\b/.test(plain)) {
      perks.push("Accommodation");
    }

    return NextResponse.json(
      {
        url: target.toString(),
        imageUrl,
        logoUrl,
        email,
        twitter,
        description: description ? description.slice(0, 320) : null,
        perks,
        extractedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        url: target.toString(),
        imageUrl: null,
        logoUrl: fallbackLogo,
        email: null,
        twitter: null,
        perks: [],
        error: "Timeout or site blocked automated fetch.",
      },
      { status: 200 }
    );
  } finally {
    clearTimeout(timer);
  }
}
