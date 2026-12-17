export type EventField =
  | "name"
  | "date"
  | "event_type"
  | "mode"
  | "audience"
  | "topic"
  | "registrations"
  | "attendees";

export const HEADER_ALIASES: Record<EventField, string[]> = {
  name: ["event", "eventname", "name", "title", "session", "sessionname", "eventtitle", "activity", "activityname"],
  date: ["date", "eventdate", "conductedon", "conducteddate", "dateofevent", "when", "eventday"],
  event_type: ["eventtype", "type", "category", "kind", "typeofevent", "typeoftheevent"],
  mode: ["mode", "eventmode", "delivery", "deliverymode", "onlineoffline", "medium", "venue", "venuetype", "modeofevent"],
  audience: ["audience", "audiencetype", "segment", "group", "participanttype", "attendeetype", "targetaudience"],
  topic: ["topic", "theme", "subject", "track", "domain", "area", "domainoftheevent"],
  registrations: [
    "registrations",
    "registered",
    "signups",
    "rsvps",
    "registeredcount",
    "enrolled",
    "invited",
  ],
  attendees: [
    "attendees",
    "attendance",
    "participants",
    "attended",
    "present",
    "attendeecount",
    "actualattendees",
    "headcount",
    "participantcount",
    "noofparticipants",
  ],
};

export const FIELD_LABELS: Record<EventField, string> = {
  name: "Event",
  date: "Date",
  event_type: "Event type",
  mode: "Mode",
  audience: "Audience",
  topic: "Topic",
  registrations: "Registrations",
  attendees: "Attendees",
};

export const REQUIRED_FIELDS: EventField[] = ["date", "attendees"];

export const ACCEPTED_HEADERS: Record<EventField, string> = {
  name: "Event / Event name / Title",
  date: "Date / Event date / Conducted on",
  event_type: "Event type / Type / Category",
  mode: "Mode / Delivery / Venue",
  audience: "Audience / Segment / Group",
  topic: "Topic / Theme / Track",
  registrations: "Registrations / Registered / Sign-ups",
  attendees: "Attendees / Attendance / Participants",
};

export function headerKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function detectMapping(headers: string[]): Partial<Record<EventField, number>> {
  const mapping: Partial<Record<EventField, number>> = {};
  const used = new Set<number>();
  const fields = Object.keys(HEADER_ALIASES) as EventField[];

  // Exact alias matches first, so "event" doesn't steal "event type".
  for (const field of fields) {
    const aliases = HEADER_ALIASES[field];
    for (let i = 0; i < headers.length; i++) {
      if (used.has(i)) continue;
      const key = headerKey(headers[i]);
      if (aliases.includes(key)) {
        mapping[field] = i;
        used.add(i);
        break;
      }
    }
  }
  return mapping;
}

export function titleCase(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w.length === 0 ? w : w[0].toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ");
}

export function normalizeEventType(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return "Other";
  if (/hackathon|hack-a-thon/.test(s)) return "Hackathon";
  if (/workshop|bootcamp|study jam|training/.test(s)) return /bootcamp/.test(s) ? "Bootcamp" : "Workshop";
  if (/tedx|\bted\b|ted talk/.test(s)) return "TEDx Talk";
  if (/talk ?show|fireside|podcast/.test(s)) return "Talk Show";
  if (/webinar|virtual session|online session/.test(s)) return "Webinar";
  if (/panel|roundtable|round table/.test(s)) return "Panel";
  if (/meetup|meet-up/.test(s)) return "Meetup";
  if (/demo day|showcase|expo/.test(s)) return "Demo Day";
  if (/conference|summit|symposium/.test(s)) return "Conference";
  if (/seminar|lecture|guest lecture/.test(s)) return "Seminar";
  if (/competition|contest|challenge|hack/.test(s)) return "Competition";
  if (/network|mixer|social/.test(s)) return "Networking";
  if (/ideathon|idea (?:presentation|competition)|pitch/.test(s)) return "Ideathon";
  if (/tech|technolog|tecnolog|coding|programm/.test(s)) return "Technology Session";
  if (/talk|session|interactive|orientation|interview|mentoring|amA|discussion/.test(s)) return "Talk / Session";
  if (/market|drive|membership|outreach|visit|ceremon|celebration|other/.test(s)) return "Community";
  return titleCase(raw);
}

export function normalizeMode(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (/hybrid/.test(s)) return "Hybrid";
  if (/online|virtual|zoom|webinar|remote|teams|meet/.test(s)) return "Online";
  return "Offline";
}

