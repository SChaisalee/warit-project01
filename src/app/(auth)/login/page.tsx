"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useClientValue } from "@/lib/use-hydrated";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleIcon } from "@/components/icons/GoogleIcon";
import { supabase } from "@/lib/supabase";
import { ResendConfirmation } from "@/components/auth/ResendConfirmation";
import {
  readOAuthError,
  safeNext,
  signInWithGoogle,
  useGoogleAuthEnabled,
} from "@/lib/google-auth";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // undefined = nothing set yet, so an error passed back from Google shows.
  const [errorState, setError] = useState<string | null | undefined>(undefined);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const nextParam = useClientValue(
    () => new URLSearchParams(window.location.search).get("next") || "",
    ""
  );
  const oauthError = useClientValue(readOAuthError, null);
  const error = errorState === undefined ? oauthError : errorState;
  const [googleLoading, setGoogleLoading] = useState(false);
  const googleEnabled = useGoogleAuthEnabled();

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    const { error: oauthError } = await signInWithGoogle(nextParam || "/");
    // On success the browser is already navigating to Google.
    if (oauthError) {
      setGoogleLoading(false);
      setError("เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  };

  const signupHref = nextParam
    ? `/signup?next=${encodeURIComponent(nextParam)}`
    : "/signup";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnconfirmed(false);
    setLoading(true);

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);

    if (authError) {
      setUnconfirmed(authError.message.toLowerCase().includes("email not confirmed"));
      setError(translateAuthError(authError.message));
      return;
    }

    const params = new URLSearchParams(window.location.search);
    router.push(safeNext(params.get("next") || "/"));
    router.refresh();
  };

  const handleForgotPassword = async () => {
    setError(null);
    setResetMsg(null);
    if (!email) {
      setError('กรุณากรอกอีเมลก่อน แล้วกด "ลืมรหัสผ่าน?" อีกครั้ง');
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email,
      { redirectTo: `${window.location.origin}/reset-password` }
    );
    if (resetError) {
      setError(translateAuthError(resetError.message));
      return;
    }
    setResetMsg("ส่งลิงก์รีเซ็ตรหัสผ่านไปที่อีเมลของคุณแล้ว กรุณาตรวจกล่องจดหมาย");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">
          ยินดีต้อนรับกลับ 👋
        </h1>
        <p className="text-slate-600">
          {nextParam
            ? "เข้าสู่ระบบเพื่อดำเนินการต่อ"
            : "เข้าสู่ระบบเพื่อเรียนคอร์สและติดตามความคืบหน้าของคุณ"}
        </p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <div className="space-y-2">
            <span>{error}</span>
            {unconfirmed && <ResendConfirmation email={email} next={nextParam} />}
          </div>
        </div>
      )}

      {resetMsg && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>{resetMsg}</span>
        </div>
      )}

      <form className="space-y-5" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-slate-700">
            อีเมล
          </Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-11"
              disabled={loading}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-slate-700">
              รหัสผ่าน
            </Label>
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={loading}
              className="text-sm text-brand-700 hover:underline font-medium disabled:opacity-50"
            >
              ลืมรหัสผ่าน?
            </button>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 pr-10 h-11"
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="toggle password visibility"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full h-11 bg-brand-700 hover:bg-brand-800 text-white shadow-lg shadow-brand-700/20 disabled:opacity-70"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              กำลังเข้าสู่ระบบ...
            </>
          ) : (
            "เข้าสู่ระบบ"
          )}
        </Button>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-white px-4 text-slate-500">
              หรือเข้าสู่ระบบด้วย
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={!googleEnabled || googleLoading || loading}
          onClick={handleGoogle}
          className="w-full h-11 border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
        >
          {googleLoading ? (
            <Loader2 className="h-5 w-5 mr-2 animate-spin" />
          ) : (
            <GoogleIcon className="h-5 w-5 mr-2" />
          )}
          เข้าสู่ระบบด้วย Google
          {!googleEnabled && " (เร็วๆ นี้)"}
        </Button>

        <p className="text-center text-sm text-slate-600 pt-4">
          ยังไม่มีบัญชี?{" "}
          <Link
            href={signupHref}
            className="text-brand-700 hover:text-brand-800 hover:underline font-semibold"
          >
            สมัครสมาชิก
          </Link>
        </p>
      </form>
    </motion.div>
  );
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials") || m.includes("invalid_credentials")) {
    return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  }
  if (m.includes("email not confirmed")) {
    return "อีเมลนี้ยังไม่ได้ยืนยัน กรุณากดลิงก์ยืนยันในอีเมลที่เราส่งไปตอนสมัคร (ดูในโฟลเดอร์ Spam ด้วย)";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "พยายามมากเกินไป กรุณารอสักครู่แล้วลองใหม่";
  }
  return message;
}
