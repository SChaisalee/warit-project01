"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AdminError({
  error,
  reset,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  reset?: () => void;
  unstable_retry?: () => void;
}) {
  useEffect(() => {
    console.error("[admin]", error);
  }, [error]);

  const handleRetry = unstable_retry ?? reset ?? (() => window.location.reload());

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
      <h2 className="text-2xl font-bold text-night-ink">เกิดข้อผิดพลาดในหน้า Admin</h2>
      <p className="text-night-body max-w-sm">
        กรุณาลองใหม่อีกครั้ง หรือติดต่อผู้ดูแลระบบ
      </p>
      <Button onClick={handleRetry}>ลองใหม่อีกครั้ง</Button>
    </div>
  );
}
