// Thai text for the errors Supabase returns when a password is set or changed
// (supabase.auth.updateUser). Anything unknown gets a plain "try again", so a
// student never sees the raw English message.
export function translatePasswordError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("different from the old")) {
    return "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม";
  }
  if (
    m.includes("weak") ||
    m.includes("pwned") ||
    m.includes("known") ||
    m.includes("password should")
  ) {
    return "รหัสผ่านนี้ไม่ปลอดภัยพอ ลองใช้รหัสที่ยาวขึ้นหรือเดายากกว่านี้";
  }
  if (m.includes("session missing") || m.includes("expired")) {
    return "ลิงก์หมดอายุแล้ว กรุณาขอลิงก์ใหม่จากหน้าเข้าสู่ระบบ";
  }
  if (m.includes("reauthentication") || m.includes("recent")) {
    return "กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ จากนั้นตั้งรหัสผ่านอีกครั้ง";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "พยายามมากเกินไป กรุณารอสักครู่แล้วลองใหม่";
  }
  return "ตั้งรหัสผ่านไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
}
