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
  short: "พรีออเดอร์",
  // Shown next to the buy button and in the purchase dialog.
  notice:
    "ชำระวันนี้ในราคาพรีออเดอร์ คอร์สจะเปิดให้เรียนและหนังสือจะจัดส่งเมื่อพร้อม เราจะแจ้งวันให้ทราบอีกครั้ง",
  // Shown to students who already bought it.
  waiting: "ขอบคุณที่สั่งจอง คอร์สจะเปิดให้เรียนเร็ว ๆ นี้ เราจะแจ้งวันให้ทราบอีกครั้ง",
};
