"use client";

import { useEffect, useRef, useState } from "react";
import { ImageUp, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookOption } from "@/components/course/BookOption";
import { AdminPageHeader, EmptyState, ErrorState, TableSkeleton, Toast } from "@/components/admin/AdminParts";
import { adminFetch, adminJson } from "@/lib/admin-fetch";
import type { AdminCourseBook, CourseBook } from "@/lib/books";

type CourseWithBook = { id: number; title: string; price: number; on_sale: boolean; book: AdminCourseBook | null };

export default function AdminBooksPage() {
  const [courses, setCourses] = useState<CourseWithBook[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    adminJson<{ courses: CourseWithBook[] }>("/api/admin/books")
      .then((d) => active && setCourses(d.courses))
      .catch(() => active && setError("โหลดข้อมูลหนังสือไม่สำเร็จ"));
    return () => {
      active = false;
    };
  }, [reload]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <AdminPageHeader
        title="หนังสือประกอบการเรียน"
        description="กำหนดหนังสือที่ขายคู่กับแต่ละคอร์ส ราคาเป็นบาทและรวมค่าจัดส่งแล้ว"
      />
      {error ? (
        <div className="rounded-3xl border border-white/80 bg-white/80">
          <ErrorState message={error} onRetry={() => setReload((r) => r + 1)} />
        </div>
      ) : !courses ? (
        <div className="rounded-3xl border border-white/80 bg-white/80">
          <TableSkeleton rows={4} cols={3} />
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-3xl border border-white/80 bg-white/80">
          <EmptyState title="ยังไม่มีคอร์สที่เปิดขาย" />
        </div>
      ) : (
        <div className="space-y-6">
          {courses.map((c) => (
            <BookEditor
              key={c.id}
              course={c}
              onSaved={(message, ok) => {
                setToast({ message, tone: ok ? "success" : "error" });
                if (ok) setReload((r) => r + 1);
              }}
            />
          ))}
        </div>
      )}
      <Toast message={toast?.message ?? null} tone={toast?.tone} />
    </div>
  );
}

