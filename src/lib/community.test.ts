import { describe, expect, it } from "vitest";
import { isOpenChatUrl, isZoomJoinUrl } from "./community";

describe("isZoomJoinUrl", () => {
  it("accepts links students join with", () => {
    for (const u of [
      "https://zoom.us/j/1234567890",
      "https://us02web.zoom.us/j/1234567890?pwd=abc.1",
      "https://us06web.zoom.us/meeting/register/tZ0abc",
      "https://zoom.us/my/someroom",
    ])
      expect(isZoomJoinUrl(u), u).toBe(true);
  });

  it("refuses host start links, which would hand over the meeting", () => {
    expect(isZoomJoinUrl("https://us02web.zoom.us/s/1234567890?zak=secret")).toBe(false);
    expect(isZoomJoinUrl("https://us02web.zoom.us/s/1234567890")).toBe(false);
    expect(isZoomJoinUrl("https://us02web.zoom.us/j/1234567890?zak=secret")).toBe(false);
  });

  it("refuses other sites, http and bare domains", () => {
    for (const u of [
      "",
      "zoom.us/j/1",
      "http://zoom.us/j/1",
      "https://zoom.us/",
      "https://evilzoom.us/j/1",
      "https://zoom.us.evil.com/j/1",
      "https://zoom.us@evil.com/j/1",
      "https://user@zoom.us/j/1",
      `https://zoom.us/j/${"1".repeat(500)}`,
    ])
      expect(isZoomJoinUrl(u), u).toBe(false);
  });
});

describe("isOpenChatUrl", () => {
  it("accepts line.me only", () => {
    expect(isOpenChatUrl("https://line.me/ti/g2/abc")).toBe(true);
    expect(isOpenChatUrl("https://zoom.us/j/1")).toBe(false);
  });
});
