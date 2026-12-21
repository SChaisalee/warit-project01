"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

// Speed is picked from the player's own menu; we only remember the choice.
const RATE_KEY = "warit-video-rate";
// How often (ms) a playing video saves its position: on this device every
// 10 s, to the server (cross-device resume) every 60 s. Pausing, finishing,
// leaving the page or switching lesson also save to the server, so the
// longer server interval only matters if the browser is killed mid-play.
const SAVE_EVERY_MS = 10_000;
const SERVER_SAVE_EVERY_MS = 60_000;

type Props = {
  src: string;
  // Unique per user + lesson; namespaces the local position cache.
  storageKey: string;
  // Last position synced from the server (cross-device), if any.
  serverPosition?: number | null;
  // Called with the current position to persist it server-side.
  onSavePosition?: (seconds: number) => void;
};

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function readNumber(key: string): number | null {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function LessonVideo({ src, storageKey, serverPosition, onSavePosition }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSaveRef = useRef(0);
  const lastServerSaveRef = useRef(0);
  // Latest callback for the unmount / page-hide saves below.
  const onSaveRef = useRef(onSavePosition);
  useEffect(() => {
    onSaveRef.current = onSavePosition;
  }, [onSavePosition]);
  // A new src for the same lesson (the hourly signed-link refresh) must carry
  // on from the same second and keep playing. The src is set here rather than
  // as a prop so the old position can be read before the element resets.
  const swapRef = useRef<{ time: number; playing: boolean } | null>(null);
  const swappingRef = useRef(false);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.getAttribute("src")) {
      swapRef.current = video.currentTime > 0 ? { time: video.currentTime, playing: !video.paused } : null;
      swappingRef.current = true;
    }
    video.src = src;
  }, [src]);
  const posKey = `warit-video-pos-${storageKey}`;
  const [resumedAt, setResumedAt] = useState<number | null>(null);

  const save = (seconds: number, toServer = true) => {
    try {
      localStorage.setItem(posKey, String(Math.floor(seconds)));
    } catch {
      // storage unavailable — server copy still works
    }
    if (!toServer) return;
    lastServerSaveRef.current = Date.now();
    onSavePosition?.(Math.floor(seconds));
  };

  // Leaving the page (tab hidden, app switched, closed) or the lesson
  // (unmount) saves to the server too. Skipped mid src-swap, before playback
  // started, and after the end (which already saved 0).
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const flush = () => {
      if (swappingRef.current || video.ended || video.currentTime <= 0) return;
      if (Date.now() - lastServerSaveRef.current < 2_000) return;
      lastServerSaveRef.current = Date.now();
      onSaveRef.current?.(Math.floor(video.currentTime));
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  // Resume from the furthest known point. Also runs after the signed URL is
  // refreshed (new src), so a long session no longer jumps back to 0:00.
  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const savedRate = readNumber(RATE_KEY);
    if (savedRate && savedRate <= 4) video.playbackRate = savedRate;
    if (swappingRef.current) {
      swappingRef.current = false;
      const was = swapRef.current;
      swapRef.current = null;
      if (was) {
        video.currentTime = Math.min(was.time, Math.max(0, video.duration - 1));
        if (was.playing) void video.play().catch(() => {});
      }
      return;
    }
    const pos = Math.max(readNumber(posKey) ?? 0, serverPosition ?? 0);
    // Skip tiny offsets and the last few seconds (treat as finished).
    if (pos > 5 && pos < video.duration - 10) {
      video.currentTime = pos;
      setResumedAt(pos);
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || video.paused) return;
    const now = Date.now();
    if (now - lastSaveRef.current < SAVE_EVERY_MS) return;
    lastSaveRef.current = now;
    save(video.currentTime, now - lastServerSaveRef.current >= SERVER_SAVE_EVERY_MS);
  };

  const rememberRate = () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      localStorage.setItem(RATE_KEY, String(video.playbackRate));
    } catch {
      // ignore
    }
  };

  const restart = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    save(0);
    setResumedAt(null);
    void video.play();
  };

  return (
    <div>
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-xl shadow-slate-900/15">
        <video
          ref={videoRef}
          controls
          controlsList="nodownload"
          playsInline
          // Only fetch the moov/header, not the body, until play.
          preload="metadata"
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onRateChange={rememberRate}
          onPause={() => {
            // The pause a src swap causes is not the student stopping.
            if (swappingRef.current || !videoRef.current) return;
            save(videoRef.current.currentTime);
          }}
          // Finished — next visit starts from the beginning.
          onEnded={() => save(0)}
          className="absolute inset-0 w-full h-full"
        />
      </div>

      {resumedAt !== null && (
        <div className="mt-3 flex items-center gap-2 text-sm text-night-body">
          <span>เล่นต่อจาก {formatTime(resumedAt)}</span>
          <button
            type="button"
            onClick={restart}
            className="inline-flex h-11 items-center gap-1 rounded-lg px-2 text-night-accent hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            เริ่มใหม่
          </button>
        </div>
      )}
    </div>
  );
}
