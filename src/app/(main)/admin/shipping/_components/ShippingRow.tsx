"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  Loader2,
  MapPin,
  Phone,
  Save,
  Truck,
  Pencil,
  ImageIcon,
} from "lucide-react";
import { ShippingForm } from "@/components/checkout/ShippingForm";
import { normalizeShipping, type ShippingField } from "@/lib/shipping";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatThaiDate } from "@/components/admin/AdminParts";
import { adminJson } from "@/lib/admin-fetch";
import { formatAddress, type ShippingAddress } from "@/lib/shipping";
import { SHIPPING_STATUSES, SHIPPING_STATUS_LABEL, SHIPPING_STATUS_STYLE, type ShippingStatus } from "@/lib/shipping-status";
import { orderRef } from "@/lib/flash";
import { type Row } from "./types";

// ---------------------------------------------------------------------------
export function ShippingRow({
  row,
  checked,
  onCheck,
  onDone,
}: {
  row: Row;
  checked: boolean;
  onCheck: () => void;
  onDone: (message: string, ok: boolean) => void;
}) {
  const [next, setNext] = useState<ShippingStatus>(row.shipping_status ?? "pending");
  const [note, setNote] = useState("");
  const [tracking, setTracking] = useState(row.tracking_number ?? "");
  const [saving, setSaving] = useState<"status" | "tracking" | "address" | "photo" | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ShippingAddress>(normalizeShipping(row.shipping_address));
  const [draftErrors, setDraftErrors] = useState<Partial<Record<ShippingField, string>>>({});
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const canEditAddress = ["pending", "packing", "returned"].includes(row.shipping_status ?? "");
  const a = row.shipping_address;

  const saveAddress = async () => {
    setSaving("address");
    setDraftErrors({});
    try {
      const res = await adminJson<{ changed: string[]; trackingCleared: string | null }>(
        `/api/admin/shipping/${row.id}/address`,
        { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: draft }) }
      );
      setEditing(false);
      onDone(
        res.changed.length === 0
          ? "ที่อยู่ไม่ได้เปลี่ยน"
          : res.trackingCleared
            ? `แก้ที่อยู่แล้ว · ลบเลขพัสดุเดิม ${res.trackingCleared} — อย่าลืมยกเลิกพัสดุเดิมใน Flash`
            : "แก้ที่อยู่แล้ว",
        true
      );
    } catch (e) {
      const fields = (e as Error & { fields?: Partial<Record<ShippingField, string>> }).fields;
      if (fields) setDraftErrors(fields);
      onDone((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };

  const showPhoto = async () => {
    if (photoUrl) {
      setPhotoUrl(null);
      return;
    }
    setSaving("photo");
    try {
      const res = await adminJson<{ url: string }>(`/api/admin/shipping/${row.id}/photo`);
      setPhotoUrl(res.url);
    } catch (e) {
      onDone((e as Error).message || "เปิดรูปไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };
  const books = row.order_items.filter((i) => i.book_qty > 0);
  const changed = next !== row.shipping_status;
  const canEditTracking = row.shipping_status === "pending" || row.shipping_status === "packing";
  const trackingChanged = tracking.trim().toUpperCase() !== (row.tracking_number ?? "");

  const saveStatus = async () => {
    setSaving("status");
    try {
      await adminJson(`/api/admin/shipping/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, note }),
      });
      setNote("");
      onDone(`อัปเดตเป็น “${SHIPPING_STATUS_LABEL[next]}” แล้ว`, true);
    } catch (e) {
      onDone((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };

  const saveTracking = async () => {
    setSaving("tracking");
    try {
      const res = await adminJson<{ results: { ok: boolean; error?: string }[] }>("/api/admin/shipping/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [{ order_id: row.id, tracking }], replace: true }),
      });
      const r = res.results[0];
      onDone(r?.ok ? "บันทึกเลขพัสดุแล้ว" : r?.error || "บันทึกไม่สำเร็จ", !!r?.ok);
    } catch (e) {
      onDone((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };

  const copy = async () => {
    if (!row.tracking_number) return;
    try {
      await navigator.clipboard.writeText(row.tracking_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <li className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[auto_1fr_1fr_auto]">
      <input
        type="checkbox"
        checked={checked}
        onChange={onCheck}
        aria-label={`เลือกคำสั่งซื้อ ${orderRef(row.id)}`}
        className="mt-1 h-4 w-4 accent-brand-700"
      />
      <div className="min-w-0 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-slate-500">{orderRef(row.id)}</span>
          <span className="text-slate-600">{formatThaiDate(row.created_at, true)}</span>
          {row.shipping_status && (
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${SHIPPING_STATUS_STYLE[row.shipping_status]}`}>
              {SHIPPING_STATUS_LABEL[row.shipping_status]}
            </span>
          )}
        </div>
        <p className="mt-2 font-semibold text-slate-900">{a.recipient_name}</p>
        <p className="flex items-center gap-1.5 text-slate-700">
          <Phone className="h-3.5 w-3.5 text-slate-400" />
          {a.phone}
        </p>
        <p className="flex items-start gap-1.5 text-slate-700">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          {formatAddress(a)}
        </p>
        {a.note && <p className="mt-1 text-xs text-slate-500">หมายเหตุ: {a.note}</p>}
        {row.address_edited_at && (
          <p className="mt-1 text-xs text-amber-700">แก้ที่อยู่โดยแอดมินเมื่อ {formatThaiDate(row.address_edited_at, true)}</p>
        )}
        {row.customer && (
          <p className="mt-1 text-xs text-slate-500">
            ผู้สั่งซื้อ:{" "}
            <Link href={`/admin/students/${row.user_id}`} className="text-brand-700 hover:underline">
              {row.customer.full_name || row.customer.email}
            </Link>
          </p>
        )}
        {canEditAddress && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            แก้ที่อยู่
          </button>
        )}
      </div>
      <div className="text-sm">
        <ul className="space-y-1">
          {books.map((b) => (
            <li key={b.course_id} className="flex items-start gap-1.5 text-slate-800">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <span>
                {b.book_title} × {b.book_qty}
                <span className="block text-xs text-slate-500">{b.course_title}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center gap-2">
          <Truck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          {row.tracking_number ? (
            <>
              <span className="font-mono text-sm font-semibold text-slate-900">Flash {row.tracking_number}</span>
              <button
                type="button"
                onClick={copy}
                aria-label="คัดลอกเลขพัสดุ"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </>
          ) : (
            <span className="text-slate-500">ยังไม่มีเลขพัสดุ</span>
          )}
        </div>
        {row.previous_tracking_numbers?.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">เลขเดิม: {row.previous_tracking_numbers.join(", ")}</p>
        )}
        {row.delivery_photo_path ? (
          <div className="mt-2">
            <button
              type="button"
              onClick={showPhoto}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              {saving === "photo" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />}
              {photoUrl ? "ซ่อนรูป" : "ดูรูปยืนยันรับของ"}
              {row.delivery_confirmed_at && <span className="font-normal text-slate-500">· {formatThaiDate(row.delivery_confirmed_at, true)}</span>}
            </button>
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="รูปที่นักเรียนถ่ายยืนยันรับหนังสือ" className="mt-2 max-h-64 rounded-xl border border-slate-200 object-contain" />
            )}
          </div>
        ) : (
          row.shipping_status === "shipping" && <p className="mt-1 text-xs text-slate-500">รอนักเรียนถ่ายรูปยืนยันรับของ</p>
        )}
        {row.history.length > 0 && (
          <details className="mt-2 text-xs text-slate-600">
            <summary className="cursor-pointer text-brand-700">ประวัติสถานะ ({row.history.length})</summary>
            <ul className="mt-1 space-y-0.5">
              {row.history.map((h, i) => (
                <li key={i}>
                  {formatThaiDate(h.created_at, true)} · {SHIPPING_STATUS_LABEL[h.to_status]}
                  {h.note ? ` — ${h.note}` : ""}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div className="flex flex-col gap-2 lg:w-60">
        {canEditTracking && (
          <div className="flex gap-1.5">
            <Input
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              placeholder="เลขพัสดุ (กรอกเอง)"
              maxLength={40}
              aria-label="เลขพัสดุ"
              className="h-10 bg-white font-mono"
            />
            <Button
              variant="outline"
              onClick={saveTracking}
              disabled={!tracking.trim() || !trackingChanged || saving !== null}
              aria-label="บันทึกเลขพัสดุ"
              className="h-10 shrink-0 border-brand-200 px-3 text-brand-700"
            >
              {saving === "tracking" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            </Button>
          </div>
        )}
        <label className="text-xs font-medium text-slate-600" htmlFor={`status-${row.id}`}>
          เปลี่ยนสถานะ
        </label>
        <select
          id={`status-${row.id}`}
          value={next}
          onChange={(e) => setNext(e.target.value as ShippingStatus)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm"
        >
          {SHIPPING_STATUSES.map((s) => (
            <option key={s} value={s} disabled={s === "shipping" && !row.tracking_number}>
              {SHIPPING_STATUS_LABEL[s]}
              {s === "shipping" && !row.tracking_number ? " (ต้องมีเลขพัสดุ)" : ""}
            </option>
          ))}
        </select>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="หมายเหตุ (ถ้ามี)"
          maxLength={500}
          aria-label="หมายเหตุการเปลี่ยนสถานะ"
          className="h-10 bg-white"
        />
        <Button onClick={saveStatus} disabled={!changed || saving !== null} className="h-10 bg-brand-700 text-white hover:bg-brand-800">
          {saving === "status" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          บันทึกสถานะ
        </Button>
      </div>
      {editing && (
        <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4 lg:col-span-4">
          {row.tracking_number && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              คำสั่งซื้อนี้มีเลขพัสดุ {row.tracking_number} แล้ว ถ้าแก้ที่อยู่ เลขนี้จะถูกลบ ต้องยกเลิกพัสดุเดิมใน Flash และส่งไฟล์ใหม่
            </p>
          )}
          <ShippingForm value={draft} onChange={setDraft} errors={draftErrors} disabled={saving === "address"} />
          <div className="mt-3 flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEditing(false);
                setDraft(normalizeShipping(row.shipping_address));
                setDraftErrors({});
              }}
              disabled={saving === "address"}
              className="h-10 border-slate-200 text-slate-700"
            >
              ยกเลิก
            </Button>
            <Button onClick={saveAddress} disabled={saving === "address"} className="h-10 bg-brand-700 text-white hover:bg-brand-800">
              {saving === "address" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              บันทึกที่อยู่
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
