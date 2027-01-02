import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { parseCsv, readSheetRows, writeFlashWorkbook } from "./xlsx-server";
import { buildFlashRows, extractTrackingRows, FLASH_COLUMNS, FLASH_FIRST_ROW, matchTrackingRows } from "./flash";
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

const order = (over = {}) => ({
  id: ID,
  shipping_address: { ...address, ...over },
  order_items: [{ course_id: 10, book_title: "ชุดหนังสือ BIO Atlas 4 เล่ม", book_qty: 1 }],
});
const parcels = new Map([[10, { weight_kg: 0.8, width_cm: null, length_cm: null, height_cm: null }]]);

describe("Flash workbook round trip", () => {
  it("fills Flash's template, and reads the result with a tracking column added", async () => {
    const out = await writeFlashWorkbook(buildFlashRows([order()], parcels).rows);

    // What we send: Flash's own headers and instruction row, orders from row 3.
    const sent = new ExcelJS.Workbook();
    await sent.xlsx.load(out as unknown as ArrayBuffer);
    expect(sent.worksheets.map((w) => w.name)).toEqual(["Order Template", "Input rules"]);
    const ws = sent.worksheets[0];
    FLASH_COLUMNS.forEach((name, i) => expect(ws.getRow(1).getCell(i + 1).text).toContain(name));
    expect(ws.getRow(2).getCell(1).text).toContain("Please do not adjust the headers");
    const row = ws.getRow(FLASH_FIRST_ROW);
    expect(row.getCell(1).value).toBe("WB-1A2B3C4D");
    expect(row.getCell(5).value).toBe("0812345678"); // text, leading zero kept

    // Every drop-down cell holds one of Flash's own choices.
    for (const name of ["Item_type", "Flash_care", "Box_shield", "Document return service", "Product_type", "Payment method"] as const) {
      const cell = row.getCell(FLASH_COLUMNS.indexOf(name) + 1);
      const choices = String(cell.dataValidation?.formulae?.[0]).replace(/"/g, "").split(",");
      expect(choices).toContain(cell.value);
    }

    // What Flash sends back: the same sheet + "Tracking No." in the last column.
    ws.getRow(1).getCell(29).value = "Tracking No.";
    row.getCell(29).value = "TH0123456789A";
    const back = Buffer.from((await sent.xlsx.writeBuffer()) as ArrayBuffer);
    const { rows: parsed } = extractTrackingRows(await readSheetRows(new File([back], "flash-result.xlsx")));
    expect(parsed).toHaveLength(1);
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
