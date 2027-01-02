"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_LEN, SHIPPING_LABELS, type ShippingAddress, type ShippingField } from "@/lib/shipping";

type FieldSpec = {
  field: ShippingField;
  autoComplete: string;
  inputMode?: "numeric" | "tel" | "text";
  placeholder?: string;
  wide?: boolean;
  optional?: boolean;
};

const FIELDS: FieldSpec[] = [
  { field: "first_name", autoComplete: "given-name", placeholder: "ชื่อ" },
  { field: "last_name", autoComplete: "family-name", placeholder: "นามสกุล" },
  { field: "phone", autoComplete: "tel", inputMode: "tel", placeholder: "08X-XXX-XXXX", wide: true },
  { field: "address_line", autoComplete: "address-line1", placeholder: "เช่น 99/1 หมู่ 2 หมู่บ้านสุขใจ", wide: true },
  { field: "street", autoComplete: "address-line2", placeholder: "เช่น ซอยลาดพร้าว 1 ถนนลาดพร้าว", wide: true, optional: true },
  { field: "subdistrict", autoComplete: "address-level3", placeholder: "ภาษาไทย เช่น ลาดยาว" },
  { field: "district", autoComplete: "address-level2", placeholder: "ภาษาไทย เช่น จตุจักร" },
  { field: "province", autoComplete: "address-level1", placeholder: "ภาษาไทย เช่น กรุงเทพมหานคร" },
  { field: "postal_code", autoComplete: "postal-code", inputMode: "numeric", placeholder: "5 หลัก" },
  { field: "note", autoComplete: "off", placeholder: "เช่น ฝากไว้ที่ป้อมยาม", wide: true, optional: true },
];

// Delivery address for book orders. Controlled: the parent owns the value,
// validates it with validateShipping() and passes per-field errors back in.
export function ShippingForm({
  value,
  onChange,
  errors,
  disabled = false,
}: {
  value: ShippingAddress;
  onChange: (next: ShippingAddress) => void;
  errors: Partial<Record<ShippingField, string>>;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
      {FIELDS.map(({ field, autoComplete, inputMode, placeholder, wide, optional }) => {
        const id = `shipping-${field}`;
        const error = errors[field];
        return (
          <div key={field} className={wide ? "sm:col-span-2" : undefined}>
            <Label htmlFor={id} className="mb-1.5 text-slate-800">
              {SHIPPING_LABELS[field]}
              {optional ? (
                <span className="font-normal text-slate-500">(ไม่บังคับ)</span>
              ) : (
                <span className="text-red-600" aria-hidden="true">*</span>
              )}
            </Label>
            <Input
              id={id}
              name={field}
              value={value[field]}
              onChange={(e) => onChange({ ...value, [field]: e.target.value })}
              autoComplete={autoComplete}
              inputMode={inputMode}
              placeholder={placeholder}
              disabled={disabled}
              required={!optional}
              maxLength={MAX_LEN[field]}
              aria-invalid={error ? true : undefined}
              aria-describedby={[error && `${id}-error`, field === "note" && `${id}-count`].filter(Boolean).join(" ") || undefined}
              className="h-11 bg-white"
            />
            {field === "note" && (
              <p id={`${id}-count`} className="mt-1 text-xs text-slate-500">
                ไม่เกิน {MAX_LEN.note} ตัวอักษร ({value.note.length}/{MAX_LEN.note})
              </p>
            )}
            {error && (
              <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
                {error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
