"use client";

import { BookOpen, Check, Truck } from "lucide-react";
import type { CourseBook } from "@/lib/books";
import { ATLAS_BOOKS, ATLAS_COURSE_ID } from "@/lib/atlas";

// Optional printed book for a course: cover, title, short description, and a
// two-way choice (no book is the default). The price shown is the one the
// server will charge; it already includes delivery.
export function BookOption({
  book,
  withBook,
  onChange,
  disabled = false,
  name,
}: {
  book: CourseBook;
  withBook: boolean;
  onChange: (withBook: boolean) => void;
  disabled?: boolean;
  name: string; // unique radio-group name on the page
}) {
  return (
    <fieldset className="rounded-2xl border border-brand-100 bg-brand-50/50 p-4" disabled={disabled}>
      <legend className="sr-only">หนังสือประกอบการเรียน</legend>
      <div className="flex gap-3">
        <BookCoverStack book={book} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-brand-700">หนังสือประกอบการเรียน</p>
          <p className="mt-0.5 font-semibold leading-snug text-slate-900">{book.title}</p>
          {book.description && (
            <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{book.description}</p>
          )}
          <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-600">
            <Truck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            ราคารวมค่าจัดส่งแล้ว
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Choice name={name} checked={!withBook} onSelect={() => onChange(false)} label="ไม่รับหนังสือ" detail="เรียนออนไลน์อย่างเดียว" />
        <Choice
          name={name}
          checked={withBook}
          onSelect={() => onChange(true)}
          label="รับหนังสือ"
          detail={`+฿${book.price.toLocaleString()}`}
        />
      </div>
    </fieldset>
  );
}

function Choice({
  name,
  checked,
  onSelect,
  label,
  detail,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  label: string;
  detail: string;
}) {
  return (
    <label
      className={`relative flex min-h-14 cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700 ${
        checked
          ? "border-brand-600 bg-white shadow-sm"
          : "border-white/80 bg-white/60 hover:border-brand-200 hover:bg-white"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
        <span
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
            checked ? "border-brand-700 bg-brand-700 text-white" : "border-slate-300 bg-white"
          }`}
          aria-hidden="true"
        >
          {checked && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
        {label}
      </span>
      <span className={`mt-0.5 pl-5.5 text-xs ${checked ? "font-semibold text-brand-700" : "text-slate-500"}`}>
        {detail}
      </span>
    </label>
  );
}

// Built-in cover art for courses whose book is a set (shown when no cover has
// been uploaded in /admin/books). The first image is the main cover.
const SET_COVERS: Record<number, string[]> = { [ATLAS_COURSE_ID]: ATLAS_BOOKS.map((b) => b.src) };

export function coversFor(book: CourseBook): string[] {
  return book.cover_url ? [book.cover_url] : (SET_COVERS[book.course_id] ?? []);
}

// A set of books fanned out, front cover on top; a single cover otherwise.
function BookCoverStack({ book }: { book: CourseBook }) {
  const covers = coversFor(book);
  if (covers.length <= 1) return <BookCover book={book} />;
  const step = 9;
  return (
    <div className="relative shrink-0" style={{ width: `calc(4rem + ${(covers.length - 1) * step}px)` }}>
      {covers
        .map((src, i) => ({ src, i }))
        .reverse()
        .map(({ src, i }) => (
          <div
            key={src}
            className="absolute top-0 aspect-[210/297] w-16 overflow-hidden rounded-md bg-white shadow-md shadow-brand-900/20 ring-1 ring-black/5"
            style={{ left: i * step, transform: `rotate(${i * 3}deg)`, transformOrigin: "bottom left" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={i === 0 ? `ปกหนังสือ ${book.title}` : ""} className="h-full w-full object-cover" />
          </div>
        ))}
      {/* reserve the height of one cover */}
      <div className="invisible aspect-[210/297] w-16" />
    </div>
  );
}

export function BookCover({ book, className = "w-16" }: { book: CourseBook; className?: string }) {
  const src = coversFor(book)[0];
  return (
    <div
      className={`relative aspect-[210/297] shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-brand-600 to-brand-900 shadow-md shadow-brand-900/15 ${className}`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`ปกหนังสือ ${book.title}`} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <BookOpen className="h-6 w-6 text-gold-300" strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}
