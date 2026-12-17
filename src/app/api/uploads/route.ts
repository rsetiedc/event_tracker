import { NextResponse } from "next/server";
import { parseWorkbook } from "@/lib/parse-sheet";
import { createUpload, listUploads } from "@/lib/repo";
import type { EventField } from "@/lib/normalize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;

export function GET() {
  try {
    return NextResponse.json({ uploads: listUploads() });
  } catch (err) {
    console.error("list uploads failed", err);
    return NextResponse.json({ error: "Could not list uploads." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Send the sheet as multipart form data under the 'file' field." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file received. Choose an .xlsx or .csv sheet." }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "The uploaded file is empty." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File is larger than 10 MB. Split the workbook and upload it in parts." }, { status: 413 });
  }

  let mappingOverride: Partial<Record<EventField, number | null>> | undefined;
  const mappingRaw = form.get("mapping");
  if (typeof mappingRaw === "string" && mappingRaw.trim()) {
    try {
      const parsed = JSON.parse(mappingRaw);
      if (parsed && typeof parsed === "object") mappingOverride = parsed;
    } catch {
      return NextResponse.json({ error: "Column mapping is not valid JSON." }, { status: 400 });
    }
  }

  const filename = file.name.replace(/[\\/]/g, "_").slice(0, 160) || "events.xlsx";
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await parseWorkbook(buffer, filename, mappingOverride);
    const { upload } = createUpload(
      filename,
      result.events,
      result.skipped,
      result.warnings,
      "upload",
      result.headers,
      result.mapping as Record<string, number>,
    );
    return NextResponse.json(
      {
        upload,
        headers: result.headers,
        mapping: result.mapping,
        sample: result.events.slice(0, 5),
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not read the sheet.";
    const isInputError = /not supported|Unsupported|empty|No date column|No attendees column|No valid rows|unrecognised|not valid|no worksheets|Could not read/i.test(message);
    if (isInputError) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    console.error("upload failed", err);
    return NextResponse.json({ error: "Could not read the sheet. Confirm it is a valid .xlsx or .csv file." }, { status: 400 });
  }
}
