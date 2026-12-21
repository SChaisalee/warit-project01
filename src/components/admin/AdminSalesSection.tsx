"use client";
// Admin course page (static courses): open or close sales. While closed, the
// sales page shows the note instead of the buy buttons and checkout refuses
// the course (src/lib/course-sales.ts).
import { useEffect, useState } from "react";
import { CalendarClock, Check, Loader2, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/exercises-client";

type State = { isOpen: boolean; note: string };

export function AdminSalesSection({ courseId }: { courseId: number }) {
  const [saved, setSaved] = useState<State | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<State>(`/api/admin/course-sales/${courseId}`)
      .then((r) => {
        if (!active) return;
        setSaved({ isOpen: r.isOpen, note: r.note });
        setNote(r.note);
      })
      .catch(() => active && setMsg({ ok: false, text: "โหลดสถานะการขายไม่สำเร็จ" }));
    return () => {
      active = false;
    };
  }, [courseId]);

  const save = async (isOpen: boolean, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch(`/api/admin/course-sales/${courseId}`, "PUT", { isOpen, note: note.trim() });
      setSaved({ isOpen, note: note.trim() });
      setMsg({
        ok: true,
        text: isOpen ? "เปิดขายแล้ว นักเรียนกดซื้อได้ทันที" : "บันทึกแล้ว ตอนนี้ยังซื้อไม่ได้",
      });
    } catch {
      setMsg({ ok: false, text: "บันทึกไม่สำเร็จ กรุณาลองใหม่" });
    } finally {
      setBusy(false);
    }
  };

  const noteDirty = saved !== null && note.trim() !== saved.note;

  return (
    <section className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-sm p-6">
      <h2 className="text-lg font-bold text-slate-900 mb-1">การขาย</h2>
      <p className="text-sm text-slate-500 mb-5">
        เปิดหรือปิดปุ่มซื้อในหน้าคอร์ส มีผลกับหน้าเว็บภายในไม่กี่วินาที
      </p>

      {saved === null && !msg && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> กำลังโหลด…
        </div>
      )}

      {saved && (
        <div className="space-y-4">
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 ${
              saved.isOpen ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
            }`}
          >
            {saved.isOpen ? (
              <ShoppingCart className="h-5 w-5 flex-shrink-0 text-emerald-700" />
            ) : (
              <CalendarClock className="h-5 w-5 flex-shrink-0 text-amber-700" />
            )}
            <div className="text-sm">
              <div className={`font-semibold ${saved.isOpen ? "text-emerald-900" : "text-amber-900"}`}>
                {saved.isOpen ? "เปิดขายอยู่" : "ยังไม่เปิดขาย"}
              </div>
              <div className={saved.isOpen ? "text-emerald-800" : "text-amber-800"}>
                {saved.isOpen
                  ? "นักเรียนกดซื้อและชำระเงินได้ตามปกติ"
                  : "หน้าคอร์สแสดงข้อความด้านล่างแทนปุ่มซื้อ และระบบไม่รับชำระเงิน"}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="sales-note" className="block text-sm font-medium text-slate-700 mb-1.5">
              ข้อความตอนยังไม่เปิดขาย
            </label>
            <Input
              id="sales-note"
              value={note}
              maxLength={120}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น เปิดขาย 15 ม.ค. 2570"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {saved.isOpen ? (
              <Button
                onClick={() => save(false, "ปิดการขายคอร์สนี้? นักเรียนจะกดซื้อไม่ได้จนกว่าจะเปิดอีกครั้ง")}
                disabled={busy}
                variant="outline"
                className="border-amber-300 text-amber-800 hover:bg-amber-50"
              >
                {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <CalendarClock className="h-4 w-4 mr-1.5" />}
                ปิดการขาย
              </Button>
            ) : (
              <>
                <Button
                  onClick={() => save(true, "เปิดขายคอร์สนี้ตอนนี้เลย? นักเรียนจะกดซื้อและชำระเงินได้ทันที")}
                  disabled={busy}
                  className="bg-brand-700 hover:bg-brand-800 text-white"
                >
                  {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ShoppingCart className="h-4 w-4 mr-1.5" />}
                  เปิดขายตอนนี้
                </Button>
                {noteDirty && (
                  <Button onClick={() => save(false)} disabled={busy} variant="outline">
                    <Check className="h-4 w-4 mr-1.5" />
                    บันทึกข้อความ
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {msg && (
        <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`} role="status">
          {msg.text}
        </p>
      )}
    </section>
  );
}
