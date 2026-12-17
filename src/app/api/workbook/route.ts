import ExcelJS from "exceljs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const COLUMNS = [
  { header: "Event Name", key: "event", width: 34 },
  { header: "Event Date", key: "date", width: 14 },
  { header: "Type of the Event", key: "eventType", width: 18 },
  { header: "Mode of event", key: "mode", width: 14 },
  { header: "Audience", key: "audience", width: 16 },
  { header: "Domain of the Event", key: "topic", width: 20 },
  { header: "No. of Participants", key: "attendees", width: 18 },
  { header: "Registrations (optional)", key: "registrations", width: 22 },
];

export async function GET() {
  try {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Events");
    sheet.columns = COLUMNS;
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF2A93B" },
    };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    const buffer = await workbook.xlsx.writeBuffer();
    const bytes = new Uint8Array(buffer as ArrayBuffer);
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": CONTENT_TYPE,
        "Content-Disposition": 'attachment; filename="event-sheet-template.xlsx"',
        "Content-Length": String(bytes.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("template download failed", err);
    return Response.json({ error: "Could not build the blank event-sheet template." }, { status: 500 });
  }
}
