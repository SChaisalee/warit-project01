// The course's live-class Zoom room, for students who bought it. The link comes
// from /api/community (useCourseLinks), which checks the purchase.
import { ExternalLink, Video } from "lucide-react";

export function ZoomCard({ url }: { url: string }) {
  return (
    <div className="rounded-2xl border border-[#0b5cff]/25 bg-[#0b5cff]/5 p-5 text-center sm:text-left">
      <h3 className="flex items-center justify-center gap-2 text-lg font-bold text-slate-900 sm:justify-start">
        <Video className="h-5 w-5 text-[#0a4bd1]" />
        ห้องเรียนสด Zoom
      </h3>
      <p className="mt-1 text-sm text-slate-600">ใช้ลิงก์นี้เข้าเรียนสดตามวันและเวลาเรียนของคอร์ส</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-[#0b5cff] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0a4bd1]"
      >
        เข้าห้อง Zoom
        <ExternalLink className="h-4 w-4" />
      </a>
      <p className="mt-2 text-xs text-slate-500">ลิงก์นี้สำหรับผู้ที่ซื้อคอร์สแล้วเท่านั้น โปรดอย่าแชร์ต่อ</p>
    </div>
  );
}

/** Small pill on a คอร์สของฉัน card: opens Zoom straight away. */
export function ZoomChip({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#0b5cff]/30 bg-[#0b5cff]/10 px-2.5 text-xs font-semibold text-[#0a4bd1] transition-colors hover:bg-[#0b5cff]/20"
    >
      <Video className="h-3.5 w-3.5" />
      เข้า Zoom
    </a>
  );
}
