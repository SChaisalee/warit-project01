// Pre-order courses: paid now, opened (and their books shipped) later. While a
// course is listed here, students who bought it see "เปิดเร็ว ๆ นี้" instead of
// lessons; admins can still preview. Remove the id when the course opens.
import { ATLAS_COURSE_ID } from "./atlas";

const PREORDER_COURSE_IDS = new Set<number>([ATLAS_COURSE_ID]);

export function isPreorder(courseId: number): boolean {
  return PREORDER_COURSE_IDS.has(courseId);
}

export const PREORDER_TEXT = {
  badge: "พรีออเดอร์ รอบแรก",
  deadline: "(ถึง 28 ก.พ. 2570)",
  short: "พรีออเดอร์",
  // Shown next to the buy button (owner's copy, Course Description doc).
  notice:
    "จองสิทธิ์เรียนราคาพิเศษ ฿1,790 (ปกติ ฿1,990) สำหรับแบบไฟล์ PDF หรือเพิ่ม +฿500 (รวม ฿2,290 รวมส่ง) เพื่อรับชุดหนังสือ 4 เล่มด้วย เริ่มสอนสดผ่าน Zoom 1 เม.ย. 2570 และจัดส่งหนังสือกลาง มี.ค. 2570 ให้ถึงมือก่อนเปิดเรียน",
  // Shown to students who already bought it.
  waiting:
    "ขอบคุณที่สั่งจอง เริ่มสอนสดผ่าน Zoom วันที่ 1 เม.ย. 2570 เราจะแจ้งรายละเอียดการเข้าเรียนให้ทราบก่อนวันเปิดคอร์ส",
};
