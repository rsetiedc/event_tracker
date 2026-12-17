export type Dimension = "eventType" | "timing" | "mode" | "audience" | "topic";

export const DIMENSIONS: { key: Dimension; label: string; short: string }[] = [
  { key: "eventType", label: "Event type", short: "TYPE" },
  { key: "timing", label: "Timing", short: "TIME" },
  { key: "mode", label: "Mode", short: "MODE" },
  { key: "audience", label: "Audience", short: "AUD" },
  { key: "topic", label: "Topic", short: "TOPIC" },
];

export type TrendStatus = "rising" | "falling" | "steady" | "emerging";

export interface EventRecord {
  id: number;
  uploadId: number;
  name: string;
  date: string;
  eventType: string;
  timing: string;
  mode: string;
  audience: string;
  topic: string;
  registrations: number | null;
  attendees: number;
}

export interface ParsedEvent {
  name: string;
  date: string;
  eventType: string;
  timing: string;
  mode: string;
  audience: string;
  topic: string;
  registrations: number | null;
  attendees: number;
}

export interface UploadRecord {
  id: number;
  filename: string;
  uploadedAt: string;
  rowCount: number;
  skippedCount: number;
  warnings: string[];
  source: string;
  headers: string[];
  mapping: Record<string, number>;
}

export interface FactorStat {
  value: string;
  events: number;
  attendees: number;
  share: number;
  avgAttendees: number;
  medianAttendees: number;
  recentAvg: number | null;
  baselineAvg: number | null;
  recentEvents: number;
  baselineEvents: number;
  deltaAvg: number | null;
  deltaPct: number | null;
  trend: TrendStatus;
}

export interface TrendFlag {
  dimension: Dimension;
  dimensionLabel: string;
  value: string;
  deltaAvg: number;
  deltaPct: number;
  recentAvg: number;
  baselineAvg: number;
  recentEvents: number;
  baselineEvents: number;
  trend: TrendStatus;
}

export interface YearlyPoint {
  year: string;
  label: string;
  events: number;
  attendees: number;
  avgAttendees: number;
  medianAttendees: number;
}

export interface NameCount {
  value: string;
  events: number;
  attendees: number;
  avgAttendees: number;
}

export interface MonthStat {
  month: number;
  events: number;
  attendees: number;
  avgAttendees: number;
}

export interface WeekdayStat {
  day: number;
  label: string;
  events: number;
  attendees: number;
  avgAttendees: number;
}

export interface YearEvent {
  name: string;
  date: string;
  eventType: string;
  topic: string;
  attendees: number;
}

export interface YearDetail {
  year: string;
  from: string | null;
  to: string | null;
  events: number;
  attendees: number;
  avgAttendees: number;
  medianAttendees: number;
  weekendEvents: number;
  weekdayEvents: number;
  onlineEvents: number;
  offlineEvents: number;
  topTypes: NameCount[];
  topTopics: NameCount[];
  monthly: MonthStat[];
  topEvents: YearEvent[];
}

export interface Recommendation {
  id: string;
  kind: "programme" | "timing" | "topic" | "format" | "season" | "risk" | "ops";
  title: string;
  detail: string;
  metric: string;
  sample: string;
  confidence: "high" | "medium" | "low";
  evidence: { label: string; value: string }[];
}

export interface DataQuality {
  rows: number;
  uploads: number;
  skippedRows: number;
  registrationsRecorded: number;
  generalTopics: number;
  otherTypes: number;
  zeroParticipantEvents: number;
  singleValueAudience: string | null;
  years: string[];
  sources: string[];
}

export interface DashboardData {
  hasData: boolean;
  referenceDate: string | null;
  overview: {
    events: number;
    attendees: number;
    avgAttendees: number;
    medianAttendees: number;
    largestEvent: { name: string; date: string; attendees: number } | null;
    registrations: number | null;
    from: string | null;
    to: string | null;
    latestYear: string | null;
    priorYear: string | null;
    latestYearAvg: number | null;
    priorYearAvg: number | null;
    latestYearAttendees: number | null;
    priorYearAttendees: number | null;
    deltaAvg: number | null;
    deltaPct: number | null;
    distinctValues: Record<Dimension, number>;
  };
  yearly: YearlyPoint[];
  years: YearDetail[];
  factors: Record<Dimension, FactorStat[]>;
  flags: TrendFlag[];
  recommendations: Recommendation[];
  quality: DataQuality;
  sizeDistribution: { label: string; events: number; attendees: number }[];
  weekdays: WeekdayStat[];
  recentEvents: EventRecord[];
  uploads: UploadRecord[];
}

export interface ForecastInput {
  eventType: string;
  timing: string;
  mode: string;
  audience: string;
  topic: string;
}

export interface ForecastBreakdown {
  dimension: Dimension;
  label: string;
  level: string;
  levelAvg: number | null;
  matchedEvents: number;
  effectPct: number;
  momentumPct: number;
  effectParticipants: number;
  supported: boolean;
}

export interface ForecastResult {
  input: ForecastInput;
  baseAvg: number;
  predicted: number;
  low: number;
  high: number;
  confidence: "high" | "medium" | "low";
  coverage: number;
  breakdown: ForecastBreakdown[];
  similar: (EventRecord & { matchScore: number })[];
  missingLevels: string[];
  matchedEventsTotal: number;
}
