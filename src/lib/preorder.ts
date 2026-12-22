// Courses on normal sale whose classes haven't started yet. While a course is
// listed here, students who bought it see the start date instead of lessons;
// admins can still preview. Remove the id when the course starts.
// (The code says "preorder"; the site never uses that word, owner's choice.)
import { ATLAS_COURSE_ID } from "./atlas";

const PREORDER_COURSE_IDS = new Set<number>([ATLAS_COURSE_ID]);

export function isPreorder(courseId: number): boolean {
  return PREORDER_COURSE_IDS.has(courseId);
}

export const PREORDER_TEXT = {
  // Short label on tickets, My courses and the buy card.
  startLabel: "เริ่มเรียน 1 มี.ค. 2570",
  // Shown next to the buy button, after startLabel.
  notice:
    "สอนสดผ่าน Zoom ราคา ฿1,790 (ปกติ ฿1,990) สำหรับแบบไฟล์ PDF หรือเพิ่ม +฿500 (รวม ฿2,290 รวมส่ง) เพื่อรับชุดหนังสือ 4 เล่มด้วย",
  // Shown to students who already bought it.
  waiting:
    "ขอบคุณที่ร่วมเรียนกับเรา เริ่มสอนสดผ่าน Zoom วันที่ 1 มี.ค. 2570 เราจะแจ้งรายละเอียดการเข้าเรียนให้ทราบก่อนวันเปิดคอร์ส",
};
