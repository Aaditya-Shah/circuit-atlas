import type { EventRegion } from "./types";

export interface CityHub {
  slug: string;
  city: string;
  country: string;
  countryCode: string; // ISO 3166-1 numeric for world-atlas countries-110m.json
  region: EventRegion;
  lat: number;
  lng: number;
  lumaSlug?: string;
}

export const COUNTRY_CODES: Record<string, { code: string; region: EventRegion }> = {
  "United States": { code: "840", region: "North America" },
  Canada: { code: "124", region: "North America" },
  Brazil: { code: "076", region: "Latin America" },
  France: { code: "250", region: "Europe" },
  Germany: { code: "276", region: "Europe" },
  "United Kingdom": { code: "826", region: "Europe" },
  Portugal: { code: "620", region: "Europe" },
  Italy: { code: "380", region: "Europe" },
  Finland: { code: "246", region: "Europe" },
  Netherlands: { code: "528", region: "Europe" },
  Switzerland: { code: "756", region: "Europe" },
  India: { code: "356", region: "Asia" },
  Nepal: { code: "524", region: "Asia" },
  Singapore: { code: "702", region: "Asia" },
  Japan: { code: "392", region: "Asia" },
  "South Korea": { code: "410", region: "Asia" },
  "Hong Kong": { code: "344", region: "Asia" },
  "United Arab Emirates": { code: "784", region: "Middle East" },
  Qatar: { code: "634", region: "Middle East" },
  Kenya: { code: "404", region: "Africa" },
  Nigeria: { code: "566", region: "Africa" },
  "South Africa": { code: "710", region: "Africa" },
  Australia: { code: "036", region: "Oceania" },
  Global: { code: "GLB", region: "Global" },
};

export const LUMA_CITY_HUBS: CityHub[] = [
  {
    slug: "sf",
    city: "San Francisco",
    country: "United States",
    countryCode: "840",
    region: "North America",
    lat: 37.7749,
    lng: -122.4194,
    lumaSlug: "sf",
  },
  {
    slug: "nyc",
    city: "New York",
    country: "United States",
    countryCode: "840",
    region: "North America",
    lat: 40.7128,
    lng: -74.006,
    lumaSlug: "nyc",
  },
  {
    slug: "london",
    city: "London",
    country: "United Kingdom",
    countryCode: "826",
    region: "Europe",
    lat: 51.5074,
    lng: -0.1278,
    lumaSlug: "london",
  },
  {
    slug: "singapore",
    city: "Singapore",
    country: "Singapore",
    countryCode: "702",
    region: "Asia",
    lat: 1.3521,
    lng: 103.8198,
    lumaSlug: "singapore",
  },
  {
    slug: "bengaluru",
    city: "Bengaluru",
    country: "India",
    countryCode: "356",
    region: "Asia",
    lat: 12.9716,
    lng: 77.5946,
    lumaSlug: "bengaluru",
  },
  {
    slug: "tokyo",
    city: "Tokyo",
    country: "Japan",
    countryCode: "392",
    region: "Asia",
    lat: 35.6762,
    lng: 139.6503,
    lumaSlug: "tokyo",
  },
  {
    slug: "berlin",
    city: "Berlin",
    country: "Germany",
    countryCode: "276",
    region: "Europe",
    lat: 52.52,
    lng: 13.405,
    lumaSlug: "berlin",
  },
  {
    slug: "dubai",
    city: "Dubai",
    country: "United Arab Emirates",
    countryCode: "784",
    region: "Middle East",
    lat: 25.2048,
    lng: 55.2708,
    lumaSlug: "dubai",
  },
  {
    slug: "paris",
    city: "Paris",
    country: "France",
    countryCode: "250",
    region: "Europe",
    lat: 48.8566,
    lng: 2.3522,
    lumaSlug: "paris",
  },
  {
    slug: "toronto",
    city: "Toronto",
    country: "Canada",
    countryCode: "124",
    region: "North America",
    lat: 43.6532,
    lng: -79.3832,
    lumaSlug: "toronto",
  },
];

export function resolveCountryMeta(countryName?: string | null): {
  country: string;
  countryCode: string;
  region: EventRegion;
} {
  if (!countryName) {
    return { country: "Global", countryCode: "GLB", region: "Global" };
  }
  const normalized = countryName.trim();
  const aliasMap: Record<string, string> = {
    USA: "United States",
    "U.S.": "United States",
    US: "United States",
    UK: "United Kingdom",
    "U.K.": "United Kingdom",
    UAE: "United Arab Emirates",
    "Korea, Republic of": "South Korea",
  };
  const key = aliasMap[normalized] || normalized;
  const hit = COUNTRY_CODES[key];
  if (hit) {
    return { country: key, countryCode: hit.code, region: hit.region };
  }
  const partial = Object.entries(COUNTRY_CODES).find(([k]) =>
    key.toLowerCase().includes(k.toLowerCase())
  );
  if (partial) {
    return { country: partial[0], countryCode: partial[1].code, region: partial[1].region };
  }
  return { country: key, countryCode: "GLB", region: "Global" };
}
