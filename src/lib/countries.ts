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
  defaultFetch?: boolean;
}

export const COUNTRY_CODES: Record<string, { code: string; region: EventRegion }> = {
  // North America
  "United States": { code: "840", region: "North America" },
  Canada: { code: "124", region: "North America" },
  Mexico: { code: "484", region: "Latin America" },
  // Latin America
  Brazil: { code: "076", region: "Latin America" },
  Argentina: { code: "032", region: "Latin America" },
  Colombia: { code: "170", region: "Latin America" },
  Chile: { code: "152", region: "Latin America" },
  Peru: { code: "604", region: "Latin America" },
  Uruguay: { code: "858", region: "Latin America" },
  // Europe
  "United Kingdom": { code: "826", region: "Europe" },
  France: { code: "250", region: "Europe" },
  Germany: { code: "276", region: "Europe" },
  Netherlands: { code: "528", region: "Europe" },
  Switzerland: { code: "756", region: "Europe" },
  Sweden: { code: "752", region: "Europe" },
  Norway: { code: "578", region: "Europe" },
  Finland: { code: "246", region: "Europe" },
  Denmark: { code: "208", region: "Europe" },
  Ireland: { code: "372", region: "Europe" },
  Spain: { code: "724", region: "Europe" },
  Portugal: { code: "620", region: "Europe" },
  Italy: { code: "380", region: "Europe" },
  Poland: { code: "616", region: "Europe" },
  Czechia: { code: "203", region: "Europe" },
  Austria: { code: "040", region: "Europe" },
  Belgium: { code: "056", region: "Europe" },
  Greece: { code: "300", region: "Europe" },
  Estonia: { code: "233", region: "Europe" },
  Romania: { code: "642", region: "Europe" },
  Ukraine: { code: "804", region: "Europe" },
  Turkey: { code: "792", region: "Europe" },
  // Asia (including China, Hong Kong, Taiwan)
  China: { code: "156", region: "Asia" },
  "Hong Kong": { code: "344", region: "Asia" },
  Taiwan: { code: "158", region: "Asia" },
  Japan: { code: "392", region: "Asia" },
  "South Korea": { code: "410", region: "Asia" },
  Singapore: { code: "702", region: "Asia" },
  India: { code: "356", region: "Asia" },
  Nepal: { code: "524", region: "Asia" },
  Pakistan: { code: "586", region: "Asia" },
  Bangladesh: { code: "050", region: "Asia" },
  "Sri Lanka": { code: "144", region: "Asia" },
  Thailand: { code: "764", region: "Asia" },
  Vietnam: { code: "704", region: "Asia" },
  Indonesia: { code: "360", region: "Asia" },
  Malaysia: { code: "458", region: "Asia" },
  Philippines: { code: "608", region: "Asia" },
  // Middle East
  "United Arab Emirates": { code: "784", region: "Middle East" },
  Qatar: { code: "634", region: "Middle East" },
  "Saudi Arabia": { code: "682", region: "Middle East" },
  Israel: { code: "376", region: "Middle East" },
  Bahrain: { code: "048", region: "Middle East" },
  Jordan: { code: "400", region: "Middle East" },
  // Africa
  Kenya: { code: "404", region: "Africa" },
  Nigeria: { code: "566", region: "Africa" },
  "South Africa": { code: "710", region: "Africa" },
  Egypt: { code: "818", region: "Africa" },
  Morocco: { code: "504", region: "Africa" },
  Ghana: { code: "288", region: "Africa" },
  Rwanda: { code: "646", region: "Africa" },
  // Oceania
  Australia: { code: "036", region: "Oceania" },
  "New Zealand": { code: "554", region: "Oceania" },
  // Global
  Global: { code: "GLB", region: "Global" },
};

