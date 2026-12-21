// Homepage content for the flagship BIO Atlas course and the popular-courses
// strip.

// The course the hero's CTA opens (entry in src/lib/data.ts).
export const ATLAS_COURSE_ID = 10;

export const ATLAS_HERO = {
  eyebrow: "WARIT BIOLOGY",
  eyebrowThai: "คอร์สแรกของเรา",
  // Full course name: title + subtitle (BIO Atlas — YOUR MAP TO EVERY BIOLOGY EXAM).
  title: "BIO Atlas",
  subtitle: "YOUR MAP TO EVERY BIOLOGY EXAM",
  // Hero copy: the course description without the hour count (owner, 2026-12-21).
  description:
    "คอร์สชีววิทยาฉบับสมบูรณ์ ปูพื้นฐานเชิงลึก + ตะลุยโจทย์ ตั้งแต่ระดับเซลล์ไปจนถึงระบบร่างกายและระบบนิเวศ",
  tagline: "ทุกบทคือจุดหมาย ทุกคอนเซปต์คือเส้นทาง",
  cta: "เริ่มออกเดินทาง",
  // Real cover art for the hero book (A4 portrait). null = drawn placeholder.
  coverImage: "/books/bio-atlas-1.webp" as string | null,
};

// The printed BIO Atlas set (covers from the owner's PDF, A4 portrait, 700px).
export const ATLAS_BOOKS: { src: string; label: string; topic: string }[] = [
  { src: "/books/bio-atlas-1.webp", label: "เล่ม 1 สีม่วง", topic: "เซลล์และพันธุศาสตร์" },
  { src: "/books/bio-atlas-2.webp", label: "เล่ม 2 สีเขียว", topic: "พืช พฤติกรรม ระบบนิเวศ และอนุกรมวิธาน" },
  { src: "/books/bio-atlas-3.webp", label: "เล่ม 3 สีแดงเลือดหมู", topic: "สรีรวิทยาของสัตว์และมนุษย์" },
  { src: "/books/bio-atlas-4.webp", label: "เล่ม 4 ตะลุยข้อสอบเก่า", topic: "ข้อสอบจริง 20 ชุด แยกหัวข้อและรวมบท" },
];
