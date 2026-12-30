import { NextResponse } from "next/server";
import { aggregateEvents } from "@/lib/aggregator";

export const revalidate = 600;

export async function GET() {
  const payload = await aggregateEvents();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
    },
  });
}
