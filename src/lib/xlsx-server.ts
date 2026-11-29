// Server-only Excel helpers (exceljs). Writing builds the Flash bulk-order
// workbook; reading turns an uploaded .xlsx/.csv into plain string rows.
import ExcelJS from "exceljs";
import { FLASH_COLUMN_WIDTHS, FLASH_HEADERS, type FlashCell } from "./flash";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_UPLOAD_ROWS = 2000;

const TEXT_COLUMNS = new Set([3, 8]); // C phone, H postal code: keep leading zeros

export async function writeFlashWorkbook(rows: FlashCell[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Warit Biology";
  const ws = wb.addWorksheet("Bulk_Order_Template", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = FLASH_HEADERS.map((header, i) => ({ header, width: FLASH_COLUMN_WIDTHS[i] }));
  const head = ws.getRow(1);
  head.height = 30;
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.alignment = { vertical: "middle", wrapText: true };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7B500" } };
  for (const r of rows) {
    const row = ws.addRow(r.map((v, i) => (TEXT_COLUMNS.has(i + 1) ? String(v) : v)));
    for (const c of TEXT_COLUMNS) row.getCell(c).numFmt = "@";
  }
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

function cellText(cell: ExcelJS.Cell): string {
  // .text renders rich text, hyperlinks and formula results as shown in Excel.
  const t = cell.text ?? "";
  return typeof t === "string" ? t.trim() : String(t);
}

export async function readSheetRows(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  if (name.endsWith(".csv")) return parseCsv(buf.toString("utf8").replace(/^﻿/, ""));
  if (!name.endsWith(".xlsx")) throw new Error("unsupported_type");

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const rows: string[][] = [];
  ws.eachRow({ includeEmpty: true }, (row, n) => {
    if (n > MAX_UPLOAD_ROWS + 20) return;
    const cells: string[] = [];
    for (let c = 1; c <= Math.min(row.cellCount, 60); c++) cells[c - 1] = cellText(row.getCell(c));
    rows[n - 1] = cells;
  });
  return Array.from(rows, (r) => r ?? []);
}

// Small RFC-4180 parser (quoted fields, doubled quotes, CRLF).
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (rows.length > MAX_UPLOAD_ROWS + 20) break;
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim()));
}
