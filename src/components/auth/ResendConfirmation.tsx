"use client";

import { useEffect, useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { safeNext } from "@/lib/google-auth";

const COOLDOWN_SECONDS = 60;

// Where the confirmation link lands: the page the student was heading to.
// The Supabase client picks the session up from the link, so they arrive
// signed in. The host must be in Supabase → Auth → URL Configuration.
export function confirmRedirectUrl(next: string): string {
  return `${window.location.origin}${safeNext(next || "/")}`;
}

// "ส่งอีเมลยืนยันอีกครั้ง" with a cooldown so it can't be spammed (Supabase
// also rate-limits on its side).
export function ResendConfirmation({ email, next = "" }: { email: string; next?: string }) {
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const resend = async () => {
    if (!email || sending || cooldown > 0) return;
    setSending(true);
    setMessage(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmRedirectUrl(next) },
    });
    setSending(false);
    if (error) {
      const m = error.message.toLowerCase();
      setMessage({
        ok: false,
        text:
          m.includes("rate limit") || m.includes("too many") || m.includes("seconds")
            ? "ส่งบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่"
            : "ส่งอีเมลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
      });
      setCooldown(COOLDOWN_SECONDS);
      return;
    }
    setMessage({ ok: true, text: `ส่งอีเมลยืนยันไปที่ ${email} อีกครั้งแล้ว` });
    setCooldown(COOLDOWN_SECONDS);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={resend}
        disabled={sending || cooldown > 0 || !email}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailCheck className="h-4 w-4" />}
        {cooldown > 0 ? `ส่งอีเมลยืนยันอีกครั้งได้ใน ${cooldown} วินาที` : "ส่งอีเมลยืนยันอีกครั้ง"}
      </button>
      {message && (
        <p role="status" className={`text-xs ${message.ok ? "text-emerald-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