// All verified live Luma Discover city slugs (38 cities across 6 continents).
// Hubs with defaultFetch: true load automatically during SSR/sync; all others
// can be loaded on-demand via /api/city?slug=<slug>.
export const LUMA_CITY_HUBS: CityHub[] = [
  { slug: "sf", city: "San Francisco", country: "United States", countryCode: "840", region: "North America", lat: 37.7749, lng: -122.4194, lumaSlug: "sf", defaultFetch: true },
  { slug: "nyc", city: "New York", country: "United States", countryCode: "840", region: "North America", lat: 40.7128, lng: -74.006, lumaSlug: "nyc", defaultFetch: true },
  { slug: "austin", city: "Austin", country: "United States", countryCode: "840", region: "North America", lat: 30.2672, lng: -97.7431, lumaSlug: "austin" },
  { slug: "miami", city: "Miami", country: "United States", countryCode: "840", region: "North America", lat: 25.7617, lng: -80.1918, lumaSlug: "miami" },
  { slug: "seattle", city: "Seattle", country: "United States", countryCode: "840", region: "North America", lat: 47.6062, lng: -122.3321, lumaSlug: "seattle" },
  { slug: "boston", city: "Boston", country: "United States", countryCode: "840", region: "North America", lat: 42.3601, lng: -71.0589, lumaSlug: "boston" },
  { slug: "la", city: "Los Angeles", country: "United States", countryCode: "840", region: "North America", lat: 34.0522, lng: -118.2437, lumaSlug: "la" },
  { slug: "chicago", city: "Chicago", country: "United States", countryCode: "840", region: "North America", lat: 41.8781, lng: -87.6298, lumaSlug: "chicago" },
  { slug: "toronto", city: "Toronto", country: "Canada", countryCode: "124", region: "North America", lat: 43.6532, lng: -79.3832, lumaSlug: "toronto", defaultFetch: true },
  { slug: "vancouver", city: "Vancouver", country: "Canada", countryCode: "124", region: "North America", lat: 49.2827, lng: -123.1207, lumaSlug: "vancouver" },
  { slug: "london", city: "London", country: "United Kingdom", countryCode: "826", region: "Europe", lat: 51.5074, lng: -0.1278, lumaSlug: "london", defaultFetch: true },
  { slug: "paris", city: "Paris", country: "France", countryCode: "250", region: "Europe", lat: 48.8566, lng: 2.3522, lumaSlug: "paris", defaultFetch: true },
  { slug: "berlin", city: "Berlin", country: "Germany", countryCode: "276", region: "Europe", lat: 52.52, lng: 13.405, lumaSlug: "berlin", defaultFetch: true },
  { slug: "amsterdam", city: "Amsterdam", country: "Netherlands", countryCode: "528", region: "Europe", lat: 52.3676, lng: 4.9041, lumaSlug: "amsterdam", defaultFetch: true },
  { slug: "zurich", city: "Zurich", country: "Switzerland", countryCode: "756", region: "Europe", lat: 47.3769, lng: 8.5417, lumaSlug: "zurich", defaultFetch: true },
  { slug: "stockholm", city: "Stockholm", country: "Sweden", countryCode: "752", region: "Europe", lat: 59.3293, lng: 18.0686, lumaSlug: "stockholm" },
  { slug: "madrid", city: "Madrid", country: "Spain", countryCode: "724", region: "Europe", lat: 40.4168, lng: -3.7038, lumaSlug: "madrid" },
  { slug: "lisbon", city: "Lisbon", country: "Portugal", countryCode: "620", region: "Europe", lat: 38.7223, lng: -9.1393, lumaSlug: "lisbon" },
  { slug: "warsaw", city: "Warsaw", country: "Poland", countryCode: "616", region: "Europe", lat: 52.2297, lng: 21.0122, lumaSlug: "warsaw" },
  { slug: "dublin", city: "Dublin", country: "Ireland", countryCode: "372", region: "Europe", lat: 53.3498, lng: -6.2603, lumaSlug: "dublin" },
  { slug: "hongkong", city: "Hong Kong", country: "Hong Kong", countryCode: "344", region: "Asia", lat: 22.3193, lng: 114.1694, lumaSlug: "hongkong", defaultFetch: true },
  { slug: "taipei", city: "Taipei", country: "Taiwan", countryCode: "158", region: "Asia", lat: 25.033, lng: 121.5654, lumaSlug: "taipei", defaultFetch: true },
  { slug: "seoul", city: "Seoul", country: "South Korea", countryCode: "410", region: "Asia", lat: 37.5665, lng: 126.978, lumaSlug: "seoul", defaultFetch: true },
  { slug: "tokyo", city: "Tokyo", country: "Japan", countryCode: "392", region: "Asia", lat: 35.6762, lng: 139.6503, lumaSlug: "tokyo", defaultFetch: true },
  { slug: "singapore", city: "Singapore", country: "Singapore", countryCode: "702", region: "Asia", lat: 1.3521, lng: 103.8198, lumaSlug: "singapore", defaultFetch: true },
  { slug: "bengaluru", city: "Bengaluru", country: "India", countryCode: "356", region: "Asia", lat: 12.9716, lng: 77.5946, lumaSlug: "bengaluru", defaultFetch: true },
  { slug: "mumbai", city: "Mumbai", country: "India", countryCode: "356", region: "Asia", lat: 19.076, lng: 72.8777, lumaSlug: "mumbai" },
  { slug: "bangkok", city: "Bangkok", country: "Thailand", countryCode: "764", region: "Asia", lat: 13.7563, lng: 100.5018, lumaSlug: "bangkok", defaultFetch: true },
  { slug: "jakarta", city: "Jakarta", country: "Indonesia", countryCode: "360", region: "Asia", lat: -6.2088, lng: 106.8456, lumaSlug: "jakarta" },
  { slug: "manila", city: "Manila", country: "Philippines", countryCode: "608", region: "Asia", lat: 14.5995, lng: 120.9842, lumaSlug: "manila" },
  { slug: "kuala-lumpur", city: "Kuala Lumpur", country: "Malaysia", countryCode: "458", region: "Asia", lat: 3.139, lng: 101.6869, lumaSlug: "kuala-lumpur" },
  { slug: "dubai", city: "Dubai", country: "United Arab Emirates", countryCode: "784", region: "Middle East", lat: 25.2048, lng: 55.2708, lumaSlug: "dubai", defaultFetch: true },
  { slug: "tel-aviv", city: "Tel Aviv", country: "Israel", countryCode: "376", region: "Middle East", lat: 32.0853, lng: 34.7818, lumaSlug: "tel-aviv" },
  { slug: "saopaulo", city: "Sao Paulo", country: "Brazil", countryCode: "076", region: "Latin America", lat: -23.5505, lng: -46.6333, lumaSlug: "saopaulo", defaultFetch: true },
  { slug: "mexico-city", city: "Mexico City", country: "Mexico", countryCode: "484", region: "Latin America", lat: 19.4326, lng: -99.1332, lumaSlug: "mexico-city", defaultFetch: true },
  { slug: "lagos", city: "Lagos", country: "Nigeria", countryCode: "566", region: "Africa", lat: 6.5244, lng: 3.3792, lumaSlug: "lagos", defaultFetch: true },
  { slug: "sydney", city: "Sydney", country: "Australia", countryCode: "036", region: "Oceania", lat: -33.8688, lng: 151.2093, lumaSlug: "sydney", defaultFetch: true },
  { slug: "melbourne", city: "Melbourne", country: "Australia", countryCode: "036", region: "Oceania", lat: -37.8136, lng: 144.9631, lumaSlug: "melbourne" },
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
    "United States of America": "United States",
    UK: "United Kingdom",
    "U.K.": "United Kingdom",
    UAE: "United Arab Emirates",
    "Korea, Republic of": "South Korea",
    "Republic of Korea": "South Korea",
    PRC: "China",
    "People's Republic of China": "China",
    "Mainland China": "China",
    "Hong Kong SAR": "Hong Kong",
    "Chinese Taipei": "Taiwan",
    "Czech Republic": "Czechia",
    Türkiye: "Turkey",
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
