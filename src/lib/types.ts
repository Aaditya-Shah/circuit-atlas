export type EventCategory =
  | "hackathon"
  | "startup"
  | "conference"
  | "meetup"
  | "demo-day"
  | "workshop";

export type EventMode = "in-person" | "virtual" | "hybrid";

export type EventRegion =
  | "North America"
  | "Europe"
  | "Asia"
  | "Middle East"
  | "Latin America"
  | "Africa"
  | "Oceania"
  | "Global";

export type EventSource =
  | "luma"
  | "devpost"
  | "mlh"
  | "ethglobal"
  | "dorahacks"
  | "directory"
  | "imported"
  | "manual";

export type EventStatus = "open" | "upcoming" | "ongoing" | "ended";

export type TrackerStage =
  | "watching"
  | "registered"
  | "team-forming"
  | "submitted"
  | "attended";

export interface ContactLinks {
  email?: string;
  website?: string;
  twitter?: string;
  linkedin?: string;
  instagram?: string;
  youtube?: string;
  lumaProfile?: string;
  calendarUrl?: string;
}

export interface EventHost {
  name: string;
  role: string;
  org?: string;
  avatarUrl?: string;
  bio?: string;
  links?: ContactLinks;
}

export interface CircuitEvent {
  id: string;
  title: string;
  category: EventCategory;
  mode: EventMode;
  region: EventRegion;
  country: string;
  countryCode: string; // ISO 3166-1 numeric (3-digit string) for world-atlas or "GLB"
  city: string;
  venue?: string;
  fullAddress?: string;
  lat?: number;
  lng?: number;
  startDate: string;
  endDate?: string;
  registrationDeadline?: string;
  timezone?: string;
  prizePoolUsd: number | null;
  prizeDisplay: string;
  isFree: boolean | null;
  priceDisplay?: string;
  requireApproval?: boolean;
  perks: string[];
  swagInfo: string;
  eligibility?: string;
  teamSize?: string;
  organizer: string;
  organizerLinks?: ContactLinks;
  contactEmail?: string;
  hosts: EventHost[];
  tracks: string[];
  audience: string[];
  source: EventSource;
  sourceLabel: string;
  isLive: boolean;
  url: string;
  imageUrl?: string;
  organizerLogoUrl?: string;
  summary: string;
  status: EventStatus;
  addedAt: string;
}

export interface SourceHealth {
  source: string;
  label: string;
  status: "ok" | "partial" | "fallback";
  count: number;
  message: string;
  checkedAt: string;
}

export interface EventsApiResponse {
  events: CircuitEvent[];
  sources: SourceHealth[];
  syncedAt: string;
  liveCount: number;
  directoryCount: number;
}

export interface TrackedChecklist {
  registered: boolean;
  travel: boolean;
  team: boolean;
  pitch: boolean;
  submitted: boolean;
}

export interface TrackedRecord {
  eventId: string;
  stage: TrackerStage;
  notes: string;
  checklist: TrackedChecklist;
  updatedAt: string;
}

export type ActiveView = "atlas" | "people" | "tracker" | "calendar";
export type AtlasDisplayMode = "feed" | "table" | "map";

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  hackathon: "Hackathon",
  startup: "Startup & VC",
  conference: "Conference",
  meetup: "Meetup & Night",
  "demo-day": "Demo Day",
  workshop: "Workshop",
};

export const MODE_LABELS: Record<EventMode, string> = {
  "in-person": "In-person",
  virtual: "Virtual",
  hybrid: "Hybrid",
};

export const SOURCE_LABELS: Record<EventSource, string> = {
  luma: "Luma",
  devpost: "Devpost",
  mlh: "MLH",
  ethglobal: "ETHGlobal",
  dorahacks: "DoraHacks",
  directory: "Verified Directory",
  imported: "Imported URL",
  manual: "Custom Entry",
};

export const STAGE_LABELS: Record<TrackerStage, string> = {
  watching: "Watching",
  registered: "Registered",
  "team-forming": "Team Forming",
  submitted: "Submitted",
  attended: "Attended",
};

export const STAGE_ORDER: TrackerStage[] = [
  "watching",
  "registered",
  "team-forming",
  "submitted",
  "attended",
];
