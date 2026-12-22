"use client";
// Admin course page: set the course's LINE Open Chat link (students see it
// after buying, on the payment-success page and the course map).
import { useEffect, useState } from "react";
import { Check, Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiError } from "@/lib/exercises-client";
import { isOpenChatUrl } from "@/lib/community";

export function AdminOpenChatSection({ courseId }: { courseId: number }) {
  const [saved, setSaved] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ url: string }>(`/api/admin/community/${courseId}`)
      .then((r) => {
        if (!active) return;
        setSaved(r.url);
        setValue(r.url);
      })
      .catch(() => active && setMsg({ ok: false, text: "โหลดลิงก์ไม่สำเร็จ" }));
    return () => {
      active = false;
    };
  }, [courseId]);

  const trimmed = value.trim();
  const invalid = trimmed !== "" && !isOpenChatUrl(trimmed);
  const dirty = saved !== null && trimmed !== saved;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch(`/api/admin/community/${courseId}`, "PUT", { url: trimmed });
      setSaved(trimmed);
      setMsg({ ok: true, text: trimmed ? "บันทึกแล้ว นักเรียนที่ซื้อคอร์สจะเห็นกลุ่มนี้" : "ลบลิงก์แล้ว" });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError && e.code === "invalid_url" ? "ลิงก์ต้องขึ้นต้นด้วย https://line.me/" : "บันทึกไม่สำเร็จ" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-1">
        <MessageCircle className="h-5 w-5 text-brand-600" />
        <h2 className="text-lg font-bold text-slate-900">กลุ่ม LINE Open Chat</h2>
      </div>
      <p className="text-sm text-slate-500 mb-4">
        นักเรียนที่ซื้อคอร์สนี้แล้ว (แม้คอร์สยังไม่เริ่มเรียน) จะเห็นลิงก์และ QR ที่หน้าชำระเงินสำเร็จและหน้าแผนที่คอร์ส
        คนที่ยังไม่ซื้อจะไม่เห็น แนะนำให้เปิด &ldquo;ต้องอนุมัติก่อนเข้า&rdquo; ใน Open Chat ด้วย เผื่อมีคนส่งลิงก์ต่อ
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="https://line.me/ti/g2/..."
          inputMode="url"
          aria-invalid={invalid}
          aria-label="ลิงก์ LINE Open Chat"
          disabled={saved === null}
          className="h-11 flex-1"
        />
        <Button
          type="button"
          onClick={save}
          disabled={busy || invalid || !dirty}
          className="h-11 bg-brand-700 hover:bg-brand-800 text-white"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : trimmed === "" && saved ? "ลบลิงก์" : "บันทึก"}
        </Button>
      </div>
      {invalid && <p className="mt-2 text-sm text-red-600">ลิงก์ต้องขึ้นต้นด้วย https://line.me/</p>}
      {msg && (
        <p className={`mt-2 flex items-center gap-1 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
          {msg.ok && <Check className="h-4 w-4" />}
          {msg.text}
        </p>
      )}
    </section>
  );
}
