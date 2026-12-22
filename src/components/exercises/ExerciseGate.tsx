"use client";
// Shared shell for the student exercise pages: sends logged-out visitors to
// login, and turns API refusals into a friendly card. Ownership itself is
// checked by the API (owner or admin; pre-orders stay closed).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Loader2, Lock, Map as MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/lib/use-user";
import { useMarkExercisesOnScreen } from "@/components/learn/MapClouds";

export function useLoginGate(nextPath: string) {
  const router = useRouter();
  const { user, loading } = useUser();
  useMarkExercisesOnScreen();
  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
  }, [loading, user, router, nextPath]);
  return { user, ready: !loading && !!user };
}

export function Spinner() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-brand-300" />
    </div>
  );
}

export function GateCard({
  courseId,
  title,
  message,
  locked,
}: {
  courseId: number;
  title: string;
  message: string;
  locked?: boolean;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="rounded-3xl border border-white/80 bg-white/90 p-8 text-center shadow-xl shadow-slate-900/5 backdrop-blur-md">
        {locked && (
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100">
            <Lock className="h-7 w-7 text-amber-700" />
          </div>
        )}
        <h1 className="mb-2 text-xl font-bold text-slate-900">{title}</h1>
        <p className="mb-6 text-slate-600">{message}</p>
        <Button
          render={<Link href={locked ? `/courses/${courseId}` : `/learn/${courseId}`} />}
          nativeButton={false}
          className="bg-brand-700 text-white hover:bg-brand-800"
        >
          {locked ? "ดูรายละเอียดคอร์ส" : "กลับไปที่แผนที่"}
        </Button>
      </div>
    </div>
  );
}

export function BackToMap({ href, label = "กลับไปที่แผนที่" }: { href: string; label?: string }): ReactNode {
  return (
    <Link
      href={href}
      className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-4 py-2 text-sm font-medium text-brand-800 shadow-sm backdrop-blur-md transition-colors hover:bg-white"
    >
      <MapIcon className="h-4 w-4" />
      {label}
    </Link>
  );
}
