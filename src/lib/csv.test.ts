import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("csvCell", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralizes formula triggers in text", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+66812345678")).toBe("'+66812345678");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("leaves real numbers alone and blanks nullish values", () => {
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });
});

describe("toCsv", () => {
  it("starts with a UTF-8 BOM, keeps Thai text and uses CRLF", () => {
    const out = toCsv(["ชื่อ", "เหรียญ"], [["สมชาย", 0]]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out).toBe("﻿ชื่อ,เหรียญ\r\nสมชาย,0\r\n");
  });
});
