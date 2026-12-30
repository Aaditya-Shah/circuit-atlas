import { NextResponse } from "next/server";
import { fetchSingleLumaHub } from "@/lib/aggregator";
import { LUMA_CITY_HUBS } from "@/lib/countries";

export const revalidate = 600;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = (searchParams.get("slug") || "").trim().toLowerCase();
  const hub = LUMA_CITY_HUBS.find((h) => h.slug === slug || h.lumaSlug === slug);

  if (!hub) {
    return NextResponse.json(
      { error: "Unknown city slug.", available: LUMA_CITY_HUBS.map((h) => h.slug) },
      { status: 400 }
    );
  }

  try {
    const events = await fetchSingleLumaHub(hub.slug, 15);
    return NextResponse.json(
      { hub, events, fetchedAt: new Date().toISOString() },
      {
        headers: {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        error: `Could not reach Luma feed for ${hub.city}. Try importing a specific lu.ma link instead.`,
        hub,
        events: [],
      },
      { status: 502 }
    );
  }
}
