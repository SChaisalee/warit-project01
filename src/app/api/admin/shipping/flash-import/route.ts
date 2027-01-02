// POST /api/admin/shipping/flash-import  (multipart: file = .xlsx or .csv)
// Reads Flash's result file (our rows + the tracking number), matches each
// row to a paid book order — by our "WB-xxxxxxxx" reference first, then by
// recipient name + phone — and returns a preview. Nothing is saved here; the
// admin confirms the preview through POST /api/admin/shipping/tracking.
// Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { extractTrackingRows, matchTrackingRows, type Candidate } from "@/lib/flash";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_ROWS, readSheetRows } from "@/lib/xlsx-server";
import type { ShippingAddress } from "@/lib/shipping";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  let file: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get("file");
    file = f instanceof File ? f : null;
  } catch {
    return NextResponse.json({ error: "invalid_body", message: "อ่านไฟล์ไม่สำเร็จ" }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: "missing_file", message: "กรุณาเลือกไฟล์" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "too_large", message: "ไฟล์ต้องไม่เกิน 2 MB" }, { status: 400 });
  }

  let sheet: string[][];
  try {
    sheet = await readSheetRows(file);
  } catch (e) {
    const unsupported = (e as Error).message === "unsupported_type";
    return NextResponse.json(
      {
        error: unsupported ? "unsupported_type" : "unreadable",
        message: unsupported ? "รองรับเฉพาะไฟล์ .xlsx หรือ .csv" : "อ่านไฟล์ไม่สำเร็จ ลองบันทึกเป็น .xlsx ใหม่",
      },
      { status: 400 }
    );
  }

  const { rows, error } = extractTrackingRows(sheet);
  if (error) return NextResponse.json({ error: "no_columns", message: error }, { status: 400 });
  if (rows.length === 0) return NextResponse.json({ error: "empty", message: "ไม่พบข้อมูลในไฟล์" }, { status: 400 });
  if (rows.length > MAX_UPLOAD_ROWS) {
    return NextResponse.json({ error: "too_many_rows", message: `ไฟล์ละไม่เกิน ${MAX_UPLOAD_ROWS} แถว` }, { status: 400 });
  }

  // Every paid book order is a candidate, so rows that point at an order that
  // already shipped are reported instead of silently skipped.
  const { data, error: dbErr } = await admin
    .from("orders")
    .select("id, shipping_address, shipping_status, tracking_number, previous_tracking_numbers")
    .eq("status", "paid")
    .not("shipping_address", "is", null)
    .order("created_at", { ascending: false })
    .limit(10000);
  if (dbErr) {
    console.error("[admin/shipping/flash-import] candidates failed", dbErr);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  const candidates: Candidate[] = (data ?? []).map((o) => {
    const a = o.shipping_address as ShippingAddress;
    return {
      id: o.id as string,
      recipient_name: a.recipient_name ?? "",
      phone: a.phone ?? "",
      shipping_status: o.shipping_status as string | null,
      tracking_number: o.tracking_number as string | null,
      previous_tracking_numbers: o.previous_tracking_numbers as string[] | null,
    };
  });

  const results = matchTrackingRows(rows, candidates);
  const summary = results.reduce<Record<string, number>>((s, r) => ((s[r.status] = (s[r.status] ?? 0) + 1), s), {});
  return NextResponse.json({ results, summary, fileName: file.name });
}
