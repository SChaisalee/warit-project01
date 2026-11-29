import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { parseCsv, readSheetRows, writeFlashWorkbook } from "./xlsx-server";
import { buildFlashRows, extractTrackingRows, FLASH_HEADERS, matchTrackingRows } from "./flash";
import { EMPTY_SHIPPING } from "./shipping";

const ID = "1a2b3c4d-1111-4222-8333-444455556666";
const address = {
  ...EMPTY_SHIPPING,
  recipient_name: "คุณสมชาย ใจดี",
  phone: "0812345678",
  address_line: "123/45",
  subdistrict: "คลองเจ้าคุณสิงห์",
  district: "วังทองหลาง",
  province: "กรุงเทพมหานคร",
  postal_code: "10310",
};

describe("Flash workbook round trip", () => {
  it("writes the template, and reads Flash's result with a tracking column added", async () => {
    const rows = buildFlashRows(
      [{ id: ID, shipping_address: address, order_items: [{ course_id: 10, book_qty: 1 }] }],
      new Map([[10, { weight_kg: 0.8, width_cm: null, length_cm: null, height_cm: null }]])
    );
    const out = await writeFlashWorkbook(rows);

    // What we send: headers A–O, phone kept as text with its leading zero.
    const sent = new ExcelJS.Workbook();
    await sent.xlsx.load(out as unknown as ArrayBuffer);
    const ws = sent.worksheets[0];
    expect(ws.name).toBe("Bulk_Order_Template");
    expect(ws.getRow(1).getCell(15).text).toBe(FLASH_HEADERS[14]);
    expect(ws.getRow(2).getCell(3).value).toBe("0812345678");
    expect(ws.getRow(2).getCell(15).text).toBe("WB-1A2B3C4D");

    // What Flash sends back: the same sheet + "Tracking No." in the last column.
    ws.getRow(1).getCell(16).value = "Tracking No.";
    ws.getRow(2).getCell(16).value = "TH0123456789A";
    const back = Buffer.from((await sent.xlsx.writeBuffer()) as ArrayBuffer);
    const file = new File([back], "flash-result.xlsx");

    const sheet = await readSheetRows(file);
    const { rows: parsed } = extractTrackingRows(sheet);
    const [match] = matchTrackingRows(parsed, [
      { id: ID, recipient_name: address.recipient_name, phone: address.phone, shipping_status: "packing", tracking_number: null },
    ]);
    expect(match).toMatchObject({ status: "ready", orderId: ID, tracking: "TH0123456789A", matchedBy: "ref" });
  });

  it("rejects other file types", async () => {
    await expect(readSheetRows(new File(["x"], "a.pdf"))).rejects.toThrow("unsupported_type");
  });
});

describe("parseCsv", () => {
  it("handles BOM-less quoted fields, commas and CRLF", () => {
    expect(parseCsv('a,"b, c","d ""q"""\r\n1,2,3')).toEqual([
      ["a", "b, c", 'd "q"'],
      ["1", "2", "3"],
    ]);
  });
});
