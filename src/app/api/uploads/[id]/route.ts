import { NextResponse } from "next/server";
import { deleteUpload } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    return NextResponse.json({ error: "Invalid upload id." }, { status: 400 });
  }
  try {
    const removed = deleteUpload(numeric);
    if (!removed) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("delete upload failed", err);
    return NextResponse.json({ error: "Could not remove the upload." }, { status: 500 });
  }
}
