"use client";

import { useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";

// Re-encode in the browser: smaller upload, and drawing to a canvas drops the
// photo's EXIF data (GPS location, camera details) before it leaves the phone.
async function toJpeg(file: File, maxSide = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode_failed"))), "image/jpeg", 0.82)
  );
}

// "ได้รับหนังสือแล้ว": the student photographs the book they received; the
// upload moves the delivery to "สำเร็จ".
export function ConfirmDeliveryButton({ orderId, onConfirmed }: { orderId: string; onConfirmed: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; preview: string } | null>(null);
  const [busy, setBusy] = useState<"prepare" | "upload" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const pick = async (file: File) => {
    setError(null);
    setBusy("prepare");
    try {
      const blob = await toJpeg(file);
      if (photo) URL.revokeObjectURL(photo.preview);
      setPhoto({ blob, preview: URL.createObjectURL(blob) });
    } catch {
      setError("เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือเลือกรูปอื่น");
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const send = async () => {
    if (!photo) return;
    setBusy("upload");
    setError(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("กรุณาเข้าสู่ระบบอีกครั้ง");
      const form = new FormData();
      form.set("photo", photo.blob, "delivery.jpg");
      const res = await fetch(`/api/orders/${orderId}/delivery-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "ส่งรูปไม่สำเร็จ กรุณาลองใหม่");
      URL.revokeObjectURL(photo.preview);
      setPhoto(null);
      setDone(true);
      onConfirmed();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (done) {
    return (
      <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <CheckCircle2 className="h-4 w-4" />
        ขอบคุณที่ยืนยัน การจัดส่งสำเร็จแล้ว
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-brand-100 bg-white/80 p-3">
      <p className="text-sm font-semibold text-slate-900">ได้รับหนังสือแล้วหรือยัง?</p>
      <p className="mt-0.5 text-xs text-slate-600">
        ถ่ายรูปหนังสือที่ได้รับเพื่อยืนยัน — ไม่ต้องให้เห็นหน้าหรือบ้านเลขที่ ระบบจะลบตำแหน่ง GPS ออกจากรูปให้
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label="รูปยืนยันรับหนังสือ"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void pick(f);
        }}
      />
      {photo ? (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.preview} alt="ตัวอย่างรูปที่จะส่ง" className="max-h-56 rounded-lg border border-slate-200 object-contain" />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => inputRef.current?.click()}
              disabled={busy !== null}
              className="h-10 border-slate-200 text-slate-700"
            >
              <RotateCcw className="mr-1 h-4 w-4" />
              ถ่ายใหม่
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                URL.revokeObjectURL(photo.preview);
                setPhoto(null);
              }}
              disabled={busy !== null}
              aria-label="ยกเลิกรูปนี้"
              className="h-10 border-slate-200 px-3 text-slate-700"
            >
              <X className="h-4 w-4" />
            </Button>
            <Button onClick={send} disabled={busy !== null} className="h-10 flex-1 bg-brand-700 text-white hover:bg-brand-800">
              {busy === "upload" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
              ยืนยันได้รับหนังสือ
            </Button>
          </div>
        </div>
      ) : (
        <Button
          onClick={() => inputRef.current?.click()}
          disabled={busy !== null}
          className="mt-3 h-11 w-full bg-brand-700 text-white hover:bg-brand-800 sm:w-auto"
        >
          {busy === "prepare" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Camera className="mr-1.5 h-4 w-4" />}
          ถ่ายรูปยืนยันรับของ
        </Button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
