"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import { safeNext } from "@/lib/google-auth";
import {
  hasNameParts,
  NAME_MAX,
  PASSWORD_MIN,
  splitThaiFullName,
  validateNameParts,
  type NameErrors,
} from "@/lib/person-name";

const SELF = "/complete-profile";

// Where to go afterwards (?next=), same-site only and never this page again.
function readNext(): string {
  const target = safeNext(new URLSearchParams(window.location.search).get("next") || "/");
  return target.startsWith(SELF) ? "/" : target;
}

// One-time step after the first Google sign-in (and for accounts made before
// names were split): real first + last name, and — for accounts that have no
// password yet — a password so the student can also sign in with email next
// time.
export default function CompleteProfilePage() {
  const router = useRouter();
  const { user, profile, authLoading, entitlementsLoading, refresh } = useAuth();

  // null = not edited yet → show the pre-filled value derived from the profile.
  const [firstEdit, setFirstName] = useState<string | null>(null);
  const [lastEdit, setLastName] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<NameErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace(`/login?next=${SELF}`);
  }, [authLoading, user, router]);

  // Google-only accounts have no password yet.
  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase.rpc("auth_has_password").then(({ data, error: rpcError }) => {
      if (!active) return;
      // If the check fails, don't block the student on it.
      setNeedsPassword(rpcError ? false : data === false);
    });
    return () => {
      active = false;
    };
  }, [user]);

  // Nothing left to do here → go on.
  useEffect(() => {
    if (needsPassword === false && hasNameParts(profile) && !saving) {
      router.replace(readNext());
    }
  }, [needsPassword, profile, router, saving]);

  if (authLoading || entitlementsLoading || !user || !profile || needsPassword === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  const guess = splitThaiFullName(profile.full_name);
  const firstName = firstEdit ?? profile.first_name ?? guess.first_name;
  const lastName = lastEdit ?? profile.last_name ?? guess.last_name;

  const passwordValid = password.length >= PASSWORD_MIN;
  const passwordsMatch = confirm.length > 0 && password === confirm;
  const showMismatch = confirm.length > 0 && !passwordsMatch;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const checked = validateNameParts({ first_name: firstName, last_name: lastName });
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    if (needsPassword) {
      if (!passwordValid) {
        setError(`รหัสผ่านต้องมีอย่างน้อย ${PASSWORD_MIN} ตัวอักษร`);
        return;
      }
      if (!passwordsMatch) {
        setError("รหัสผ่านไม่ตรงกัน");
        return;
      }
    }

    setSaving(true);
    // Password first: if it fails the student stays here with the names kept.
    if (needsPassword) {
      const { error: pwError } = await supabase.auth.updateUser({ password });
      if (pwError) {
        setSaving(false);
        setError(translatePasswordError(pwError.message));
        return;
      }
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update(checked.value)
      .eq("id", user.id);
    if (updateError) {
      setSaving(false);
      setError("บันทึกชื่อไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      return;
    }

    await refresh();
    router.replace(readNext());
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg items-start px-4 py-10 sm:py-16">
      <div className="w-full rounded-3xl border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur-md sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">กรอกข้อมูลให้ครบ</h1>
        <p className="mt-1.5 text-slate-600">
          {needsPassword
            ? "ขอชื่อจริงสำหรับใบเสร็จและการติดต่อ และตั้งรหัสผ่านไว้สำหรับเข้าสู่ระบบด้วยอีเมลครั้งหน้า"
            : "ขอชื่อจริงสำหรับใบเสร็จและการติดต่อ ทำครั้งเดียวเท่านั้น"}
        </p>

        {error && (
          <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <NameField
              id="first_name"
              label="ชื่อ"
              placeholder="สมชาย"
              value={firstName}
              onChange={setFirstName}
              error={errors.first_name}
              disabled={saving}
              autoComplete="given-name"
            />
            <NameField
              id="last_name"
              label="นามสกุล"
              placeholder="ใจดี"
              value={lastName}
              onChange={setLastName}
              error={errors.last_name}
              disabled={saving}
              autoComplete="family-name"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-slate-700">อีเมล</Label>
            <div className="flex h-11 items-center gap-3 rounded-lg bg-slate-50 px-3.5 text-slate-700">
              <Mail className="h-4 w-4 text-slate-400" />
              <span className="truncate">{user.email}</span>
            </div>
          </div>

          {needsPassword && (
            <>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-700">
                  ตั้งรหัสผ่าน
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder={`อย่างน้อย ${PASSWORD_MIN} ตัวอักษร`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 pl-10 pr-10"
                    disabled={saving}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {password.length > 0 && (
                  <p className={`flex items-center gap-1.5 text-xs ${passwordValid ? "text-emerald-600" : "text-slate-500"}`}>
                    <Check className="h-3.5 w-3.5" />
                    อย่างน้อย {PASSWORD_MIN} ตัวอักษร
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm" className="text-slate-700">
                  ยืนยันรหัสผ่าน
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="พิมพ์รหัสผ่านอีกครั้ง"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className={`h-11 pl-10 ${showMismatch ? "border-red-300 focus-visible:ring-red-200" : ""}`}
                    disabled={saving}
                  />
                </div>
                {showMismatch && <p className="text-xs text-red-600">รหัสผ่านไม่ตรงกัน</p>}
                {passwordsMatch && (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                    รหัสผ่านตรงกัน
                  </p>
                )}
                <p className="text-xs leading-relaxed text-slate-500">
                  ครั้งหน้าเข้าสู่ระบบได้ทั้งด้วยอีเมลกับรหัสผ่านนี้ หรือกด Google เหมือนเดิม
                </p>
              </div>
            </>
          )}

          <Button
            type="submit"
            disabled={saving}
            className="mt-2 h-11 w-full bg-brand-700 text-white shadow-lg shadow-brand-700/20 hover:bg-brand-800 disabled:opacity-70"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                กำลังบันทึก...
              </>
            ) : (
              "บันทึกและไปต่อ"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}

function NameField({
  id,
  label,
  placeholder,
  value,
  onChange,
  error,
  disabled,
  autoComplete,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  disabled: boolean;
  autoComplete: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-slate-700">
        {label}
      </Label>
      <div className="relative">
        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          id={id}
          type="text"
          autoComplete={autoComplete}
          placeholder={placeholder}
          maxLength={NAME_MAX}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-11 pl-10 ${error ? "border-red-300 focus-visible:ring-red-200" : ""}`}
          disabled={disabled}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function translatePasswordError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("weak") || m.includes("pwned") || m.includes("known")) {
    return "รหัสผ่านนี้ไม่ปลอดภัยพอ ลองใช้รหัสที่ยาวขึ้นหรือเดายากกว่านี้";
  }
  if (m.includes("reauthentication") || m.includes("recent")) {
    return "กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ จากนั้นตั้งรหัสผ่านอีกครั้ง";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "พยายามมากเกินไป กรุณารอสักครู่แล้วลองใหม่";
  }
  return "ตั้งรหัสผ่านไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
}
