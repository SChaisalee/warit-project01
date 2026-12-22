"use client";
// The course's LINE Open Chat, for students who bought it. The link comes from
// /api/community (which checks the purchase); nothing here is public.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { ExternalLink, X } from "lucide-react";
import { LineIcon } from "@/components/icons/SocialIcons";
import { apiFetch } from "@/lib/exercises-client";

type CourseLinks = { chats: Record<number, string>; zooms: Record<number, string> };

const byCourseId = (m: Record<string, string> = {}): Record<number, string> =>
  Object.fromEntries(Object.entries(m).map(([id, url]) => [Number(id), url]));

/** Open Chat and Zoom links by course id, for the given courses the user owns. */
export function useCourseLinks(courseIds: number[], enabled: boolean): CourseLinks {
  const key = [...courseIds].sort((a, b) => a - b).join(",");
  const [links, setLinks] = useState<CourseLinks>({ chats: {}, zooms: {} });
  useEffect(() => {
    if (!enabled || !key) return;
    let active = true;
    apiFetch<{ links: Record<string, string>; zoom?: Record<string, string> }>(`/api/community?courseIds=${key}`)
      .then((r) => {
        if (active) setLinks({ chats: byCourseId(r.links), zooms: byCourseId(r.zoom) });
      })
      .catch(() => {
        /* no links shown */
      });
    return () => {
      active = false;
    };
  }, [key, enabled]);
  return links;
}

function OpenChatQr({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#0b2e22", light: "#ffffff" } })
      .then((d) => active && setSrc(d))
      .catch(() => active && setSrc(null));
    return () => {
      active = false;
    };
  }, [url]);
  if (!src) return <div className="h-40 w-40 animate-pulse rounded-2xl bg-slate-100" />;
  // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing for next/image to optimise
  return <img src={src} alt="QR code เข้ากลุ่ม LINE Open Chat" className="h-40 w-40 rounded-2xl border border-slate-200 bg-white p-2" />;
}

/**
 * QR (desktop: scan with the phone) + a button (phone: opens LINE directly).
 * The QR hides on small screens, where you can't scan your own screen.
 */
export function OpenChatCard({ url, courseTitle }: { url: string; courseTitle?: string }) {
  return (
    <div className="rounded-2xl border border-[#06C755]/30 bg-[#06C755]/5 p-5 text-left">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <div className="hidden shrink-0 sm:block">
          <OpenChatQr url={url} />
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#048a3c]">
            <LineIcon className="h-4 w-4" />
            LINE Open Chat
          </div>
          <h3 className="text-lg font-bold text-slate-900">เข้ากลุ่มนักเรียนของคอร์ส</h3>
          <p className="mt-1 text-sm text-slate-600">
            {courseTitle ? <>สำหรับผู้เรียน {courseTitle} · </> : null}
            รับข่าวสาร ถามคำถาม และคุยกับเพื่อนที่เรียนด้วยกัน
            <span className="hidden sm:inline"> สแกน QR ด้วยมือถือ หรือกดปุ่มด้านล่าง</span>
          </p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-[#06C755] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#05b34c]"
          >
            เข้ากลุ่มใน LINE
            <ExternalLink className="h-4 w-4" />
          </a>
          <p className="mt-2 text-xs text-slate-500">ลิงก์นี้สำหรับผู้ที่ซื้อคอร์สแล้วเท่านั้น โปรดอย่าแชร์ต่อ</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Round "กลุ่ม LINE" button that opens the card in a dialog. `chip` is the
 * small pill on a คอร์สของฉัน card (label always shown).
 */
export function OpenChatButton({
  url,
  courseTitle,
  chip = false,
}: {
  url: string;
  courseTitle?: string;
  chip?: boolean;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="กลุ่ม LINE ของคอร์ส"
        title="กลุ่ม LINE ของคอร์ส"
        className={
          chip
            ? "inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#06C755]/30 bg-[#06C755]/10 px-2.5 text-xs font-semibold text-[#048a3c] transition-colors hover:bg-[#06C755]/20"
            : "flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#06C755]/10 px-2.5 text-xs font-semibold text-[#048a3c] transition-colors hover:bg-[#06C755]/20"
        }
      >
        <LineIcon className={chip ? "h-3.5 w-3.5" : "h-4 w-4"} />
        <span className={chip ? "" : "hidden sm:inline"}>กลุ่ม LINE</span>
      </button>
      {/* Portal: the map behind the button is transformed, which would pin a
          fixed overlay to the map instead of the screen. */}
      {open &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="กลุ่ม LINE ของคอร์ส"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="ปิด"
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            <OpenChatCard url={url} courseTitle={courseTitle} />
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