export function normalizeTopic(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return "General";
  if (/gen ?ai|genai|generative|\bllm|prompt|chatgpt|ai agent|agentic|machine learning|\bml\b|\bai\b|artificial intelligence/.test(s)) {
    return "GenAI";
  }
  if (/front ?end|frontend|react|web dev|html|css|javascript|next\.?js|vue|angular|ui dev/.test(s)) return "Frontend";
  if (/back ?end|backend|api|node|django|spring|server/.test(s)) return "Backend";
  if (/data science|data analytics|analytics|\bdata\b|python|sql|statistics/.test(s)) return "Data Science";
  if (/cyber|security|infosec/.test(s)) return "Cybersecurity";
  if (/devops|cloud|kubernetes|docker|aws|azure|infra/.test(s)) return "Cloud & DevOps";
  if (/mobile|android|ios|flutter|react native/.test(s)) return "Mobile";
  if (/design|\bui\b|\bux\b|figma|creative/.test(s)) return "Design";
  if (/blockchain|web3|crypto|solidity/.test(s)) return "Web3";
  if (/career|resume|interview|soft skill|leadership|communication|placement/.test(s)) return "Career";
  if (/robotics|iot|hardware|embedded|arduino/.test(s)) return "Robotics & IoT";
  // IEDC-style domain fields combine themes ("Entrepreneurship, Innovation")
  // and misspellings ("Entreprenership") — split on commas and normalise each.
  const parts = raw.split(/[,/&+]| and /i).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    const mapped = new Set(parts.map((p) => normalizeTopic(p)));
    mapped.delete("General");
    if (mapped.size === 1) return [...mapped][0];
    if (mapped.size > 1) {
      const canon = [...mapped].map((t) => {
        const low = t.toLowerCase();
        if (low.startsWith("entrepren")) return "Entrepreneurship";
        if (low.startsWith("innovat")) return "Innovation";
        if (low.startsWith("techn")) return "Technology";
        return t;
      });
      return [...new Set(canon)].sort().slice(0, 2).join(" + ");
    }
  }
  const singular = s.replace(/entrepre?n[a-z]*urship/, "entrepreneurship").replace(/^enter([p])reneurship$/, "entrepreneurship");
  if (/entrepreneur|startup|business|venture|incubat/.test(singular)) return "Entrepreneurship";
  if (/innovat|iic|idea/.test(singular)) return "Innovation";
  if (/technolog|tech|coding|programm|engineer/.test(singular)) return "Technology";
  if (/social|community|outreach/.test(singular)) return "Social";
  return titleCase(raw);
}

// When a sheet has no topic column, guess from the event name so the topic
// breakdown still has signal; falls back to "General".
export function inferTopicFromName(raw: string): string {
  const s = raw.toLowerCase();
  if (!s.trim()) return "General";
  if (/gen ?ai|genai|generative|\bllm|prompt|chatgpt|ai agent|agentic|machine learning|\bml\b|\bai\b|artificial intelligence/.test(s)) return "GenAI";
  if (/front ?end|react|web dev|html|css|javascript|next\.?js|drill|code/.test(s)) return "Frontend";
  if (/startup|founder|pitch|venture|entrepreneur|business/.test(s)) return "Entrepreneurship";
  if (/innovate|innovation|ideathon|idea/.test(s)) return "Innovation";
  if (/design|\bui\b|\bux\b|figma/.test(s)) return "Design";
  if (/cyber|security|hack/.test(s)) return "Cybersecurity";
  if (/data|python|sql|analytics/.test(s)) return "Data Science";
  return "General";
}

export function normalizeAudience(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return "General";
  if (/women|girls|she\b/.test(s)) return "Women in Tech";
  if (/beginner|newbie|first.?time/.test(s)) return "Beginners";
  if (/student|undergrad|scholar|college/.test(s)) return "Students";
  if (/faculty|teacher|professor|educator|academic/.test(s)) return "Faculty";
  if (/founder|startup|entrepreneur/.test(s)) return "Founders";
  if (/profession|working|industry|corporate|employee/.test(s)) return "Professionals";
  if (/developer|dev\b|engineer|coder|tech/.test(s)) return "Developers";
  if (/research|phd|postdoc/.test(s)) return "Researchers";
  if (/general|open|all|public|mixed/.test(s)) return "General";
  return titleCase(raw);
}

export function timingFromDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 || dow === 6 ? "Weekend" : "Weekday";
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function toIso(y: number, m: number, d: number): string | null {
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Accepts Excel date cells (Date), Excel serial numbers, ISO strings,
 * "dd Mon yyyy", "Mon dd, yyyy" and numeric d/m/y (day-first when ambiguous).
 */
export function parseDateValue(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return toIso(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value > 20000 && value < 80000) {
      const dt = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000);
      return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
    return null;
  }
  const s = String(value).trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return toIso(Number(m[1]), Number(m[2]), Number(m[3]));

  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const yRaw = Number(m[3]);
    const y = m[3].length === 2 ? (yRaw >= 50 ? 1900 + yRaw : 2000 + yRaw) : yRaw;
    // Day-first when the first component cannot be a month or when it is larger.
    if (a > 12) return toIso(y, b, a);
    if (b > 12) return toIso(y, a, b);
    return toIso(y, b, a);
  }

  // Ranges like "27/11/21 to 4/12/21" or "07/08/2020 - 14/08/2020": use the
  // first date as the event's start.
  const range = s.split(/\s*(?:to|and|&|[-–—])\s+/i).filter(Boolean);
  if (range.length > 1) {
    for (const part of range) {
      const first = parseDateValue(part.trim());
      if (first) return first;
    }
  }

  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})\.?[\s,-]+(\d{4})/i);
  if (m) {
    const mon = MONTHS[m[2].slice(0, 4).toLowerCase()] ?? MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (mon) return toIso(Number(m[3]), mon, Number(m[1]));
  }

  m = s.match(/^([A-Za-z]{3,9})\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?,?[\s-]+(\d{4})/i);
  if (m) {
    const mon = MONTHS[m[1].slice(0, 4).toLowerCase()] ?? MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (mon) return toIso(Number(m[3]), mon, Number(m[2]));
  }

  return null;
}

export function parseCount(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return Math.round(value);
  }
  const cleaned = String(value).replace(/[,\s_]/g, "").replace(/\+$/, "");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    // Descriptive counts such as "216 participants as 36 teams (each with 6)"
    // or "about 150 students" — take the first plausible attendance number.
    const m = String(value).match(/(\d{1,5})\s*(?:participants|students|attendees|people|members|persons)?/i);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  }
  return Math.round(Number(cleaned));
}
