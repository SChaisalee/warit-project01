// Server-only Excel helpers (exceljs). Writing fills in Flash's own order
// template; reading turns an uploaded .xlsx/.csv into plain string rows.
import path from "node:path";
import ExcelJS from "exceljs";
import { FLASH_FIRST_ROW, type FlashCell } from "./flash";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_UPLOAD_ROWS = 2000;

// Flash's template as downloaded, minus the personal details in its file
// properties. next.config.ts ships it with the export route.
const FLASH_TEMPLATE = path.join(process.cwd(), "src/lib/flash-template.xlsx");

// Order number, postal code, phone: keep leading zeros.
const TEXT_COLUMNS = new Set([1, 4, 5]);

export async function writeFlashWorkbook(rows: FlashCell[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(FLASH_TEMPLATE);
  const ws = wb.worksheets[0];
  // Flash's instruction row fills a whole screen; keep it, but small enough to
  // see the orders under it.
  ws.getRow(2).height = 48;
  ws.getRow(2).eachCell((cell) => {
    cell.alignment = { ...cell.alignment, vertical: "top" };
  });
  ws.views = [{ state: "frozen", xSplit: 0, ySplit: 1, topLeftCell: "A2", activeCell: "A3", zoomScale: 100 }];
  rows.forEach((values, r) => {
    const row = ws.getRow(FLASH_FIRST_ROW + r);
    values.forEach((v, c) => {
      if (v === "") return;
      const cell = row.getCell(c + 1);
      cell.value = v;
      if (TEXT_COLUMNS.has(c + 1)) cell.numFmt = "@";
    });
  });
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
  // Flash's drop-downs cover a million rows each; exceljs would expand every cell.
  await wb.xlsx.load(buf as unknown as ArrayBuffer, { ignoreNodes: ["dataValidations"] });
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
