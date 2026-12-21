import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_CLOSED_NOTE, loadSaleStates } from "./course-sales";

function fakeClient(rows: unknown[], error: unknown = null): SupabaseClient {
  const query = { select: () => query, in: async () => ({ data: rows, error }) };
  return { from: () => query } as unknown as SupabaseClient;
}

describe("loadSaleStates", () => {
  it("treats ids without a row as open", async () => {
    const m = await loadSaleStates(fakeClient([]), [10]);
    expect(m.get(10)).toEqual({ isOpen: true, note: "" });
  });

  it("returns the closed note for a closed course", async () => {
    const m = await loadSaleStates(
      fakeClient([{ course_id: 10, is_open: false, closed_note: " เปิดขาย 15 ม.ค. 2570 " }]),
      [10]
    );
    expect(m.get(10)).toEqual({ isOpen: false, note: "เปิดขาย 15 ม.ค. 2570" });
  });

  it("falls back to a default note when the admin left it empty", async () => {
    const m = await loadSaleStates(fakeClient([{ course_id: 10, is_open: false, closed_note: "" }]), [10]);
    expect(m.get(10)?.note).toBe(DEFAULT_CLOSED_NOTE);
  });

  it("throws on a read error so checkout can refuse", async () => {
    await expect(loadSaleStates(fakeClient([], new Error("down")), [10])).rejects.toThrow("down");
  });
});
