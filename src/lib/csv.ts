// CSV builder for admin exports. The output opens correctly in Microsoft Excel:
// a UTF-8 BOM so Thai text isn't garbled, CRLF line endings, and RFC 4180
// quoting. Cells that would start with a formula trigger (= + - @, tab, CR)
// are prefixed with an apostrophe so student-entered text such as a name or
// address can never run as a spreadsheet formula (CSV injection).

export type CsvCell = string | number | boolean | null | undefined;

const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}
