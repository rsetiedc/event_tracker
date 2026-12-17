import ExcelJS from "exceljs";
import {
  detectMapping,
  headerKey,
  HEADER_ALIASES,
  inferTopicFromName,
  normalizeAudience,
  normalizeEventType,
  normalizeMode,
  normalizeTopic,
  parseCount,
  parseDateValue,
  timingFromDate,
  type EventField,
} from "./normalize";
import type { ParsedEvent } from "./types";

export interface ParseResult {
  events: ParsedEvent[];
  headers: string[];
  mapping: Partial<Record<EventField, number>>;
  skipped: number;
  warnings: string[];
}

type RawValue = string | number | Date | null;

function cellValue(raw: unknown): RawValue {
  if (raw == null) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw === "number") return raw;
  if (typeof raw === "boolean") return raw ? "true" : "";
  if (typeof raw === "string") return raw.trim();
  if (typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.richText)) {
      return (o.richText as { text?: string }[]).map((t) => t.text ?? "").join("").trim();
    }
    if ("result" in o && (o.result == null || typeof o.result !== "object")) {
      return cellValue(o.result);
    }
    if (typeof o.text === "string") return o.text.trim();
    if (typeof o.hyperlink === "string") return o.hyperlink;
  }
  return String(raw).trim();
}

function asText(v: RawValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

function parseCsv(text: string): RawValue[][] {
  const rows: RawValue[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === ";" || ch === "\t") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field.trim());
      field = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

interface SheetMatrix {
  name: string;
  matrix: RawValue[][];
}

async function readSheets(buffer: Buffer, filename: string): Promise<SheetMatrix[]> {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  if (ext === "csv" || ext === "tsv" || ext === "txt") {
    return [{ name: filename, matrix: parseCsv(buffer.toString("utf8")) }];
  }
  if (ext === "xls") {
    throw new Error("Legacy .xls workbooks are not supported. Save the sheet as .xlsx or .csv and upload again.");
  }
  if (ext !== "xlsx" && ext !== "xlsm") {
    throw new Error("Unsupported file type. Upload an .xlsx workbook or a .csv file.");
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheets: SheetMatrix[] = [];
  for (const sheet of wb.worksheets) {
    if (sheet.state === "veryHidden") continue;
    const matrix: RawValue[][] = [];
    const maxRow = Math.min(sheet.rowCount, 20001);
    for (let r = 1; r <= maxRow; r++) {
      const row = sheet.getRow(r);
      const values: RawValue[] = [];
      for (let c = 1; c <= Math.min(sheet.columnCount, 60); c++) {
        values.push(cellValue(row.getCell(c).value));
      }
      if (values.some((v) => v !== null && v !== "")) matrix.push(values);
    }
    if (matrix.length > 0) sheets.push({ name: sheet.name, matrix });
  }
  if (sheets.length === 0) throw new Error("The workbook has no worksheets.");
  return sheets;
}

function headerScore(row: RawValue[]): number {
  let score = 0;
  for (const cell of row) {
    const key = headerKey(asText(cell));
    if (!key) continue;
    for (const aliases of Object.values(HEADER_ALIASES)) {
      if (aliases.includes(key)) {
        score++;
        break;
      }
    }
  }
  return score;
}

export async function parseWorkbook(
  buffer: Buffer,
  filename: string,
  mappingOverride?: Partial<Record<EventField, number | null>>,
): Promise<ParseResult> {
  const sheets = await readSheets(buffer, filename);

  const events: ParsedEvent[] = [];
  const warnings: string[] = [];
  let skipped = 0;
  let headers: string[] = [];
  let mapping: Partial<Record<EventField, number>> = {};

  for (const sheet of sheets) {
    const matrix = sheet.matrix;
    if (matrix.length === 0) continue;

    let headerIdx = 0;
    let best = -1;
    for (let i = 0; i < Math.min(matrix.length, 10); i++) {
      const s = headerScore(matrix[i]);
      if (s > best) {
        best = s;
        headerIdx = i;
      }
    }
    if (best < 2) continue;

    const sheetHeaders = matrix[headerIdx].map((c) => asText(c));
    const detected = detectMapping(sheetHeaders);
    const sheetMapping: Partial<Record<EventField, number>> = { ...detected };
    if (mappingOverride) {
      for (const [field, idx] of Object.entries(mappingOverride) as [EventField, number | null][]) {
        if (idx === null) delete sheetMapping[field];
        else if (typeof idx === "number" && idx >= 0 && idx < sheetHeaders.length) sheetMapping[field] = idx;
      }
    }

    if (sheetMapping.date === undefined || sheetMapping.attendees === undefined) {
      if (sheets.length === 1) {
        if (sheetMapping.date === undefined) {
          throw new Error(
            "No date column found. Add a header called one of: Date, Event date, Conducted on.",
          );
        }
        throw new Error(
          "No attendees column found. Add a header called one of: Attendees, Attendance, Participants.",
        );
      }
      if (warnings.length < 40) warnings.push(`Sheet "${sheet.name}": skipped, no event date + participants columns found.`);
      continue;
    }

    if (events.length === 0) {
      headers = sheetHeaders;
      mapping = sheetMapping;
    }

    const cell = (row: RawValue[], field: EventField): RawValue => {
      const idx = sheetMapping[field];
      return idx === undefined ? null : (row[idx] ?? null);
    };

    for (let i = headerIdx + 1; i < matrix.length; i++) {
      const row = matrix[i];
      if (!row || row.every((v) => v === null || v === "")) continue;
      const sheetRow = i + 1;

      const date = parseDateValue(cell(row, "date"));
      if (!date) {
        skipped++;
        if (warnings.length < 40)
          warnings.push(`Sheet "${sheet.name}" row ${sheetRow}: skipped, date "${asText(cell(row, "date"))}" not recognised.`);
        continue;
      }
      const attendees = parseCount(cell(row, "attendees"));
      if (attendees === null || attendees < 0) {
        skipped++;
        if (warnings.length < 40)
          warnings.push(`Sheet "${sheet.name}" row ${sheetRow}: skipped, participants "${asText(cell(row, "attendees"))}" is not a valid count.`);
        continue;
      }
      let registrations = parseCount(cell(row, "registrations"));
      if (registrations !== null && registrations < 0) registrations = null;

      const nameRaw = asText(cell(row, "name"));
      const eventTypeRaw = asText(cell(row, "event_type"));
      const modeRaw = asText(cell(row, "mode"));
      const audienceRaw = asText(cell(row, "audience"));
      const topicRaw = asText(cell(row, "topic"));

      events.push({
        name: nameRaw || `Event ${events.length + 1}`,
        date,
        eventType: eventTypeRaw ? normalizeEventType(eventTypeRaw) : "Other",
        timing: timingFromDate(date),
        mode: modeRaw ? normalizeMode(modeRaw) : "Offline",
        audience: audienceRaw ? normalizeAudience(audienceRaw) : "General",
        topic: topicRaw ? normalizeTopic(topicRaw) : inferTopicFromName(nameRaw),
        registrations,
        attendees,
      });
    }
  }

  if (events.length === 0) {
    throw new Error("No valid rows were found in the sheet. Check the date and participant columns and try again.");
  }

  return { events, headers, mapping, skipped, warnings };
}

export function describeMapping(mapping: Partial<Record<EventField, number>>, headers: string[]): string {
  return Object.entries(mapping)
    .map(([field, idx]) => `${field} ← "${headers[idx as number]}"`)
    .join(", ");
}
