import { describe, expect, it } from "vitest";
import { cleanFileTitle, cleanPdfName, formatFileSize, isCourseFileKey, isPdfStart } from "./course-files";

const enc = (s: string) => new TextEncoder().encode(s);

describe("isPdfStart", () => {
  it("accepts a PDF header", () => expect(isPdfStart(enc("%PDF-1.7\n"))).toBe(true));
  it("rejects other files", () => {
    expect(isPdfStart(enc("PK\u0003\u0004zip"))).toBe(false);
    expect(isPdfStart(enc("<html>"))).toBe(false);
    expect(isPdfStart(enc("%PD"))).toBe(false);
    expect(isPdfStart(null)).toBe(false);
  });
});

describe("isCourseFileKey", () => {
  const id = "3f2b8c1e-9a4d-4e2b-8f6a-1c2d3e4f5a6b";
  it("accepts the course's own file keys", () => expect(isCourseFileKey(`course-10/files/${id}.pdf`, 10)).toBe(true));
  it("rejects other courses, folders and names", () => {
    expect(isCourseFileKey(`course-101/files/${id}.pdf`, 10)).toBe(false);
    expect(isCourseFileKey(`course-10/lesson-1-123.mp4`, 10)).toBe(false);
    expect(isCourseFileKey(`course-10/files/../lesson.pdf`, 10)).toBe(false);
    expect(isCourseFileKey(`course-10/files/${id}.exe`, 10)).toBe(false);
  });
});

describe("cleanPdfName", () => {
  it("keeps Thai names and forces .pdf", () => expect(cleanPdfName("สรุปบทที่ 1.PDF")).toBe("สรุปบทที่ 1.pdf"));
  it("strips path and control characters", () => expect(cleanPdfName('a/b\\c:"d".pdf')).toBe("a b c d.pdf"));
  it("falls back when empty", () => expect(cleanPdfName(".pdf")).toBe("file.pdf"));
});

describe("cleanFileTitle", () => {
  it("uses the title when given", () => expect(cleanFileTitle("  ชีทสรุป  เซลล์ ", "x.pdf")).toBe("ชีทสรุป เซลล์"));
  it("falls back to the file name", () => expect(cleanFileTitle("", "ชีท.pdf")).toBe("ชีท"));
});

describe("formatFileSize", () => {
  it("shows KB below 1 MB", () => expect(formatFileSize(300 * 1024)).toBe("300 KB"));
  it("shows MB above", () => expect(formatFileSize(5.25 * 1024 * 1024)).toBe("5.3 MB"));
});
