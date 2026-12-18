"use client";
// One answer-sheet bubble (ก ข ค ง …). Picked = light green; after grading the
// student's pick turns green (right) or red (wrong) and the key gets a ring.
import { Check, X } from "lucide-react";
import { choiceLabel } from "@/lib/exercises";

export type BubbleState = "idle" | "picked" | "correct" | "wrong" | "key";

const STYLES: Record<BubbleState, string> = {
  idle: "border-slate-300 bg-white text-slate-700 hover:border-brand-400 hover:bg-brand-50",
  picked: "border-brand-500 bg-brand-200 text-brand-900 shadow-[0_0_0_3px_rgba(36,150,106,0.15)]",
  correct: "border-emerald-600 bg-emerald-500 text-white",
  wrong: "border-red-600 bg-red-500 text-white",
  key: "border-emerald-600 border-2 bg-emerald-50 text-emerald-800",
};

export function ChoiceBubble({
  index,
  state,
  onClick,
  label,
  size = "md",
}: {
  index: number;
  state: BubbleState;
  onClick?: () => void;
  /** Accessible name, e.g. "ข้อ 3 ตัวเลือก ข". */
  label: string;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-8 w-8 text-sm" : "h-10 w-10 text-base";
  const interactive = !!onClick;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      aria-label={label}
      aria-pressed={interactive ? state === "picked" : undefined}
      className={`relative flex ${dim} shrink-0 items-center justify-center rounded-full border font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 disabled:cursor-default ${STYLES[state]}`}
    >
      {choiceLabel(index)}
      {state === "correct" && (
        <Check className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-white p-0.5 text-emerald-600 shadow" />
      )}
      {state === "wrong" && (
        <X className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-white p-0.5 text-red-600 shadow" />
      )}
    </button>
  );
}
