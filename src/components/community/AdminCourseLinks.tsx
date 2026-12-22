"use client";
// Admin course page: the links only buyers get to see. LINE Open Chat and the
// live-class Zoom room, one box each.
import { useEffect, useState, type ReactNode } from "react";
import { Check, Loader2, MessageCircle, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiError } from "@/lib/exercises-client";
import { isOpenChatUrl, isZoomJoinUrl } from "@/lib/community";

export function AdminOpenChatSection({ courseId }: { courseId: number }) {
  return (
    <LinkSection
      endpoint={`/api/admin/community/${courseId}`}
      icon={<MessageCircle className="h-5 w-5 text-brand-600" />}
      title="กลุ่ม LINE Open Chat"
      inputLabel="ลิงก์ LINE Open Chat"
      placeholder="https://line.me/ti/g2/..."
      isValid={isOpenChatUrl}
      invalidText="ลิงก์ต้องขึ้นต้นด้วย https://line.me/"
      savedText="บันทึกแล้ว นักเรียนที่ซื้อคอร์สจะเห็นกลุ่มนี้"
    >
      นักเรียนที่ซื้อคอร์สนี้แล้ว (แม้คอร์สยังไม่เริ่มเรียน) จะเห็นลิงก์และ QR ที่หน้าชำระเงินสำเร็จและหน้าคอร์สของฉัน
      คนที่ยังไม่ซื้อจะไม่เห็น แนะนำให้เปิด &ldquo;ต้องอนุมัติก่อนเข้า&rdquo; ใน Open Chat ด้วย เผื่อมีคนส่งลิงก์ต่อ
    </LinkSection>
  );
}

export function AdminZoomSection({ courseId }: { courseId: number }) {
  return (
    <LinkSection
      endpoint={`/api/admin/zoom/${courseId}`}
      icon={<Video className="h-5 w-5 text-brand-600" />}
      title="ห้องเรียนสด Zoom"
      inputLabel="ลิงก์ Zoom"
      placeholder="https://us02web.zoom.us/j/..."
      isValid={isZoomJoinUrl}
      invalidText="ใช้ลิงก์เชิญเข้าห้อง เช่น https://us02web.zoom.us/j/... (ลิงก์เริ่มประชุมของผู้สอนใช้ไม่ได้)"
      savedText="บันทึกแล้ว นักเรียนที่ซื้อคอร์สจะเห็นปุ่มเข้า Zoom ทันที"
    >
      นักเรียนที่ซื้อคอร์สนี้แล้วจะเห็นปุ่ม &ldquo;เข้า Zoom&rdquo; ที่หน้าคอร์สของฉันทันทีที่บันทึก แม้คอร์สยังไม่เริ่มเรียน
      คนที่ยังไม่ซื้อจะไม่เห็น ถ้าเปลี่ยนห้อง ให้วางลิงก์ใหม่ทับได้เลย
    </LinkSection>
  );
}

function LinkSection({
  endpoint,
  icon,
  title,
  inputLabel,
  placeholder,
  isValid,
  invalidText,
  savedText,
  children,
}: {
  endpoint: string;
  icon: ReactNode;
  title: string;
  inputLabel: string;
  placeholder: string;
  isValid: (url: string) => boolean;
  invalidText: string;
  savedText: string;
  children: ReactNode;
}) {
  const [saved, setSaved] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ url: string }>(endpoint)
      .then((r) => {
        if (!active) return;
        setSaved(r.url);
        setValue(r.url);
      })
      .catch(() => active && setMsg({ ok: false, text: "โหลดลิงก์ไม่สำเร็จ" }));
    return () => {
      active = false;
    };
  }, [endpoint]);

  const trimmed = value.trim();
  const invalid = trimmed !== "" && !isValid(trimmed);
  const dirty = saved !== null && trimmed !== saved;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch(endpoint, "PUT", { url: trimmed });
      setSaved(trimmed);
      setMsg({ ok: true, text: trimmed ? savedText : "ลบลิงก์แล้ว" });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError && e.code === "invalid_url" ? invalidText : "บันทึกไม่สำเร็จ" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      </div>
      <p className="text-sm text-slate-500 mb-4">{children}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (saved !== null) setMsg(null);
          }}
          placeholder={placeholder}
          inputMode="url"
          aria-invalid={invalid}
          aria-label={inputLabel}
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
      {invalid && <p className="mt-2 text-sm text-red-600">{invalidText}</p>}
      {msg && (
        <p className={`mt-2 flex items-center gap-1 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
          {msg.ok && <Check className="h-4 w-4" />}
          {msg.text}
        </p>
      )}
    </section>
  );
}
