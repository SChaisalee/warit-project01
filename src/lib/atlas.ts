// Homepage content for the flagship "ATLAS" course and the popular-courses
// strip. Placeholder copy — swap in the real course details when ready.

// The course the hero's CTA opens (entry in src/lib/data.ts).
export const ATLAS_COURSE_ID = 10;

export const ATLAS_HERO = {
  eyebrow: "WARIT BIOLOGY",
  eyebrowThai: "คอร์สแรกของเรา",
  title: "ATLAS",
  tagline: "ทุกบทคือจุดหมาย ทุกคอนเซปต์คือเส้นทาง",
  cta: "เริ่มออกเดินทาง",
  // Real cover art for the hero book, e.g. "/atlas-cover.jpg" in /public.
  // While null, the hero draws a placeholder cover.
  coverImage: null as string | null,
};

// Stops along the flight route on the hero map, in route order.
// lon/lat are real-world coordinates; labels are the course's main topics.
export const ATLAS_STOPS: { label: string; lon: number; lat: number }[] = [
  { label: "เซลล์", lon: -100, lat: 40 },
  { label: "พันธุศาสตร์", lon: -62, lat: -30 },
  { label: "วิวัฒนาการ", lon: 78, lat: 22 },
  { label: "ระบบร่างกาย", lon: 14, lat: 50 },
  { label: "พืช", lon: 92, lat: 42 },
  { label: "นิเวศวิทยา", lon: 134, lat: -25 },
];

// Shown in "คอร์สยอดนิยม" until there's real sales data to rank by.
export const POPULAR_COURSE_IDS = [2, 5, 6, 9];
