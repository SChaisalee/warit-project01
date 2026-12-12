import { ATLAS_COURSE_ID } from "./atlas";

// Which courses can be bought right now.
//
// The static catalog (src/lib/data.ts; today only 10 = ATLAS — the sample
// courses 1–9 were removed 2026-12-12) keeps a course listed there so that
// students who bought it keep their access, but only the ids listed here are
// on sale: /api/checkout refuses the rest and their sales page shows
// "ปิดการขาย". Admin-created courses (ids ≥ 100) stay governed by their own
// `is_published` flag in the database.
const ON_SALE_STATIC_IDS = new Set<number>([ATLAS_COURSE_ID]);

export function isStaticCourseOnSale(id: number): boolean {
  return ON_SALE_STATIC_IDS.has(id);
}

// Placeholder cards shown next to ATLAS on /courses and the home page until
// the next courses are announced. They are not courses: no id, no page, and
// nothing about them can be bought.
export type ComingSoonCourse = {
  key: string;
  label: string;
  title: string;
  blurb: string;
};

export const COMING_SOON_COURSES: ComingSoonCourse[] = [
  {
    key: "coming-soon-1",
    label: "เส้นทางถัดไป",
    title: "คอร์สใหม่กำลังจะเปิดเร็ว ๆ นี้",
    blurb: "เรากำลังเตรียมคอร์สต่อไปของ Warit Biology ติดตามได้เร็ว ๆ นี้",
  },
  {
    key: "coming-soon-2",
    label: "เส้นทางถัดไป",
    title: "คอร์สใหม่กำลังจะเปิดเร็ว ๆ นี้",
    blurb: "อีกหนึ่งเส้นทางการเรียนรู้ที่กำลังจะมา รอติดตามรายละเอียด",
  },
];
