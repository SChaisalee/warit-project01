"use client";

import { useEffect, useState } from "react";
import { Play, X, BookOpen, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import type { PreviewVideo } from "@/lib/data";

type Props = {
  color: string;
  title: string;
  preview?: PreviewVideo;
  // API path that returns { url } for an admin-uploaded R2 preview clip. When
  // set, that video plays instead of the static youtube/gradient placeholder.
  previewVideoEndpoint?: string;
  previewDurationSeconds?: number | null;
};

function durationFromSeconds(seconds?: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")} นาที`;
}

export function VideoPreview({
  color,
  title,
  preview,
  previewVideoEndpoint,
  previewDurationSeconds,
}: Props) {
  const [open, setOpen] = useState(false);
  const [thumbFallback, setThumbFallback] = useState(false);

  // Fetch the signed R2 URL for an admin-uploaded preview clip on first open.
  // One request per open; a failed load is retried the next time it opens.
  const [r2, setR2] = useState<{ url: string | null; error: boolean }>({
    url: null,
    error: false,
  });
  const r2Url = r2.url;
  const r2Error = r2.error;
  useEffect(() => {
    if (!open || !previewVideoEndpoint || r2Url || r2Error) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(previewVideoEndpoint, {
          cache: "no-store",
        });
        const json = (await res.json()) as { url?: string };
        if (!active) return;
        setR2(res.ok && json.url ? { url: json.url, error: false } : { url: null, error: true });
      } catch {
        if (active) setR2({ url: null, error: true });
      }
    })();
    return () => {
      active = false;
    };
  }, [open, previewVideoEndpoint, r2Url, r2Error]);
  const closePreview = () => {
    setOpen(false);
    setR2((r) => (r.error ? { url: null, error: false } : r));
  };

  const youtubeThumb =
    preview?.type === "youtube"
      ? thumbFallback
        ? `https://img.youtube.com/vi/${preview.id}/hqdefault.jpg`
        : `https://img.youtube.com/vi/${preview.id}/maxresdefault.jpg`
      : null;

  const durationLabel =
    durationFromSeconds(previewDurationSeconds) ??
    preview?.durationLabel ??
    null;

  // No clip uploaded yet: show a plain cover instead of a play button that
  // only opens a "coming soon" modal.
  if (!previewVideoEndpoint && !preview) {
    return (
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-xl shadow-slate-900/10 border border-white/20">
        <div className={`absolute inset-0 bg-gradient-to-br ${color}`} aria-hidden />
        <div className="absolute inset-0 flex items-center justify-center opacity-30">
          <BookOpen className="h-28 w-28 text-white" strokeWidth={1.2} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4">
          <span className="inline-flex items-center rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 text-xs font-medium text-white">
            วิดีโอตัวอย่างเร็ว ๆ นี้
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative block w-full aspect-video rounded-2xl overflow-hidden shadow-xl shadow-slate-900/10 border border-white/20 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
        aria-label="ดูตัวอย่างคอร์ส"
      >
        {youtubeThumb ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={youtubeThumb}
              alt={`${title} preview`}
              className="absolute inset-0 w-full h-full object-cover"
              onError={() => setThumbFallback(true)}
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30 group-hover:from-black/80 transition-colors" />
          </>
        ) : (
          <>
            <div
              className={`absolute inset-0 bg-gradient-to-br ${color}`}
              aria-hidden
            />
            <div className="absolute inset-0 flex items-center justify-center opacity-30">
              <BookOpen className="h-28 w-28 text-white" strokeWidth={1.2} />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/20 group-hover:from-black/70 transition-colors" />
          </>
        )}

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative">
            <span className="absolute inset-0 rounded-full bg-white/60 animate-ping" />
            <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white shadow-2xl group-hover:scale-110 transition-transform duration-300">
              <Play
                className="h-8 w-8 text-brand-700 ml-1"
                fill="currentColor"
              />
            </span>
          </div>
        </div>

        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 text-xs font-medium text-white">
            <Play className="h-3 w-3" fill="currentColor" />
            ตัวอย่างคอร์ส{durationLabel ? ` • ${durationLabel}` : ""}
          </span>
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={closePreview}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-4xl aspect-video bg-slate-900 rounded-2xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={closePreview}
                className="absolute top-4 right-4 z-20 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white"
                aria-label="ปิด"
              >
                <X className="h-5 w-5" />
              </button>

              {previewVideoEndpoint ? (
                r2Url ? (
                  <video
                    src={r2Url}
                    controls
                    autoPlay
                    playsInline
                    controlsList="nodownload"
                    className="absolute inset-0 w-full h-full bg-black"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white gap-3">
                    {r2Error ? (
                      <span className="text-sm text-white/70">
                        ไม่สามารถโหลดวิดีโอตัวอย่าง
                      </span>
                    ) : (
                      <Loader2 className="h-8 w-8 animate-spin" />
                    )}
                  </div>
                )
              ) : preview?.type === "youtube" ? (
                <iframe
                  src={`https://www.youtube.com/embed/${preview.id}?autoplay=1&rel=0&modestbranding=1`}
                  title={title}
                  className="absolute inset-0 w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <>
                  <div className={`absolute inset-0 bg-gradient-to-br ${color}`} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white gap-4">
                    <Play
                      className="h-20 w-20 opacity-50"
                      fill="currentColor"
                    />
                    <div className="text-center">
                      <div className="font-semibold mb-1">{title}</div>
                      <div className="text-sm text-white/70">
                        วิดีโอตัวอย่างของคอร์สนี้กำลังจะมาเร็ว ๆ นี้
                      </div>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