function BookEditor({ course, onSaved }: { course: CourseWithBook; onSaved: (message: string, ok: boolean) => void }) {
  const [title, setTitle] = useState(course.book?.title ?? "");
  const [description, setDescription] = useState(course.book?.description ?? "");
  const [price, setPrice] = useState(course.book ? String(course.book.price) : "");
  const [coverUrl, setCoverUrl] = useState(course.book?.cover_url ?? "");
  const [available, setAvailable] = useState(course.book?.is_available ?? false);
  const [weight, setWeight] = useState(String(course.book?.weight_kg ?? "0.5"));
  const [dims, setDims] = useState({
    width_cm: course.book?.width_cm?.toString() ?? "",
    length_cm: course.book?.length_cm?.toString() ?? "",
    height_cm: course.book?.height_cm?.toString() ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const idp = `book-${course.id}`;

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await adminFetch(`/api/admin/books/${course.id}/cover`, { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "อัปโหลดไม่สำเร็จ");
      setCoverUrl(data.url);
      onSaved("อัปโหลดรูปปกแล้ว อย่าลืมกดบันทึก", true);
    } catch (e) {
      onSaved((e as Error).message, false);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    setSaving(true);
    setFieldErrors({});
    try {
      await adminJson(`/api/admin/books/${course.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          cover_url: coverUrl,
          price: Number(price),
          is_available: available,
          weight_kg: weight,
          ...dims,
        }),
      });
      onSaved(`บันทึกหนังสือของ "${course.title}" แล้ว`, true);
    } catch (e) {
      const fields = (e as Error & { fields?: Record<string, string> }).fields;
      if (fields) setFieldErrors(fields);
      onSaved((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(false);
    }
  };

  const preview: CourseBook | null =
    title && price !== "" && Number.isFinite(Number(price))
      ? { course_id: course.id, title, description, cover_url: coverUrl || null, price: Number(price), is_available: available }
      : null;

  return (
    <section
      aria-labelledby={`${idp}-title`}
      className="grid gap-6 rounded-3xl border border-white/80 bg-white/80 p-5 shadow-sm backdrop-blur-md sm:p-6 lg:grid-cols-[1fr_320px]"
    >
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 id={`${idp}-title`} className="text-lg font-bold text-slate-900">
            {course.title}
          </h2>
          <span className="text-sm text-slate-500">คอร์ส ฿{course.price.toLocaleString()}</span>
          {!course.on_sale && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">ยังไม่เผยแพร่</span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${idp}-name`} label="ชื่อหนังสือ" error={fieldErrors.title} wide>
            <Input id={`${idp}-name`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className="h-11 bg-white" />
          </Field>
          <Field id={`${idp}-desc`} label="คำอธิบายสั้น ๆ" error={fieldErrors.description} wide>
            <textarea
              id={`${idp}-desc`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={3}
              className="w-full rounded-lg border border-input bg-white px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </Field>
          <Field id={`${idp}-price`} label="ราคา (บาท รวมค่าส่ง)" error={fieldErrors.price}>
            <Input
              id={`${idp}-price`}
              type="number"
              inputMode="numeric"
              min={0}
              max={100000}
              step={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="h-11 bg-white"
            />
          </Field>
          <Field id={`${idp}-cover`} label="รูปปก (ลิงก์ https หรืออัปโหลด)" error={fieldErrors.cover_url}>
            <div className="flex gap-2">
              <Input
                id={`${idp}-cover`}
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://"
                className="h-11 bg-white"
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                id={`${idp}-file`}
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                aria-label="อัปโหลดรูปปก"
                className="h-11 shrink-0 border-brand-200 text-brand-700 hover:bg-brand-50"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}
              </Button>
            </div>
          </Field>
        </div>

        <fieldset className="mt-4 rounded-2xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-medium text-slate-800">ขนาดพัสดุ (ใช้ในไฟล์ส่ง Flash)</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field id={`${idp}-weight`} label="น้ำหนัก (กก.)" error={fieldErrors.weight_kg}>
              <Input
                id={`${idp}-weight`}
                type="number"
                inputMode="decimal"
                min={0.01}
                max={50}
                step={0.01}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="h-11 bg-white"
              />
            </Field>
            {(
              [
                ["width_cm", "กว้าง (ซม.)"],
                ["length_cm", "ยาว (ซม.)"],
                ["height_cm", "สูง (ซม.)"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} id={`${idp}-${key}`} label={label} error={fieldErrors[key]}>
                <Input
                  id={`${idp}-${key}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={200}
                  step={1}
                  value={dims[key]}
                  onChange={(e) => setDims((d) => ({ ...d, [key]: e.target.value }))}
                  placeholder="ไม่บังคับ"
                  className="h-11 bg-white"
                />
              </Field>
            ))}
          </div>
        </fieldset>

        <label className="mt-4 flex w-fit cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
            className="h-5 w-5 accent-brand-700"
          />
          เปิดขายหนังสือเล่มนี้ (ผู้เรียนจะเห็นตัวเลือกซื้อหนังสือ)
        </label>

        <Button onClick={save} disabled={saving} className="mt-5 h-11 bg-brand-700 px-6 text-white hover:bg-brand-800">
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          บันทึก
        </Button>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-slate-600">ตัวอย่างที่ผู้เรียนจะเห็น</p>
        {preview ? (
          <BookOption book={preview} withBook={false} onChange={() => {}} name={`${idp}-preview`} disabled />
        ) : (
          <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">กรอกชื่อหนังสือและราคาเพื่อดูตัวอย่าง</p>
        )}
        {!available && preview && <p className="mt-2 text-xs text-amber-700">ยังไม่เปิดขาย — ผู้เรียนจะยังไม่เห็นหนังสือนี้</p>}
      </div>
    </section>
  );
}

function Field({
  id,
  label,
  error,
  wide = false,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-800">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
