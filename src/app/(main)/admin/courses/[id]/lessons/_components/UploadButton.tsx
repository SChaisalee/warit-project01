"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type LessonRow } from "./types";

export function UploadButton({
  lesson,
  label,
  primary = false,
  onPick,
}: {
  lesson: LessonRow;
  label: string;
  primary?: boolean;
  onPick: (lesson: LessonRow, file: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="video/mp4,video/quicktime,video/x-matroska,video/webm"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(lesson, file);
          e.target.value = "";
        }}
      />
      <Button
        onClick={() => ref.current?.click()}
        className={
          primary
            ? "bg-brand-700 hover:bg-brand-800 text-white h-8 px-3 text-xs"
            : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-0 h-8 px-3 text-xs"
        }
      >
        <Upload className="h-3.5 w-3.5 mr-1" />
        {label}
      </Button>
    </>
  );
}
