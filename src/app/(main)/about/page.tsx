import type { Metadata } from "next";
import { Instructor } from "@/components/sections/Instructor";
import { Reviews } from "@/components/sections/Reviews";

export const metadata: Metadata = {
  title: "ผู้สอน | Warit Biology",
  description:
    "รู้จักครูวริศ ฤทธิ์มานะ ติวเตอร์ชีววิทยา ม.ปลาย ผ่านการอบรม สอวน. ชีววิทยา ค่าย 2 มหาวิทยาลัยเชียงใหม่",
};

export default function AboutPage() {
  return (
    <>
      <Instructor />
      {/* Renders nothing until real reviews exist. */}
      <Reviews />
    </>
  );
}
